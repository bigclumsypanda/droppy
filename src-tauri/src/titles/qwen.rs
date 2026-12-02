//! Qwen3 on the CPU from a GGUF file, after candle-transformers' `quantized_qwen3` (MIT/Apache-2.0), changed to
//! hold less: the token table stays quantized (rows read as they are needed, the output projection shares it), the
//! work is in f32, and the rotary table only covers the positions a short prompt reaches.

use std::io::{Read, Seek};
use std::sync::Arc;

use candle_core::quantized::k_quants::{
    BlockQ4K, BlockQ4_0, BlockQ5K, BlockQ6K, BlockQ8_0, GgmlType,
};
use candle_core::quantized::{ggml_file::qtensor_from_ggml, gguf_file, GgmlDType, QTensor};
use candle_core::{DType, Device, Module, Result, Tensor};
use candle_nn::kv_cache::ConcatKvCache;
use candle_transformers::models::with_tracing::QMatMul;
use candle_transformers::quantized_nn::RmsNorm;
use candle_transformers::utils::repeat_kv;
use rayon::prelude::*;

/**
 * A quantized weight matrix. One row of input goes through candle's own product; several (a prompt) go through
 * `rows`, which reads each weight row once for all of them while it is in cache, instead of once per input row.
 */
struct Linear {
    weights: Arc<QTensor>,
    single: QMatMul,
}

impl Linear {
    fn new(weights: QTensor) -> Result<Self> {
        let weights = Arc::new(weights);
        Ok(Self {
            single: QMatMul::from_weights(weights.clone())?,
            weights,
        })
    }

    fn forward(&self, x: &Tensor) -> Result<Tensor> {
        let dims = x.dims().to_vec();
        let k = *dims.last().unwrap_or(&1);
        let m = x.elem_count() / k;
        if m == 1 {
            return self.single.forward(x);
        }
        let (n, _) = self.weights.shape().dims2()?;
        let xs = x.flatten_all()?.to_vec1::<f32>()?;
        let data = self.weights.data()?;
        let out = match self.weights.dtype() {
            GgmlDType::Q4K => rows::<BlockQ4K>(&data, &xs, m, k, n),
            GgmlDType::Q5K => rows::<BlockQ5K>(&data, &xs, m, k, n),
            GgmlDType::Q6K => rows::<BlockQ6K>(&data, &xs, m, k, n),
            GgmlDType::Q8_0 => rows::<BlockQ8_0>(&data, &xs, m, k, n),
            GgmlDType::Q4_0 => rows::<BlockQ4_0>(&data, &xs, m, k, n),
            _ => return self.single.forward(x),
        };
        let mut shape = dims;
        if let Some(last) = shape.last_mut() {
            *last = n;
        }
        Tensor::from_vec(out, shape, &Device::Cpu)
    }
}

/// `xs` (m rows of k) times the transposed weights (n rows of k blocks of `T`), each weight row read once.
fn rows<T: GgmlType + Sync>(data: &[u8], xs: &[f32], m: usize, k: usize, n: usize) -> Vec<f32>
where
    T::VecDotType: Sync + Send,
{
    // The storage is the matrix's own blocks, laid out and aligned as `T`.
    let weights: &[T] = unsafe {
        std::slice::from_raw_parts(
            data.as_ptr().cast::<T>(),
            data.len() / std::mem::size_of::<T>(),
        )
    };
    let blocks = k / T::BLCK_SIZE;
    let mut lhs = vec![T::VecDotType::zeros(); m * blocks];
    for r in 0..m {
        T::VecDotType::from_float(
            &xs[r * k..(r + 1) * k],
            &mut lhs[r * blocks..(r + 1) * blocks],
        );
    }
    let mut columns = vec![0f32; n * m];
    columns
        .par_chunks_mut(m)
        .enumerate()
        .for_each(|(c, column)| {
            let row = &weights[c * blocks..(c + 1) * blocks];
            for (r, value) in column.iter_mut().enumerate() {
                *value = T::vec_dot(k, row, &lhs[r * blocks..(r + 1) * blocks]);
            }
        });
    let mut out = vec![0f32; m * n];
    for c in 0..n {
        for r in 0..m {
            out[r * n + c] = columns[c * m + r];
        }
    }
    out
}

struct Rotary {
    sin: Tensor,
    cos: Tensor,
}

impl Rotary {
    fn new(head_dim: usize, positions: usize, theta: f64) -> Result<Self> {
        let inv: Vec<f32> = (0..head_dim)
            .step_by(2)
            .map(|i| 1f32 / theta.powf(i as f64 / head_dim as f64) as f32)
            .collect();
        let n = inv.len();
        let inv = Tensor::from_vec(inv, (1, n), &Device::Cpu)?;
        let t = Tensor::arange(0u32, positions as u32, &Device::Cpu)?
            .to_dtype(DType::F32)?
            .reshape((positions, 1))?;
        let freqs = t.matmul(&inv)?;
        Ok(Self {
            sin: freqs.sin()?,
            cos: freqs.cos()?,
        })
    }

    fn apply(&self, q: &Tensor, k: &Tensor, offset: usize) -> Result<(Tensor, Tensor)> {
        let (_, _, l, _) = q.dims4()?;
        let cos = self.cos.narrow(0, offset, l)?;
        let sin = self.sin.narrow(0, offset, l)?;
        Ok((
            candle_nn::rotary_emb::rope(&q.contiguous()?, &cos, &sin)?,
            candle_nn::rotary_emb::rope(&k.contiguous()?, &cos, &sin)?,
        ))
    }
}

struct Layer {
    q: Linear,
    k: Linear,
    v: Linear,
    o: Linear,
    q_norm: RmsNorm,
    k_norm: RmsNorm,
    ln1: RmsNorm,
    ln2: RmsNorm,
    gate: Linear,
    up: Linear,
    down: Linear,
    cache: ConcatKvCache,
}

pub struct Qwen3 {
    table: Arc<QTensor>,
    hidden: usize,
    layers: Vec<Layer>,
    norm: RmsNorm,
    head: QMatMul,
    rotary: Rotary,
    heads: usize,
    kv_heads: usize,
    head_dim: usize,
}

fn missing(key: &str) -> candle_core::Error {
    candle_core::Error::Msg(format!("the model file has no {key}"))
}

impl Qwen3 {
    pub fn load<R: Read + Seek>(reader: &mut R, positions: usize) -> Result<Self> {
        let dev = Device::Cpu;
        let ct = gguf_file::Content::read(reader)?;
        let value = |k: &str| ct.metadata.get(k).ok_or_else(|| missing(k));
        let heads = value("qwen3.attention.head_count")?.to_u32()? as usize;
        let kv_heads = value("qwen3.attention.head_count_kv")?.to_u32()? as usize;
        let head_dim = value("qwen3.attention.key_length")?.to_u32()? as usize;
        let blocks = value("qwen3.block_count")?.to_u32()? as usize;
        let hidden = value("qwen3.embedding_length")?.to_u32()? as usize;
        let eps = value("qwen3.attention.layer_norm_rms_epsilon")?.to_f32()? as f64;
        let theta = value("qwen3.rope.freq_base")?.to_f32()? as f64;
        let mut tensor = |name: &str| ct.tensor(reader, name, &dev);
        let table = Arc::new(tensor("token_embd.weight")?);
        let head = match tensor("output.weight") {
            Ok(weights) => QMatMul::from_weights(Arc::new(weights))?,
            Err(_) => QMatMul::from_weights(table.clone())?,
        };
        let mut layers = Vec::with_capacity(blocks);
        for i in 0..blocks {
            let mut matrix = |n: &str| -> Result<Linear> {
                Linear::new(tensor(&format!("blk.{i}.{n}.weight"))?)
            };
            let (q, k, v, o) = (
                matrix("attn_q")?,
                matrix("attn_k")?,
                matrix("attn_v")?,
                matrix("attn_output")?,
            );
            let (gate, up, down) = (matrix("ffn_gate")?, matrix("ffn_up")?, matrix("ffn_down")?);
            let mut norm = |n: &str| -> Result<RmsNorm> {
                RmsNorm::from_qtensor(tensor(&format!("blk.{i}.{n}.weight"))?, eps)
            };
            let (q_norm, k_norm, ln1, ln2) = (
                norm("attn_q_norm")?,
                norm("attn_k_norm")?,
                norm("attn_norm")?,
                norm("ffn_norm")?,
            );
            layers.push(Layer {
                q,
                k,
                v,
                o,
                q_norm,
                k_norm,
                ln1,
                ln2,
                gate,
                up,
                down,
                cache: ConcatKvCache::new(2),
            });
        }
        let norm = RmsNorm::from_qtensor(tensor("output_norm.weight")?, eps)?;
        Ok(Self {
            table,
            hidden,
            layers,
            norm,
            head,
            rotary: Rotary::new(head_dim, positions, theta)?,
            heads,
            kv_heads,
            head_dim,
        })
    }

    /// Read row by row: the table stays quantized.
    fn embed(&self, ids: &[u32]) -> Result<Tensor> {
        let data = self.table.data()?;
        let dtype = self.table.dtype();
        let row = self.hidden / dtype.block_size() * dtype.type_size();
        let rows = ids
            .iter()
            .map(|&id| {
                let start = id as usize * row;
                qtensor_from_ggml(
                    dtype,
                    &data[start..start + row],
                    vec![1, self.hidden],
                    &Device::Cpu,
                )?
                .dequantize(&Device::Cpu)
            })
            .collect::<Result<Vec<_>>>()?;
        Tensor::cat(&rows, 0)?.unsqueeze(0)
    }

    /// The next token's logits after `ids`, which follow `offset` tokens already seen.
    pub fn forward(&mut self, ids: &[u32], offset: usize) -> Result<Tensor> {
        let l = ids.len();
        let mut h = self.embed(ids)?;
        let mask = if l == 1 {
            None
        } else {
            let m: Vec<f32> = (0..l)
                .flat_map(|i| {
                    (0..l + offset).map(move |j| {
                        if j <= i + offset {
                            0.
                        } else {
                            f32::NEG_INFINITY
                        }
                    })
                })
                .collect();
            Some(Tensor::from_slice(&m, (1, 1, l, l + offset), &Device::Cpu)?)
        };
        let (heads, kv_heads, hd) = (self.heads, self.kv_heads, self.head_dim);
        for layer in &mut self.layers {
            let x = layer.ln1.forward(&h)?;
            let q = layer
                .q
                .forward(&x)?
                .reshape((1, l, heads, hd))?
                .transpose(1, 2)?;
            let k = layer
                .k
                .forward(&x)?
                .reshape((1, l, kv_heads, hd))?
                .transpose(1, 2)?;
            let v = layer
                .v
                .forward(&x)?
                .reshape((1, l, kv_heads, hd))?
                .transpose(1, 2)?;
            let q = layer
                .q_norm
                .forward(&q.flatten(0, 2)?)?
                .reshape((1, heads, l, hd))?;
            let k = layer
                .k_norm
                .forward(&k.flatten(0, 2)?)?
                .reshape((1, kv_heads, l, hd))?;
            let (q, k) = self.rotary.apply(&q, &k, offset)?;
            let (k, v) = layer.cache.append(&k, &v)?;
            let k = repeat_kv(k, heads / kv_heads)?.contiguous()?;
            let v = repeat_kv(v, heads / kv_heads)?.contiguous()?;
            let mut scores = (q.matmul(&k.transpose(2, 3)?)? * (1.0 / (hd as f64).sqrt()))?;
            if let Some(m) = &mask {
                scores = scores.broadcast_add(m)?;
            }
            let ctx = candle_nn::ops::softmax_last_dim(&scores)?
                .matmul(&v)?
                .transpose(1, 2)?
                .reshape((1, l, heads * hd))?;
            h = (h + layer.o.forward(&ctx)?)?;
            let x = layer.ln2.forward(&h)?;
            let gated =
                (candle_nn::ops::silu(&layer.gate.forward(&x)?)? * layer.up.forward(&x)?)?;
            h = (h + layer.down.forward(&gated)?)?;
        }
        let h = self.norm.forward(&h)?.narrow(1, l - 1, 1)?;
        self.head.forward(&h)?.squeeze(1)?.squeeze(0)
    }
}

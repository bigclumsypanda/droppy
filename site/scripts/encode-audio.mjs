// Encodes the app's recorded voice samples (artifacts/voice-samples, WAV) into small MP3s for the site and measures
// where each sentence starts and ends (silences), so captions can be timed on the real audio as the app times them.
// Run once: `pnpm audio` (DROPPY_SAMPLES points at the samples folder when it is not ../artifacts/voice-samples).
import { Mp3Encoder } from "@breezystack/lamejs";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = [process.env.DROPPY_SAMPLES, resolve(here, "../../artifacts/voice-samples")].find((p) => p && existsSync(p));

if (!source) {
  throw new Error("Voice samples not found; set DROPPY_SAMPLES.");
}

const out = resolve(here, "../public/audio");
mkdirSync(out, { recursive: true });

/** id → file under the samples folder. */
const files = {
  "voice-ava": "voices/supertonic-3-0_Ava.wav",
  "voice-lily": "voices/supertonic-3-1_Lily.wav",
  "voice-mia": "voices/supertonic-3-2_Mia.wav",
  "voice-ella": "voices/supertonic-3-3_Ella.wav",
  "voice-zoe": "voices/supertonic-3-4_Zoe.wav",
  "voice-ethan": "voices/supertonic-3-5_Ethan.wav",
  "voice-james": "voices/supertonic-3-6_James.wav",
  "voice-noah": "voices/supertonic-3-7_Noah.wav",
  "voice-owen": "voices/supertonic-3-8_Owen.wav",
  "voice-lucas": "voices/supertonic-3-9_Lucas.wav",
  "voice-pip": "voices/supertonic-3-10_Pip.wav",
  "voice-maya": "voices/omnivoice-7_Maya.wav",
  "voice-eleanor": "voices/omnivoice-8_Eleanor.wav",
  "voice-vera": "voices/omnivoice-9_Vera.wav",
  "voice-marcus": "voices/omnivoice-10_Marcus.wav",
  "voice-arthur": "voices/omnivoice-11_Arthur.wav",
  "voice-leo": "voices/omnivoice-12_Leo.wav",
};

for (const effect of ["none", "robot", "alien", "radio", "echo", "hall", "chorus", "underwater", "deep", "chipmunk"]) {
  files[`ava-${effect}`] = `effects/supertonic-3-0_${effect}.wav`;
}

function readWav(path)
{
  const buffer = readFileSync(path);
  let offset = 12;
  let format = null;

  while (offset < buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);

    if (id === "fmt ") {
      format = { channels: buffer.readUInt16LE(offset + 10), rate: buffer.readUInt32LE(offset + 12), bits: buffer.readUInt16LE(offset + 22) };
    } else if (id === "data" && format !== null) {
      const frames = size / (format.bits / 8) / format.channels;
      const channels = Array.from({ length: format.channels }, () => new Int16Array(frames));

      for (let i = 0; i < frames; i++) {
        for (let c = 0; c < format.channels; c++) {
          channels[c][i] = buffer.readInt16LE(offset + 8 + (i * format.channels + c) * 2);
        }
      }

      return { ...format, channels, frames };
    }

    offset += 8 + size + (size % 2);
  }

  throw new Error(`No audio in ${path}`);
}

/** Sentences: runs of sound split by pauses of at least 0.28 s (the app pauses between sentences). */
function sentences({ channels, rate, frames })
{
  const hop = Math.round(rate * 0.01);
  const loud = [];

  for (let i = 0; i < frames; i += hop) {
    let sum = 0;

    for (let j = i; j < Math.min(frames, i + hop); j++) {
      const v = channels[0][j] / 32768;
      sum += v * v;
    }

    loud.push(Math.sqrt(sum / hop) > 0.012);
  }

  const runs = [];
  let start = null;
  let quiet = 0;

  loud.forEach((on, index) => {
    if (on) {
      start ??= index;
      quiet = 0;
    } else if (start !== null && ++quiet >= 28) {
      runs.push({ start: start / 100, end: (index - quiet + 1) / 100 });
      start = null;
    }
  });

  if (start !== null) {
    runs.push({ start: start / 100, end: loud.length / 100 });
  }

  return runs.filter((run) => run.end - run.start > 0.25).map((run) => ({ start: +run.start.toFixed(2), end: +run.end.toFixed(2) }));
}

const index = {};

for (const [id, file] of Object.entries(files)) {
  const path = resolve(source, file);

  if (!existsSync(path)) {
    console.warn("missing", file);
    continue;
  }

  const wav = readWav(path);
  const stereo = wav.channels.length > 1;
  const encoder = new Mp3Encoder(stereo ? 2 : 1, wav.rate, stereo ? 96 : 64);
  const parts = [];
  const block = 1152;

  for (let i = 0; i < wav.frames; i += block) {
    const left = wav.channels[0].subarray(i, i + block);
    const chunk = stereo ? encoder.encodeBuffer(left, wav.channels[1].subarray(i, i + block)) : encoder.encodeBuffer(left);

    if (chunk.length > 0) {
      parts.push(Buffer.from(chunk));
    }
  }

  parts.push(Buffer.from(encoder.flush()));
  const mp3 = Buffer.concat(parts);

  writeFileSync(resolve(out, `${id}.mp3`), mp3);
  index[id] = { duration: +(wav.frames / wav.rate).toFixed(3), sentences: sentences(wav) };
  console.log(id, `${(mp3.length / 1024).toFixed(0)} KB`, index[id].sentences.length, "sentences");
}

writeFileSync(resolve(here, "../src/data/audio.json"), JSON.stringify(index, null, 2));

//! WASAPI loopback. Process loopback (Windows 10 2004+) hears every program but the webview that speaks Droppy's
//! voice: its browser process tree is left out (Windows does not count the webview as part of Droppy's own tree).
//! Without it, the default speakers are heard whole, Droppy's voice with them.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};

use windows::core::{implement, Interface, GUID, HRESULT};
use windows::Win32::Foundation::{CloseHandle, HANDLE, WAIT_OBJECT_0};
use windows::Win32::Media::Audio::{
    eConsole, eRender, ActivateAudioInterfaceAsync, IActivateAudioInterfaceAsyncOperation,
    IActivateAudioInterfaceCompletionHandler, IActivateAudioInterfaceCompletionHandler_Impl,
    IAudioCaptureClient, IAudioClient, IMMDeviceEnumerator, MMDeviceEnumerator,
    AUDCLNT_BUFFERFLAGS_SILENT, AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM,
    AUDCLNT_STREAMFLAGS_EVENTCALLBACK, AUDCLNT_STREAMFLAGS_LOOPBACK,
    AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, AUDIOCLIENT_ACTIVATION_PARAMS,
    AUDIOCLIENT_ACTIVATION_PARAMS_0, AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK,
    AUDIOCLIENT_PROCESS_LOOPBACK_PARAMS, PROCESS_LOOPBACK_MODE_EXCLUDE_TARGET_PROCESS_TREE,
    VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK, WAVEFORMATEX,
};
use windows::Win32::System::Com::StructuredStorage::PROPVARIANT;
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, IAgileObject, CLSCTX_ALL,
    COINIT_MULTITHREADED,
};
use windows::Win32::System::Diagnostics::ToolHelp::{
    CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
};
use windows::Win32::System::Threading::{CreateEventW, GetCurrentProcessId, WaitForSingleObject};

use super::{Mono16k, SAMPLE_RATE};

/// `WAVE_FORMAT_IEEE_FLOAT`, and `WAVE_FORMAT_EXTENSIBLE` whose sub-format says what the samples are.
const IEEE_FLOAT: u16 = 3;
const PCM: u16 = 1;
const EXTENSIBLE: u16 = 0xFFFE;
/// `KSDATAFORMAT_SUBTYPE_IEEE_FLOAT`.
const FLOAT_SUBTYPE: GUID = GUID::from_u128(0x0000_0003_0000_0010_8000_00aa_0038_9b71);
/// 100 ns units: a fifth of a second (process loopback keeps less, so packets are taken as the system signals them).
const BUFFER: i64 = 2_000_000;
/// The recognizer's detector runs ten times a second, not at every packet.
const DELIVER_EVERY: Duration = Duration::from_millis(100);
const ACTIVATION_WAIT: Duration = Duration::from_secs(3);

/// Dropping it stops hearing.
pub struct Capture {
    stop: Arc<AtomicBool>,
    thread: Option<JoinHandle<()>>,
    own_voice_excluded: bool,
}

impl Capture {
    pub fn own_voice_excluded(&self) -> bool {
        self.own_voice_excluded
    }
}

impl Drop for Capture {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);

        if let Some(thread) = self.thread.take() {
            let _ = thread.join();
        }
    }
}

/// `deliver` gets 16 kHz mono samples on a thread of its own.
pub fn start(mut deliver: super::Deliver) -> Result<Capture, String> {
    let stop = Arc::new(AtomicBool::new(false));
    let flag = Arc::clone(&stop);
    let (ready, opened) = mpsc::channel::<Result<bool, String>>();

    let thread = std::thread::Builder::new()
        .name("droppy-computer-sound".into())
        .spawn(move || {
            // SAFETY: COM is set up for this thread only and undone at its end.
            let initialized = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.is_ok();
            let stream = Stream::open();

            match stream {
                Ok(stream) => {
                    let _ = ready.send(Ok(stream.own_voice_excluded));

                    if let Err(error) = stream.run(&flag, deliver.as_mut()) {
                        eprintln!("[droppy] hearing the computer's sound stopped: {error}");
                    }
                }
                Err(error) => {
                    let _ = ready.send(Err(error));
                }
            }

            if initialized {
                // SAFETY: pairs the successful CoInitializeEx above.
                unsafe { CoUninitialize() };
            }
        })
        .map_err(|error| error.to_string())?;

    match opened.recv() {
        Ok(Ok(own_voice_excluded)) => Ok(Capture {
            stop,
            thread: Some(thread),
            own_voice_excluded,
        }),
        Ok(Err(error)) => {
            let _ = thread.join();
            Err(error)
        }
        Err(_) => Err("hearing the computer's sound could not start".into()),
    }
}

struct Stream {
    client: IAudioClient,
    capture: IAudioCaptureClient,
    event: HANDLE,
    format: Format,
    own_voice_excluded: bool,
}

/// Floats or 16-bit integers.
#[derive(Clone, Copy)]
struct Format {
    rate: u32,
    channels: u16,
    float: bool,
}

impl Stream {
    /// Process loopback without Droppy, else the default speakers whole.
    fn open() -> Result<Self, String> {
        // SAFETY: COM calls on this thread's apartment; every pointer passed lives through the call.
        unsafe {
            // Without the webview's process found, process loopback still works but leaves Droppy's voice in.
            let webview = webview_browser();
            let target = webview.unwrap_or_else(|| GetCurrentProcessId());

            match process_loopback(target) {
                Ok(client) => Self::begin(client, webview.is_some()),
                Err(process) => {
                    eprintln!("[droppy] process loopback unavailable ({process}); hearing the speakers whole");
                    Self::begin(endpoint_loopback()?, false)
                }
            }
        }
    }

    unsafe fn begin(client: IAudioClient, own_voice_excluded: bool) -> Result<Self, String> {
        let flags = AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK;
        let wanted = mono_float(SAMPLE_RATE);
        let converted =
            AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;

        // 16 kHz mono floats, converted by the system; where it will not, its own mix format, converted here.
        let format = match unsafe {
            client.Initialize(
                AUDCLNT_SHAREMODE_SHARED,
                flags | converted,
                BUFFER,
                0,
                &wanted,
                None,
            )
        } {
            Ok(()) => Format {
                rate: SAMPLE_RATE,
                channels: 1,
                float: true,
            },
            Err(_) => {
                let mix = unsafe { client.GetMixFormat() }.map_err(text)?;
                let read = unsafe { read_format(mix) };
                let initialized = unsafe {
                    client.Initialize(AUDCLNT_SHAREMODE_SHARED, flags, BUFFER, 0, mix, None)
                };
                unsafe { CoTaskMemFree(Some(mix.cast())) };
                initialized.map_err(text)?;
                read?
            }
        };

        let event = unsafe { CreateEventW(None, false, false, None) }.map_err(text)?;
        unsafe { client.SetEventHandle(event) }.map_err(text)?;
        let capture: IAudioCaptureClient = unsafe { client.GetService() }.map_err(text)?;
        unsafe { client.Start() }.map_err(text)?;

        Ok(Self {
            client,
            capture,
            event,
            format,
            own_voice_excluded,
        })
    }

    /// What came is handed on every `DELIVER_EVERY`. A stretch with nothing (endpoint loopback sends nothing while nothing
    /// plays) is handed on as silence, so a phrase being said is heard to end.
    fn run(&self, stop: &AtomicBool, deliver: &mut dyn FnMut(&[f32])) -> Result<(), String> {
        let mut converter = Mono16k::new(self.format.rate, self.format.channels);
        let silence =
            vec![0.0f32; (SAMPLE_RATE as usize) * DELIVER_EVERY.as_millis() as usize / 1000];
        let mut heard: Vec<f32> = Vec::with_capacity(silence.len() * 2);
        let mut ints: Vec<f32> = Vec::new();
        let mut since = Instant::now();

        while !stop.load(Ordering::Relaxed) {
            let left = DELIVER_EVERY.saturating_sub(since.elapsed()).as_millis() as u32;

            // SAFETY: the event handle lives as long as `self`.
            if unsafe { WaitForSingleObject(self.event, left) } == WAIT_OBJECT_0 {
                // SAFETY: the buffer is read between GetBuffer and ReleaseBuffer only, at the size the system told.
                unsafe { self.take_packets(&mut converter, &mut heard, &mut ints) }?;
            }

            if since.elapsed() >= DELIVER_EVERY {
                deliver(if heard.is_empty() { &silence } else { &heard });
                heard.clear();
                since = Instant::now();
            }
        }

        Ok(())
    }

    /// `ints` is room for 16-bit samples made floats.
    unsafe fn take_packets(
        &self,
        converter: &mut Mono16k,
        heard: &mut Vec<f32>,
        ints: &mut Vec<f32>,
    ) -> Result<(), String> {
        while unsafe { self.capture.GetNextPacketSize() }.map_err(text)? > 0 {
            let mut data = std::ptr::null_mut();
            let mut frames = 0u32;
            let mut flags = 0u32;
            unsafe {
                self.capture
                    .GetBuffer(&mut data, &mut frames, &mut flags, None, None)
            }
            .map_err(text)?;

            let count = frames as usize * usize::from(self.format.channels);
            let silent = flags & (AUDCLNT_BUFFERFLAGS_SILENT.0 as u32) != 0 || data.is_null();

            ints.clear();

            if silent {
                ints.resize(count, 0.0);
            } else if !self.format.float {
                ints.extend(
                    unsafe { std::slice::from_raw_parts(data.cast::<i16>(), count) }
                        .iter()
                        .map(|&sample| f32::from(sample) / 32_768.0),
                );
            }

            let samples = if silent || !self.format.float {
                ints.as_slice()
            } else {
                unsafe { std::slice::from_raw_parts(data.cast::<f32>(), count) }
            };

            heard.extend(converter.convert(samples));
            unsafe { self.capture.ReleaseBuffer(frames) }.map_err(text)?;
        }

        Ok(())
    }
}

impl Drop for Stream {
    fn drop(&mut self) {
        // SAFETY: the client was started by `begin`; the event is ours.
        unsafe {
            let _ = self.client.Stop();
            let _ = CloseHandle(self.event);
        }
    }
}

/// The `msedgewebview2.exe` Droppy started, whose tree plays Droppy's voice.
fn webview_browser() -> Option<u32> {
    // SAFETY: a snapshot of the process list, walked with an entry of the size it asks for and closed after.
    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0).ok()?;
        let us = GetCurrentProcessId();
        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        let mut found = None;
        let mut more = Process32FirstW(snapshot, &mut entry).is_ok();

        while more {
            let end = entry
                .szExeFile
                .iter()
                .position(|&unit| unit == 0)
                .unwrap_or(entry.szExeFile.len());
            let name = String::from_utf16_lossy(&entry.szExeFile[..end]);

            if entry.th32ParentProcessID == us && name.eq_ignore_ascii_case("msedgewebview2.exe") {
                found = Some(entry.th32ProcessID);
                break;
            }

            more = Process32NextW(snapshot, &mut entry).is_ok();
        }

        let _ = CloseHandle(snapshot);
        found
    }
}

/// Every program's sound but `target`'s process tree.
unsafe fn process_loopback(target: u32) -> Result<IAudioClient, String> {
    let params = AUDIOCLIENT_ACTIVATION_PARAMS {
        ActivationType: AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK,
        Anonymous: AUDIOCLIENT_ACTIVATION_PARAMS_0 {
            ProcessLoopbackParams: AUDIOCLIENT_PROCESS_LOOPBACK_PARAMS {
                TargetProcessId: target,
                ProcessLoopbackMode: PROCESS_LOOPBACK_MODE_EXCLUDE_TARGET_PROCESS_TREE,
            },
        },
    };

    // A PROPVARIANT holding a VT_BLOB that points at the parameters; never cleared, as the blob is not its own.
    let mut blob = std::mem::ManuallyDrop::new(PROPVARIANT::default());
    unsafe {
        let inner = &mut *blob.Anonymous.Anonymous;
        inner.vt = windows::Win32::System::Variant::VT_BLOB;
        inner.Anonymous.blob.cbSize = std::mem::size_of::<AUDIOCLIENT_ACTIVATION_PARAMS>() as u32;
        inner.Anonymous.blob.pBlobData = std::ptr::addr_of!(params).cast_mut().cast();
    }

    let (done, finished) = mpsc::channel();
    let handler: IActivateAudioInterfaceCompletionHandler = Activated {
        done: Mutex::new(Some(done)),
    }
    .into();
    let operation = unsafe {
        ActivateAudioInterfaceAsync(
            VIRTUAL_AUDIO_DEVICE_PROCESS_LOOPBACK,
            &IAudioClient::IID,
            Some(&*blob),
            &handler,
        )
    }
    .map_err(text)?;

    finished
        .recv_timeout(ACTIVATION_WAIT)
        .map_err(|_| "the system did not answer".to_string())?;

    let mut result = HRESULT(0);
    let mut activated = None;
    unsafe { operation.GetActivateResult(&mut result, &mut activated) }.map_err(text)?;
    result.ok().map_err(text)?;

    activated
        .ok_or_else(|| "no audio client came back".to_string())?
        .cast::<IAudioClient>()
        .map_err(text)
}

unsafe fn endpoint_loopback() -> Result<IAudioClient, String> {
    let devices: IMMDeviceEnumerator =
        unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL) }.map_err(text)?;
    let speakers = unsafe { devices.GetDefaultAudioEndpoint(eRender, eConsole) }.map_err(text)?;

    unsafe { speakers.Activate::<IAudioClient>(CLSCTX_ALL, None) }.map_err(text)
}

#[implement(IActivateAudioInterfaceCompletionHandler, IAgileObject)]
struct Activated {
    done: Mutex<Option<mpsc::Sender<()>>>,
}

impl IActivateAudioInterfaceCompletionHandler_Impl for Activated_Impl {
    fn ActivateCompleted(
        &self,
        _operation: windows::core::Ref<IActivateAudioInterfaceAsyncOperation>,
    ) -> windows::core::Result<()> {
        if let Some(done) = self.done.lock().ok().and_then(|mut done| done.take()) {
            let _ = done.send(());
        }

        Ok(())
    }
}

impl windows::Win32::System::Com::IAgileObject_Impl for Activated_Impl {}

fn mono_float(rate: u32) -> WAVEFORMATEX {
    WAVEFORMATEX {
        wFormatTag: IEEE_FLOAT,
        nChannels: 1,
        nSamplesPerSec: rate,
        nAvgBytesPerSec: rate * 4,
        nBlockAlign: 4,
        wBitsPerSample: 32,
        cbSize: 0,
    }
}

unsafe fn read_format(format: *const WAVEFORMATEX) -> Result<Format, String> {
    let head = unsafe { std::ptr::read_unaligned(format) };
    let float = match head.wFormatTag {
        IEEE_FLOAT => true,
        PCM => false,
        EXTENSIBLE => {
            // The sub-format follows the 18-byte head, 2 bytes of samples and 4 of channel mask.
            let sub =
                unsafe { std::ptr::read_unaligned(format.cast::<u8>().add(24).cast::<GUID>()) };
            sub == FLOAT_SUBTYPE
        }
        other => {
            return Err(format!(
                "the sound comes in a format Droppy cannot read ({other})"
            ))
        }
    };

    let bits = head.wBitsPerSample;

    if !float && bits != 16 {
        return Err(format!("the sound comes as {bits}-bit samples"));
    }

    Ok(Format {
        rate: head.nSamplesPerSec,
        channels: head.nChannels,
        float,
    })
}

fn text(error: windows::core::Error) -> String {
    error.message()
}

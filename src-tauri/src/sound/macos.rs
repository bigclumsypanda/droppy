//! ScreenCaptureKit, under the Screen Recording permission. Droppy's own process is left out, but not its voice: the
//! webview plays it from WebKit's processes, which ScreenCaptureKit neither lists nor leaves out, so observer mode
//! drops what comes while Droppy speaks. The screen is taken as two pixels once a second, the least the stream allows.

use std::ptr::NonNull;
use std::sync::{mpsc, Mutex};
use std::time::Duration;

use block2::RcBlock;
use dispatch2::{DispatchQueue, DispatchRetained};
use objc2::rc::Retained;
use objc2::runtime::ProtocolObject;
use objc2::{define_class, msg_send, AllocAnyThread, DefinedClass};
use objc2_core_audio_types::{kAudioFormatFlagIsFloat, kAudioFormatFlagIsNonInterleaved};
use objc2_core_media::{
    CMAudioFormatDescriptionGetStreamBasicDescription, CMSampleBuffer, CMTime, CMTimeFlags,
};
use objc2_foundation::{NSArray, NSError, NSObject, NSObjectProtocol};
use objc2_screen_capture_kit::{
    SCContentFilter, SCShareableContent, SCStream, SCStreamConfiguration, SCStreamOutput,
    SCStreamOutputType,
};

use super::{Mono16k, SAMPLE_RATE};

/// The recognizer's detector runs ten times a second, not at every packet.
const DELIVER_EVERY: usize = SAMPLE_RATE as usize / 10;
/// For listing what can be captured, and for starting or stopping the stream.
const WAIT: Duration = Duration::from_secs(5);

/// Dropping it stops hearing.
pub struct Capture {
    stream: Retained<SCStream>,
    _ear: Retained<Ear>,
    _queue: DispatchRetained<DispatchQueue>,
}

// SAFETY: ScreenCaptureKit's stream is started and stopped from any thread (its work runs on its own queues), and the
// ear's state is behind a mutex, used only on the stream's serial queue.
unsafe impl Send for Capture {}

impl Capture {
    pub fn own_voice_excluded(&self) -> bool {
        false
    }
}

impl Drop for Capture {
    fn drop(&mut self) {
        let (done, stopped) = mpsc::channel::<()>();
        let block = RcBlock::new(move |_error: *mut NSError| {
            let _ = done.send(());
        });

        // SAFETY: the stream was started by `start`; the handler only signals the channel.
        unsafe { self.stream.stopCaptureWithCompletionHandler(Some(&block)) };
        let _ = stopped.recv_timeout(WAIT);
    }
}

/// `deliver` gets 16 kHz mono samples on the stream's own queue.
pub fn start(deliver: super::Deliver) -> Result<Capture, String> {
    let content = shareable_content()?;
    // SAFETY: plain reads of the lists the system handed over.
    let display = unsafe { content.displays() }
        .firstObject()
        .ok_or("there is no screen to hear the sound of")?;
    let none = NSArray::new();

    // SAFETY: a filter and a configuration made and set up as ScreenCaptureKit documents them.
    let filter = unsafe {
        SCContentFilter::initWithDisplay_excludingWindows(SCContentFilter::alloc(), &display, &none)
    };
    let configuration = unsafe { SCStreamConfiguration::new() };
    unsafe {
        configuration.setCapturesAudio(true);
        configuration.setExcludesCurrentProcessAudio(true);
        configuration.setSampleRate(SAMPLE_RATE as isize);
        configuration.setChannelCount(1);
        configuration.setWidth(2);
        configuration.setHeight(2);
        configuration.setQueueDepth(3);
        configuration.setMinimumFrameInterval(CMTime {
            value: 1,
            timescale: 1,
            flags: CMTimeFlags::Valid,
            epoch: 0,
        });
    }

    let stream = unsafe {
        SCStream::initWithFilter_configuration_delegate(
            SCStream::alloc(),
            &filter,
            &configuration,
            None,
        )
    };
    let ear = Ear::new(deliver);
    let queue = DispatchQueue::new("app.droppy.computer-sound", None);
    let output = ProtocolObject::from_ref(&*ear);

    // Screen frames are taken too, and dropped: a stream without an output for them complains of every one.
    for kind in [SCStreamOutputType::Audio, SCStreamOutputType::Screen] {
        // SAFETY: the ear and the queue outlive the stream's use of them (`Capture` keeps both).
        unsafe { stream.addStreamOutput_type_sampleHandlerQueue_error(output, kind, Some(&queue)) }
            .map_err(|error| described("the computer's sound could not be heard", &error))?;
    }

    let (done, started) = mpsc::channel::<Result<(), String>>();
    let block = RcBlock::new(move |error: *mut NSError| {
        // SAFETY: the system hands a valid error or none.
        let outcome = match unsafe { error.as_ref() } {
            Some(error) => Err(described("the computer's sound could not be heard", error)),
            None => Ok(()),
        };
        let _ = done.send(outcome);
    });

    // SAFETY: the stream is set up; the handler only signals the channel.
    unsafe { stream.startCaptureWithCompletionHandler(Some(&block)) };
    started
        .recv_timeout(WAIT)
        .map_err(|_| "the computer's sound did not start in time".to_string())??;

    Ok(Capture {
        stream,
        _ear: ear,
        _queue: queue,
    })
}

/// Refused without Screen Recording.
fn shareable_content() -> Result<Retained<SCShareableContent>, String> {
    let (done, listed) = mpsc::channel::<Result<Listed, String>>();
    let block = RcBlock::new(
        move |content: *mut SCShareableContent, error: *mut NSError| {
            // SAFETY: the system hands valid objects or none; the content is retained before the handler returns.
            let outcome = match (unsafe { Retained::retain(content) }, unsafe { error.as_ref() }) {
            (Some(content), _) => Ok(Listed(content)),
            (None, Some(error)) => Err(described(
                "hearing the computer's sound needs Screen Recording for Droppy (System Settings, Privacy & Security)",
                error,
            )),
            (None, None) => Err("the system listed nothing to capture".into()),
        };
            let _ = done.send(outcome);
        },
    );

    // SAFETY: the handler only signals the channel.
    unsafe {
        SCShareableContent::getShareableContentExcludingDesktopWindows_onScreenWindowsOnly_completionHandler(
            true, true, &block,
        );
    }

    listed
        .recv_timeout(WAIT)
        .map_err(|_| "the system did not list what can be captured in time".to_string())?
        .map(|listed| listed.0)
}

/// Handed from the system's queue to the one that asked.
struct Listed(Retained<SCShareableContent>);

// SAFETY: the content is an immutable snapshot; it is only read after it crossed.
unsafe impl Send for Listed {}

fn described(what: &str, error: &NSError) -> String {
    format!("{what}: {}", error.localizedDescription())
}

struct Hearing {
    deliver: super::Deliver,
    converter: Option<(f64, usize, Mono16k)>,
    pending: Vec<f32>,
}

define_class!(
    #[unsafe(super(NSObject))]
    #[name = "DroppyComputerSoundEar"]
    #[ivars = Mutex<Hearing>]
    struct Ear;

    unsafe impl NSObjectProtocol for Ear {}

    unsafe impl SCStreamOutput for Ear {
        #[unsafe(method(stream:didOutputSampleBuffer:ofType:))]
        fn heard(&self, _stream: &SCStream, buffer: &CMSampleBuffer, kind: SCStreamOutputType) {
            if kind != SCStreamOutputType::Audio {
                return;
            }

            if let Ok(mut hearing) = self.ivars().lock() {
                hearing.take(buffer);
            }
        }
    }
);

impl Ear {
    fn new(deliver: super::Deliver) -> Retained<Self> {
        let ear = Self::alloc().set_ivars(Mutex::new(Hearing {
            deliver,
            converter: None,
            pending: Vec::new(),
        }));

        // SAFETY: NSObject's plain initializer.
        unsafe { msg_send![super(ear), init] }
    }
}

impl Hearing {
    fn take(&mut self, buffer: &CMSampleBuffer) {
        let Some((rate, channels, frames)) = interleaved(buffer) else {
            return;
        };

        let fits = matches!(&self.converter, Some((r, c, _)) if *r == rate && *c == channels);

        if !fits {
            self.converter = Some((rate, channels, Mono16k::new(rate as u32, channels as u16)));
        }

        if let Some((_, _, converter)) = self.converter.as_mut() {
            self.pending.extend(converter.convert(&frames));
        }

        if self.pending.len() >= DELIVER_EVERY {
            (self.deliver)(&self.pending);
            self.pending.clear();
        }
    }
}

/// Channels interleaved; with its rate and channel count.
fn interleaved(buffer: &CMSampleBuffer) -> Option<(f64, usize, Vec<f32>)> {
    // SAFETY: the description and the data belong to the buffer and are read while it lives.
    let format = unsafe { buffer.format_description() }?;
    let description =
        unsafe { CMAudioFormatDescriptionGetStreamBasicDescription(&format).as_ref() }?;

    if description.mFormatFlags & kAudioFormatFlagIsFloat == 0 || description.mBitsPerChannel != 32
    {
        return None;
    }

    let data = unsafe { buffer.data_buffer() }?;
    let length = unsafe { data.data_length() };
    let mut samples = vec![0.0f32; length / 4];

    if samples.is_empty() {
        return None;
    }

    // SAFETY: `samples` has room for `length` bytes, rounded down to whole floats.
    let status = unsafe {
        data.copy_data_bytes(
            0,
            samples.len() * 4,
            NonNull::new(samples.as_mut_ptr().cast())?,
        )
    };

    if status != 0 {
        return None;
    }

    let channels = (description.mChannelsPerFrame as usize).max(1);

    // Planar channels follow each other whole: they are woven into frames.
    if description.mFormatFlags & kAudioFormatFlagIsNonInterleaved != 0 && channels > 1 {
        let frames = samples.len() / channels;
        samples = (0..frames)
            .flat_map(|frame| (0..channels).map(move |channel| channel * frames + frame))
            .map(|index| samples[index])
            .collect();
    }

    Some((description.mSampleRate, channels, samples))
}

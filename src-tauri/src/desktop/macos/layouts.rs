//! Text Input Sources of HIToolbox. macOS has one layout for the whole session, not one per window: switching it
//! switches it for every program. The system answers these calls on the main thread only.

use std::ffi::c_void;
use std::time::Duration;

use objc2_core_foundation::{CFArray, CFBoolean, CFDictionary, CFRetained, CFString, CFType};

/// `TISInputSourceRef`, a Core Foundation object.
type Source = c_void;

#[link(name = "Carbon", kind = "framework")]
extern "C" {
    fn TISCopyCurrentKeyboardInputSource() -> *mut Source;
    fn TISCreateInputSourceList(
        properties: &CFDictionary,
        include_all_installed: u8,
    ) -> *const CFArray;
    fn TISGetInputSourceProperty(source: *mut Source, key: &CFString) -> *const CFType;
    fn TISSelectInputSource(source: *mut Source) -> i32;

    static kTISPropertyInputSourceCategory: &'static CFString;
    static kTISCategoryKeyboardInputSource: &'static CFString;
    static kTISPropertyInputSourceIsSelectCapable: &'static CFString;
    static kTISPropertyInputSourceLanguages: &'static CFString;
    static kTISPropertyLocalizedName: &'static CFString;
}

const ALIASES: [(&str, &str); 6] = [
    ("english", "en"),
    ("russian", "ru"),
    ("ukrainian", "uk"),
    ("german", "de"),
    ("french", "fr"),
    ("spanish", "es"),
];

#[derive(Debug, Clone)]
struct Layout {
    tag: String,
    name: String,
}

pub fn describe() -> String {
    on_main(|| {
        let installed = installed()
            .into_iter()
            .map(|layout| label(&layout))
            .collect::<Vec<_>>()
            .join(", ");

        match current() {
            Some(layout) => format!(
                "keyboard: {} (installed: {installed}; one layout for every window on macOS)",
                label(&layout)
            ),
            None => format!("keyboard: not told (installed: {installed})"),
        }
    })
    .unwrap_or_else(|| format!("keyboard: not told ({BUSY})"))
}

/// `wanted`: "en", "ru", "russian", "Russian – PC"; answers its tag.
pub fn set(wanted: &str) -> Result<String, String> {
    let wanted = wanted.trim().to_lowercase();
    let wanted = ALIASES
        .iter()
        .find(|(word, _)| *word == wanted)
        .map_or(wanted.as_str(), |(_, tag)| tag)
        .to_string();

    on_main(move || {
        let sources = sources();
        let base = wanted.split(['-', '_']).next().unwrap_or("").to_string();
        let found = sources
            .iter()
            .find(|(_, layout)| {
                layout.name.to_lowercase() == wanted || layout.tag.to_lowercase() == wanted
            })
            .or_else(|| {
                sources
                    .iter()
                    .find(|(_, layout)| layout.tag.to_lowercase().starts_with(&base))
            });
        let Some((source, layout)) = found else {
            let installed = sources
                .iter()
                .map(|(_, layout)| label(layout))
                .collect::<Vec<_>>()
                .join(", ");

            return Err(format!(
                "no installed layout matches \"{wanted}\"; installed: {installed}"
            ));
        };

        // SAFETY: a live source of the list just made.
        if unsafe { TISSelectInputSource(source.as_ptr()) } != 0 {
            return Err(format!("the system did not switch to {}", label(layout)));
        }

        Ok(layout.tag.clone())
    })
    .unwrap_or_else(|| Err(format!("the layout was not switched: {BUSY}")))
}

fn label(layout: &Layout) -> String {
    format!("{} ({})", layout.tag, layout.name)
}

fn current() -> Option<Layout> {
    // SAFETY: a copy the caller owns, released below.
    let source = unsafe { TISCopyCurrentKeyboardInputSource() };
    let owned = Owned::new(source)?;

    Some(layout(owned.as_ptr()))
}

fn installed() -> Vec<Layout> {
    sources().into_iter().map(|(_, layout)| layout).collect()
}

fn sources() -> Vec<(Owned, Layout)> {
    // SAFETY: statics HIToolbox defines.
    let (category, keyboard, capable) = unsafe {
        (
            kTISPropertyInputSourceCategory,
            kTISCategoryKeyboardInputSource,
            kTISPropertyInputSourceIsSelectCapable,
        )
    };
    let filter = CFDictionary::<CFString, CFType>::from_slices(
        &[category, capable],
        &[keyboard.as_ref(), CFBoolean::new(true).as_ref()],
    );
    // SAFETY: a list the caller owns.
    let list = unsafe { TISCreateInputSourceList(filter.as_opaque(), 0) };
    let Some(list) = std::ptr::NonNull::new(list.cast_mut()) else {
        return Vec::new();
    };
    // SAFETY: a created list hands over one reference to an array of sources.
    let list: CFRetained<CFArray<CFType>> =
        unsafe { CFRetained::cast_unchecked(CFRetained::from_raw(list)) };

    list.into_iter()
        .map(|source| {
            let owned = Owned(source);
            let layout = layout(owned.as_ptr());

            (owned, layout)
        })
        .collect()
}

fn layout(source: *mut Source) -> Layout {
    // SAFETY: statics HIToolbox defines; the properties are owned by the source ("Get" rule).
    let (languages, name) = unsafe {
        (
            TISGetInputSourceProperty(source, kTISPropertyInputSourceLanguages),
            TISGetInputSourceProperty(source, kTISPropertyLocalizedName),
        )
    };
    let tag = unsafe { languages.as_ref() }
        .and_then(|languages| languages.downcast_ref::<CFArray>())
        // SAFETY: the languages are strings.
        .and_then(|languages| unsafe { languages.cast_unchecked::<CFString>() }.get(0))
        .map(|tag| tag.to_string())
        .unwrap_or_default();
    let name = unsafe { name.as_ref() }
        .and_then(|name| name.downcast_ref::<CFString>())
        .map(ToString::to_string)
        .unwrap_or_default();

    Layout { tag, name }
}

struct Owned(CFRetained<CFType>);

impl Owned {
    fn new(source: *mut Source) -> Option<Self> {
        // SAFETY: a copied source hands over one reference.
        std::ptr::NonNull::new(source.cast::<CFType>())
            .map(|source| Owned(unsafe { CFRetained::from_raw(source) }))
    }

    fn as_ptr(&self) -> *mut Source {
        CFRetained::as_ptr(&self.0).as_ptr().cast()
    }
}

/// A menu tracking the mouse (Droppy's own, opened by the user) holds the main thread.
pub(super) const BUSY: &str = "the app is busy, a menu of Droppy's may be open";

const MAIN_WAIT: Duration = Duration::from_millis(500);

/// None when the main thread does not get to it in time (an open menu holds it until it closes), so the hands never
/// hang on it.
pub(super) fn on_main<T: Send + 'static, F: FnOnce() -> T + Send + 'static>(work: F) -> Option<T> {
    let (answer, answered) = std::sync::mpsc::sync_channel(1);

    dispatch2::DispatchQueue::main().exec_async(move || {
        let _ = answer.send(work());
    });

    answered.recv_timeout(MAIN_WAIT).ok()
}

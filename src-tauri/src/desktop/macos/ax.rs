//! Every program answers within `TIMEOUT`, or is taken as silent.

use std::ffi::c_void;
use std::ptr::NonNull;

use objc2_application_services::{
    kAXTrustedCheckOptionPrompt, AXCopyMultipleAttributeOptions, AXError,
    AXIsProcessTrustedWithOptions, AXUIElement, AXValue, AXValueType,
};
use objc2_core_foundation::{
    CFArray, CFBoolean, CFDictionary, CFRetained, CFString, CFType, CGPoint, CGSize, Type,
};

use super::cf;
use crate::desktop::Bounds;

const TIMEOUT: f32 = 1.0;

pub type Element = CFRetained<AXUIElement>;

/// `prompt` asks in the system's own dialog once.
pub fn trusted(prompt: bool) -> bool {
    // SAFETY: a static the system defines.
    let key: &CFString = unsafe { kAXTrustedCheckOptionPrompt };
    let options =
        CFDictionary::<CFString, CFBoolean>::from_slices(&[key], &[CFBoolean::new(prompt)]);

    // SAFETY: the options dictionary is the documented one.
    unsafe { AXIsProcessTrustedWithOptions(Some(options.as_opaque())) }
}

pub fn application(pid: i32) -> Element {
    // SAFETY: any process number makes an element; a gone one answers with an error.
    let element = unsafe { AXUIElement::new_application(pid) };
    // SAFETY: a plain setting of the element.
    let _ = unsafe { element.set_messaging_timeout(TIMEOUT) };

    element
}

pub fn name(attribute: &'static str) -> CFRetained<CFString> {
    CFString::from_static_str(attribute)
}

pub fn attribute(element: &AXUIElement, attribute: &'static str) -> Option<CFRetained<CFType>> {
    let mut value: *const CFType = std::ptr::null();
    // SAFETY: `value` is a valid place for the answer, which the caller then owns.
    let error =
        unsafe { element.copy_attribute_value(&name(attribute), NonNull::from(&mut value)) };

    if error != AXError::Success {
        return None;
    }

    // SAFETY: a successful copy hands over one reference.
    NonNull::new(value.cast_mut()).map(|value| unsafe { CFRetained::from_raw(value) })
}

pub fn attributes(
    element: &AXUIElement,
    names: &CFArray<CFString>,
) -> Vec<Option<CFRetained<CFType>>> {
    let mut values: *const CFArray = std::ptr::null();
    // SAFETY: `values` is a valid place for the answer, which the caller then owns.
    let error = unsafe {
        element.copy_multiple_attribute_values(
            names.as_opaque(),
            AXCopyMultipleAttributeOptions::empty(),
            NonNull::from(&mut values),
        )
    };
    let Some(values) = (error == AXError::Success)
        .then_some(values)
        .and_then(|values| NonNull::new(values.cast_mut()))
    else {
        return vec![None; names.len()];
    };
    // SAFETY: a successful copy hands over one reference to an array of values.
    let values: CFRetained<CFArray<CFType>> =
        unsafe { CFRetained::cast_unchecked(CFRetained::from_raw(values)) };

    (0..names.len())
        .map(|index| values.get(index).filter(|value| !is_error(value)))
        .collect()
}

pub fn set(element: &AXUIElement, attribute: &'static str, value: &CFType) -> bool {
    // SAFETY: the attribute is named by a valid string and the value is a live object.
    unsafe { element.set_attribute_value(&name(attribute), value) == AXError::Success }
}

pub fn settable(element: &AXUIElement, attribute: &'static str) -> bool {
    let mut settable: u8 = 0;
    // SAFETY: `settable` is a valid place for the answer.
    let error =
        unsafe { element.is_attribute_settable(&name(attribute), NonNull::from(&mut settable)) };

    error == AXError::Success && settable != 0
}

pub fn perform(element: &AXUIElement, action: &'static str) -> bool {
    // SAFETY: the action is named by a valid string.
    unsafe { element.perform_action(&name(action)) == AXError::Success }
}

pub fn elements(element: &AXUIElement, attribute_name: &'static str) -> Vec<Element> {
    attribute(element, attribute_name)
        .as_deref()
        .map(elements_of)
        .unwrap_or_default()
}

pub fn elements_of(value: &CFType) -> Vec<Element> {
    let Some(array) = value.downcast_ref::<CFArray>() else {
        return Vec::new();
    };
    // SAFETY: an element list holds elements; each is checked again below.
    let array: &CFArray<CFType> = unsafe { array.cast_unchecked() };

    array
        .into_iter()
        .filter_map(|item| item.downcast::<AXUIElement>().ok())
        .collect()
}

pub fn element_of(value: &CFType) -> Option<Element> {
    value
        .downcast_ref::<AXUIElement>()
        .map(|element| element.retain())
}

pub fn point(value: &CFType) -> Option<CGPoint> {
    let mut point = CGPoint::new(0.0, 0.0);

    unpack(
        value,
        AXValueType::CGPoint,
        NonNull::from(&mut point).cast(),
    )
    .then_some(point)
}

pub fn size(value: &CFType) -> Option<CGSize> {
    let mut size = CGSize::new(0.0, 0.0);

    unpack(value, AXValueType::CGSize, NonNull::from(&mut size).cast()).then_some(size)
}

/// Desktop points.
pub fn bounds(position: Option<&CFType>, size_value: Option<&CFType>) -> Option<Bounds> {
    let origin = point(position?)?;
    let size = size(size_value?)?;

    Some(Bounds {
        x: origin.x.round() as i32,
        y: origin.y.round() as i32,
        width: size.width.round() as i32,
        height: size.height.round() as i32,
    })
}

/// Read again (after scrolling it into view).
pub fn frame(element: &AXUIElement) -> Option<Bounds> {
    bounds(
        attribute(element, "AXPosition").as_deref(),
        attribute(element, "AXSize").as_deref(),
    )
}

/// Same place and title, else that title, else the same place, else the program's main window.
pub fn window(pid: i32, place: &Bounds, title: &str) -> Option<Element> {
    let program = application(pid);
    let windows = elements(&program, "AXWindows");
    let near = |bounds: &Bounds| {
        (bounds.x - place.x).abs() <= 2
            && (bounds.y - place.y).abs() <= 2
            && (bounds.width - place.width).abs() <= 2
            && (bounds.height - place.height).abs() <= 2
    };

    let titled = |window: &&Element| titled(window, title);
    let placed = |window: &&Element| frame(window).as_ref().is_some_and(near);

    // Windows in full screen all stand on the whole screen: the title tells them apart.
    windows
        .iter()
        .find(|window| placed(window) && titled(window))
        .or_else(|| windows.iter().find(titled))
        .or_else(|| windows.iter().find(placed))
        .cloned()
        .or_else(|| {
            attribute(&program, "AXMainWindow")
                .as_deref()
                .and_then(element_of)
        })
}

pub fn titled(element: &AXUIElement, title: &str) -> bool {
    !title.is_empty()
        && attribute(element, "AXTitle")
            .as_deref()
            .and_then(cf::text)
            .as_deref()
            == Some(title)
}

/// A window on another desktop or in full screen, which Accessibility does not list, comes forward through the Window
/// menu, its desktop with it.
pub fn choose_from_menus(pid: i32, title: &str) -> bool {
    let program = application(pid);
    let Some(bar) = attribute(&program, "AXMenuBar")
        .as_deref()
        .and_then(element_of)
    else {
        return false;
    };

    // The Window menu stands near the end, before Help.
    for title_item in elements(&bar, "AXChildren").iter().rev() {
        for menu in elements(title_item, "AXChildren") {
            if let Some(item) = elements(&menu, "AXChildren")
                .iter()
                .find(|item| titled(item, title))
            {
                return perform(item, "AXPress");
            }
        }
    }

    false
}

/// `kAXValueAXErrorType`: the element has no such attribute.
fn is_error(value: &CFType) -> bool {
    value
        .downcast_ref::<AXValue>()
        // SAFETY: a live value.
        .is_some_and(|value| unsafe { value.r#type() } == AXValueType::AXError)
}

fn unpack(value: &CFType, kind: AXValueType, into: NonNull<c_void>) -> bool {
    value
        .downcast_ref::<AXValue>()
        // SAFETY: `into` points at a value of the type `kind` names.
        .is_some_and(|value| unsafe { value.r#type() == kind && value.value(kind, into) })
}

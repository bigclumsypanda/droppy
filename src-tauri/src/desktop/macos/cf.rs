use objc2_core_foundation::{
    CFBoolean, CFDictionary, CFNumber, CFRetained, CFString, CFType, CGPoint, CGSize,
};

pub type Info = CFDictionary<CFString, CFType>;

pub fn number(value: &CFType) -> Option<f64> {
    value.downcast_ref::<CFNumber>()?.as_f64()
}

pub fn boolean(value: &CFType) -> Option<bool> {
    value
        .downcast_ref::<CFBoolean>()
        .map(CFBoolean::as_bool)
        .or_else(|| number(value).map(|number| number != 0.0))
}

pub fn text(value: &CFType) -> Option<String> {
    value.downcast_ref::<CFString>().map(ToString::to_string)
}

pub fn get(info: &Info, key: &CFString) -> Option<CFRetained<CFType>> {
    info.get(key)
}

pub fn number_of(info: &Info, key: &CFString) -> Option<f64> {
    get(info, key).as_deref().and_then(number)
}

pub fn text_of(info: &Info, key: &CFString) -> Option<String> {
    get(info, key).as_deref().and_then(text)
}

/// `X`, `Y`, `Width`, `Height` in points.
pub fn rect_of(info: &Info, key: &CFString) -> Option<(CGPoint, CGSize)> {
    let rect = get(info, key)?;
    let rect = rect.downcast_ref::<CFDictionary>()?;
    // SAFETY: the window server's bounds dictionary has string keys and number values.
    let rect = unsafe { rect.cast_unchecked::<CFString, CFType>() };
    let field = |name: &'static str| number_of(rect, &CFString::from_static_str(name));

    Some((
        CGPoint::new(field("X")?, field("Y")?),
        CGSize::new(field("Width")?, field("Height")?),
    ))
}

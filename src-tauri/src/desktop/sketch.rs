//! Physical pixels of the desktop. The overlay draws them on its glow, kept out of screen captures, for a moment.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(tag = "shape", rename_all = "camelCase")]
pub enum Shape {
    /// `fill` shades it too.
    Box {
        x: i32,
        y: i32,
        width: i32,
        height: i32,
        fill: bool,
    },
    Ellipse {
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    },
    /// Its head at `to`.
    #[serde(rename_all = "camelCase")]
    Arrow {
        x: i32,
        y: i32,
        to_x: i32,
        to_y: i32,
    },
    /// A step of a sequence.
    Number { x: i32, y: i32, number: u32 },
    /// Its top-left corner at the point.
    Label { x: i32, y: i32, text: String },
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Mark {
    #[serde(flatten)]
    pub shape: Shape,
    pub color: Color,
}

/// Few, each readable on light and dark screens.
#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Color {
    #[default]
    Red,
    Yellow,
    Green,
    Blue,
}

impl Shape {
    /// To know which screen the mark is on.
    pub fn anchor(&self) -> (i32, i32) {
        match self {
            Self::Box {
                x,
                y,
                width,
                height,
                ..
            }
            | Self::Ellipse {
                x,
                y,
                width,
                height,
            } => (x + width / 2, y + height / 2),
            Self::Arrow { to_x, to_y, .. } => (*to_x, *to_y),
            Self::Number { x, y, .. } | Self::Label { x, y, .. } => (*x, *y),
        }
    }

    /// `by`: the glow's corner taken off; `scale`: to its CSS pixels.
    pub fn placed(&self, by: (i32, i32), scale: f64) -> serde_json::Value {
        let at = |value: i32, origin: i32| f64::from(value - origin) / scale;
        let size = |value: i32| f64::from(value) / scale;

        match self {
            Self::Box {
                x,
                y,
                width,
                height,
                fill,
            } => {
                serde_json::json!({ "shape": "box", "x": at(*x, by.0), "y": at(*y, by.1), "width": size(*width), "height": size(*height), "fill": fill })
            }
            Self::Ellipse {
                x,
                y,
                width,
                height,
            } => {
                serde_json::json!({ "shape": "ellipse", "x": at(*x, by.0), "y": at(*y, by.1), "width": size(*width), "height": size(*height) })
            }
            Self::Arrow { x, y, to_x, to_y } => {
                serde_json::json!({ "shape": "arrow", "x": at(*x, by.0), "y": at(*y, by.1), "toX": at(*to_x, by.0), "toY": at(*to_y, by.1) })
            }
            Self::Number { x, y, number } => {
                serde_json::json!({ "shape": "number", "x": at(*x, by.0), "y": at(*y, by.1), "number": number })
            }
            Self::Label { x, y, text } => {
                serde_json::json!({ "shape": "label", "x": at(*x, by.0), "y": at(*y, by.1), "text": text })
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_mark_goes_to_the_glow_in_its_css_pixels() {
        let arrow = Shape::Arrow {
            x: 1100,
            y: 300,
            to_x: 1300,
            to_y: 500,
        };

        assert_eq!(arrow.anchor(), (1300, 500));
        assert_eq!(
            arrow.placed((1000, 200), 2.0),
            serde_json::json!({ "shape": "arrow", "x": 50.0, "y": 50.0, "toX": 150.0, "toY": 150.0 })
        );
    }
}

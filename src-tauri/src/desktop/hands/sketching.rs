//! Marks in the pixels of the last picture (or close-up) or around a numbered thing. Nothing is pressed and the
//! pointer stays where it is.

use serde::Deserialize;

use super::super::sketch::{Color, Mark, Shape};
use super::frame::ShotFrame;
use super::Hands;

/// Enough to explain a screen, not to paint over it.
const MOST_MARKS: usize = 12;
const LABEL_CHARS: usize = 80;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MarkRequest {
    shape: String,
    x: Option<f64>,
    y: Option<f64>,
    width: Option<f64>,
    height: Option<f64>,
    to_x: Option<f64>,
    to_y: Option<f64>,
    n: Option<usize>,
    number: Option<u32>,
    text: Option<String>,
    color: Option<Color>,
    fill: Option<bool>,
    zoomed: Option<bool>,
}

impl Hands {
    /// An empty list wipes what is drawn.
    pub fn mark(&mut self, requests: &[MarkRequest]) -> Result<String, String> {
        if requests.len() > MOST_MARKS {
            return Err(format!(
                "draw at most {MOST_MARKS} marks at once: a few marks explain more than many"
            ));
        }

        let marks = requests
            .iter()
            .map(|request| self.placed(request))
            .collect::<Result<Vec<_>, _>>()?;
        let drawn = marks.len();

        super::super::hooks::marks(marks);

        Ok(if drawn == 0 {
            "wiped the marks off the screen".into()
        } else {
            format!("drew {drawn} mark(s) on the user's screen (they fade in about 12 s, or at your next action on the screen)")
        })
    }

    fn placed(&self, request: &MarkRequest) -> Result<Mark, String> {
        let frame = self.frame_for(request.zoomed == Some(true))?;
        let point = |x: Option<f64>, y: Option<f64>, what: &str| -> Result<(i32, i32), String> {
            let at = x
                .zip(y)
                .ok_or_else(|| format!("a {what} needs x and y (or n, a thing's number)"))?;
            frame.check(at)?;

            Ok(frame.to_screen(at))
        };
        let thing = match request.n {
            Some(number) => Some(
                self.targets
                    .get(&number)
                    .ok_or_else(|| {
                        format!("#{number} is not in the last look; call screen_look again")
                    })?
                    .bounds(),
            ),
            None => None,
        };
        let color = request.color.unwrap_or_default();
        let shape = match request.shape.as_str() {
            "box" | "ellipse" => {
                let (x, y, width, height) = match thing {
                    Some(bounds) => (bounds.x, bounds.y, bounds.width, bounds.height),
                    None => {
                        let (left, top) = point(request.x, request.y, &request.shape)?;
                        let (right, bottom) = point(
                            request.x.zip(request.width).map(|(x, width)| x + width),
                            request.y.zip(request.height).map(|(y, height)| y + height),
                            "box's far corner (width and height)",
                        )?;

                        (left, top, (right - left).max(1), (bottom - top).max(1))
                    }
                };

                if request.shape == "box" {
                    Shape::Box {
                        x,
                        y,
                        width,
                        height,
                        fill: request.fill == Some(true),
                    }
                } else {
                    Shape::Ellipse {
                        x,
                        y,
                        width,
                        height,
                    }
                }
            }
            "arrow" => {
                let (to_x, to_y) = match thing {
                    Some(bounds) => bounds.center(),
                    None => point(request.to_x, request.to_y, "arrow's head (toX, toY)")?,
                };
                let (x, y) = point(request.x, request.y, "arrow's tail")?;

                Shape::Arrow { x, y, to_x, to_y }
            }
            "number" => {
                let (x, y) = match thing {
                    Some(bounds) => (bounds.x, bounds.y),
                    None => point(request.x, request.y, "number")?,
                };

                Shape::Number {
                    x,
                    y,
                    number: request.number.unwrap_or(1),
                }
            }
            "label" => {
                let (x, y) = match thing {
                    Some(bounds) => (bounds.x + bounds.width + 8, bounds.y),
                    None => point(request.x, request.y, "label")?,
                };
                let text: String = request
                    .text
                    .as_deref()
                    .ok_or("a label needs text")?
                    .chars()
                    .take(LABEL_CHARS)
                    .collect();

                Shape::Label { x, y, text }
            }
            other => {
                return Err(format!(
                    "unknown mark \"{other}\"; use box, ellipse, arrow, number or label"
                ))
            }
        };

        Ok(Mark { shape, color })
    }

    fn frame_for(&self, zoomed: bool) -> Result<ShotFrame, String> {
        if zoomed {
            self.zoom
                .ok_or_else(|| "take a close-up first (screen_shot with zoom)".to_string())
        } else {
            self.shot.ok_or_else(|| {
                "take a screen_shot first: its pixels are the coordinates".to_string()
            })
        }
    }
}

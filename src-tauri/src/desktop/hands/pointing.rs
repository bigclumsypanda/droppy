use enigo::{Axis, Button, Direction, Key, Keyboard, Mouse};

use super::super::reach::press;
use super::{Hands, DOUBLE_GAP};

impl Hands {
    /// Of the last close-up when `zoomed`. `scroll`: `amount` notches, + down, `sideways` across.
    #[allow(clippy::too_many_arguments)]
    pub fn pointer(
        &mut self,
        at: (f64, f64),
        action: &str,
        to: Option<(f64, f64)>,
        amount: Option<i32>,
        zoomed: bool,
        held: &[Key],
    ) -> Result<String, String> {
        let frame = if zoomed {
            self.zoom.ok_or(
                "take a close-up first (screen_shot with zoom): its pixels are the coordinates",
            )?
        } else {
            self.shot
                .ok_or("take a screen_shot first: its pixels are the coordinates")?
        };
        frame.check(at)?;

        if let Some(to) = to {
            frame.check(to)?;
        }

        let point = frame.to_screen(at);
        let under = self.under(point);

        let _ = self.bring_front();

        if action != "move" {
            // A drag lets go where it ends: that window has to take the mouse too.
            for point in [Some(point), to.map(|to| frame.to_screen(to))]
                .into_iter()
                .flatten()
            {
                self.refuse_kept_out(Some(point))?;
            }
        }

        self.note_before();
        self.acted = true;
        self.glide(point, None)?;
        self.acted_at.push(point);
        // Aimed at pixels: the next picture is clean, up close again when aimed in the close-up.
        self.clean_next = true;
        self.close_next = zoomed;

        match action {
            "move" | "hover" => {}
            "click" => self.click(Button::Left, 1, held)?,
            "double" => self.click(Button::Left, 2, held)?,
            "right" => self.click(Button::Right, 1, held)?,
            "scroll" => self
                .input()?
                .scroll(amount.unwrap_or(3), Axis::Vertical)
                .map_err(|error| error.to_string())?,
            "sideways" => self
                .input()?
                .scroll(amount.unwrap_or(3), Axis::Horizontal)
                .map_err(|error| error.to_string())?,
            "drag" => {
                let end = frame.to_screen(to.ok_or("drag needs toX and toY")?);
                super::super::hooks::pass_clicks(true);
                self.hold(held, Direction::Press)?;
                self.input()?
                    .button(Button::Left, Direction::Press)
                    .map_err(|error| error.to_string())?;
                // Held down, the hand goes straight: no arc, no overshoot.
                self.steady = true;
                let moved = self.glide(end, None);
                self.steady = false;
                moved?;
                self.acted_at.push(end);
                self.input()?
                    .button(Button::Left, Direction::Release)
                    .map_err(|error| error.to_string())?;
                self.hold(held, Direction::Release)?;
                super::super::hooks::pass_clicks(false);
            }
            other => return Err(format!("unknown pointer action \"{other}\"; use move, hover, click, double, right, scroll, sideways or drag")),
        }

        let on = under.map_or_else(
            || " (on nothing numbered)".to_string(),
            |thing| format!(" on {thing}"),
        );

        let of = if zoomed { " of the close-up" } else { "" };
        let with = if held.is_empty() {
            String::new()
        } else {
            format!(" holding {}", super::super::keys::names(held))
        };

        Ok(format!(
            "{action} at {}, {}{of}{on}{with}",
            at.0.round(),
            at.1.round()
        ))
    }

    pub(super) fn click(
        &mut self,
        button: Button,
        times: usize,
        held: &[Key],
    ) -> Result<(), String> {
        self.hold(held, Direction::Press)?;

        let mut clicked = Ok(());

        for time in 0..times {
            if time > 0 {
                std::thread::sleep(DOUBLE_GAP);
            }

            clicked = press(self.input()?, button);

            if clicked.is_err() {
                break;
            }
        }

        // Let go of the keys whatever happened: a Ctrl left down would turn the user's next keys into shortcuts.
        let released = self.hold(held, Direction::Release);

        clicked.and(released)
    }

    fn hold(&mut self, keys: &[Key], direction: Direction) -> Result<(), String> {
        let input = self.input()?;
        let order: Box<dyn Iterator<Item = &Key>> = match direction {
            Direction::Release => Box::new(keys.iter().rev()),
            _ => Box::new(keys.iter()),
        };

        for key in order {
            input
                .key(*key, direction)
                .map_err(|error| error.to_string())?;
        }

        Ok(())
    }
}

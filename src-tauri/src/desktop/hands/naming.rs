use std::time::Duration;

use super::super::Action;
use super::{Hands, NAMED_LIMIT, STEP_PAUSE_MS};

impl Hands {
    /// Read again: the first actionable thing that says exactly `name`, else one that contains it. `A > B > C` goes down
    /// a menu item by item.
    pub fn act_named(
        &mut self,
        name: &str,
        action: Action,
        text: Option<&str>,
    ) -> Result<String, String> {
        // Split only on " > ": a name that ends in ">" ("Next >") is one name.
        let steps: Vec<&str> = name
            .split(" > ")
            .map(str::trim)
            .filter(|step| !step.is_empty())
            .collect();
        let mut done = Vec::new();

        for (index, step) in steps.iter().enumerate() {
            let last = index + 1 == steps.len();
            let window = self.window.as_ref().map(|window| window.handle.to_string());

            self.look(window.as_deref(), Some(step), NAMED_LIMIT)?;
            let number = self.named(step)?.ok_or_else(|| {
                format!(
                    "nothing called \"{step}\" is on the window now; screen_look to see what is"
                )
            })?;

            done.push(self.act(
                number,
                if last { action } else { Action::Click },
                if last { text } else { None },
            )?);

            if !last {
                std::thread::sleep(Duration::from_millis(STEP_PAUSE_MS));
            }
        }

        Ok(done.join(", then "))
    }

    /// Exact actionable match, then any exact match, then actionable containing, then any containing. Several exact
    /// actionable matches are not guessed between: the answer names them, to be chosen by number.
    fn named(&self, name: &str) -> Result<Option<usize>, String> {
        let wanted = name.to_lowercase();
        let exact = |label: &String| label.to_lowercase() == wanted;
        let contains = |label: &String| label.to_lowercase().contains(&wanted);
        let same: Vec<usize> = self
            .labels
            .iter()
            .filter(|(_, label, interactive)| *interactive && exact(label))
            .map(|(number, _, _)| *number)
            .collect();

        if same.len() > 1 {
            let numbers: Vec<String> = same.iter().map(|number| format!("#{number}")).collect();

            return Err(format!(
                "several things are called \"{name}\" ({}); act on one by its number (screen_look shows where each is)",
                numbers.join(", ")
            ));
        }

        Ok(self
            .labels
            .iter()
            .find(|(_, label, interactive)| *interactive && exact(label))
            .or_else(|| self.labels.iter().find(|(_, label, _)| exact(label)))
            .or_else(|| {
                self.labels
                    .iter()
                    .find(|(_, label, interactive)| *interactive && contains(label))
            })
            .or_else(|| self.labels.iter().find(|(_, label, _)| contains(label)))
            .map(|(number, _, _)| *number))
    }

    /// The smallest numbered thing whose place holds `point`.
    pub(super) fn under(&self, point: (i32, i32)) -> Option<String> {
        let (number, _) = self
            .targets
            .iter()
            .filter(|(_, target)| {
                let place = target.bounds();

                point.0 >= place.x
                    && point.1 >= place.y
                    && point.0 < place.x + place.width
                    && point.1 < place.y + place.height
            })
            .min_by_key(|(_, target)| {
                let place = target.bounds();

                i64::from(place.width) * i64::from(place.height)
            })?;
        let label = self
            .labels
            .iter()
            .find(|(known, _, _)| known == number)
            .map_or(String::new(), |(_, label, _)| format!(" \"{label}\""));

        Some(format!("#{number}{label}"))
    }
}

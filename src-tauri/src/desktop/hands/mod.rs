use std::time::Duration;

use enigo::{Coordinate, Direction, Enigo, Key, Keyboard, Mouse, Settings};

use std::collections::HashMap;

use super::look_text::{self, LookText, Numbering};
use super::motion::{self, Wobble};
use super::reach::{capture, opened_over, pick, screen_clutter};

mod fields;
mod frame;
mod naming;
mod opening;
mod pointing;
mod rights;
pub mod sketching;
mod views;
mod windowing;
use super::settle::{self, Frame};
use super::typing::{self, Via};
use super::{keys, Acted, Action, Bounds, Look, Platform, Shot, Target, WindowInfo};
use frame::ShotFrame;
pub use windowing::WindowAsk;

const NAMED_LIMIT: usize = 300;
/// A menu takes this long to open before its next item is looked for.
const STEP_PAUSE_MS: u64 = 380;
/// Fewer numbered controls than this: the window draws its own, so it is read off its picture too.
const FEW_CONTROLS: usize = 6;
/// macOS keeps the menu bar off the window.
pub const MENU_BAR_ITEM: &str = "menu bar item";
/// The pointer rests this long where it arrived before anything is pressed: a program (a game drawing at 60 frames a
/// second) sees it hover first, as it would a hand's, instead of a press that lands before it noticed the pointer.
const HOVER_PAUSE: Duration = Duration::from_millis(40);
const DOUBLE_GAP: Duration = Duration::from_millis(60);
/// Screen pixels.
const RING_RADIUS: i32 = 14;

pub struct Hands {
    platform: Box<dyn Platform>,
    input: Option<Enigo>,
    window: Option<WindowInfo>,
    targets: HashMap<usize, Target>,
    labels: Vec<(usize, String, bool)>,
    numbering: Numbering,
    shot: Option<ShotFrame>,
    /// Kept until the next close-up or the next asked-for picture.
    zoom: Option<ShotFrame>,
    /// The next picture after an action is clean whatever `numbers` says: the pointer aimed at pixels the numbers would
    /// hide.
    clean_next: bool,
    close_next: bool,
    moving: bool,
    /// The window's print just before the last action: `settle` waits for it to change.
    before: Option<Vec<u8>>,
    /// A window of the same program that came in front after the last action (a new document, a dialog) is the one the
    /// next actions go to.
    windows_before: Option<Vec<i64>>,
    /// Each is ringed (numbered when there are several) on the next picture.
    acted_at: Vec<(i32, i32)>,
    numbers: bool,
    /// A button is held (a drag): the pointer goes straight.
    steady: bool,
    held: Vec<Key>,
    programs: Option<(std::time::Instant, Vec<super::programs::Program>)>,
    acted: bool,
}

impl Hands {
    pub fn new(platform: Box<dyn Platform>) -> Self {
        Hands {
            platform,
            input: Enigo::new(&Settings::default()).ok(),
            window: None,
            targets: HashMap::new(),
            labels: Vec::new(),
            numbering: Numbering::default(),
            shot: None,
            zoom: None,
            clean_next: false,
            close_next: false,
            moving: false,
            before: None,
            windows_before: None,
            acted_at: Vec::new(),
            numbers: true,
            steady: false,
            held: Vec::new(),
            programs: None,
            acted: false,
        }
    }

    /// Once after they acted (`hooks::target`).
    pub fn acted_in(&mut self) -> Option<Option<u32>> {
        if !std::mem::take(&mut self.acted) {
            return None;
        }

        Some(
            self.window
                .as_ref()
                .and_then(|window| self.platform.process_of(window.handle)),
        )
    }

    pub fn windows(&mut self) -> Result<Vec<WindowInfo>, String> {
        self.platform.windows()
    }

    pub fn look(
        &mut self,
        which: Option<&str>,
        find: Option<&str>,
        limit: usize,
    ) -> Result<(Look, Vec<WindowInfo>), String> {
        self.look_with(which, find, limit, None)
    }

    fn look_with(
        &mut self,
        which: Option<&str>,
        find: Option<&str>,
        limit: usize,
        frame: Option<&Frame>,
    ) -> Result<(Look, Vec<WindowInfo>), String> {
        let windows = self.platform.windows()?;
        let window = pick(&windows, which)?;
        let controls = if window.minimized {
            Vec::new()
        } else {
            self.controls_of(&window)?
        };
        // macOS keeps the program's menu bar off the window; it says nothing of what the window shows.
        let numbered = controls
            .iter()
            .filter(|control| {
                control.kind == super::ControlKind::Interactive && control.role != MENU_BAR_ITEM
            })
            .count();
        let words = if numbered < FEW_CONTROLS && !window.minimized {
            match frame {
                Some((picture, origin)) => self
                    .platform
                    .read_text(picture, *origin)
                    .unwrap_or_default(),
                None => self.read_words(&window).unwrap_or_default(),
            }
        } else {
            Vec::new()
        };
        self.numbering.for_window(window.handle);
        let LookText {
            text,
            targets,
            labels,
            more,
        } = look_text::compose(&window, &controls, &words, find, limit, &mut self.numbering);
        let text = match self.notes(&window) {
            Some(notes) => match text.split_once('\n') {
                Some((head, rest)) => format!("{head}\n{notes}\n{rest}"),
                None => format!("{text}\n{notes}"),
            },
            None => text,
        };

        let matched = targets.len();
        // A look narrowed by `find` narrows only its text: numbers are made for the whole fresh read, so a number from the
        // whole look stays good and points into these controls, not ones read before.
        self.targets = match find {
            Some(_) => {
                let every = controls.len() + words.len();
                look_text::compose(&window, &controls, &words, None, every, &mut self.numbering)
                    .targets
            }
            None => targets,
        };

        self.labels = labels;
        self.window = Some(window.clone());

        Ok((
            Look {
                window,
                text,
                numbered: self.targets.len(),
                matched,
                more,
            },
            windows,
        ))
    }

    pub fn focus(&mut self, which: &str) -> Result<WindowInfo, String> {
        let windows = self.platform.windows()?;
        let window = pick(&windows, Some(which))?;

        self.platform.focus(window.handle)?;
        self.window = Some(window.clone());

        Ok(window)
    }

    pub fn act(
        &mut self,
        number: usize,
        action: Action,
        text: Option<&str>,
    ) -> Result<String, String> {
        let target = *self
            .targets
            .get(&number)
            .ok_or_else(|| format!("#{number} is not in the last look; call screen_look again"))?;

        // A click brings its window forward by itself: failing to bring it first is no reason to stop.
        let _ = self.bring_front();
        self.note_before();

        if action == Action::Point {
            super::hooks::highlight(target.bounds());
            self.glide(target.bounds().center(), Some(target.bounds()))?;

            return Ok("pointed at it on the screen".into());
        }

        self.acted = true;

        self.refuse_kept_out(Some(target.bounds().center()))?;
        // A click with keys held (Ctrl to pick one more of a list) is the mouse's: a control's own action holds none.
        let held_click = !self.held.is_empty()
            && matches!(action, Action::Click | Action::Double | Action::Right);
        let acted = match target {
            Target::Control { bounds, .. } if held_click => Acted::ClickAt(bounds.center()),
            Target::Control { index, .. } => self.platform.act(index, action, text)?,
            Target::Words { bounds } => Acted::ClickAt(bounds.center()),
        };

        match acted {
            Acted::Done(done) => Ok(done),
            Acted::ClickAt(point) => {
                let drawn = matches!(target, Target::Words { .. }).then(|| target.bounds());

                self.press_at(point, Some(target.bounds()), action, text, drawn)
            }
        }
    }

    pub fn holding<T>(
        &mut self,
        held: Vec<Key>,
        work: impl FnOnce(&mut Self) -> Result<T, String>,
    ) -> Result<T, String> {
        self.held = held;
        let done = work(self);
        self.held.clear();

        done
    }

    pub fn keys(
        &mut self,
        keys: Option<&str>,
        text: Option<&str>,
        via: Via,
        layout: Option<&str>,
    ) -> Result<String, String> {
        self.front_for_keys()?;
        self.note_before();
        self.acted = true;
        let mut done: Vec<String> = Vec::new();

        if let Some(wanted) = layout.map(str::trim).filter(|wanted| !wanted.is_empty()) {
            let handle = self
                .window
                .as_ref()
                .map(|window| window.handle)
                .or_else(|| {
                    self.platform
                        .windows()
                        .ok()?
                        .first()
                        .map(|window| window.handle)
                })
                .ok_or("no window to switch the keyboard layout of")?;

            done.push(format!(
                "keyboard switched to {}",
                self.platform.set_keyboard(handle, wanted)?
            ));
        }

        let keys = keys.map(str::trim).filter(|keys| !keys.is_empty());
        let chords = keys.map(keys::parse).transpose()?.unwrap_or_default();

        for chord in &chords {
            if let Some(mark) = chord.typed {
                self.type_text(&mark.to_string(), Via::Keys)?;
                std::thread::sleep(Duration::from_millis(40));
                continue;
            }

            let input = self.input()?;

            for key in &chord.held {
                input
                    .key(*key, Direction::Press)
                    .map_err(|error| error.to_string())?;
            }

            if chord.key == enigo::Key::Escape {
                super::hooks::own_escape();
            }

            input
                .key(chord.key, Direction::Click)
                .map_err(|error| error.to_string())?;

            for key in chord.held.iter().rev() {
                input
                    .key(*key, Direction::Release)
                    .map_err(|error| error.to_string())?;
            }

            std::thread::sleep(Duration::from_millis(40));
        }

        done.extend(keys.map(|keys| format!("pressed {keys}")));

        if let Some(text) = text.filter(|text| !text.is_empty()) {
            done.push(self.type_text(text, via)?.describe());
        }

        Ok(format!("{}{}", done.join(", "), self.received_by()))
    }

    fn type_text(&mut self, text: &str, via: Via) -> Result<typing::Typed, String> {
        if self.input.is_none() {
            self.input()?;
        }

        let input = self.input.as_mut().expect("made above");

        typing::type_text(self.platform.as_mut(), input, text, via)
    }

    /// The window in front once the keys went, so a wrong one shows at once.
    fn received_by(&mut self) -> String {
        self.platform
            .windows()
            .ok()
            .and_then(|windows| windows.into_iter().next())
            .map(|window| format!(" (into \"{}\", {})", window.title, window.app))
            .unwrap_or_default()
    }

    pub fn shot(
        &mut self,
        which: Option<&str>,
        numbered: bool,
        max_side: u32,
    ) -> Result<Shot, String> {
        let window = self.chosen(which)?;
        let window = self.in_front(&window)?;

        if numbered
            && self
                .window
                .as_ref()
                .is_none_or(|known| known.handle != window.handle)
        {
            let handle = window.handle.to_string();
            self.look(Some(&handle), None, NAMED_LIMIT)?;
        }

        let frame = capture(&window.bounds)?;

        self.numbers = numbered;
        self.zoom = None;
        self.picture(window, frame, numbered, max_side, &[])
    }

    /// Waits up to `max` for the window to settle, then reads and pictures it off the same frame. A minimized window has
    /// no picture.
    pub fn after(
        &mut self,
        which: Option<&str>,
        max: Duration,
        limit: usize,
        max_side: u32,
    ) -> Result<(Look, Vec<WindowInfo>, Option<Shot>), String> {
        let windows = self.platform.windows()?;
        let front = pick(&windows, None)?;
        let window = match which.and_then(|which| pick(&windows, Some(which)).ok()) {
            Some(window) => opened_over(window, front, self.windows_before.take().as_deref()),
            None => front,
        };
        let before = self.before.take();
        let frame = if window.minimized {
            None
        } else {
            let (frame, moving) = settle::wait(before, max, || capture(&window.bounds))?;

            self.moving = moving;
            Some(frame)
        };
        let handle = window.handle.to_string();
        let (look, windows, frame) =
            match self.look_with(Some(&handle), None, limit, frame.as_ref()) {
                Ok((look, windows)) => (look, windows, frame),
                // The action closed the window: the one in front now is pictured afresh. Any other failure is the agent's to hear.
                Err(error) => {
                    let gone = self
                        .platform
                        .windows()
                        .is_ok_and(|now| now.iter().all(|other| other.handle != window.handle));

                    if !gone {
                        return Err(error);
                    }

                    let (look, windows) = self.look_with(None, None, limit, None)?;
                    let frame = if look.window.minimized {
                        None
                    } else {
                        capture(&look.window.bounds).ok()
                    };

                    (look, windows, frame)
                }
            };
        // A menu may stick out of its window: Droppy stands clear of it and of the busy screen.
        let popups = self.platform.popups(look.window.handle);

        super::hooks::settled(popups, screen_clutter(&look.window.bounds));
        let rings = std::mem::take(&mut self.acted_at);
        let numbered = self.numbers && !std::mem::take(&mut self.clean_next);

        if std::mem::take(&mut self.close_next) && frame.is_some() {
            if let Some(close) = self.close_again(&rings)? {
                return Ok((look, windows, Some(close)));
            }
        }

        let shot = match frame {
            Some(frame) => {
                Some(self.picture(look.window.clone(), frame, numbered, max_side, &rings)?)
            }
            None => None,
        };

        Ok((look, windows, shot))
    }

    pub fn glance(&mut self, max_side: u32) -> Result<super::glance::Glance, String> {
        let pointer = self
            .input()?
            .location()
            .map_err(|error| error.to_string())?;
        let front = self
            .platform
            .windows()
            .ok()
            .and_then(|windows| pick(&windows, None).ok())
            .map(|window| window.title);

        super::glance::take(pointer, front, max_side)
    }

    fn read_words(&mut self, window: &WindowInfo) -> Result<Vec<super::Word>, String> {
        let window = self.in_front(window)?;
        let (picture, origin) = capture(&window.bounds)?;

        self.platform.read_text(&picture, origin)
    }

    /// A minimized window comes back where it was.
    fn in_front(&mut self, window: &WindowInfo) -> Result<WindowInfo, String> {
        // Droppy's own windows are not in the system's list, but can hold the keys.
        let in_front = self.platform.in_front(window.handle).unwrap_or(true);

        if let Some(front) = self
            .platform
            .windows()?
            .into_iter()
            .next()
            .filter(|front| in_front && front.handle == window.handle && !front.minimized)
        {
            return Ok(front);
        }

        // A window that would not come forward is pictured anyway: the picture shows what is in front of it.
        let _ = self.platform.focus(window.handle);
        std::thread::sleep(Duration::from_millis(160));

        Ok(self
            .platform
            .windows()?
            .into_iter()
            .find(|other| other.handle == window.handle)
            .unwrap_or_else(|| window.clone()))
    }

    fn glide(&mut self, point: (i32, i32), area: Option<Bounds>) -> Result<(), String> {
        let input = self.input()?;
        let from = input.location().unwrap_or(point);
        // Told before the pointer gets there, so Droppy sets off for a free place in time.
        super::hooks::heading(
            from,
            area.unwrap_or(Bounds {
                x: point.0 - 8,
                y: point.1 - 8,
                width: 16,
                height: 16,
            }),
        );
        // Within an open menu the way goes straight, round a corner: crossing another title of the menu bar, or another
        // item with a submenu, opens that menu instead.
        let popups = match self.window.as_ref() {
            Some(window) => self.platform.popups(window.handle),
            None => Vec::new(),
        };
        let legs = match motion::menu_corner(from, point, &popups) {
            Some(corner) => vec![(from, corner, true), (corner, point, true)],
            None => vec![(from, point, self.steady)],
        };

        for (start, end, steady) in legs {
            let path = motion::path(start, end, steady, &mut Wobble::from_clock(start, end));
            let started = std::time::Instant::now();

            for ((x, y), at) in path {
                if let Some(wait) = at.checked_sub(started.elapsed()) {
                    std::thread::sleep(wait);
                }

                // The system's own way where it has one: every screen of the desktop, whatever its place and scale.
                match self.platform.move_pointer((x, y)) {
                    Some(moved) => moved?,
                    None => self
                        .input()?
                        .move_mouse(x, y, Coordinate::Abs)
                        .map_err(|error| error.to_string())?,
                }

                super::hooks::pointer_at((x, y));
            }
        }

        std::thread::sleep(HOVER_PAUSE);

        Ok(())
    }

    fn note_before(&mut self) {
        // An action changes what the marks were drawn over: they go.
        super::hooks::marks(Vec::new());
        self.close_next = false;
        self.moving = false;

        self.before = self
            .window
            .as_ref()
            .and_then(|window| capture(&window.bounds).ok())
            .map(|(picture, _)| settle::print(&picture));
        self.windows_before = self
            .platform
            .windows()
            .ok()
            .map(|windows| windows.iter().map(|window| window.handle).collect());
    }

    fn bring_front(&mut self) -> Result<(), String> {
        let Some(handle) = self.window.as_ref().map(|window| window.handle) else {
            return Ok(());
        };
        // Droppy's own windows are not in the system's list, but can hold the keys.
        let in_front = self.platform.in_front(handle).unwrap_or(true)
            && self
                .platform
                .windows()
                .ok()
                .and_then(|windows| windows.first().map(|front| front.handle))
                == Some(handle);

        if !in_front {
            self.platform.focus(handle)?;
            std::thread::sleep(Duration::from_millis(120));
        }

        Ok(())
    }

    fn input(&mut self) -> Result<&mut Enigo, String> {
        if self.input.is_none() {
            self.input =
                Some(Enigo::new(&Settings::default()).map_err(|error| {
                    format!("the mouse and keyboard cannot be driven: {error}")
                })?);
        }

        Ok(self.input.as_mut().expect("made above"))
    }
}

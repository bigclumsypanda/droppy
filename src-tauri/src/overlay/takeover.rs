//! Only the program the agent last acted in (a click, keys, a window moved, a program started) counts, not one it
//! only looked at or marked, so the user can look at what Droppy shows. Input while the agent's hands work (and a
//! moment after) is theirs; a single jump of the pointer (a program putting it somewhere) is not a hand.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use enigo::{Enigo, Mouse, Settings};
use tauri::{AppHandle, Emitter, Manager};

use super::{Overlay, MAIN};
use crate::system::input::{self, UserInput};

const EVERY: Duration = Duration::from_millis(50);
/// The agent's hands worked this recently: what moved or was pressed is theirs.
const AGENT_QUIET: Duration = Duration::from_millis(250);
/// How far from where it rests the pointer has to go (the desktop's units) to count as moved.
const MOVED: i32 = 12;
/// Looks in a row the pointer has to be moving in: a hand moves on, a program's jump does not.
const MOVES: u32 = 2;
/// How much later than anything the watch already explained an input has to be to be a new one (the system's clock
/// for input ticks in about 16 ms).
const INPUT_SLACK: Duration = Duration::from_millis(40);

static WATCHING: AtomicBool = AtomicBool::new(false);
static AGENT: Mutex<Agent> = Mutex::new(Agent {
    busy: false,
    last: None,
    target: None,
});

struct Agent {
    busy: bool,
    last: Option<Instant>,
    target: Option<u32>,
}

pub fn agent_moved() {
    if let Ok(mut agent) = AGENT.lock() {
        agent.last = Some(Instant::now());
    }
}

pub fn agent_busy(on: bool) {
    if let Ok(mut agent) = AGENT.lock() {
        agent.busy = on;
        agent.last = Some(Instant::now());
    }
}

/// None when its window went.
pub fn agent_target(process: Option<u32>) {
    if let Ok(mut agent) = AGENT.lock() {
        agent.target = process;
    }
}

/// Once, however often the session begins; a new session protects no program until the agent acts in one.
pub fn watch(app: &AppHandle) {
    if WATCHING.swap(true, Ordering::AcqRel) {
        return;
    }

    agent_target(None);

    let app = app.clone();
    let spawned = std::thread::Builder::new()
        .name("droppy-takeover".into())
        .spawn(move || {
            if let Ok(pointer) = Enigo::new(&Settings::default()) {
                if follow(&app, &pointer, input::current().as_ref()) {
                    // Told apart from Esc: the user is told they took over, and so is the agent's next turn.
                    let _ = app.emit_to(MAIN, "overlay:request", "takeover");
                }
            }

            agent_target(None);
            WATCHING.store(false, Ordering::Release);
        });

    if spawned.is_err() {
        WATCHING.store(false, Ordering::Release);
    }
}

/// False when the session ends, true when the user stepped into the agent's program.
fn follow(app: &AppHandle, pointer: &Enigo, input: &dyn UserInput) -> bool {
    let mut hand = Hand::default();
    // Input before the watch began, or already explained (the agent's, a move of the pointer), is not new.
    let mut explained = Instant::now();

    while app.state::<Overlay>().controlling() {
        std::thread::sleep(EVERY);

        let Ok(at) = pointer.location() else {
            continue;
        };
        let (agent, target) = AGENT.lock().map_or((true, None), |agent| {
            let recent = agent.last.is_some_and(|last| last.elapsed() < AGENT_QUIET);

            (agent.busy || recent, agent.target)
        });
        let looked = Instant::now();
        let moved = hand.took(at, agent);

        if agent || hand.moving() {
            explained = looked;
        }

        let Some(target) = target else {
            continue;
        };

        if moved && input.process_at(at) == Some(target) {
            return true;
        }

        // Keys, buttons or the wheel while the agent's program is in front: input newer than anything explained.
        let pressed = input
            .idle()
            .and_then(|idle| looked.checked_sub(idle))
            .is_some_and(|input_at| input_at > explained + INPUT_SLACK);

        if pressed && !agent && input.front_process() == Some(target) {
            return true;
        }

        if pressed {
            explained = looked;
        }
    }

    false
}

#[derive(Default)]
struct Hand {
    rest: Option<(i32, i32)>,
    last: Option<(i32, i32)>,
    moves: u32,
    stirred: bool,
}

impl Hand {
    /// `agent`: the agent's hand worked a moment ago.
    fn took(&mut self, now: (i32, i32), agent: bool) -> bool {
        self.stirred = self.last.is_some_and(|last| last != now);

        if agent || self.rest.is_none() {
            self.rest = Some(now);
            self.last = Some(now);
            self.moves = 0;

            return false;
        }

        let away = self
            .rest
            .is_some_and(|rest| (now.0 - rest.0).abs().max((now.1 - rest.1).abs()) > MOVED);
        self.last = Some(now);
        self.moves = if away && self.stirred {
            self.moves + 1
        } else {
            0
        };

        // Still, near or far: where it rests now (a program's jump settled where it put it).
        if !away || !self.stirred {
            self.rest = Some(now);
        }

        self.moves >= MOVES
    }

    /// Its move is input the system counted.
    fn moving(&self) -> bool {
        self.stirred
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_hand_moving_the_pointer_on_takes_it_and_a_single_jump_does_not() {
        let mut hand = Hand::default();

        assert!(!hand.took((100, 100), false));
        // A program puts the pointer elsewhere once, and it stays there.
        assert!(!hand.took((900, 500), false));
        assert!(!hand.took((900, 500), false));
        assert!(!hand.took((900, 500), false));

        // The agent's hand moves it: its own, wherever it goes.
        assert!(!hand.took((300, 300), true));
        assert!(!hand.took((320, 300), false));
        // The user's hand: moving on, away from where it rests.
        assert!(hand.took((360, 310), false));
    }

    #[test]
    fn a_tremble_is_not_a_hand() {
        let mut hand = Hand::default();

        assert!(!hand.took((100, 100), false));
        assert!(!hand.took((103, 101), false));
        assert!(!hand.took((99, 98), false));
        assert!(!hand.took((105, 104), false));
        assert!(hand.moving());
        assert!(!hand.took((105, 104), false));
        assert!(!hand.moving());
    }
}

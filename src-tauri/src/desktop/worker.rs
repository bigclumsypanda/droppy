//! One thread drives the desktop: UI Automation's elements are COM objects that stay with the thread that made them,
//! and a numbered control must still be there when the agent acts on it.

use std::sync::mpsc::{self, Sender};
use std::sync::Mutex;
use std::time::Duration;

use super::hands::Hands;
use super::Platform;

type Job = Box<dyn FnOnce(&mut Hands) + Send>;

/// A program that stopped answering.
const ANSWER_TIMEOUT: Duration = Duration::from_secs(25);

#[derive(Default)]
pub struct Desktop {
    jobs: Mutex<Option<Sender<Job>>>,
}

impl Desktop {
    pub async fn run<T: Send + 'static>(
        &self,
        work: impl FnOnce(&mut Hands) -> Result<T, String> + Send + 'static,
    ) -> Result<T, String> {
        let (answer, answered) = tokio::sync::oneshot::channel();
        let job: Job = Box::new(move |hands| {
            let _ = answer.send(work(hands));
        });

        self.sender()?
            .send(job)
            .map_err(|_| "the desktop worker stopped".to_string())?;

        tokio::time::timeout(ANSWER_TIMEOUT, answered)
            .await
            .map_err(|_| {
                "the desktop did not answer in time; a program may have stopped responding"
                    .to_string()
            })?
            .map_err(|_| "the desktop worker stopped".to_string())?
    }

    fn sender(&self) -> Result<Sender<Job>, String> {
        let mut jobs = self
            .jobs
            .lock()
            .map_err(|_| "the desktop worker failed".to_string())?;

        if let Some(sender) = jobs.as_ref() {
            return Ok(sender.clone());
        }

        let (sender, receiver) = mpsc::channel::<Job>();

        std::thread::Builder::new()
            .name("droppy-desktop".into())
            .spawn(move || {
                let mut hands = Hands::new(platform());

                while let Ok(job) = receiver.recv() {
                    // Input while the hands work is theirs; a job that acted names the program it acted in.
                    super::hooks::busy(true);
                    job(&mut hands);

                    if let Some(process) = hands.acted_in() {
                        super::hooks::target(process);
                    }

                    super::hooks::busy(false);
                }
            })
            .map_err(|error| error.to_string())?;

        *jobs = Some(sender.clone());

        Ok(sender)
    }
}

fn platform() -> Box<dyn Platform> {
    #[cfg(windows)]
    return Box::new(super::windows::WindowsPlatform::new());

    #[cfg(target_os = "macos")]
    return Box::new(super::macos::MacPlatform::new());

    #[cfg(not(any(windows, target_os = "macos")))]
    return Box::new(super::unsupported::Unsupported);
}

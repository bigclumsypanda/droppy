"""Droppy's OmniVoice engine: one cloned voice that speaks with feeling.

OmniVoice (k2-fsa) clones a voice from a short recording. A voice here is a
pack (`voices/<name>/voice.json`): the voice recorded once in each mood
(happy, angry, scared…), so a sentence said with a feeling is cloned from the
recording of that mood and keeps the voice while its delivery changes.

The app starts it with the model's folder as the only argument and talks to it
the way it talks to its other engines (`src-tauri/src/speech/engine_process.rs`):

* stdin - one JSON message per line: `{"kind":"speak","text":…,"speaker":…,
  "language":…,"emotion":…,"speed":…}`, `{"kind":"prepare","speaker":…}` (the
  voice the user chose: its moods are made before its first line, with no
  answer) or `{"kind":"cancel"}`. Closing stdin ends the process, so it never
  outlives the app and keeps the video memory.
* stdout - frames of one kind byte, a little-endian `u32` length and that many
  bytes: `PROGRESS` while the model loads (JSON: how far, 0..1, and the step),
  `READY` once it is loaded, then for every sentence a `CHUNK` (a `u32` sample
  rate and `f32` samples) closed by `END`, or `FAILED` with the reason as text.
* stderr - anything worth a line in the app's log.

A sentence is made at once (well under a second); a `cancel` that comes while
it is made drops it.
"""

from __future__ import annotations

import json
import os
import queue
import struct
import sys
import threading
from pathlib import Path

FRAME_READY = 0
FRAME_CHUNK = 1
FRAME_END = 2
FRAME_FAILED = 3
FRAME_PROGRESS = 4

# Frames go to the real stdout; anything a library prints goes to stderr instead.
OUT = os.fdopen(os.dup(1), "wb", buffering=0)
os.dup2(2, 1)
sys.stdout = sys.stderr


def progress(share: float, step: str) -> None:
    """How far the model's loading came, for the app to show."""
    payload = json.dumps({"share": share, "step": step}).encode("utf-8")
    OUT.write(bytes([FRAME_PROGRESS]) + struct.pack("<I", len(payload)) + payload)


# Torch alone takes seconds to import: the app hears the engine started.
progress(0.02, "starting")

import warnings  # noqa: E402

# pydub (a dependency the engine never calls) warns about its own regexes and a missing ffmpeg on every start.
warnings.filterwarnings("ignore", category=SyntaxWarning)
warnings.filterwarnings("ignore", message="Couldn't find ffmpeg")

import numpy as np  # noqa: E402
import torch  # noqa: E402
from omnivoice import OmniVoice  # noqa: E402

progress(0.3, "weights")

# The GPU PyTorch can use; half precision is not to be trusted on Metal (MPS).
if torch.cuda.is_available():
    DEVICE, DTYPE = "cuda:0", torch.float16
elif torch.backends.mps.is_available():
    DEVICE, DTYPE = "mps", torch.float32
else:
    DEVICE, DTYPE = "cpu", torch.float32


def free_cache() -> None:
    """Gives the allocator's unused reserve back to the GPU."""
    if DEVICE.startswith("cuda"):
        torch.cuda.empty_cache()
    elif DEVICE == "mps":
        torch.mps.empty_cache()

VOICES = Path(__file__).resolve().parent / "voices"

MOODS = {
    "neutral": "neutral",
    "curious": "neutral",
    "thoughtful": "neutral",
    "happy": "happy",
    "playful": "happy",
    "excited": "excited",
    "surprised": "excited",
    "sorry": "sad",
    "sad": "sad",
    "angry": "angry",
    "annoyed": "angry",
    "furious": "furious",
    "scared": "scared",
    "whisper": "whisper",
    "disgusted": "disgusted",
    "sick": "disgusted",
    "bored": "tired",
    "tired": "tired",
    "confused": "neutral",
    "embarrassed": "sad",
    "proud": "happy",
    "nauseous": "disgusted",
    "sly": "happy",
    "mocking": "happy",
    "crying": "sad",
    "worried": "scared",
    "loving": "happy",
    "laughing": "excited",
    "sleepy": "tired",
    "determined": "neutral",
    "relieved": "happy",
}

# Measured with SRMR on three voices: the defaults (guidance 2, denoise token on) come out audibly wetter than their
# reference; guidance 3 without the denoise token takes back about half (Aidar 3.05 -> 3.55, reference 4.36) and
# scores the same on DNSMOS. The packs are clean studio recordings: nothing for the denoise token to remove.
GENERATION = {"guidance_scale": 3.0, "denoise": False}

# Quieter than this is the silence before a sentence's first sound; a breath of it is kept.
SILENCE_LEVEL = 0.012
KEPT_LEAD_SECONDS = 0.03

# The model sometimes ends a sentence with a stray sound a few hundredths of a second long, apart from the last word.
# A voiced last sound (crossing zero less often than STRAY_VOICED_CROSSINGS) shorter than STRAY_SECONDS after a pause
# of STRAY_GAP_SECONDS or more is cut; the release of a final t, k or p is noise and crosses zero far more often.
# Pauses under JOINED_SECONDS do not part a word; the end fades out so the cut never clicks.
TAIL_WINDOW_SECONDS = 0.01
JOINED_SECONDS = 0.03
STRAY_SECONDS = 0.09
STRAY_GAP_SECONDS = 0.06
STRAY_VOICED_CROSSINGS = 0.12
KEPT_TAIL_SECONDS = 0.06
FADE_SECONDS = 0.015


def frame(kind: int, payload: bytes = b"") -> None:
    OUT.write(bytes([kind]) + struct.pack("<I", len(payload)) + payload)


def fail(reason: str) -> None:
    print(f"omni voice: {reason}", file=sys.stderr, flush=True)
    frame(FRAME_FAILED, reason.encode("utf-8"))


class Voices:
    """The packs, and each mood's clone prompt, made the first time it is needed.

    A pack's own recordings (`voices/<name>/voice.json`) are its home language;
    a folder per other language (`voices/<name>/<language>/voice.json`) holds the same
    voice recorded in that language. A line is cloned from the recordings of its
    language when the pack has them: cloned across languages, a voice carries
    its accent into the words.
    """

    def __init__(self, model: OmniVoice) -> None:
        self.model = model
        self.prompts: dict[tuple[str, str, str], object] = {}

    @staticmethod
    def folder(speaker: str, language: str | None) -> tuple[Path, str]:
        """The recordings a line in `language` is cloned from, and the key they are kept under."""
        if language and (VOICES / speaker / language / "voice.json").is_file():
            return VOICES / speaker / language, language

        return VOICES / speaker, ""

    def prompt(self, speaker: str, emotion: str | None, language: str | None = None):
        """The prompt of the line's mood in its language. A pack's first line in a language makes the prompts of all its moods at once, so the lines after it never wait for one."""
        folder, key = Voices.folder(speaker, language)
        moods = json.loads((folder / "voice.json").read_text(encoding="utf-8"))["moods"]

        if (speaker, key, "neutral") not in self.prompts:
            for name, recording in moods.items():
                self.prompts[(speaker, key, name)] = self.model.create_voice_clone_prompt(str(folder / recording["file"]), ref_text=recording["text"])

            # Recordings of different lengths leave the allocator holding several gigabytes it no longer uses
            # (measured: every pack in two languages took the reserve from 2 to 11 GB, with 2 GB in use).
            free_cache()

        mood = MOODS.get(emotion or "neutral", "neutral")

        return self.prompts[(speaker, key, mood if mood in moods else "neutral")]


def without_lead(samples: np.ndarray, rate: int) -> np.ndarray:
    """The sentence from its first sound (but for a breath), so its words are timed from where the audio starts."""
    loud = np.flatnonzero(np.abs(samples) > SILENCE_LEVEL)

    if len(loud) == 0:
        return samples[:0]

    return samples[max(0, loud[0] - int(KEPT_LEAD_SECONDS * rate)):]


def sounds(samples: np.ndarray, rate: int) -> list[tuple[int, int]]:
    """Where the sentence sounds, as (start, end) sample spans; pauses shorter than JOINED_SECONDS do not part one."""
    window = max(1, int(TAIL_WINDOW_SECONDS * rate))
    count = len(samples) // window

    if count == 0:
        return []

    level = np.sqrt(np.mean(np.square(samples[: count * window].reshape(count, window)), axis=1))
    joined = max(1, round(JOINED_SECONDS / TAIL_WINDOW_SECONDS))
    spans: list[tuple[int, int]] = []

    for index in np.flatnonzero(level > SILENCE_LEVEL):
        if spans and index - spans[-1][1] <= joined:
            spans[-1] = (spans[-1][0], int(index) + 1)
        else:
            spans.append((int(index), int(index) + 1))

    return [(start * window, end * window) for start, end in spans]


def crossings(samples: np.ndarray) -> float:
    """How often the sound crosses zero, per sample: low for a voice, high for the noise of a consonant."""
    if len(samples) < 2:
        return 0.0

    return float(np.mean(np.signbit(samples[1:]) != np.signbit(samples[:-1])))


def without_tail(samples: np.ndarray, rate: int) -> np.ndarray:
    """The sentence up to its last word, a breath after it kept and faded out: a stray sound after it is cut."""
    spans = sounds(samples, rate)

    if not spans:
        return samples

    end = spans[-1][1]

    if len(spans) >= 2:
        (_, before), (start, last) = spans[-2], spans[-1]

        if last - start < STRAY_SECONDS * rate and start - before >= STRAY_GAP_SECONDS * rate and crossings(samples[start:last]) < STRAY_VOICED_CROSSINGS:
            end = before

    kept = samples[: min(len(samples), end + int(KEPT_TAIL_SECONDS * rate))].copy()
    fade = min(len(kept), int(FADE_SECONDS * rate))

    if fade > 0:
        kept[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=kept.dtype)

    return kept


def listen(messages: "queue.Queue[dict | None]") -> None:
    """Reads the app's messages on a thread of their own, so a cancel is seen while a sentence is made."""
    for line in sys.stdin.buffer:
        try:
            messages.put(json.loads(line))
        except json.JSONDecodeError as error:
            print(f"omni voice: unreadable message ({error})", file=sys.stderr, flush=True)

    messages.put(None)


def main() -> None:
    if len(sys.argv) < 2:
        fail("the voice engine needs the model's folder")
        sys.exit(2)

    try:
        model = OmniVoice.from_pretrained(sys.argv[1], device_map=DEVICE, dtype=DTYPE)
        voices = Voices(model)
        progress(0.75, "warming")

        # The first sentence compiles the model's kernels; say one before the app waits on it. Only the voice the app
        # names (`prepare`) has its moods made: every pack in two languages took seconds and gigabytes for one voice.
        first = next(pack.name for pack in sorted(VOICES.iterdir()) if (pack / "voice.json").is_file())
        model.generate(text="Ready.", language="en", voice_clone_prompt=voices.prompt(first, None), **GENERATION)
        free_cache()
    except Exception as error:  # noqa: BLE001 - whatever stops the load is the answer
        fail(f"cannot load the voice model: {error}")
        sys.exit(1)

    frame(FRAME_READY)
    messages: "queue.Queue[dict | None]" = queue.Queue()
    threading.Thread(target=listen, args=(messages,), daemon=True).start()

    while (message := messages.get()) is not None:
        if message.get("kind") == "prepare":
            # The chosen voice in its own language and in English, so its first line does not wait for them.
            try:
                for language in (None, "en"):
                    voices.prompt(message["speaker"], None, language)
            except Exception as error:  # noqa: BLE001 - a voice that cannot be prepared is told on its first line
                print(f"omni voice: cannot prepare {message.get('speaker')}: {error}", file=sys.stderr, flush=True)

            continue

        if message.get("kind") != "speak":
            continue  # nothing is being spoken: there is nothing to cancel

        try:
            speed = message.get("speed")
            audio = model.generate(
                text=message["text"],
                language=message.get("language") or None,
                voice_clone_prompt=voices.prompt(message["speaker"], message.get("emotion"), message.get("language")),
                speed=speed if isinstance(speed, (int, float)) and speed != 1 else None,
                **GENERATION,
            )[0]
        except Exception as error:  # noqa: BLE001 - one sentence failing leaves the engine running
            fail(str(error))
            continue

        # A cancel that came while the sentence was made: it is not heard. A sentence that came is the next one.
        pending = []
        cancelled = False

        while not messages.empty():
            waiting = messages.get()

            if waiting is None:
                return

            if waiting.get("kind") == "cancel":
                cancelled = True
            else:
                pending.append(waiting)

        for waiting in pending:
            messages.put(waiting)

        if not cancelled:
            samples = without_tail(without_lead(np.asarray(audio, dtype=np.float32), model.sampling_rate), model.sampling_rate)
            frame(FRAME_CHUNK, struct.pack("<I", model.sampling_rate) + samples.astype("<f4").tobytes())

        frame(FRAME_END)


if __name__ == "__main__":
    main()

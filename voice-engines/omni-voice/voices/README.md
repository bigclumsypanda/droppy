# OmniVoice voice packs

Each folder is one voice. Its home language is English: `neutral.wav` is the voice reading calmly, every other file is the same voice in one mood, and `voice.json` lists the files and the words spoken in each, which OmniVoice needs to clone from them. A folder per other language (`ru/`, `de/`, …) holds the same voice recorded in that language; the engine clones a line from the recordings of its own language when the pack has them (`Voices.folder` in `engine.py`), so a voice does not carry one language's accent into another.

| Pack      | Voice                                | Source                                                                 |
| --------- | ------------------------------------ | ---------------------------------------------------------------------- |
| `grace`   | LibriTTS-R speaker 1919              | LibriTTS-R `dev-clean` (CC BY 4.0), a LibriVox reading restored clean  |
| `henry`   | LibriTTS-R speaker 2803              | the same                                                               |
| `oliver`  | LibriTTS-R speaker 2086              | the same                                                               |
| `chloe`   | LibriTTS-R speaker 2035              | the same                                                               |
| `pixie`   | Chloe four semitones higher          | Chloe's calm reading pitch-shifted with its formants (a cartoon voice) |
| `maya`    | A bright young American woman        | ElevenLabs Voice Design (synthetic: described, not cloned from anyone) |
| `eleanor` | A gentle British woman               | the same                                                               |
| `vera`    | A low, slightly husky American woman | the same                                                               |
| `marcus`  | A deep, warm American man            | the same                                                               |
| `arthur`  | An older British gentleman           | the same                                                               |
| `leo`     | A young, easygoing American man      | the same                                                               |

Every pack's home language is English, and so is every recording a pack is grown from: a voice recorded in another language and asked to speak English carries that language's accent (measured: a pack grown from Russian recordings spoke English with a Russian accent). The other languages are grown from the English, never the other way round.

## How the voices were chosen

Sixteen speakers of two `dev-clean` shards, each with its longest clean utterances (8–14 s). Gender by the median pitch (pYIN); quality by DNSMOS (OVRL 3.4–3.6 for the ones kept); two of each gender kept, the least alike by ECAPA speaker similarity (0.28 between the men, 0.32 between the women) and apart in pitch (Henry 102 Hz, Oliver 132 Hz, Grace 194 Hz, Chloe 244 Hz).

## How the designed voices were made (2026-12-02)

1. Six descriptions (age, accent, manner; "clean studio recording, close microphone, no reverb") went to ElevenLabs Voice Design (`eleven_ttv_v3`), each speaking the same calm English reading of about 12 s; three previews each.
2. The preview kept is the cleanest by DNSMOS (OVRL 3.06–3.57), all heard as English by Whisper (P(en) ≥ 0.998), none like a voice already here (ECAPA ≤ 0.31). It is the pack's `neutral.wav`; the moods and other languages were made from it as below.
3. Checked as the engine speaks: an English line P(en) 0.991–0.997, a Russian line P(ru) 0.996–1.000; DNSMOS OVRL of the English line 2.89 (Eleanor) to 3.45.

## How the moods were made

1. CosyVoice 3 (Fun-CosyVoice3-0.5B, Apache-2.0) cloned the calm English reading and spoke a line of matching words in each mood, by its trained instructions (happy, sad, angry, soft; scared, disgusted and tired asked for the same way), four takes per mood.
2. The take kept is one Whisper (small) hears as English (P(en) ≥ 0.95; all kept takes score 0.98–1.00) and, among those, the most like the voice's calm reading (ECAPA, 0.62–0.86).

The engine maps the agent's feelings onto these moods (`MOODS` in `engine.py`).

## Other languages

- `ru/`: every mood. OmniVoice cloned the pack's English recording of that mood and spoke the Russian line, four takes; the take kept is one Whisper hears as Russian (P(ru) ≥ 0.9, else the most) and, among those, the most like the voice.
- `de`, `fr`, `es`, `it`, `pt`, `pl`, `tr`, `zh`, `ja`, `ko`, `id`: a calm reading only, cloned from the English and Russian calm readings and picked the same way. A line in one of them is said in that calm voice whatever its feeling (the engine falls back to `neutral` for a mood a language folder lacks).

The lab scripts that made them live outside the repository (`~/.tools/tts-lab/en-packs`: `speakers.py`, `rate.py`, `base.py`, `moods.py`, `russian.py`, `languages.py`, `similar.py`, `pick.py`).

## Licences

- The OmniVoice model weights are CC-BY-NC 4.0, so they may not be used commercially. Its audio tokenizer is under the Boson Higgs Audio 2 community licence.
- The designed voices' references were generated with ElevenLabs Voice Design on the owner's account; they clone no real person. Everything else in their packs is synthetic speech cloned from those references.
- The voices come from LibriTTS-R (Koizumi et al., 2023), CC BY 4.0, itself built on LibriTTS and LibriSpeech from LibriVox public-domain readings. The recordings here are the speakers' original LibriTTS-R utterances (the calm readings) and synthetic speech cloned from them.

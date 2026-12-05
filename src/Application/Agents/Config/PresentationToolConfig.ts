export const SAY_TOOL = "say";

/** A step that holds only these (and speaks) is the agent's answer: the turn ends there. */
export const PRESENTATION_TOOL_NAMES: ReadonlySet<string> = new Set([
  SAY_TOOL,
  "show_choices",
  "show_markdown",
  "show_html",
  "show_svg",
  "show_image",
  "show_file",
  "show_pronunciation",
  "show_form",
  "show_action",
  "edit_shown",
  "mark_shown",
  "new_whiteboard",
  "stop_listening",
]);

export const SHOWING_TOOL_PREFIX = "show_";

export const WHITEBOARD_ACTION_KEYS = ["command", "url", "sign_in"] as const;

/** `neutral` is the tone of a `say` without one. */
export const SAY_EMOTIONS = [
  "neutral",
  "happy",
  "excited",
  "curious",
  "surprised",
  "thoughtful",
  "sorry",
  "playful",
  "angry",
  "furious",
  "annoyed",
  "disgusted",
  "sick",
  "scared",
  "bored",
  "confused",
  "embarrassed",
  "proud",
  "nauseous",
  "sly",
  "mocking",
  "sad",
  "crying",
  "worried",
  "loving",
  "laughing",
  "sleepy",
  "determined",
  "relieved",
] as const;

export const SAY_SOUNDS = ["laughter", "sigh", "surprise-oh", "surprise-ah", "dissatisfaction-hnn"] as const;

export const SAY_EMOTION_ALIASES: Readonly<Record<string, (typeof SAY_EMOTIONS)[number]>> = {
  calm: "neutral",
  joy: "happy",
  joyful: "happy",
  glad: "happy",
  warm: "happy",
  friendly: "happy",
  excitement: "excited",
  enthusiastic: "excited",
  delighted: "excited",
  curiosity: "curious",
  interested: "curious",
  surprise: "surprised",
  amazed: "surprised",
  thinking: "thoughtful",
  serious: "thoughtful",
  focused: "thoughtful",
  sympathy: "sorry",
  apologetic: "sorry",
  sadness: "sad",
  unhappy: "sad",
  gloomy: "sad",
  disappointed: "sad",
  cry: "crying",
  tearful: "crying",
  sobbing: "crying",
  heartbroken: "crying",
  worry: "worried",
  concerned: "worried",
  uneasy: "worried",
  love: "loving",
  adoring: "loving",
  affectionate: "loving",
  smitten: "loving",
  laugh: "laughing",
  hilarious: "laughing",
  amused: "laughing",
  lol: "laughing",
  tired: "sleepy",
  drowsy: "sleepy",
  exhausted: "sleepy",
  yawning: "sleepy",
  resolute: "determined",
  confident: "determined",
  motivated: "determined",
  relief: "relieved",
  phew: "relieved",
  reassured: "relieved",
  funny: "playful",
  joking: "playful",
  teasing: "playful",
  anger: "angry",
  mad: "angry",
  cross: "angry",
  stern: "angry",
  fury: "furious",
  rage: "furious",
  enraged: "furious",
  livid: "furious",
  aggressive: "furious",
  aggression: "furious",
  hostile: "furious",
  irritated: "annoyed",
  irritation: "annoyed",
  frustrated: "annoyed",
  grumpy: "annoyed",
  disgust: "disgusted",
  gross: "disgusted",
  grossed: "disgusted",
  revolted: "disgusted",
  ill: "sick",
  unwell: "sick",
  fear: "scared",
  afraid: "scared",
  frightened: "scared",
  terrified: "scared",
  anxious: "worried",
  nervous: "worried",
  boredom: "bored",
  unimpressed: "bored",
  confusion: "confused",
  puzzled: "confused",
  baffled: "confused",
  perplexed: "confused",
  unsure: "confused",
  doubtful: "confused",
  embarrassment: "embarrassed",
  ashamed: "embarrassed",
  sheepish: "embarrassed",
  awkward: "embarrassed",
  shy: "embarrassed",
  flustered: "embarrassed",
  pride: "proud",
  smug: "proud",
  satisfied: "proud",
  triumphant: "proud",
  nausea: "nauseous",
  nauseated: "nauseous",
  queasy: "nauseous",
  cunning: "sly",
  crafty: "sly",
  scheming: "sly",
  mischievous: "sly",
  conspiratorial: "sly",
  mockery: "mocking",
  sarcastic: "mocking",
  sneering: "mocking",
  scornful: "mocking",
  ironic: "mocking",
  smirking: "mocking",
};

export const NEW_WHITEBOARD_TOOL = "new_whiteboard";

/** Its name before the whiteboard: chats kept from then still start a clean board on it. */
export const NEW_WHITEBOARD_TOOL_BEFORE = "new_screen";

export const STOP_LISTENING_TOOL = "stop_listening";

export const PRESENTATION_LIMITS = Object.freeze({
  /**
   * Words are heard as they stream in, so a longer `say` is not refused (that would only make it said again): speech
   * stops at the last whole sentence within this, and the agent is told the rest was not heard.
   */
  sayChars: 800,
  choices: 6,
  formQuestions: 10,
  formOptions: 6,
  formBlanks: 4,
  pronunciations: 8,
  optionSvgChars: 20_000,
  documentChars: 200_000,
  /** They redraw the whiteboard when a chat is reopened. */
  storedArgumentChars: 256_000,
});

/**
 * Columns (A…) and rows (1…) the whiteboard lays out exactly; `capacity` is how many things one whiteboard holds when the whiteboard
 * arranges them itself.
 */
export const WHITEBOARD_GRID = Object.freeze({ columns: 4, rows: 3, capacity: 4 });

export const SAY_CUT_SHORT =
  `Said only the first ${PRESENTATION_LIMITS.sayChars} characters or so (whole sentences); the rest was not heard. Keep each say to a few short sentences; say the rest only if it matters.`;

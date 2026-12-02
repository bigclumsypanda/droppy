export const WEB_READER_CONFIG = Object.freeze({
  /** Cut before parsing (and said to be cut). */
  maxPageBytes: 5 * 1024 * 1024,
  /** A bigger file fails rather than being saved cut short. */
  maxDownloadBytes: 512 * 1024 * 1024,
  /** Sites (and the search pages) answer a browser; some refuse anything else. */
  userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
  /** So pages answer in a language the agent reads well. */
  acceptLanguage: "en-US,en;q=0.9",
  /** A page read in parts (`offset`) is kept, so its next part comes from the same reading. */
  keepPageMs: 10 * 60 * 1000,
  keptPages: 8,
  /** Less text than this from a page full of scripts: it needs a browser. */
  scriptPageChars: 400,
  pdf: Object.freeze({ maxPages: 300, maxChars: 2_000_000 }),
});

export const WEB_SEARCH_CONFIG = Object.freeze({
  /** From the request to the last byte. */
  engineTimeoutMs: 6000,
  /** The first engine still silent this long: the next one is asked alongside it. */
  hedgeAfterMs: 1500,
  /** Results pages are big; the results come first. */
  maxPageBytes: 3 * 1024 * 1024,
  /** The same query asked again this soon gets the same answer without asking anyone. */
  cacheMs: 10 * 60 * 1000,
  cachedAnswers: 64,
  /** Doubling while the engine keeps refusing, up to `most`. */
  restMs: Object.freeze({ first: 60_000, most: 30 * 60_000 }),
  /** Fewer results from the first engine: the next one fills them up. */
  enough: 5,
  /** A dropped connection is asked once more after this long. */
  retryAfterMs: 300,
  /**
   * Results mentioning less than this share of the query's words are weak (an engine answering an automated reader
   * with pages about the first word only): the next engine is asked too, and its better results come first.
   */
  weakCoverage: 0.4,
  /** Too common to say what a query is about. */
  commonWords: new Set([
    "the",
    "and",
    "for",
    "with",
    "from",
    "what",
    "how",
    "why",
    "when",
    "where",
    "which",
    "who",
    "does",
    "are",
    "was",
    "is",
    "this",
    "that",
    "can",
    "you",
    "your",
    "about",
    "into",
    "qué",
    "cómo",
    "dónde",
    "cuándo",
    "para",
    "por",
    "que",
    "los",
    "las",
    "una",
    "quoi",
    "comment",
    "pourquoi",
    "est",
    "les",
    "des",
    "pour",
    "dans",
    "une",
    "wie",
    "wo",
    "wann",
    "warum",
    "ist",
    "der",
    "die",
    "das",
    "und",
    "für",
    "что",
    "как",
    "это",
    "для",
    "где",
    "когда",
    "почему",
    "или",
    "который",
    "какой",
    "какая",
    "какие",
    "есть",
    "что-то",
    "щоб",
    "який",
    "яка",
    "які",
  ]),
});

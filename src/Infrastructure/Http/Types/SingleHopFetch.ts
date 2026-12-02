/** Does not follow redirects: a 3xx comes back as it is. */
export type SingleHopFetch = (url: string, signal: AbortSignal) => Promise<Response>;

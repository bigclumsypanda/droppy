/** An audio context that can be routed to an output device (Chromium's `setSinkId`). */
export type RoutableAudioContext = AudioContext & { setSinkId?: (sinkId: string) => Promise<void> };

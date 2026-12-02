import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import type { SpokenPart } from "@/Application/Speech/Interfaces/SpokenPart";
import { SpokenLanguageRuns } from "@/Application/Speech/Models/SpokenLanguageRuns";
import { WavEncoder } from "@/Application/Speech/Models/WavEncoder";
import type { WebAccess } from "@/Application/Workspace/Interfaces/WebAccess";
import { MediaKinds } from "@/Application/Workspace/Models/MediaKinds";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";

import type { WhiteboardMedia } from "./Interfaces/WhiteboardMedia";

/**
 * Files are read once per path and kept as object URLs for the window's life; pronunciation clips are made once per
 * phrase and voice.
 */
export class WhiteboardWorkspace
{
  private static readonly TEXT_PREVIEW_CHARS = 20_000;
  private readonly port: WorkspacePort;
  private readonly speech: Pick<SpeechPort, "speak">;
  private readonly web: Pick<WebAccess, "download">;
  private readonly place: () => Promise<{ readonly folder: string; readonly home: string }>;
  private readonly voice: () => { readonly voiceId: string; readonly speed: number };
  private readonly files = new Map<string, Promise<WhiteboardMedia>>();
  private readonly clips = new Map<string, Promise<{ readonly url: string; readonly seconds: number }>>();
  private clipQueue: Promise<unknown> = Promise.resolve();

  constructor(options: {
    readonly port: WorkspacePort;
    readonly speech: Pick<SpeechPort, "speak">;
    readonly web: Pick<WebAccess, "download">;
    readonly place: () => Promise<{ readonly folder: string; readonly home: string }>;
    readonly voice: () => { readonly voiceId: string; readonly speed: number };
  })
  {
    this.port = options.port;
    this.speech = options.speech;
    this.web = options.web;
    this.place = options.place;
    this.voice = options.voice;
  }

  /** Relative or absolute, or an http(s) link. */
  media(source: string): Promise<WhiteboardMedia>
  {
    let loading = this.files.get(source);

    if (loading === undefined) {
      loading = this.load(source);
      this.files.set(source, loading);
      // A file that could not be read may be there next time.
      loading.catch(() => this.files.delete(source));
    }

    return loading;
  }

  async open(source: string): Promise<void>
  {
    if (/^https?:\/\//iu.test(source)) {
      window.open(source, "_blank", "noopener");

      return;
    }

    const place = await this.place();
    await this.port.openPath(WorkspacePaths.resolve(place.folder, place.home, source));
  }

  /** A WAV clip's URL; `language` defaults to the phrase's own letters. */
  pronounce(text: string, language: string | null): Promise<{ readonly url: string; readonly seconds: number }>
  {
    const { voiceId, speed } = this.voice();
    const key = `${voiceId}|${speed}|${language ?? ""}|${text}`;
    let clip = this.clips.get(key);

    if (clip === undefined) {
      // One clip at a time: they share the voice engine with what the agent says.
      clip = this.clipQueue.then(() => this.synthesize(text, language, voiceId, speed));
      this.clipQueue = clip.catch(() => undefined);
      this.clips.set(key, clip);
      clip.catch(() => this.clips.delete(key));
    }

    return clip;
  }

  private async synthesize(text: string, language: string | null, voiceId: string, speed: number): Promise<{ readonly url: string; readonly seconds: number }>
  {
    const parts: SpokenPart[] = [];
    const runs = language === null ? SpokenLanguageRuns.split(text) : [{ text, language }];

    for (const run of runs) {
      await this.speech.speak({ voiceId, text: run.text, language: run.language, speed }, (part) => parts.push(part));
    }

    const rate = parts.find((part) => part.samples.length > 0)?.sampleRate ?? 24_000;
    const total = parts.reduce((sum, part) => sum + part.samples.length, 0);
    const samples = new Float32Array(total);
    let offset = 0;

    for (const part of parts) {
      samples.set(part.samples, offset);
      offset += part.samples.length;
    }

    if (total === 0) {
      throw new Error("the voice made no sound");
    }

    const blob = new Blob([WavEncoder.bytes(samples, rate, 0.15) as Uint8Array<ArrayBuffer>], { type: "audio/wav" });

    return { url: URL.createObjectURL(blob), seconds: total / rate };
  }

  private async load(source: string): Promise<WhiteboardMedia>
  {
    const { kind, mediaType } = MediaKinds.of(source);
    const name = WorkspacePaths.baseName(source.split(/[?#]/u)[0] ?? source);

    // A link is fetched natively and shown from an object URL: the page itself loads nothing remote.
    if (/^https?:\/\//iu.test(source)) {
      if (kind === "other" || kind === "pdf") {
        return { source, name, kind, mediaType, url: null, text: null, size: null };
      }

      const file = await this.web.download(source);

      if (kind === "text") {
        return { source, name, kind, mediaType, url: null, text: new TextDecoder().decode(file.bytes).slice(0, WhiteboardWorkspace.TEXT_PREVIEW_CHARS), size: file.bytes.length };
      }

      const url = URL.createObjectURL(new Blob([file.bytes as Uint8Array<ArrayBuffer>], { type: file.contentType || mediaType }));

      return { source, name, kind, mediaType, url, text: null, size: file.bytes.length };
    }

    const place = await this.place();
    const path = WorkspacePaths.resolve(place.folder, place.home, source);
    const info = await this.port.pathInfo(path);

    if (!info.exists || info.kind !== "file") {
      throw new Error(`${source} is not a file`);
    }

    if (kind === "text") {
      const file = await this.port.readWorkspaceText(path);

      return { source, name, kind, mediaType, url: null, text: file.content.slice(0, WhiteboardWorkspace.TEXT_PREVIEW_CHARS), size: info.size };
    }

    if (kind === "other" || kind === "pdf") {
      return { source, name, kind, mediaType, url: null, text: null, size: info.size };
    }

    const bytes = await this.port.readWorkspaceBytes(path);
    const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mediaType }));

    return { source, name, kind, mediaType, url, text: null, size: info.size };
  }
}

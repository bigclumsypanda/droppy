import { validateToolArguments } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { PresentationToolChecks } from "@/Application/Agents/Tools/Presentation/PresentationToolChecks";
import { PresentationToolSet } from "@/Application/Agents/Tools/Presentation/PresentationToolSet";
import { SayScript } from "@/Application/Speech/Models/SayScript";

function lines(args: unknown): readonly string[]
{
  return SayScript.read(args).map((line) => `${line.id} ${line.emotion}: ${line.text}`);
}

describe("SayScript", () => {
  it("reads the lines in order, each with its feeling, the same feeling again where it returns", () => {
    expect(lines({ lines: [{ happy: "Hello!" }, { curious: "What now?" }, { happy: "Let's begin." }] })).toEqual(["0 happy: Hello!", "1 curious: What now?", "2 happy: Let's begin."]);
  });

  it("keeps each line's place while the call is still being written", () => {
    expect(lines({ lines: [{ happy: "Hel" }] })).toEqual(["0 happy: Hel"]);
    expect(lines({ lines: [{ happy: "Hello!" }, {}] })).toEqual(["0 happy: Hello!"]);
    expect(lines({ lines: [{ happy: "Hello!" }, { curious: "" }] })).toEqual(["0 happy: Hello!", "1 curious: "]);
    expect(lines({})).toEqual([]);
    expect(lines(undefined)).toEqual([]);
  });

  it("reads the shapes a small model bends the list into", () => {
    expect(lines({ lines: [{ emotion: "sad", text: "Too bad." }, ["playful", "Just kidding!"], "Just words."] })).toEqual(["0 sad: Too bad.", "1 playful: Just kidding!", "2 neutral: Just words."]);
    expect(lines({ lines: { happy: "One.", curious: "Two?" } })).toEqual(["0 happy: One.", "1 curious: Two?"]);
    expect(lines({ lines: '[{"excited": "Hooray!"}]' })).toEqual(["0 excited: Hooray!"]);
    expect(lines({ lines: "Just words." })).toEqual(["0 neutral: Just words."]);
    // A feeling nobody knows is a plain tone, not a reason to stay silent.
    expect(lines({ lines: [{ wistful: "There we go." }] })).toEqual(["0 neutral: There we go."]);
  });

  it("reads the newer feelings by their own names and by the words that mean them", () => {
    expect(lines({ lines: [{ confused: "Hmm?" }, { embarrassed: "Oops." }, { proud: "Done!" }, { nauseous: "I feel sick." }, { sly: "I have an idea." }, { mocking: "Sure, sure." }] })).toEqual([
      "0 confused: Hmm?",
      "1 embarrassed: Oops.",
      "2 proud: Done!",
      "3 nauseous: I feel sick.",
      "4 sly: I have an idea.",
      "5 mocking: Sure, sure.",
    ]);

    const byAnotherWord = lines({ lines: [{ puzzled: "Hmm?" }, { sheepish: "Oops." }, { smug: "Done!" }, { queasy: "I feel sick." }, { cunning: "I have an idea." }, { sarcastic: "Sure, sure." }] });

    expect(byAnotherWord.map((line) => line.split(":")[0])).toEqual(["0 confused", "1 embarrassed", "2 proud", "3 nauseous", "4 sly", "5 mocking"]);
  });

  it("takes a word every object carries for no feeling at all", () => {
    expect(lines({ lines: [["constructor", "There we go."], ["tostring", "And there."]] })).toEqual(["0 neutral: There we go.", "1 neutral: And there."]);
  });

  it("reads the plain text a call may carry instead, with the feeling named beside it", () => {
    expect(lines({ text: "Hello." })).toEqual(["text neutral: Hello."]);
    expect(lines({ emotion: "joyful", text: "Hello!" })).toEqual(["text happy: Hello!"]);
  });

  it("gives everything said as plain words", () => {
    expect(SayScript.text({ lines: [{ happy: " Hello! " }, { curious: "" }, { neutral: "How are you?" }] })).toBe("Hello! How are you?");
  });

  it("is what the say tool checks its words by", () => {
    expect(PresentationToolChecks.say({ lines: [{ happy: "Hello!" }] })).toBeNull();
    expect(PresentationToolChecks.say({ text: "Hello." })).toBeNull();
    expect(PresentationToolChecks.say({ lines: [] })).toContain("say needs words");
    // A long say is not refused: its words were heard while they streamed in, and a refusal would only repeat them.
    expect(PresentationToolChecks.say({ lines: [{ happy: "a".repeat(700) }] })).toBeNull();
  });

  it("never refuses words for a feeling it does not know, by the schema or the checks", () => {
    // Refused feelings made the agent say the same words again with another feeling.
    const args = { lines: [{ glum: "Well, that's it." }, { thinking: "Two pairs." }], feel: "gloomy" };
    const say = PresentationToolSet.create().find((tool) => tool.name === "say")!;

    expect(() => {
      validateToolArguments({ name: "say", description: "", parameters: say.inputSchema }, { type: "toolCall", id: "c1", name: "say", arguments: args as never });
    }).not.toThrow();

    expect(PresentationToolChecks.say(args)).toBeNull();
    expect(PresentationToolChecks.say({ feel: "glum" })).toContain("feel must be one of");
  });

  it("reads a line's language beside its feeling, as a voice takes the code", () => {
    expect(SayScript.read({ lines: [{ neutral: "Auf Deutsch sagt man" }, { happy: "Freut mich", lang: "de-DE" }] })).toEqual([
      { id: "0", emotion: "neutral", text: "Auf Deutsch sagt man" },
      { id: "1", emotion: "happy", text: "Freut mich", language: "de" },
    ]);

    expect(SayScript.read({ lines: [{ happy: "Hi", lang: "not a code!" }] })).toEqual([{ id: "0", emotion: "happy", text: "Hi" }]);
  });

  it("reads the language of plain words and of an emotion-and-text line", () => {
    expect(SayScript.read({ text: "Hola", emotion: "happy", lang: "es" })).toEqual([{ id: "text", emotion: "happy", text: "Hola", language: "es" }]);
    expect(SayScript.read({ lines: [{ emotion: "sad", text: "Szkoda", lang: "pl" }] })).toEqual([{ id: "0", emotion: "sad", text: "Szkoda", language: "pl" }]);
  });
});

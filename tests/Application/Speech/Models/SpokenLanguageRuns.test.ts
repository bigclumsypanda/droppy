import { describe, expect, it } from "vitest";

import { SpokenLanguageRuns } from "@/Application/Speech/Models/SpokenLanguageRuns";

describe("SpokenLanguageRuns", () => {
  it("gives an English phrase inside Russian speech its own part", () => {
    expect(SpokenLanguageRuns.split("Скажи так: How are you today? Это вежливо.")).toEqual([
      { language: "ru", text: "Скажи так:" },
      { language: "en", text: "How are you today?" },
      { language: "ru", text: "Это вежливо." },
    ]);
  });

  it("keeps a lone name or term in the sentence", () => {
    expect(SpokenLanguageRuns.split("Я пишу на Python каждый день.")).toEqual([{ language: "ru", text: "Я пишу на Python каждый день." }]);
  });

  it("splits a greeting word, a sentence of its own", () => {
    expect(SpokenLanguageRuns.split("Слово «Hello» значит привет.")).toEqual([
      { language: "ru", text: "Слово" },
      { language: "en", text: "«Hello»" },
      { language: "ru", text: "значит привет." },
    ]);
  });

  it("keeps names, titles and abbreviations of several words in the sentence", () => {
    for (const sentence of ["Открой Claude Code и GitHub Copilot CLI.", "Модель DeepSeek V4.1 Flash уже работает.", "Это делает «Visual Studio Code»."]) {
      expect(SpokenLanguageRuns.split(sentence)).toEqual([{ language: "ru", text: sentence }]);
    }
  });

  it("gives a long English phrase without small words its own part", () => {
    expect(SpokenLanguageRuns.split("Заголовок: Fast Local Voice Assistant Release Notes. Готово.").map((part) => part.language)).toEqual(["ru", "en", "ru"]);
  });

  it("gives Russian inside English speech its own part", () => {
    expect(SpokenLanguageRuns.split("In Russian you say Доброе утро, my friend.")).toEqual([
      { language: "en", text: "In Russian you say" },
      { language: "ru", text: "Доброе утро," },
      { language: "en", text: "my friend." },
    ]);
  });

  it("leaves a sentence in one language whole", () => {
    expect(SpokenLanguageRuns.split("Hello there, friend.")).toEqual([{ language: "en", text: "Hello there, friend." }]);
  });
});

import { describe, expect, it } from "vitest";

import { SpokenText } from "@/Application/Speech/Models/SpokenText";

describe("SpokenText", () => {
  it("leaves a voice only words to read", () => {
    expect(SpokenText.clean("**Look**: [diagram](https://example.org/a.png) and `code` 🙂")).toBe("Look: diagram and code");
  });

  it("names the language a sentence is read in by its letters", () => {
    expect(SpokenText.language("Привет! Сегодня разберём React.")).toBe("ru");
    expect(SpokenText.language("Привіт! Сьогодні розберемо, чому небо блакитне.")).toBe("uk");
    expect(SpokenText.language("Let's look at the word «привет».")).toBe("en");
    expect(SpokenText.language("42")).toBe("en");
  });
});

import { describe, expect, it } from "vitest";

import { TextToolMarkup } from "@/Application/Speech/Models/TextToolMarkup";

describe("TextToolMarkup", () => {
  it("takes a tool call written as text out of what is spoken", () => {
    const text = 'I put it on the whiteboard.\n\n<show_markdown markdown="## Causes\n\n**1.** Demand \\"grows\\"." title="Causes of inflation">\n\nWhich one next?';
    const read = TextToolMarkup.read(text);

    expect(read.spoken.replace(/\s+/gu, " ").trim()).toBe("I put it on the whiteboard. Which one next?");
    expect(read.calls).toEqual([{ name: "show_markdown", args: { markdown: '## Causes\n\n**1.** Demand "grows".', title: "Causes of inflation" } }]);
  });

  it("speaks a say tag's text and drops closing tags", () => {
    const read = TextToolMarkup.read('<say text="Hello!"></say> <show_choices question="What next?" options="[{&quot;label&quot;:&quot;A&quot;}]"/>');

    expect(read.spoken.trim()).toBe("Hello!");
    expect(read.calls[0]).toEqual({ name: "say", args: { text: "Hello!" } });
    expect(read.calls[1]).toEqual({ name: "show_choices", args: { question: "What next?", options: [{ label: "A" }] } });
  });

  it("cuts the spoken text at a tag still being written, so it only grows", () => {
    const partial = TextToolMarkup.read('Look here. <show_html html="<div>half');
    const whole = TextToolMarkup.read('Look here. <show_html html="<div>half</div>"> And more.');

    expect(partial.spoken).toBe("Look here. ");
    expect(partial.calls).toHaveLength(0);
    expect(whole.spoken.startsWith(partial.spoken)).toBe(true);
    expect(whole.calls[0]?.args["html"]).toBe("<div>half</div>");
  });

  it("leaves ordinary text alone", () => {
    expect(TextToolMarkup.read("2 < 3 and <b>bold</b>").spoken).toBe("2 < 3 and <b>bold</b>");
  });
});

describe("TextToolMarkup and an echoed turn record", () => {
  it("keeps only the words of a reply that copies the history's record format", () => {
    const echo = '<turn-record>\nVT\'s record of this turn (from its tool calls):\n- Said aloud: "Water boils at a lower temperature."\n- Shown on the whiteboard: show_svg "Diagram"\n</turn-record>';

    expect(TextToolMarkup.read(echo).spoken.replace(/\s+/gu, " ").trim()).toBe("Water boils at a lower temperature.");
    expect(TextToolMarkup.read('Boils sooner." </turn-record>').spoken.trim()).toBe('Boils sooner."');
  });

  it("reads a call written the way a function is called, and speaks a say's words instead of the call", () => {
    const flat = TextToolMarkup.read('say(emotion: thoughtful, text: "Great. Here are a few ideas.") Next.');

    expect(flat.spoken.replace(/\s+/gu, " ").trim()).toBe("Great. Here are a few ideas. Next.");
    expect(flat.calls).toEqual([{ name: "say", args: { lines: [{ thoughtful: "Great. Here are a few ideas." }] } }]);

    const pairs = TextToolMarkup.read('say(["happy" => "Hello!", "curious" => "What shall we learn?"])');

    expect(pairs.spoken.replace(/\s+/gu, " ").trim()).toBe("Hello! What shall we learn?");

    const json = TextToolMarkup.read('say({"lines": [{"happy": "Hello (and more)!"}]}) <show_markdown markdown="## Topic">');

    expect(json.spoken.trim()).toBe("Hello (and more)!");
    expect(json.calls.map((call) => call.name)).toEqual(["say", "show_markdown"]);

    const shown = TextToolMarkup.read('Look. show_markdown(title: "Plan", markdown: "## Steps", area: A1:B3)');

    expect(shown.spoken.trim()).toBe("Look.");
    expect(shown.calls).toEqual([{ name: "show_markdown", args: { title: "Plan", markdown: "## Steps", area: "A1:B3" } }]);
  });

  it("waits for a function-style call to close, and leaves a word that only looks like one alone", () => {
    expect(TextToolMarkup.read('Here we go. say(emotion: happy, text: "Hel').spoken).toBe("Here we go. ");
    expect(TextToolMarkup.read("As they say, essay (in English) is a short text.").spoken).toBe("As they say, essay (in English) is a short text.");
  });
});

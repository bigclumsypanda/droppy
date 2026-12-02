import { describe, expect, it } from "vitest";

import { ChatTitleWriter } from "@/Application/Chat/Messages/ChatTitleWriter";

function writer(answer: string | null | Error): { readonly writer: ChatTitleWriter; readonly asked: string[] }
{
  const asked: string[] = [];

  const port = {
    writeChatTitle: (message: string) => {
      asked.push(message);

      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };

  return { writer: new ChatTitleWriter(port), asked };
}

describe("ChatTitleWriter", () => {
  it("asks the model with the request on one line and keeps a title that reads as one", async () => {
    const { writer: titles, asked } = writer("  Поездка   в Карпаты ");

    expect(await titles.write("Помоги спланировать\nпоездку в Карпаты на выходные")).toBe("Поездка в Карпаты");
    expect(asked).toEqual(["Помоги спланировать поездку в Карпаты на выходные"]);
  });

  it("starts a title as the request is sent, and its chat takes that one instead of asking again", async () => {
    const { writer: titles, asked } = writer("Поездка в Карпаты");

    titles.prepare("Помоги спланировать поездку в Карпаты");

    expect(await titles.write("Помоги  спланировать\nпоездку в Карпаты")).toBe("Поездка в Карпаты");
    expect(asked).toHaveLength(1);
    // Taken once: the next chat with the same words asks again.
    expect(await titles.write("Помоги спланировать поездку в Карпаты")).toBe("Поездка в Карпаты");
    expect(asked).toHaveLength(2);
  });

  it("leaves a request of a few words as its own title, without asking", async () => {
    const { writer: titles, asked } = writer("Greeting");

    expect(await titles.write("How are you?")).toBeNull();
    expect(asked).toEqual([]);
  });

  it("keeps the request's words when the model fails or writes nothing", async () => {
    expect(await writer(null).writer.write("plan a weekend trip to the mountains")).toBeNull();
    expect(await writer(new Error("model missing")).writer.write("plan a weekend trip to the mountains")).toBeNull();
  });

  it("takes only a title in the request's alphabet, shorter than a line, not the request itself", () => {
    expect(ChatTitleWriter.accepted("Помоги спланировать поездку", "Trip planning")).toBeNull();
    expect(ChatTitleWriter.accepted("plan a weekend trip", "Поездка")).toBeNull();
    expect(ChatTitleWriter.accepted("plan a weekend trip", "Plan a weekend trip")).toBeNull();
    expect(ChatTitleWriter.accepted("plan a weekend trip", "x".repeat(61))).toBeNull();
    expect(ChatTitleWriter.accepted("plan a weekend trip", "Weekend trip")).toBe("Weekend trip");
  });
});

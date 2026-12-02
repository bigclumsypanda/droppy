import { describe, expect, it } from "vitest";

import { ChatQueue } from "@/Views/Models/Chat/Queue/ChatQueue";

describe("ChatQueue", () => {
  it("gives a turn under way everything waiting at once, in order, and keeps other chats apart", () => {
    const queue = new ChatQueue();

    queue.add("queue-a", "first", []);
    queue.add("queue-a", "news", [], true);
    queue.add("queue-a", "second", []);

    expect(queue.shown("queue-a").map((message) => message.text)).toEqual(["first", "second"]);
    expect(queue.takeAll("queue-a").map((message) => message.text)).toEqual(["first", "news", "second"]);
    expect(queue.list("queue-a")).toEqual([]);
    expect(queue.list("queue-b")).toEqual([]);
  });

  it("puts what a turn could not deliver back at the front", () => {
    const queue = new ChatQueue();

    queue.add("queue-back", "one", []);
    const taken = queue.takeAll("queue-back");
    queue.add("queue-back", "two", []);
    queue.restore("queue-back", taken);

    expect(queue.list("queue-back").map((message) => message.text)).toEqual(["one", "two"]);
  });

  it("sends one at a time once no turn runs, holding what a stop left until it is asked for now", () => {
    const queue = new ChatQueue();

    queue.add("queue-held", "later", []);
    queue.add("queue-held", "now", []);
    queue.stopped("queue-held");

    expect(queue.next("queue-held")).toBeNull();

    queue.hurry("queue-held", queue.list("queue-held")[1]!.id);
    expect(queue.next("queue-held")?.text).toBe("now");
    expect(queue.busy("queue-held")).toBe(true);

    queue.began("queue-held");
    expect(queue.next("queue-held")?.text).toBe("later");
  });

  it("sends a retry pressed while Droppy speaks first, and what a failed turn held after it", () => {
    const queue = new ChatQueue();

    queue.add("queue-retry", "said meanwhile", []);
    queue.stopped("queue-retry");
    queue.add("queue-retry", "[retry]", [], true);
    expect(queue.next("queue-retry")).toBeNull();

    queue.hurry("queue-retry", queue.list("queue-retry")[1]!.id);

    expect(queue.next("queue-retry")?.text).toBe("[retry]");
    queue.began("queue-retry");
    expect(queue.next("queue-retry")?.text).toBe("said meanwhile");
  });
});

import { describe, expect, it } from "vitest";

import { ChatNavigator } from "@/Views/Models/Chat/Navigation/ChatNavigator";

describe("ChatNavigator", () => {
  it("opens the app on a new chat in whichever project comes first, once", () => {
    const navigator = new ChatNavigator();

    expect(navigator.take("navigator-home")).toEqual({ projectId: "navigator-home", chatId: null });
    expect(navigator.take("navigator-home")).toBeNull();
  });

  it("lets a chat asked for before the conversation was ready win over the new one", () => {
    const navigator = new ChatNavigator();

    navigator.request({ projectId: "navigator-work", chatId: "navigator-chat" });

    expect(navigator.take("navigator-work")).toEqual({ projectId: "navigator-work", chatId: "navigator-chat" });
    expect(navigator.take("navigator-work")).toBeNull();
  });

  it("hands what was asked outside the chat to the conversation on screen, once", () => {
    const navigator = new ChatNavigator();
    let told = 0;

    navigator.subscribe(() => {
      told += 1;
    });

    navigator.ask("navigator-first ask");
    navigator.ask("navigator-second ask");

    expect(told).toBe(2);

    expect(navigator.takeAsks()).toEqual([
      { text: "navigator-first ask", picture: null, newChat: false },
      { text: "navigator-second ask", picture: null, newChat: false },
    ]);

    expect(navigator.takeAsks()).toEqual([]);
  });

  it("says a saved chat is on its way from the request until the conversation has switched to it", () => {
    const navigator = new ChatNavigator();
    let told = 0;
    const handled: string[] = [];

    navigator.take("nav-boot");
    navigator.watchOpening(() => (told += 1));
    navigator.subscribe(() => handled.push("request"));

    navigator.request({ projectId: "nav-music", chatId: "chat-1" });
    expect(navigator.opening("nav-music")).toBe(true);
    expect(navigator.opening("nav-other")).toBe(false);

    navigator.take("nav-music");
    expect(navigator.opening("nav-music")).toBe(true);

    navigator.shown("chat-other");
    expect(navigator.opening("nav-music")).toBe(true);
    navigator.shown("chat-1");
    expect(navigator.opening("nav-music")).toBe(false);
    expect(navigator.coming()).toBeNull();
    expect(told).toBe(3);
    // Telling the whiteboard never hands the request round again.
    expect(handled).toEqual(["request"]);
  });

  it("does not hold the whiteboard for a new chat asked for", () => {
    const navigator = new ChatNavigator();

    navigator.take("nav-boot-2");
    navigator.request({ projectId: "nav-new", chatId: null });
    expect(navigator.opening("nav-new")).toBe(false);
    navigator.take("nav-new");
    expect(navigator.opening("nav-new")).toBe(false);
  });

  it("lets a new request take the place of a switch still under way", () => {
    const navigator = new ChatNavigator();

    navigator.take("nav-boot-3");
    navigator.request({ projectId: "nav-a", chatId: "chat-a" });
    navigator.take("nav-a");
    navigator.request({ projectId: "nav-b", chatId: null });

    expect(navigator.coming()).toBeNull();
    expect(navigator.opening("nav-a")).toBe(false);
  });
});

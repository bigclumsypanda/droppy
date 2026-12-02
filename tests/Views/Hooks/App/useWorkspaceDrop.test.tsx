// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useWorkspaceDrop } from "@/Views/Hooks/App/useWorkspaceDrop";
import { NotificationsProvider } from "@/Views/Providers/Notifications/notifications-provider";
import { ThemeContext } from "@/Views/Providers/Theme/theme-context";
import { I18nInitializer } from "@/Views/Translations";

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <ThemeContext.Provider value={{ mode: "light", resolvedTheme: "light", setTheme: () => undefined, colorSet: "iris", setColorSet: () => undefined }}>
    <NotificationsProvider>{children}</NotificationsProvider>
  </ThemeContext.Provider>
);

function target(attribute: string, value: string): Element
{
  const element = document.createElement("div");

  element.setAttribute(attribute, value);
  document.body.append(element);

  return element;
}

const t = ((key: string) => key) as never;

describe("useWorkspaceDrop", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    // jsdom has no elementFromPoint; drop the stub so no other test inherits it.
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  it("puts files dropped on the conversation into the composer and every other file into the library", async () => {
    I18nInitializer.setup("en");

    const addProjectFiles = vi.fn(() => Promise.resolve());
    const addChatFiles = vi.fn(() => Promise.resolve());
    const elsewhere = target("data-testid", "sidebar");
    const chat = target("data-chat-drop", "");

    const { result } = renderHook(() => useWorkspaceDrop({ addChatFiles, addProjectFiles, t }), { wrapper });

    const inputs = [{ name: "brief.md", path: "/home/me/brief.md" }];

    document.elementFromPoint = () => elsewhere;
    await result.current(inputs, { x: 1, y: 1 });
    document.elementFromPoint = () => chat.appendChild(document.createElement("span"));
    await result.current(inputs, { x: 2, y: 2 });

    expect(addProjectFiles).toHaveBeenCalledExactlyOnceWith(["/home/me/brief.md"]);
    expect(addChatFiles).toHaveBeenCalledExactlyOnceWith(inputs);
  });

  it("gives a drop on the conversation to the library while the runtime cannot attach dropped paths", async () => {
    I18nInitializer.setup("en");

    const addProjectFiles = vi.fn(() => Promise.resolve());
    const chat = target("data-chat-drop", "");

    const { result } = renderHook(() => useWorkspaceDrop({ addChatFiles: null, addProjectFiles, t }), { wrapper });

    document.elementFromPoint = () => chat;
    await result.current([{ name: "fox.png", path: "/home/me/fox.png" }], { x: 5, y: 5 });

    expect(addProjectFiles).toHaveBeenCalledWith(["/home/me/fox.png"]);
  });

  it("adds nothing when there is no project library or the drop carries no paths", async () => {
    I18nInitializer.setup("en");

    const addChatFiles = vi.fn(() => Promise.resolve());
    const { result } = renderHook(() => useWorkspaceDrop({ addChatFiles, addProjectFiles: null, t }), { wrapper });

    await result.current([{ name: "brief.md", path: "/home/me/brief.md" }]);
    await result.current([{ name: "pasted.png" }]);

    expect(addChatFiles).not.toHaveBeenCalled();
  });
});

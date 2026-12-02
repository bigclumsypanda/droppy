// @vitest-environment jsdom
import { act, fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { useSidePanels } from "@/Views/Hooks/App/useSidePanels";
import { HomeTitleBar } from "@/Views/Layouts/HomeTitleBar";
import { SIDE_PANELS_STORAGE_KEY } from "@/Views/Models/App/Config/SidePanelsConfig";
import { I18nInitializer } from "@/Views/Translations";

// The theme's own button is not what is tested here.
vi.mock("@/Views/Layouts/ThemeMenu", () => ({ ThemeMenu: () => null }));

function Bar({ platform, onNewChat = () => undefined, busy = false }: { readonly platform: string; readonly onNewChat?: () => void; readonly busy?: boolean })
{
  const panels = useSidePanels();

  return <HomeTitleBar bridge={new MockNativeBridge()} platform={platform} panels={panels} newChat={{ onStart: onNewChat, disabled: busy }} />;
}

describe("HomeTitleBar's panel buttons", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
    window.localStorage.removeItem(SIDE_PANELS_STORAGE_KEY);
  });

  it("stand in the corners inside the window's buttons: after the traffic lights on macOS, before close on Windows", () => {
    const { unmount } = render(<Bar platform="macos" />);
    const bar = screen.getByTestId("home-title-bar");
    const lights = screen.getByTestId("mac-traffic-lights");
    const content = screen.getByTestId("window-title-content");

    expect(lights.compareDocumentPosition(screen.getByTestId("panel-toggle-left")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(content.style.paddingLeft).toBe("5rem");
    expect(within(bar).queryByRole("button", { name: "Close window" })).toBe(within(lights).getByRole("button", { name: "Close window" }));
    unmount();

    render(<Bar platform="windows" />);
    const close = screen.getByRole("button", { name: "Close window" });

    expect(screen.getByTestId("panel-toggle-right").compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(screen.getByTestId("panel-toggle-left").compareDocumentPosition(screen.getByTestId("panel-toggle-right")) & Node.DOCUMENT_POSITION_FOLLOWING)
      .toBeTruthy();
  });

  it("each closes and opens its panel and the window remembers it", () => {
    render(<Bar platform="macos" />);

    fireEvent.click(screen.getByRole("button", { name: "Hide chat list" }));
    expect(screen.getByRole("button", { name: "Show chat list" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Hide side panel" }));
    expect(screen.getByRole("button", { name: "Show side panel" })).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(SIDE_PANELS_STORAGE_KEY) ?? "{}")).toEqual({ chatList: false, inspector: false });
  });
});

describe("HomeTitleBar's new chat", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
    window.localStorage.removeItem(SIDE_PANELS_STORAGE_KEY);
  });

  it("stands beside the left button only while the chat list, which has its own, is closed", () => {
    const onNewChat = vi.fn();
    render(<Bar platform="macos" onNewChat={onNewChat} />);

    expect(screen.queryByTestId("title-new-chat")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide chat list" }));
    const left = screen.getByTestId("panel-toggle-left");
    const newChat = screen.getByRole("button", { name: "New chat" });

    expect(left.compareDocumentPosition(newChat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(newChat);
    expect(onNewChat).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Show chat list" }));
    expect(screen.queryByTestId("title-new-chat")).not.toBeInTheDocument();
  });

  it("waits while Droppy works in a chat, as the chat list does", () => {
    window.localStorage.setItem(SIDE_PANELS_STORAGE_KEY, JSON.stringify({ chatList: false, inspector: true }));
    render(<Bar platform="windows" busy />);

    expect(screen.getByRole("button", { name: "New chat" })).toBeDisabled();
  });
});

describe("useSidePanels", () => {
  beforeEach(() => window.localStorage.removeItem(SIDE_PANELS_STORAGE_KEY));

  it("opens the side panel over the chat in a narrow window without changing what the user keeps", () => {
    const { result } = renderHook(() => useSidePanels());

    act(() => result.current.inspector.setRoomy(false));
    expect(result.current.inspector.open).toBe(false);

    act(() => result.current.inspector.toggle());
    expect(result.current.inspector).toMatchObject({ open: true, over: true, wanted: true });

    // Room again: beside the chat, as kept; the moment over it is forgotten.
    act(() => result.current.inspector.setRoomy(true));
    expect(result.current.inspector).toMatchObject({ open: true, over: false, wanted: true });
  });
});

// @vitest-environment jsdom
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { WorkspaceLayoutPreference } from "@/Application/Preferences/Interfaces/WorkspaceLayoutPreference";
import { PreferenceValueValidator } from "@/Application/Preferences/Models/PreferenceValueValidator";
import { InspectorSection } from "@/Views/Components/Voice/InspectorSection";
import { useInspectorLayout } from "@/Views/Hooks/Voice/useInspectorLayout";
import { INSPECTOR_LIST_HEIGHT } from "@/Views/Models/Voice/Config/InspectorConfig";
import { PreferencesContext } from "@/Views/Providers/Preferences/preferences-context";
import { InspectorLayoutContext } from "@/Views/Providers/Voice/inspector-layout-context";
import { I18nInitializer } from "@/Views/Translations";

function preferencesHolding(initial: WorkspaceLayoutPreference): { readonly service: PreferencesService; readonly stored: () => WorkspaceLayoutPreference }
{
  let layout = initial;

  const service = {
    getWorkspaceLayout: vi.fn(() => Promise.resolve(layout)),
    setWorkspaceLayout: vi.fn((next: WorkspaceLayoutPreference) => {
      layout = next;

      return Promise.resolve();
    }),
  } as unknown as PreferencesService;

  return { service, stored: () => layout };
}

function Panel({ service }: { readonly service: PreferencesService })
{
  return (
    <PreferencesContext.Provider value={service}>
      <Layout>
        <InspectorSection id="inspector-test-servers" resizable icon={null} title="Servers" detail="3">
          <ul>
            <li>alpha-server</li>
          </ul>
        </InspectorSection>
      </Layout>
    </PreferencesContext.Provider>
  );
}

function Layout({ children }: { readonly children: ReactNode })
{
  const layout = useInspectorLayout();

  return <InspectorLayoutContext.Provider value={layout}>{children}</InspectorLayoutContext.Provider>;
}

describe("InspectorSection", () => {
  beforeAll(() => {
    I18nInitializer.setup("en");
  });

  it("collapses and expands from its heading and keeps that with the other layout", async () => {
    const { service, stored } = preferencesHolding({ sidebarChatsShare: 30 });

    render(<Panel service={service} />);

    expect(screen.getByText("alpha-server")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Collapse Servers" }));

    expect(screen.queryByText("alpha-server")).toBeNull();
    await waitFor(() => expect(stored().inspectorFolded).toEqual(["inspector-test-servers"]));
    expect(stored().sidebarChatsShare).toBe(30);

    fireEvent.click(screen.getByRole("button", { name: "Expand Servers" }));

    expect(screen.getByText("alpha-server")).toBeTruthy();
    await waitFor(() => expect(stored().inspectorFolded).toEqual([]));
  });

  it("opens folded and at the height kept last time", async () => {
    const { service } = preferencesHolding({ inspectorFolded: ["inspector-test-servers"], inspectorHeights: { "inspector-test-servers": 96 } });

    render(<Panel service={service} />);

    await waitFor(() => expect(screen.queryByText("alpha-server")).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Expand Servers" }));

    expect(screen.getByTestId("inspector-list-inspector-test-servers").style.maxHeight).toBe("96px");
  });

  it("sizes its list with the handle, by keys too, within bounds", async () => {
    const { service, stored } = preferencesHolding({});

    render(<Panel service={service} />);

    const handle = screen.getByRole("separator", { name: "Servers height" });

    fireEvent.keyDown(handle, { key: "End" });

    expect(screen.getByTestId("inspector-list-inspector-test-servers").style.maxHeight).toBe(`${INSPECTOR_LIST_HEIGHT.max}px`);
    await waitFor(() => expect(stored().inspectorHeights).toEqual({ "inspector-test-servers": INSPECTOR_LIST_HEIGHT.max }));

    fireEvent.keyDown(handle, { key: "Home" });

    expect(screen.getByTestId("inspector-list-inspector-test-servers").style.maxHeight).toBe(`${INSPECTOR_LIST_HEIGHT.min}px`);
  });

  it("starts unfolded at the default height before anything is kept", () => {
    const { result } = renderHook(() => useInspectorLayout());

    expect(result.current.folded("inspector-test-anything")).toBe(false);
    expect(result.current.height("inspector-test-anything")).toBe(INSPECTOR_LIST_HEIGHT.fallback);

    act(() => result.current.previewHeight("inspector-test-anything", 99_999));

    expect(result.current.height("inspector-test-anything")).toBe(INSPECTOR_LIST_HEIGHT.max);
  });

  it("accepts a kept side panel layout and refuses a broken one", () => {
    expect(PreferenceValueValidator.isWorkspaceLayoutPreference({ inspectorFolded: ["voice"], inspectorHeights: { mcp: 120 } })).toBe(true);
    expect(PreferenceValueValidator.isWorkspaceLayoutPreference({ inspectorFolded: [1] })).toBe(false);
    expect(PreferenceValueValidator.isWorkspaceLayoutPreference({ inspectorHeights: { mcp: "tall" } })).toBe(false);
  });
});

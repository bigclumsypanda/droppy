import { describe, expect, it, vi } from "vitest";

const { invokeMock, listenMock } = vi.hoisted(() => ({
  invokeMock: vi.fn(),
  listenMock: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));
vi.mock("@tauri-apps/api/event", () => ({ listen: listenMock }));

import { AppLifecycleAdapter } from "@/Infrastructure/Native/Tauri/Adapters/AppLifecycleAdapter";

describe("app lifecycle adapter command contract", () => {
  it("subscribes before replaying cold-start and forwards live external opens", async () => {
    const unlisten = vi.fn();
    listenMock.mockResolvedValueOnce(unlisten);
    invokeMock.mockResolvedValueOnce([{ args: ["Droppy", "/tmp/cold-start.droppy"], cwd: "/tmp" }]);
    const received: unknown[] = [];
    const adapter = AppLifecycleAdapter.create();

    await adapter.listenForExternalOpens((event) => received.push(event));

    const eventListener = listenMock.mock.calls[0]?.[1] as ((event: { readonly payload: unknown }) => void) | undefined;
    eventListener?.({ payload: { args: ["/tmp/live.droppy"], cwd: "/tmp" } });

    expect(listenMock).toHaveBeenCalledWith("droppy://external-open", expect.any(Function));
    expect(invokeMock).toHaveBeenCalledWith("app.external_open_ready");

    expect(received).toEqual([
      { args: ["Droppy", "/tmp/cold-start.droppy"], cwd: "/tmp" },
      { args: ["/tmp/live.droppy"], cwd: "/tmp" },
    ]);

    invokeMock.mockClear();
    listenMock.mockClear();
  });

  it("buffers live external opens until the startup replay completes", async () => {
    const unlisten = vi.fn();
    listenMock.mockResolvedValueOnce(unlisten);
    let resolveReady!: (events: unknown[]) => void;
    invokeMock.mockImplementationOnce(() => new Promise<unknown[]>((resolve) => (resolveReady = resolve)));
    const received: unknown[] = [];
    const adapter = AppLifecycleAdapter.create();

    const subscribed = adapter.listenForExternalOpens((event) => received.push(event));
    const eventListener = listenMock.mock.calls[0]?.[1] as ((event: { readonly payload: unknown }) => void) | undefined;
    // A second-process open racing the ready handshake must wait behind the
    // older cold-start batch rather than jumping ahead of it.
    eventListener?.({ payload: { args: ["/tmp/live.droppy"], cwd: "/tmp" } });
    // Let the adapter reach the ready handshake (one microtask: the listen
    // promise resolves, the body resumes and issues the invoke).
    await Promise.resolve();
    expect(received).toEqual([]);

    resolveReady([{ args: ["Droppy", "/tmp/cold-start.droppy"], cwd: "/tmp" }]);
    await subscribed;

    expect(received).toEqual([
      { args: ["Droppy", "/tmp/cold-start.droppy"], cwd: "/tmp" },
      { args: ["/tmp/live.droppy"], cwd: "/tmp" },
    ]);

    invokeMock.mockClear();
    listenMock.mockClear();
  });

  it("maps a string ACL denial to permission.denied", async () => {
    invokeMock.mockRejectedValueOnce("Command app.health not allowed by ACL");

    const adapter = AppLifecycleAdapter.create();

    await expect(adapter.getAppHealth()).rejects.toMatchObject({
      code: "permission.denied",
    });
  });
});

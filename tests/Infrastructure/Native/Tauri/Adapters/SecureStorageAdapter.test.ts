import { describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

import { SecureStorageAdapter } from "@/Infrastructure/Native/Tauri/Adapters/SecureStorageAdapter";

describe("secure storage adapter command contract", () => {
  it("maps a native secure-store denial into a typed SecurityError", async () => {
    invokeMock.mockRejectedValueOnce({
      kind: "security",
      code: "secure.store_corrupt",
      message: "the Stronghold vault cannot be unlocked",
      operation: "secure.get_provider_credential",
    });

    const adapter = SecureStorageAdapter.create();

    await expect(adapter.getProviderCredential("profile-1")).rejects.toMatchObject({
      code: "secure.store_corrupt",
      operation: "secure.get_provider_credential",
    });
  });
});

import { describe, expect, it } from "vitest";

import { MutationOperationId } from "@/Application/Agents/Models/MutationOperationId";

describe("MutationOperationId", () => {
  it("derives a stable id for identical input", () => {
    const first = MutationOperationId.derive("save_image_from_url", { name: "Sun", baseRevision: 4 });
    const second = MutationOperationId.derive("save_image_from_url", { name: "Sun", baseRevision: 4 });

    expect(first).toBe(second);
    expect(first).toMatch(/^op-[0-9a-f]{8}$/);
  });

  it("differs across tools and payloads", () => {
    const create = MutationOperationId.derive("save_image_from_url", { name: "Sun", baseRevision: 4 });
    const replace = MutationOperationId.derive("read_project_file", { name: "Sun", baseRevision: 4 });
    const other = MutationOperationId.derive("save_image_from_url", { name: "Moon", baseRevision: 4 });

    expect(new Set([create, replace, other]).size).toBe(3);
  });
});

// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it } from "vitest";

import { NameTag } from "@/Views/Components/Voice/NameTag";
import { I18nInitializer } from "@/Views/Translations";

describe("NameTag", () => {
  beforeAll(() => {
    I18nInitializer.setup("en");
  });

  it("shows how full the context is as a meter, warmer as it fills", () => {
    const { rerender } = render(<NameTag model="NameTag Model 42" context={0.42} look="pixel" opacity={0.6} />);
    const meter = screen.getByRole("meter", { name: "Context" });

    expect(meter.getAttribute("aria-valuenow")).toBe("42");
    expect(meter.getAttribute("aria-valuetext")).toBe("42% full");
    expect(screen.getByTestId("model-name-tag-fill").style.getPropertyValue("--name-tag-fill")).toBe("42%");
    expect(screen.getByTestId("model-name-tag").dataset.tone).toBe("calm");
    expect(screen.getByTestId("model-name-tag").style.getPropertyValue("--name-tag-opacity")).toBe("0.6");

    rerender(<NameTag model="NameTag Model 42" context={0.75} look="pixel" />);
    expect(screen.getByTestId("model-name-tag").dataset.tone).toBe("warm");

    rerender(<NameTag model="NameTag Model 42" context={1.4} look="pixel" />);
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("100");
    expect(screen.getByTestId("model-name-tag").dataset.tone).toBe("full");

    rerender(<NameTag model="NameTag Model 42" context={0} look="pixel" />);
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getByTestId("model-name-tag-fill").style.getPropertyValue("--name-tag-fill")).toBe("0%");
  });

  it("keeps the bar's place empty, with no number, while the context is not known", () => {
    render(<NameTag model="NameTag Model 43" context={null} look="glass" />);

    expect(screen.queryByRole("meter")).toBeNull();
    expect(screen.getByTestId("model-name-tag-track").getAttribute("aria-hidden")).toBe("true");
    expect(screen.queryByTestId("model-name-tag-fill")).toBeNull();
    expect(screen.getByTestId("model-name-tag").dataset.tone).toBeUndefined();
  });

  it("shows nothing without a model", () => {
    const { rerender } = render(<NameTag model={null} context={0.5} look="soft" />);

    expect(screen.queryByTestId("model-name-tag")).toBeNull();

    rerender(<NameTag model="   " context={0.5} look="soft" />);
    expect(screen.queryByTestId("model-name-tag")).toBeNull();
  });
});

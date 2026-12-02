// @vitest-environment jsdom
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ScrollArea } from "@/Views/Components/Ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { InlineStyleNonce } from "@/Views/Lib/Csp/InlineStyleNonce";

afterEach(() => {
  document.head.querySelectorAll("style[data-test-nonce]").forEach((style) => style.remove());
  Reflect.deleteProperty(globalThis, "__webpack_nonce__");
});

/** The `<style nonce>` a release build's index.html carries. */
function releasePage(nonce: string): void
{
  const style = document.createElement("style");

  style.nonce = nonce;
  style.dataset.testNonce = "";
  document.head.append(style);
}

describe("InlineStyleNonce", () => {
  it("reads the page's style nonce and shares it with libraries, and does nothing in dev builds", () => {
    expect(InlineStyleNonce.current(document)).toBe("");

    InlineStyleNonce.share(document);

    expect(Reflect.get(globalThis, "__webpack_nonce__")).toBeUndefined();

    releasePage("n0nce-1");
    InlineStyleNonce.share(document);

    expect(InlineStyleNonce.current(document)).toBe("n0nce-1");
    expect(Reflect.get(globalThis, "__webpack_nonce__")).toBe("n0nce-1");
  });

  it("gives the scroll area's own <style> the page's nonce, so the release CSP keeps it", () => {
    releasePage("n0nce-2");

    const { container } = render(<ScrollArea className="h-10">Long content</ScrollArea>);
    const styles = [...container.querySelectorAll("style")];

    expect(styles).not.toHaveLength(0);
    expect(styles.every((style) => style.nonce === "n0nce-2")).toBe(true);
  });

  it("gives an open select list's own <style> the page's nonce", () => {
    releasePage("n0nce-3");

    render(
      <Select defaultOpen value="a">
        <SelectTrigger aria-label="Pick">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A</SelectItem>
        </SelectContent>
      </Select>,
    );

    const styles = [...document.querySelectorAll("style")].filter((style) => style.textContent.includes("data-radix-select-viewport"));

    expect(styles).not.toHaveLength(0);
    expect(styles.every((style) => style.nonce === "n0nce-3")).toBe(true);
  });

  it("keeps the toasts' stylesheet out of runtime <style> elements (it is bundled instead)", async () => {
    await import("sonner");

    const injected = [...document.querySelectorAll("style")].filter((style) => style.textContent.includes("[data-sonner-toaster]"));

    expect(injected).toEqual([]);
  });
});

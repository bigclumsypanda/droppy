// @vitest-environment jsdom
import { fireEvent, screen, waitForElementToBeRemoved } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";
import { renderWithNotifications } from "@test/render-with-notifications";

/** Each test uses its own message: sonner keeps toasts in a module-level store shared across tests. */
function Trigger({ message }: { readonly message: string })
{
  const { notify } = useNotifications();

  return (
    <button type="button" onClick={() => notify(message)}>
      show
    </button>
  );
}

/**
 * A toast being removed finishes on a timer of sonner's own, outside any component (`TIME_BEFORE_UNMOUNT`, 200 ms).
 * Workers share their module graph, so a timer still pending when this file ends fires in the next file, after this
 * file's jsdom window is gone, and fails that run with "window is not defined". Each test waits it out.
 */
const SONNER_REMOVAL_MS = 250;

afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, SONNER_REMOVAL_MS));
});

describe("NotificationsProvider", () => {
  it("shows a success toast with a close button that dismisses it", async () => {
    const { unmount } = renderWithNotifications(<Trigger message="Exported PNG to /tmp/poster.png" />);

    try {
      fireEvent.click(screen.getByRole("button", { name: "show" }));

      const toast = await screen.findByText("Exported PNG to /tmp/poster.png");
      expect(toast.closest("[data-type]")?.getAttribute("data-type")).toBe("success");

      const close = document.querySelector("[data-close-button]");

      if (close === null) {
        throw new Error("expected a close button on the toast");
      }

      fireEvent.click(close);
      await waitForElementToBeRemoved(() => screen.queryByText("Exported PNG to /tmp/poster.png"));
    } finally {
      unmount();
    }
  });
});

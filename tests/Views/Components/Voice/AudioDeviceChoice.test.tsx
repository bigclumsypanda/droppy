// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AudioDeviceChoice } from "@/Views/Components/Voice/AudioDeviceChoice";

const LONG = "Speakers (Realtek(R) High Definition Audio with a very long vendor name that never fits a narrow panel";

function devices(count: number): readonly { readonly id: string; readonly label: string }[]
{
  return Array.from({ length: count }, (_, index) => ({ id: `choice-device-${count}-${index}`, label: `${LONG} ${index}) (0bda:4040)` }));
}

describe("AudioDeviceChoice", () => {
  it.each([1, 5, 8])("shows the system default and all %i devices at once, each named whole on hover", (count) => {
    render(<AudioDeviceChoice kind="output" label="Speakers" devices={devices(count)} value="" onChange={() => undefined} compact />);

    const options = screen.getAllByRole("radio");

    expect(options).toHaveLength(count + 1);
    expect(options[0]).toHaveAttribute("aria-checked", "true");
    expect(options[1]).toHaveAttribute("title", `${LONG} 0) (0bda:4040)`);
    expect(options[1]?.textContent).not.toContain("0bda:4040");
  });

  it("stores the default as empty and a device by its id, and reads an unplugged one as the default", () => {
    const onChange = vi.fn();
    const list = devices(2);
    const { rerender } = render(<AudioDeviceChoice kind="input" label="Microphone" devices={list} value={list[1]?.id ?? ""} onChange={onChange} />);

    expect(screen.getAllByRole("radio")[2]).toHaveAttribute("aria-checked", "true");

    fireEvent.click(screen.getAllByRole("radio")[0] as HTMLElement);
    expect(onChange).toHaveBeenLastCalledWith("");

    rerender(<AudioDeviceChoice kind="input" label="Microphone" devices={list} value="choice-device-gone" onChange={onChange} />);
    expect(screen.getAllByRole("radio")[0]).toHaveAttribute("aria-checked", "true");
  });
});

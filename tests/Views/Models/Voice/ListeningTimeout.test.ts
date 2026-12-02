import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ListeningTimeout } from "@/Views/Models/Voice/ListeningTimeout";

describe("ListeningTimeout", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("closes the microphone after the chosen minutes without a voice", () => {
    const expired = vi.fn();
    const timeout = new ListeningTimeout(() => 1, expired);

    timeout.start(() => 1_000_000);
    vi.advanceTimersByTime(55_000);

    expect(expired).not.toHaveBeenCalled();

    vi.advanceTimersByTime(10_000);

    expect(expired).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(120_000);

    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("counts the quiet from the last voice heard", () => {
    const expired = vi.fn();
    const timeout = new ListeningTimeout(() => 1, expired);
    let heardAt = Date.now();

    timeout.start(() => heardAt);
    vi.advanceTimersByTime(50_000);
    heardAt = Date.now();
    vi.advanceTimersByTime(50_000);

    expect(expired).not.toHaveBeenCalled();
  });

  it("waits while Droppy has the floor, and counts again from when it gives it back", () => {
    const expired = vi.fn();
    const timeout = new ListeningTimeout(() => 1, expired);

    timeout.start(() => 1_000_000);
    timeout.follow(true);
    vi.advanceTimersByTime(180_000);

    expect(expired).not.toHaveBeenCalled();

    timeout.follow(false);
    vi.advanceTimersByTime(50_000);

    expect(expired).not.toHaveBeenCalled();

    vi.advanceTimersByTime(15_000);

    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("never closes it when the timeout is off", () => {
    const expired = vi.fn();
    const timeout = new ListeningTimeout(() => 0, expired);

    timeout.start(() => 1_000_000);
    vi.advanceTimersByTime(3_600_000);

    expect(expired).not.toHaveBeenCalled();
  });
});

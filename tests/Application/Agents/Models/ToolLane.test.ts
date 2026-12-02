import { describe, expect, it } from "vitest";

import { ToolLane } from "@/Application/Agents/Models/ToolLane";
import { TurnInterruption } from "@/Application/Agents/Models/TurnInterruption";

describe("ToolLane", () => {
  it("makes only the calls of a kind give way, as an interruption", () => {
    const lane = new ToolLane();
    const click = lane.begin("screen_act");
    const read = lane.begin("read_file");
    const watch = lane.begin("watch_screen");

    expect(lane.yield("control")).toBe(1);
    expect(TurnInterruption.of(click.signal)).toBe(true);
    expect(read.signal.aborted).toBe(false);
    expect(watch.signal.aborted).toBe(false);

    expect(lane.yield("waiting")).toBe(1);
    expect(TurnInterruption.of(watch.signal)).toBe(true);
    expect(read.signal.aborted).toBe(false);
  });

  it("holds giving way until the message is taken, so the next call of that kind gives way at once", () => {
    const lane = new ToolLane();

    lane.yield("control");
    expect(lane.begin("screen_keys").signal.aborted).toBe(true);
    expect(lane.begin("read_file").signal.aborted).toBe(false);

    lane.release();
    expect(lane.begin("screen_keys").signal.aborted).toBe(false);
  });

  it("knows a turn works the mouse or keys until the next turn begins, and tells when calls end", () => {
    const lane = new ToolLane();
    let ended = 0;

    lane.subscribe(() => {
      ended += 1;
    });

    const call = lane.begin("open_app");
    expect(lane.busy).toBe(true);
    call.end();
    call.end();

    expect(ended).toBe(1);
    expect(lane.busy).toBe(false);
    expect(lane.controlling).toBe(true);

    lane.reset();
    expect(lane.controlling).toBe(false);
  });
});

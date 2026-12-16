import { describe, expect, it, vi } from "vitest";
import { CHECK_MS, createDisplay, type Device } from "../src/ui/display";
import { rect, text, type Element } from "../src/ui/parts";

function fakeDevice() {
  const draws: string[][] = [];
  const clears: string[][] = [];
  const device: Device = {
    DisplayDraw: vi.fn(async (params: Parameters<Device["DisplayDraw"]>[0]) => {
      draws.push(params.elements.map((el) => el.id));
    }),
    DisplayClear: vi.fn(async (params: Parameters<Device["DisplayClear"]>[0]) => {
      clears.push(params.element_ids ?? []);
    }),
  };
  return { device, draws, clears };
}

const label = (id: string, value: string) => text({ id, text: value, font: "small" });
const spin = (id: string): Element => ({ id, type: "animation", path: "animations/x.anim", x: 0, y: 0 });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("createDisplay", () => {
  it("sends only the elements that changed", async () => {
    const { device, draws } = fakeDevice();
    let elements: Element[] = [label("a", "1"), label("b", "1")];
    const display = createDisplay(device, "app", () => elements, vi.fn());
    display.update();
    await flush();
    elements = [label("a", "1"), label("b", "2")];
    display.update();
    await flush();
    expect(draws).toEqual([["a", "b"], ["b"]]);
  });

  it("sends nothing when nothing changed", async () => {
    const { device, draws } = fakeDevice();
    const display = createDisplay(device, "app", () => [label("a", "1")], vi.fn());
    display.update();
    await flush();
    display.update();
    await flush();
    expect(draws).toHaveLength(1);
  });

  it("hides what is gone in the same draw, and clears only animations and type changes", async () => {
    const { device, clears, draws } = fakeDevice();
    let elements: Element[] = [label("a", "1"), label("b", "1"), spin("c")];
    const display = createDisplay(device, "app", () => elements, vi.fn());
    display.update();
    await flush();
    elements = [rect({ id: "a", width: 1, height: 1 })];
    display.update();
    await flush();
    expect(clears).toEqual([["a", "c"]]);
    expect(draws[1]).toEqual(["a", "b"]);
    display.update();
    await flush();
    expect(draws).toHaveLength(2);
  });

  it("clears again what a failed clear left on screen", async () => {
    const { device, clears } = fakeDevice();
    vi.mocked(device.DisplayClear).mockRejectedValueOnce(new Error("409"));
    let elements: Element[] = [label("a", "1"), spin("b")];
    const display = createDisplay(device, "app", () => elements, vi.fn());
    display.update();
    await flush();
    elements = [label("a", "1")];
    display.update();
    await flush();
    display.update();
    await flush();
    expect(clears).toEqual([["b"]]);
  });

  it("keeps drawing after a screen fails to render", async () => {
    const { device, draws } = fakeDevice();
    const report = vi.fn();
    let fail = true;
    const render = () => {
      if (fail) throw new Error("bad screen");
      return [label("a", "1")];
    };
    const display = createDisplay(device, "app", render, report);
    display.update();
    await flush();
    fail = false;
    display.update();
    await flush();
    expect(report).toHaveBeenCalledOnce();
    expect(draws).toEqual([["a"]]);
  });

  describe("when another app took the screen", () => {
    const refused = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

    async function afterCheck(answer: Error | null) {
      vi.useFakeTimers();
      const { device, draws, clears } = fakeDevice();
      const display = createDisplay(device, "app", () => [label("a", "1"), label("b", "1")], vi.fn());
      display.update();
      await vi.advanceTimersByTimeAsync(0);
      if (answer) vi.mocked(device.DisplayClear).mockRejectedValueOnce(answer);
      await vi.advanceTimersByTimeAsync(CHECK_MS);
      display.stop();
      await vi.advanceTimersByTimeAsync(CHECK_MS * 3);
      vi.useRealTimers();
      return { draws, clears, checks: vi.mocked(device.DisplayClear).mock.calls.length };
    }

    it("draws everything again once the BUSY Bar says nothing of the app is shown", async () => {
      const { draws } = await afterCheck(refused(400));
      expect(draws).toEqual([
        ["a", "b"],
        ["a", "b"],
      ]);
    });

    it("asks without deleting anything, leaves the screen alone when it is intact, and stops asking", async () => {
      const { draws, clears, checks } = await afterCheck(null);
      expect(draws).toEqual([["a", "b"]]);
      expect(clears).toEqual([[]]);
      expect(checks).toBe(1);
    });

    it("leaves the screen alone when the check fails for another reason", async () => {
      const { draws } = await afterCheck(refused(409));
      expect(draws).toEqual([["a", "b"]]);
    });
  });

  it("sends again what a failed draw did not show", async () => {
    const { device, draws } = fakeDevice();
    vi.mocked(device.DisplayDraw).mockRejectedValueOnce(new Error("busy"));
    const report = vi.fn();
    const display = createDisplay(device, "app", () => [label("a", "1")], report);
    display.update();
    await flush();
    display.update();
    await flush();
    expect(report).toHaveBeenCalledOnce();
    expect(draws).toEqual([["a"]]);
  });
});

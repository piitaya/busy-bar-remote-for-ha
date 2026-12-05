import { describe, expect, it } from "vitest";
import { applyOrder, move, readOrder } from "../src/domain/order";

const items = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("applyOrder", () => {
  it("puts saved entities first, then new ones in their default order", () => {
    expect(ids(applyOrder(items("a", "b", "c", "d"), ["c", "a"]))).toEqual(["c", "a", "b", "d"]);
  });

  it("skips saved ids that are no longer listed", () => {
    expect(ids(applyOrder(items("a", "b"), ["gone", "b"]))).toEqual(["b", "a"]);
  });
});

describe("move", () => {
  it("moves an item and returns its new index", () => {
    const list = items("a", "b", "c");
    expect(move(list, 0, 1)).toBe(1);
    expect(ids(list)).toEqual(["b", "a", "c"]);
  });

  it("stops at the ends", () => {
    const list = items("a", "b", "c");
    expect(move(list, 2, 1)).toBe(2);
    expect(move(list, 0, -1)).toBe(0);
    expect(ids(list)).toEqual(["a", "b", "c"]);
  });
});

describe("readOrder", () => {
  it("ignores a missing or broken value", () => {
    expect(readOrder(null)).toEqual([]);
    expect(readOrder("{")).toEqual([]);
    expect(readOrder('{"a":1}')).toEqual([]);
  });

  it("keeps only the ids", () => {
    expect(readOrder('["a", 1, "b"]')).toEqual(["a", "b"]);
  });
});

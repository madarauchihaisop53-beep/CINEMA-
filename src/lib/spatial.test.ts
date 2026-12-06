import { describe, it, expect } from "vitest";
import { pickNext, Rect, Candidate } from "@/lib/spatial";

const rect = (left: number, top: number, w: number, h: number): Rect => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
  width: w,
  height: h,
});

describe("spatial navigation (TV remote arrows)", () => {
  it("moves right to the nearest card in the same row", () => {
    const current = rect(0, 0, 100, 150);
    const a: Candidate<string> = { rect: rect(120, 0, 100, 150), value: "a" };
    const b: Candidate<string> = { rect: rect(240, 0, 100, 150), value: "b" };
    expect(pickNext(current, [a, b], "right")).toBe("a");
  });

  it("prefers the aligned card over a nearer misaligned one", () => {
    const current = rect(0, 0, 100, 150);
    const off: Candidate<string> = { rect: rect(110, 300, 100, 150), value: "off" };
    const aligned: Candidate<string> = { rect: rect(130, 0, 100, 150), value: "aligned" };
    expect(pickNext(current, [off, aligned], "right")).toBe("aligned");
  });

  it("moves down to the card in the next row with best horizontal alignment", () => {
    const current = rect(400, 0, 100, 150);
    const left: Candidate<string> = { rect: rect(0, 200, 100, 150), value: "left" };
    const under: Candidate<string> = { rect: rect(410, 200, 100, 150), value: "under" };
    expect(pickNext(current, [left, under], "down")).toBe("under");
  });

  it("moves left and up correctly", () => {
    const current = rect(400, 300, 100, 150);
    const l: Candidate<string> = { rect: rect(250, 300, 100, 150), value: "l" };
    const u: Candidate<string> = { rect: rect(400, 100, 100, 150), value: "u" };
    expect(pickNext(current, [l, u], "left")).toBe("l");
    expect(pickNext(current, [l, u], "up")).toBe("u");
  });

  it("never moves backwards", () => {
    const current = rect(0, 0, 100, 150);
    const behind: Candidate<string> = { rect: rect(-300, 0, 100, 150), value: "behind" };
    expect(pickNext(current, [behind], "right")).toBeNull();
    expect(pickNext(current, [behind], "down")).toBeNull();
  });

  it("returns null when nothing lies ahead", () => {
    const current = rect(0, 0, 100, 150);
    expect(pickNext(current, [], "right")).toBeNull();
    expect(pickNext(current, [{ rect: rect(0, 0, 100, 150), value: "same" }], "up")).toBeNull();
  });

  it("skips huge misalignments when a better target exists", () => {
    const current = rect(0, 0, 100, 100);
    const farOff: Candidate<string> = { rect: rect(110, 800, 100, 100), value: "far" };
    const near: Candidate<string> = { rect: rect(500, 10, 100, 100), value: "near" };
    expect(pickNext(current, [farOff, near], "right")).toBe("near");
  });
});

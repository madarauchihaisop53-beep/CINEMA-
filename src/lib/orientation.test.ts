import { describe, it, expect, vi } from "vitest";
import { createOrientationManager, type OrientationLike } from "./orientation";

function fakeOrientation() {
  const calls: string[] = [];
  const unlocks: number[] = [];
  const orientation: OrientationLike = {
    lock: vi.fn((o: string) => {
      calls.push(o);
      return Promise.resolve();
    }),
    unlock: vi.fn(() => {
      unlocks.push(1);
    }),
  };
  return { calls, unlocks, orientation };
}

describe("orientation manager", () => {
  it("locks landscape on fullscreen enter (mobile) and unlocks on exit", () => {
    const { calls, unlocks, orientation } = fakeOrientation();
    const m = createOrientationManager({ orientation, coarsePointer: () => true });
    m.onFullscreenChange(true);
    expect(calls).toEqual(["landscape"]);
    expect(m.isLocked()).toBe(true);
    m.onFullscreenChange(false);
    expect(unlocks).toHaveLength(1);
    expect(m.isLocked()).toBe(false);
  });

  it("dedupes repeated fullscreen events and requests", () => {
    const { calls, orientation } = fakeOrientation();
    const m = createOrientationManager({ orientation, coarsePointer: () => true });
    m.onFullscreenChange(true);
    m.onFullscreenChange(true);
    m.onFullscreenChange(true);
    expect(calls).toEqual(["landscape"]); // exactly one request
  });

  it("never interferes on desktop / Smart TV (fine pointer)", () => {
    const { calls, orientation } = fakeOrientation();
    const m = createOrientationManager({ orientation, coarsePointer: () => false });
    m.onFullscreenChange(true);
    expect(calls).toEqual([]);
    expect(m.isLocked()).toBe(false);
  });

  it("handles unsupported devices gracefully (no orientation API)", () => {
    const m = createOrientationManager({ orientation: null, coarsePointer: () => true });
    expect(() => m.onFullscreenChange(true)).not.toThrow();
    expect(() => m.onFullscreenChange(false)).not.toThrow();
    expect(m.isLocked()).toBe(false);

    const noLock = createOrientationManager({
      orientation: { unlock: () => undefined }, // lock missing (iOS Safari)
      coarsePointer: () => true,
    });
    expect(() => noLock.onFullscreenChange(true)).not.toThrow();
  });

  it("survives a rejected lock (permission restrictions)", async () => {
    const orientation: OrientationLike = {
      lock: () => Promise.reject(new Error("Not allowed")),
    };
    const m = createOrientationManager({ orientation, coarsePointer: () => true });
    m.onFullscreenChange(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(m.isLocked()).toBe(false); // flag released after rejection
  });

  it("dispose() restores orientation (navigation away from the player)", () => {
    const { unlocks, orientation } = fakeOrientation();
    const m = createOrientationManager({ orientation, coarsePointer: () => true });
    m.onFullscreenChange(true);
    m.dispose();
    expect(unlocks).toHaveLength(1);
    // dispose is idempotent
    m.dispose();
    expect(unlocks).toHaveLength(1);
  });

  it("never throws if unlock throws", () => {
    const orientation: OrientationLike = {
      lock: () => Promise.resolve(),
      unlock: () => {
        throw new Error("boom");
      },
    };
    const m = createOrientationManager({ orientation, coarsePointer: () => true });
    m.onFullscreenChange(true);
    expect(() => m.onFullscreenChange(false)).not.toThrow();
  });
});

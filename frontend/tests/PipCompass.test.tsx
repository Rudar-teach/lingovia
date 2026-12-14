import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PipCompass } from "../components/PipCompass";
import type { Unit } from "../lib/api";

const UNITS: Unit[] = [
  {
    id: 1,
    title: "First steps in Italy",
    description: "Meet locals",
    skills: [
      { id: 1, lesson_id: 1, title: "Say hello", status: "completed", xp: 15 },
      { id: 2, lesson_id: 2, title: "Introduce yourself", status: "available", xp: 15 },
      { id: 3, lesson_id: 3, title: "At the café", status: "locked", xp: 15 },
    ],
  },
  {
    id: 2,
    title: "Around the piazza",
    description: "Explore",
    skills: [
      { id: 4, lesson_id: 4, title: "Find your way", status: "locked", xp: 15 },
    ],
  },
];

describe("PipCompass", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("lights up the next unlocked stop with clear labels and connects it to the real next lesson", async () => {
    const user = userEvent.setup();
    const jump = vi.fn();
    const onStartNext = vi.fn();
    const targets = { current: [] as (HTMLDivElement | null)[] };

    sessionStorage.setItem("lingovia-compass-1", JSON.stringify({ lessonId: 1, xp: 0 }));

    render(
      <PipCompass
        units={UNITS}
        targets={targets}
        jump={jump}
        xp={15}
        courseId={1}
        onStartNext={onStartNext}
      />,
    );

    // Legend shows Completed, Next, Locked counts
    expect(screen.getByText("Completed (1)")).toBeInTheDocument();
    expect(screen.getByText("Next (1)")).toBeInTheDocument();
    expect(screen.getByText("Locked (2)")).toBeInTheDocument();

    // Unlock indicator and XP delta
    expect(screen.getByText("+15")).toBeInTheDocument();
    expect(screen.getByText(/Unlocked · Next stop/i)).toBeInTheDocument();

    // Unit button click jumps to unit
    await user.click(screen.getByRole("button", { name: /Unit 2, Around the piazza/i }));
    expect(jump).toHaveBeenCalledWith(1);

    // Clicking the lit Next stop launches the actual next lesson
    await user.click(screen.getByRole("button", { name: /Unlocked · Next stop.*Introduce yourself/i }));
    expect(onStartNext).toHaveBeenCalledWith(UNITS[0].skills[1], 0);
  });

  it("constructs a valid IntersectionObserver rootMargin even when innerHeight is 0", () => {
    const prevHeight = window.innerHeight;
    const prevIO = globalThis.IntersectionObserver;
    const margins: string[] = [];
    globalThis.IntersectionObserver = class {
      constructor(_cb: IntersectionObserverCallback, opts?: IntersectionObserverInit) {
        if (opts?.rootMargin) margins.push(opts.rootMargin);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
    } as unknown as typeof IntersectionObserver;
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 0 });
    try {
      render(<PipCompass units={UNITS} targets={{ current: [] }} jump={vi.fn()} />);
      expect(margins[0]).toMatch(/^-?\d+px 0px -?\d+px 0px$/);
    } finally {
      Object.defineProperty(window, "innerHeight", { configurable: true, value: prevHeight });
      globalThis.IntersectionObserver = prevIO;
    }
  });
});

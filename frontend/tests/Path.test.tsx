import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LearningPath } from "../components/Path";
import type { Unit } from "../lib/api";

const UNITS: Unit[] = [
  {
    id: 1,
    title: "First steps in Italy",
    description: "Meet the locals and find your way around.",
    skills: [
      { id: 1, lesson_id: 1, title: "Say hello", status: "completed", xp: 15, crown_level: 1, legendary: false },
      { id: 2, lesson_id: 2, title: "At the café", status: "available", xp: 15, crown_level: 0, legendary: false },
      { id: 3, lesson_id: 3, title: "Everyday essentials", status: "locked", xp: 15, crown_level: 0, legendary: false },
    ],
  },
];

describe("LearningPath", () => {
  it("renders lock/unlock progression, crown stars without '1 crown' text, and handles skill selection", async () => {
    const user = userEvent.setup();
    const start = vi.fn();
    const setIndex = vi.fn();

    render(
      <LearningPath
        course="Italian"
        flag="it"
        units={UNITS}
        index={0}
        setIndex={setIndex}
        start={start}
        busy={false}
      />,
    );

    expect(screen.queryByText(/1 crown/i)).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Completed, 1 of 5 crown levels" })).toBeInTheDocument();

    const completedNode = screen.getByRole("button", { name: "Say hello, completed" });
    const availableNode = screen.getByRole("button", { name: "At the café, available" });
    const lockedNode = screen.getByRole("button", { name: "Everyday essentials, locked" });

    expect(lockedNode).toHaveAttribute("aria-disabled", "true");
    expect(availableNode).toHaveAttribute("aria-disabled", "false");

    await user.click(completedNode);
    expect(start).toHaveBeenCalledWith(UNITS[0].skills[0]);

    await user.click(screen.getByRole("button", { name: /Start lesson/i }));
    expect(start).toHaveBeenCalledWith(UNITS[0].skills[1]);

    await user.click(screen.getByRole("button", { name: "Timed sprint: At the café" }));
    expect(start).toHaveBeenCalledWith(UNITS[0].skills[1], "timed");

    await user.click(screen.getByRole("button", { name: "Legendary challenge: At the café" }));
    expect(start).toHaveBeenCalledWith(UNITS[0].skills[1], "legendary");

    await user.click(screen.getByRole("button", { name: /Continue learning/i }));
    expect(setIndex).toHaveBeenCalledWith(0);

    expect(screen.getByText("Next")).toBeInTheDocument();
    expect(screen.getByText("Completed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Next stop: At the café in Unit 1/i }));
    expect(start).toHaveBeenCalledWith(UNITS[0].skills[1]);
  });
});

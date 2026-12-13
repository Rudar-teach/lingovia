import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Player } from "../components/Player";
import type { Feedback, Session } from "../lib/api";

const mockApi = vi.fn();
vi.mock("../lib/api", async () => {
  const actual = await vi.importActual<typeof import("../lib/api")>("../lib/api");
  return {
    ...actual,
    api: (...args: unknown[]) => mockApi(...args),
  };
});

vi.mock("../components/HintButton", () => ({
  HintButton: () => <div data-testid="hint-button">3 / 3 hints</div>,
}));

function makeSession(overrides: Partial<Session> = {}): Session {
  return {
    id: "sess-1",
    lesson_id: 3,
    language: "Italian",
    title: "At the café",
    position: 0,
    total: 1,
    status: "active",
    awarded: 0,
    hearts: 5,
    streak: 7,
    mode: "normal",
    sprint_xp: 0,
    exercise: {
      id: 11,
      kind: "choice",
      prompt: "Choose the correct meaning",
      text: "Un caffè",
      options: ["A coffee", "See you later", "My pleasure"],
    },
    ...overrides,
  };
}

describe("Player", () => {
  beforeEach(() => {
    mockApi.mockReset();
    localStorage.setItem("lingovia-audio", "off");
  });

  it("handles wrong answer heart deduction, correct answer, and lesson completion", async () => {
    const user = userEvent.setup();
    const exit = vi.fn();
    const initial = makeSession();

    const wrongFeedback: Feedback = {
      correct: false,
      solution: "A coffee",
      sprint_xp_awarded: 0,
      session: makeSession({ hearts: 4 }),
    };
    const rightFeedback: Feedback = {
      correct: true,
      solution: "A coffee",
      sprint_xp_awarded: 0,
      session: makeSession({ position: 1, hearts: 4, exercise: null }),
    };
    const completedSession = makeSession({
      position: 1,
      status: "completed",
      awarded: 15,
      hearts: 4,
      total_xp: 135,
      daily_xp: 30,
      goal: 30,
      rank: 2,
      next_skill: "Everyday essentials",
      exercise: null,
    });

    mockApi
      .mockResolvedValueOnce(wrongFeedback)
      .mockResolvedValueOnce(rightFeedback)
      .mockResolvedValueOnce(completedSession);

    render(<Player initial={initial} exit={exit} />);

    // Wrong answer deducts heart
    await user.click(screen.getByRole("button", { name: /See you later/i }));
    await user.click(screen.getByRole("button", { name: /Check answer/i }));

    expect(await screen.findByText(/Let’s try that again/i)).toBeInTheDocument();
    expect(screen.getByText("Correct answer: A coffee")).toBeInTheDocument();
    expect(document.querySelector(".lesson-progress .heart")?.textContent).toBe("4");

    // Retry and submit correct answer
    await user.click(screen.getByRole("button", { name: /Try again/i }));
    await user.click(screen.getByRole("button", { name: /A coffee/i }));
    await user.click(screen.getByRole("button", { name: /Check answer/i }));

    expect(await screen.findByText("Nicely done!")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Continue/i }));

    // Complete lesson dialog
    const dialog = await screen.findByRole("dialog", { name: "Lesson complete!" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText("+15 XP")).toBeInTheDocument();
    expect(screen.getByText(/Unlocked next:/)).toBeInTheDocument();
    expect(document.querySelectorAll(".confetti-burst i").length).toBeGreaterThan(0);

    // Optional Café Rush button appears after Italian "At the café"
    await user.click(screen.getByRole("button", { name: /Play Café Rush/i }));
    expect(await screen.findByRole("dialog", { name: "Café Rush" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close Café Rush" }));

    await user.click(screen.getByRole("button", { name: /Back to learning path/i }));
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("hides hints in Legendary mode and awards sprint XP in Timed mode", async () => {
    const user = userEvent.setup();
    render(<Player initial={makeSession({ mode: "legendary" })} exit={vi.fn()} />);

    expect(screen.queryByTestId("hint-button")).not.toBeInTheDocument();
    expect(screen.getByText("No hints in Legendary")).toBeInTheDocument();

    // Timed mode awards sprint XP on answer
    const timedFeedback: Feedback = {
      correct: true,
      solution: "A coffee",
      sprint_xp_awarded: 2,
      session: makeSession({ mode: "timed", position: 1, sprint_xp: 2, exercise: null }),
    };
    mockApi.mockResolvedValueOnce(timedFeedback);

    render(<Player initial={makeSession({ mode: "timed" })} exit={vi.fn()} />);
    await user.click(screen.getAllByRole("button", { name: /A coffee/i })[1]);
    await user.click(screen.getAllByRole("button", { name: /Check answer/i })[1]);

    await waitFor(() => {
      expect(screen.getByText("+2 Sprint XP")).toBeInTheDocument();
    });
  });
});

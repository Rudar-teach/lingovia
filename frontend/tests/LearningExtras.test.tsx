import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  ClassroomModal,
  ConjugationModal,
  GemsModal,
  ShopModal,
  StoriesModal,
  UnitGuideModal,
} from "../components/LearningExtras";
import type { Dashboard, Unit } from "../lib/api";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.removeAttribute("open");
  };
});

const SAMPLE_DASHBOARD: Dashboard = {
  username: "tester",
  social_available: true,
  consented: true,
  metrics: false,
  course: { id: 7, name: "Italian", level: "A1", flag: "it", locale: "it-IT" },
  learner: {
    id: 1,
    name: "tester",
    xp: 120,
    hearts: 5,
    streak: 7,
    gems: 250,
    goal: 30,
    daily_xp: 15,
  },
  units: [],
  board: [],
  inventory: {
    streak_freezes: 1,
    xp_boost_until: 0,
    xp_boost_active: false,
    xp_boost_seconds: 0,
    pip_outfit: "classic",
    wager_active: 0,
    wager_start_day: null,
    wager_ready: false,
  },
  badges: [],
  phrase: { italian: "Buongiorno", english: "Good morning" },
};

const SAMPLE_UNIT: Unit = {
  id: 1,
  title: "First steps",
  description: "Greetings and cafe basics.",
  skills: [
    { id: 1, lesson_id: 1, title: "Say hello", status: "completed", xp: 15 },
    { id: 2, lesson_id: 2, title: "At the café", status: "available", xp: 15 },
  ],
};

describe("LearningExtras", () => {
  it("renders ShopModal items and UnitGuideModal grammar notes", () => {
    render(<ShopModal data={SAMPLE_DASHBOARD} close={vi.fn()} updated={vi.fn()} />);
    expect(screen.getByText(/Streak Freeze/i)).toBeInTheDocument();
    expect(screen.getByText(/2× XP Booster/i)).toBeInTheDocument();
    expect(screen.getByText(/Explorer Pip Outfit/i)).toBeInTheDocument();

    render(
      <UnitGuideModal
        course="Italian"
        locale="it-IT"
        unit={SAMPLE_UNIT}
        unitNumber={1}
        close={vi.fn()}
      />,
    );
    expect(screen.getByText(/Print \/ Save PDF Cheat Sheet/i)).toBeInTheDocument();
  });

  it("keeps unavailable actions out of the tab order", () => {
    const modal = (data: Dashboard) => <ClassroomModal data={data} close={vi.fn()} updated={vi.fn()} />;
    const guest = { ...SAMPLE_DASHBOARD, demo: true };
    const view = render(modal(guest));
    expect(screen.getByRole("link", { name: "Log in" })).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    for (const data of [{ ...guest, cloud_unavailable: true }, { ...SAMPLE_DASHBOARD, temporary: true }, { ...SAMPLE_DASHBOARD, social_available: undefined }]) {
      view.rerender(modal(data));
      expect(screen.queryByRole("link")).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
    }
  });

  it("checks verb conjugations, renders stories and classrooms", async () => {
    const user = userEvent.setup();
    render(<ConjugationModal course="Italian" close={vi.fn()} />);
    const inputs = screen.getAllByRole("textbox");
    await user.type(inputs[0], "sono");
    await user.click(screen.getByRole("button", { name: /Check conjugations/i }));
    expect(screen.getByText("siamo")).toBeInTheDocument();

    render(<StoriesModal course="Italian" storiesDone={[]} close={vi.fn()} completed={vi.fn()} />);
    expect(screen.getByText(/Morning Café in Italian/i)).toBeInTheDocument();

    render(<ClassroomModal data={SAMPLE_DASHBOARD} close={vi.fn()} updated={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();

    render(<GemsModal data={SAMPLE_DASHBOARD} close={vi.fn()} updated={vi.fn()} openShop={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Claim Day 1 \(\+100 gems\)/i })).toBeInTheDocument();
    expect(screen.getByText("+200")).toBeInTheDocument();
    expect(screen.getByText("+1000")).toBeInTheDocument();
  });
});

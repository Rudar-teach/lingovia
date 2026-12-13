import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Welcome } from "../components/Welcome";

const mockApi = vi.fn();
vi.mock("../lib/api", async () => {
  const actual = await vi.importActual<typeof import("../lib/api")>("../lib/api");
  return {
    ...actual,
    api: (...args: unknown[]) => mockApi(...args),
  };
});

const COURSES = [
  {
    id: 2,
    name: "English",
    native: "American English",
    locale: "en-US",
    flag: "us",
    lessons: 12,
    exercises: 60,
    goals: ["Introduce yourself", "Order a drink", "Ask for directions"],
  },
  {
    id: 3,
    name: "Spanish",
    native: "Español",
    locale: "es-ES",
    flag: "es",
    lessons: 12,
    exercises: 60,
    goals: ["Greet someone", "Order in a café", "Find the station"],
  },
];

const SIGNED_OUT_DASHBOARD = {
  username: null,
  demo: false,
  consented: false,
  metrics: false,
  course: { id: 2, name: "English", level: "Beginner", flag: "us", locale: "en-US" },
  learner: { id: 1, name: "Guest", xp: 0, hearts: 5, streak: 0, gems: 250, goal: 30, daily_xp: 0 },
  units: [],
  board: [],
  badges: [],
  phrase: { italian: "", english: "" },
};

describe("Welcome", () => {
  beforeEach(() => {
    mockApi.mockReset();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hash: "",
        search: "",
        assign: vi.fn(),
        replace: vi.fn(),
      },
    });
  });

  it("opens auth gate on Start learning and starts Try demo for chosen course", async () => {
    const user = userEvent.setup();
    mockApi.mockImplementation(async (path: string, method = "GET") => {
      if (path === "/courses") return COURSES;
      if (path === "/dashboard") return SIGNED_OUT_DASHBOARD;
      if (path === "/auth/demo" && method === "POST") return { username: "Demo visitor", demo: true };
      return {};
    });

    render(<Welcome />);

    const spanishCard = await screen.findByRole("button", { name: /Spanish/i });
    await user.click(spanishCard);
    expect(screen.getByRole("heading", { name: "Spanish" })).toBeInTheDocument();

    // Auth gate when clicking Start learning signed out
    await user.click(screen.getByRole("button", { name: /Start learning/i }));
    expect(await screen.findByRole("dialog", { name: "Create your account" })).toBeInTheDocument();
    expect(screen.getByText("Sign in first to start learning Spanish.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close dialog" }));

    // Selecting a language on the guest picker creates the session.
    await user.click(screen.getByRole("button", { name: "Try demo" }));
    await waitFor(() => {
      expect(mockApi).not.toHaveBeenCalledWith("/auth/demo", "POST", expect.anything());
      expect(window.location.assign).toHaveBeenCalledWith("/learn/?preview=1&course=3");
    });
  });

  it("shows signed-in course entry and hides auth/demo gates", async () => {
    mockApi.mockImplementation(async (path: string) => {
      if (path === "/courses") return COURSES;
      if (path === "/dashboard") {
        return {
          ...SIGNED_OUT_DASHBOARD,
          username: "alice",
          consented: true,
          course: { id: 3, name: "Spanish", level: "Beginner", flag: "es", locale: "es-ES" },
        };
      }
      return {};
    });

    render(<Welcome />);

    expect(await screen.findByRole("button", { name: /Open course/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try demo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /alice’s path/i })).toBeInTheDocument();
  });
});

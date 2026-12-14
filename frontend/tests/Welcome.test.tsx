import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "../components/Chrome";
import { GuideAccess } from "../components/GuideAccess";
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
      expect(mockApi).toHaveBeenCalledWith("/auth/demo", "POST", { course_id: 3 });
      expect(window.location.assign).toHaveBeenCalledWith("/learn/?course=3#learn");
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

  it("keeps Log in and Sign up visible and opens ?auth=login when cloud storage is paused", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        hash: "",
        search: "?auth=login",
        assign: vi.fn(),
        replace: vi.fn(),
      },
    });
    mockApi.mockImplementation(async (path: string) => {
      if (path === "/courses") return COURSES;
      if (path === "/dashboard") {
        return { ...SIGNED_OUT_DASHBOARD, cloud_unavailable: true };
      }
      return {};
    });

    render(<Welcome />);

    const dialog = await screen.findByRole("dialog", { name: "Welcome back" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText(/Cloud storage is paused right now/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close dialog" }));

    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start learning/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Already have an account\? Log in/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(await screen.findByRole("dialog", { name: "Create your account" })).toBeInTheDocument();
  });

  it("preserves signed-in temporary account navigation without overwriting with demo", async () => {
    mockApi.mockImplementation(async (path: string) => {
      if (path === "/courses") return COURSES;
      if (path === "/dashboard") {
        return {
          ...SIGNED_OUT_DASHBOARD,
          username: "alice",
          temporary: true,
          cloud_unavailable: true,
          consented: true,
          course: { id: 3, name: "Spanish", level: "Beginner", flag: "es", locale: "es-ES" },
        };
      }
      return {};
    });

    render(<Welcome />);

    expect(await screen.findByRole("link", { name: /alice’s path/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open course/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Try browser demo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Sign up" })).not.toBeInTheDocument();
  });

  it("shows Log in and Sign up in GuideAccess and demo Header even when cloud storage is paused", async () => {
    const user = userEvent.setup();
    mockApi.mockImplementation(async (path: string) => {
      if (path === "/dashboard") {
        return { ...SIGNED_OUT_DASHBOARD, cloud_unavailable: true, temporary: true };
      }
      return {};
    });

    render(
      <>
        <Header
          timer=""
          account="Demo visitor"
          demo
          page="learn"
          learner={SIGNED_OUT_DASHBOARD.learner}
          go={vi.fn()}
          open={vi.fn()}
        />
        <GuideAccess>
          <div>Unlocked guide</div>
        </GuideAccess>
      </>,
    );

    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign up" })).toBeInTheDocument();

    const loginBtn = await screen.findByRole("button", { name: "Log in" });
    expect(screen.getByRole("button", { name: "Sign up" })).toBeInTheDocument();
    await user.click(loginBtn);
    expect(await screen.findByRole("dialog", { name: "Welcome back" })).toBeInTheDocument();
  });
});

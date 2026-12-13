import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CafeRush } from "../components/CafeRush";

vi.mock("../lib/speech", () => ({
  hasSpeech: () => false,
  speakText: vi.fn(() => false),
  stopSpeaking: vi.fn(),
}));

vi.mock("../lib/sound", () => ({
  playChime: vi.fn(),
}));

describe("CafeRush mini-game", () => {
  it("plays 3 Italian orders, toggles captions, gives instant feedback, and shows missed-word recap", async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    const onContinueNext = vi.fn();
    render(<CafeRush close={close} onContinueNext={onContinueNext} />);

    expect(screen.getByRole("dialog", { name: "Café Rush" })).toBeInTheDocument();
    expect(screen.getByText(/Untimed mini-game · Order 1 of 3/i)).toBeInTheDocument();
    expect(screen.getByText("“Un tè, per favore.”")).toBeInTheDocument();

    // Captions toggle works
    await user.click(screen.getByRole("button", { name: /Captions on/i }));
    expect(screen.queryByText("“Un tè, per favore.”")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Captions off/i }));
    expect(screen.getByText("“Un tè, per favore.”")).toBeInTheDocument();

    // Order 1: Wrong choice -> instant feedback with translation
    await user.click(screen.getByRole("button", { name: /Coffee \(key 2\)/i }));
    expect(screen.getByText(/Not quite — you tapped Coffee\./i)).toBeInTheDocument();
    expect(screen.getByText(/“A tea, please\.”/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next order/i }));

    // Order 2: Correct choice (Un caffè)
    expect(screen.getByText("“Un caffè, per favore.”")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Coffee \(key 2\)/i }));
    expect(screen.getByText(/Esatto!/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Next order/i }));

    // Order 3: Correct choice (Acqua)
    expect(screen.getByText("“Acqua, per favore.”")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Water \(key 3\)/i }));
    await user.click(screen.getByRole("button", { name: /See recap/i }));

    // Recap shows score + missed words
    expect(screen.getByText("2/3 orders served")).toBeInTheDocument();
    expect(screen.getByText("Missed words recap")).toBeInTheDocument();
    expect(screen.getByText("Un tè, per favore.")).toBeInTheDocument();

    // Can continue to next lesson cleanly
    await user.click(screen.getByRole("button", { name: /Continue to next lesson/i }));
    expect(onContinueNext).toHaveBeenCalledTimes(1);
  });

  it("supports keyboard shortcuts (1-6, Enter, Escape)", async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(<CafeRush close={close} />);

    // Key 1 selects Tea (correct for Order 1)
    await user.keyboard("1");
    expect(screen.getByText(/Esatto!/i)).toBeInTheDocument();

    // Enter advances to Order 2
    await user.keyboard("{Enter}");
    expect(screen.getByText("“Un caffè, per favore.”")).toBeInTheDocument();

    // Escape closes cleanly
    await user.keyboard("{Escape}");
    expect(close).toHaveBeenCalledTimes(1);
  });
});

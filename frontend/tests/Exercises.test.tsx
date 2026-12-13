import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Exercises } from "../components/Exercises";
import type { Exercise } from "../lib/api";

describe("Exercises", () => {
  it("handles multiple choice selection and wrong-state styling", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const item: Exercise = {
      id: 1,
      kind: "choice",
      prompt: "Choose the correct meaning",
      text: "Un caffè",
      options: ["A coffee", "See you later", "My pleasure"],
    };

    const { rerender } = render(
      <Exercises language="Italian" item={item} disabled={false} change={onChange} />,
    );

    const option = screen.getByRole("button", { name: /A coffee/i });
    await user.click(option);
    expect(onChange).toHaveBeenLastCalledWith("A coffee");
    expect(option).toHaveAttribute("aria-pressed", "true");

    rerender(
      <Exercises
        language="Italian"
        item={item}
        disabled={true}
        incorrect={true}
        change={onChange}
      />,
    );
    expect(screen.getByRole("button", { name: /A coffee/i })).toHaveClass("wrong");
  });

  it("handles word bank add and remove interactions", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const item: Exercise = {
      id: 2,
      kind: "bank",
      prompt: "Translate into English",
      text: "Un tè per favore",
      words: ["tea", "A", "please", "green"],
    };

    render(<Exercises language="Italian" item={item} disabled={false} change={onChange} />);

    await user.click(screen.getByRole("button", { name: "A" }));
    expect(onChange).toHaveBeenLastCalledWith("A");

    await user.click(screen.getByRole("button", { name: "tea" }));
    await user.click(screen.getByRole("button", { name: "please" }));
    expect(onChange).toHaveBeenLastCalledWith("A tea please");

    const slot = screen.getByLabelText("Your translation");
    const placedTea = slot.querySelector("button.selected");
    expect(placedTea).not.toBeNull();
    await user.click(placedTea!);
    expect(onChange).toHaveBeenLastCalledWith("tea please");
  });

  it("handles match pairs and reset pairs", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const item: Exercise = {
      id: 3,
      kind: "match",
      prompt: "Match the pairs",
      left: ["Ciao", "Grazie"],
      right: ["Thanks", "Hello"],
    };

    render(<Exercises language="Italian" item={item} disabled={false} change={onChange} />);

    await user.click(screen.getByRole("button", { name: "Ciao" }));
    await user.click(screen.getByRole("button", { name: "Hello" }));
    expect(onChange).not.toHaveBeenCalledWith(expect.anything());

    await user.click(screen.getByRole("button", { name: "Grazie" }));
    await user.click(screen.getByRole("button", { name: "Thanks" }));
    expect(onChange).toHaveBeenLastCalledWith({ Ciao: "Hello", Grazie: "Thanks" });

    await user.click(screen.getByRole("button", { name: /Reset pairs/i }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("handles fill in the blank selection", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const item: Exercise = {
      id: 4,
      kind: "blank",
      prompt: "Fill in the blank",
      text: "Un caffè, per ___!",
      options: ["favore", "notte", "tempo"],
    };

    render(<Exercises language="Italian" item={item} disabled={false} change={onChange} />);

    await user.click(screen.getByRole("button", { name: /favore/i }));
    expect(onChange).toHaveBeenLastCalledWith("favore");
  });

  it("handles typed answer input and whitespace clearing", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const item: Exercise = {
      id: 5,
      kind: "typed",
      prompt: "Write thank you in Italian",
      text: "Write “thank you” in Italian.",
    };

    render(<Exercises language="Italian" item={item} disabled={false} change={onChange} />);

    const box = screen.getByRole("textbox", { name: "Your answer in Italian" });
    await user.type(box, "grazie");
    expect(onChange).toHaveBeenLastCalledWith("grazie");

    await user.clear(box);
    await user.type(box, "   ");
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

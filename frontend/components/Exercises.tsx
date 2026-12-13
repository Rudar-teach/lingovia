import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import type { Exercise, Value } from "../lib/api";

export function Exercises({
  language,
  item,
  disabled,
  incorrect = false,
  change,
}: {
  language: string;
  item: Exercise;
  disabled: boolean;
  incorrect?: boolean;
  change: (v: Value | null) => void;
}) {
  const [choice, setChoice] = useState("");
  const [words, setWords] = useState<number[]>([]);
  const [left, setLeft] = useState("");
  const [pairs, setPairs] = useState<Record<string, string>>({});
  function bank(next: number[]) {
    setWords(next);
    change(next.length ? next.map((i) => item.words![i]).join(" ") : null);
  }
  function pair(right: string) {
    const next = { ...pairs, [left]: right };
    setPairs(next);
    setLeft("");
    change(Object.keys(next).length === item.left!.length ? next : null);
  }
  function choose(v: string) {
    setChoice(v);
    change(v.trim() ? v : null);
  }
  return (
    <fieldset disabled={disabled} className="exercise-controls">
      <legend className="sr-only">{item.prompt}</legend>
      {item.text && (
        <div className="prompt-row">
          <img src="/art/pip.webp" width="97" height="97" decoding="async" alt="Pip" />
          <div className="speech">{item.text}</div>
        </div>
      )}
      {(item.kind === "choice" || item.kind === "blank") && (
        <div className="choices">
          {item.options?.map((v, i) => (
            <button
              key={v}
              className={
                "choice " +
                (choice === v
                  ? incorrect
                    ? "selected wrong"
                    : "selected"
                  : "")
              }
              aria-pressed={choice === v}
              onClick={() => choose(v)}
            >
              <span>{i + 1}</span>
              {v}
              {choice === v && (incorrect ? <X size={18} /> : <Check size={18} />)}
            </button>
          ))}
        </div>
      )}
      {item.kind === "typed" && (
        <textarea
          autoFocus
          maxLength={512}
          aria-label={"Your answer in " + language}
          placeholder={"Type in " + language + "…"}
          value={choice}
          onChange={(e) => choose(e.target.value)}
          rows={3}
        />
      )}
      {item.kind === "bank" && (
        <>
          <div className="word-slot" aria-label="Your translation">
            {words.length === 0 && <span>Tap words to build your answer</span>}
            {words.map((i) => (
              <button
                className="word selected word-arrived"
                key={i}
                onClick={() => bank(words.filter((n) => n !== i))}
              >
                {item.words![i]}
              </button>
            ))}
          </div>
          <div className="word-bank">
            {item.words?.map((v, i) => (
              <button
                key={i}
                disabled={words.includes(i)}
                className={words.includes(i) ? "word word-used" : "word"}
                onClick={() => bank([...words, i])}
              >
                {v}
              </button>
            ))}
          </div>
        </>
      )}
      {item.kind === "match" && (
        <>
          <p className="instruction">
            Choose an expression, then its matching meaning.
          </p>
          <div className="pairs">
            <div>
              {item.left?.map((v, i) => (
                <button
                  className={"word " + (left === v ? "selected" : "")}
                  disabled={v in pairs}
                  key={v}
                  onClick={() => setLeft(v)}
                >
                  {v}
                  {v in pairs && <small>{i + 1}</small>}
                </button>
              ))}
            </div>
            <div>
              {item.right?.map((v) => (
                <button
                  className="word"
                  disabled={!left || Object.values(pairs).includes(v)}
                  key={v}
                  onClick={() => pair(v)}
                >
                  {v}
                  {Object.values(pairs).includes(v) && (
                    <small>
                      {item.left!.indexOf(
                        Object.keys(pairs).find((k) => pairs[k] === v)!,
                      ) + 1}
                    </small>
                  )}
                </button>
              ))}
            </div>
          </div>
          <button
            className="text-link"
            onClick={() => {
              setPairs({});
              setLeft("");
              change(null);
            }}
          >
            <RotateCcw size={14} /> Reset pairs
          </button>
        </>
      )}
    </fieldset>
  );
}

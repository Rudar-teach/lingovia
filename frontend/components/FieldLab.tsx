import { useEffect, useRef, useState } from "react";
import { speak, vocabulary } from "../lib/field";
const glyphs: Record<string, string[]> = {
  ニ: ["M20 32 L78 32", "M12 71 L87 71"],
  い: ["M25 20 Q19 65 34 74 L40 63", "M65 29 Q78 42 80 60"],
  ㄱ: ["M18 25 L78 25 L78 78"],
  ㄴ: ["M20 25 L20 76 L80 76"],
};
export function FieldLab() {
  const [glyph, G] = useState("ニ"),
    [version, J] = useState(0),
    [roman, R] = useState(1),
    [trace, T] = useState<string[]>([]),
    [recording, S] = useState(false),
    [voice, V] = useState(""),
    [photo, P] = useState(""),
    [target, Q] = useState(0),
    [msg, M] = useState(""),
    [mouth, U] = useState("a");
  const recorder = useRef<MediaRecorder | null>(null),
    stream = useRef<MediaStream | null>(null),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(
    () => () => {
      if (voice) URL.revokeObjectURL(voice);
    },
    [voice],
  );
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  async function record() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      const src = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        src.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = src;
      const r = new MediaRecorder(src),
        chunks: Blob[] = [];
      recorder.current = r;
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        src.getTracks().forEach((t) => t.stop());
        if (alive.current) {
          V(URL.createObjectURL(new Blob(chunks, { type: r.mimeType })));
          S(false);
        }
      };
      r.start();
      S(true);
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 30000);
    } catch {
      stream.current?.getTracks().forEach((t) => t.stop());
      M(
        "Microphone unavailable. Allow microphone access in this browser to record.",
      );
    }
  }
  return (
    <>
      <section className="field-panel">
        <h2>Voice postcard</h2>
        <p>Saludos desde Madrid. Hoy estoy en la plaza.</p>
        <audio
          controls
          src="/audio/postcard.wav"
          aria-label="Reference reading"
        />
        <p>Record up to 30 seconds. Your audio stays in this tab.</p>
        <button onClick={record}>
          {recording ? "Stop recording" : "Record my reading"}
        </button>
        {voice && (
          <>
            <audio controls src={voice} aria-label="Your recording" />
            <button onClick={() => V("")}>Discard recording</button>
          </>
        )}
      </section>
      <section className="field-panel">
        <h2>Script studio</h2>
        <label>
          Trace a character
          <select
            value={glyph}
            onChange={(e) => {
              G(e.target.value);
              T([]);
            }}
          >
            {Object.keys(glyphs).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <svg
          className="tracepad"
          viewBox="0 0 100 100"
          aria-label="Trace character with pointer"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const box = e.currentTarget.getBoundingClientRect();
            T((a) => [
              ...a,
              "M" +
                ((e.clientX - box.left) * 100) / box.width +
                " " +
                ((e.clientY - box.top) * 100) / box.height,
            ]);
          }}
          onPointerMove={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const b = e.currentTarget.getBoundingClientRect();
            T((a) =>
              a.map((p, i) =>
                i === a.length - 1
                  ? p +
                    " L" +
                    ((e.clientX - b.left) * 100) / b.width +
                    " " +
                    ((e.clientY - b.top) * 100) / b.height
                  : p,
              ),
            );
          }}
        >
          {glyphs[glyph].map((d, i) => (
            <path
              key={glyph + version + i}
              className="stroke-guide"
              style={{ animationDelay: i * 0.8 + "s" }}
              d={d}
              pathLength={1}
            />
          ))}
          {trace.map((d, i) => (
            <path key={i} stroke="#dc7239" strokeWidth="3" fill="none" d={d} />
          ))}
        </svg>
        <button
          onClick={() => {
            J(version + 1);
            T([]);
          }}
        >
          Replay stroke order
        </button>
        <label>
          Reading support{" "}
          <input
            type="range"
            min="0"
            max="2"
            value={roman}
            onChange={(e) => R(+e.target.value)}
          />
        </label>
        {[
          ["駅", "eki", "station"],
          ["水", "mizu", "water"],
          ["물", "mul", "water"],
          ["역", "yeok", "station"],
        ].map(([w, r, m]) => (
          <p key={w}>
            <b>{w}</b> {roman === 2 ? r : roman === 1 ? r[0] + "…" : ""} · {m}
          </p>
        ))}
      </section>
      <section className="field-panel">
        <h2>Pronunciation mirror</h2>
        <p>Spanish vowels · watch the opening between the lips.</p>
        <svg
          className="mouth"
          viewBox="0 0 150 82"
          role="img"
          aria-label={"Side view of lips for " + mouth}
        >
          <path
            d="M8 5 Q95 1 118 27 L137 34 L116 38 Q79 26 38 39"
            fill="#e8a078"
          />
          <g
            style={{
              transform:
                "translateY(" +
                { a: 18, i: 2, u: 8 }[mouth as "a" | "i" | "u"] +
                "px)",
              transition: "transform .5s",
            }}
          >
            <path
              d="M36 42 Q80 37 117 41 L138 42 Q130 54 112 54 Q68 72 17 65"
              fill="#d78568"
            />
            <path
              d="M44 44 Q75 36 100 46"
              fill="none"
              stroke="#c35d62"
              strokeWidth="5"
            />
          </g>
        </svg>
        {["a", "i", "u"].map((v) => (
          <button
            key={v}
            onClick={() => {
              U(v);
              speak(v);
            }}
          >
            {v}
          </button>
        ))}
        <p>
          {mouth === "a"
            ? "Open your jaw comfortably."
            : mouth === "i"
              ? "Keep your lips spread and your jaw nearly closed."
              : "Round your lips and bring them forward."}
        </p>
      </section>
      <section className="field-panel">
        <h2>Camera vocabulary hunt</h2>
        <p>
          Find {["water", "a book", "a lamp"][target]} and photograph it. The
          image stays on this device. Check the label yourself.
        </p>
        <input
          aria-label="Photograph object"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 10e6) {
              M("Choose a JPEG, PNG or WebP under 10 MB.");
              return;
            }
            try {
              // Some browsers omit the MIME type for WebP files picked from disk.
              const bytes = new Uint8Array(await f.slice(0, 12).arrayBuffer());
              const header = String.fromCharCode(...bytes);
              let mime = "";
              if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
                mime = "image/jpeg";
              if (header.startsWith("\x89PNG\r\n\x1a\n")) mime = "image/png";
              if (header.startsWith("RIFF") && header.slice(8) === "WEBP")
                mime = "image/webp";
              if (!mime) {
                M("Choose a JPEG, PNG or WebP image.");
                return;
              }
              P(URL.createObjectURL(new Blob([f], { type: mime })));
              M("");
            } catch {
              M("Could not read this photo. Choose it again.");
            }
          }}
        />
        {photo && (
          <>
            <img
              className="hunt-photo"
              src={photo}
              alt="Your object for this round"
            />
            {[vocabulary[0], vocabulary[7], vocabulary[8]].map(([term], i) => (
              <button
                key={term}
                onClick={() => {
                  if (i === target) {
                    P("");
                    Q((i + 1) % 3);
                    M("Correct · " + term);
                  } else M("Try another label.");
                }}
              >
                {term}
              </button>
            ))}
          </>
        )}
      </section>
      {msg && <p role="status">{msg}</p>}
    </>
  );
}

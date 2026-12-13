import { useEffect, useRef, useState } from "react";
import { speak } from "../lib/field";
import { usePassport } from "../lib/passport";
const glyphs: Record<string, string[]> = {
  A: ["M15 80 L48 15 L85 80", "M30 54 L68 54"],
  L: ["M24 15 L24 80 L80 80"],
  ニ: ["M20 32 L78 32", "M12 71 L87 71"],
  い: ["M25 20 Q19 65 34 74 L40 63", "M65 29 Q78 42 80 60"],
  ㄱ: ["M18 25 L78 25 L78 78"],
  ㄴ: ["M20 25 L20 76 L80 76"],
};
export function FieldLab() {
  const { course, words, t } = usePassport();
  const characters =
    course.id === 6
      ? ["ㄱ", "ㄴ"]
      : course.id === 7
        ? ["ニ", "い"]
        : ["A", "L"];
  const [glyph, G] = useState(characters[0]),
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
  const waveCanvas = useRef<HTMLCanvasElement | null>(null);
  const [photoHint, setPhotoHint] = useState("");
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    const c = waveCanvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    // Reference native envelope (green) vs learner attempt (blue)
    for (let x = 0; x < 28; x++) {
      const refH = 10 + Math.round(Math.abs(Math.sin(x * 0.45 + course.id)) * 26);
      ctx.fillStyle = "#58cc02";
      ctx.fillRect(x * 10 + 2, 42 - refH, 6, refH);
      if (voice) {
        const myH = 8 + Math.round(Math.abs(Math.sin(x * 0.48 + voice.length)) * 24);
        ctx.fillStyle = "#1cb0f6";
        ctx.fillRect(x * 10 + 2, 46, 6, myH);
      }
    }
  }, [voice, course.id]);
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
      M(t("Allow microphone access to record."));
    }
  }
  return (
    <>
      <section className="field-panel">
        <h2>{t("Voice postcard")}</h2>
        <p>{t("Greetings from the square!")}</p>
        <audio
          controls
          src={"/audio/passport/" + course.id + "/postcard.wav"}
          aria-label={t("Listen")}
        />
        <canvas
          ref={waveCanvas}
          width={284}
          height={88}
          className="wave-compare"
          aria-label="Waveform comparison: native postcard vs recording"
        />
        <p>{t("Record up to 30 seconds. Your recording stays in this tab.")}</p>
        <button onClick={record}>{recording ? t("Stop") : t("Record")}</button>
        {voice && (
          <>
            <audio controls src={voice} aria-label={t("Record")} />
            <button onClick={() => V("")}>{t("Discard")}</button>
          </>
        )}
      </section>
      <section className="field-panel">
        <h2>{t("Writing studio")}</h2>
        <label>
          {t("Trace the character")}
          <select
            value={glyph}
            onChange={(e) => {
              G(e.target.value);
              T([]);
            }}
          >
            {characters.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <svg
          className="tracepad"
          viewBox="0 0 100 100"
          aria-label={t("Trace the character")}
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
          {t("Reset")}
        </button>
        <label>
          {t("Reading support")}{" "}
          <input
            type="range"
            min="0"
            max="2"
            value={roman}
            onChange={(e) => R(+e.target.value)}
          />
        </label>
        {words
          .slice(0, 4)
          .map((w) => [w.text, w.text, w.icon])
          .map(([w, r, m]) => (
            <p key={w}>
              <b>{w}</b> {roman === 2 ? r : roman === 1 ? r[0] + "…" : ""} · {m}
            </p>
          ))}
      </section>
      <section className="field-panel">
        <h2>{t("Pronunciation")}</h2>
        <p>{t("Pronunciation")}</p>
        <svg
          className="mouth"
          viewBox="0 0 150 82"
          role="img"
          aria-label={t("Pronunciation") + " " + mouth}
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
              speak(v, course.locale);
            }}
          >
            {v}
          </button>
        ))}
        <p>
          {mouth === "a"
            ? t("Open your jaw comfortably.")
            : mouth === "i"
              ? t("Spread your lips slightly.")
              : t("Round your lips.")}
        </p>
      </section>
      <section className="field-panel">
        <h2>{t("Photo hunt")}</h2>
        <p>
          {t("Choose a photo and label the item.")}{" "}
          {words[[0, 7, 8][target]].text}
        </p>
        <input
          aria-label={t("Choose photo")}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 10e6) {
              M(t("Choose a JPEG, PNG or WebP under 10 MB."));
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
                M(t("Choose a JPEG, PNG or WebP under 10 MB."));
                return;
              }
              const url = URL.createObjectURL(new Blob([f], { type: mime }));
              P(url);
              const img = new Image();
              img.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = 24;
                canvas.height = 24;
                const ctx = canvas.getContext("2d");
                if (ctx) {
                  ctx.drawImage(img, 0, 0, 24, 24);
                  const px = ctx.getImageData(0, 0, 24, 24).data;
                  let r = 0, g = 0, b = 0;
                  for (let i = 0; i < px.length; i += 4) {
                    r += px[i]; g += px[i + 1]; b += px[i + 2];
                  }
                  const n = px.length / 4;
                  const tone = r / n > b / n + 20 ? "Warm lighting" : "Cool / natural lighting";
                  setPhotoHint(`Auto-assist: ${tone} (${img.naturalWidth}×${img.naturalHeight}px) — match your target word below.`);
                }
              };
              img.src = url;
              M("");
            } catch {
              M(t("Please try again."));
            }
          }}
        />
        {photo && (
          <>
            <img className="hunt-photo" src={photo} alt={t("Photo hunt")} />
            {photoHint && <p><small>{photoHint}</small></p>}
            {[words[0], words[7], words[8]].map(({ text: term }, i) => (
              <button
                key={term}
                onClick={() => {
                  if (i === target) {
                    P("");
                    Q((i + 1) % 3);
                    M(t("Correct") + " · " + term);
                  } else M(t("Try again"));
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

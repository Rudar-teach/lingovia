import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Modal } from "./Chrome";
import { api, type Dashboard } from "../lib/api";

export function Privacy({
  data,
  close,
  saved,
}: {
  data: Dashboard;
  close: () => void;
  saved: (deleted: boolean, metrics: boolean) => void;
}) {
  const [agree, setAgree] = useState(data.consented);
  const [adult, setAdult] = useState(data.consented);
  const [metrics, setMetrics] = useState(data.metrics);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(action: "save" | "export" | "delete") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (action === "export") {
        const rows = await api("/privacy/export");
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(rows, null, 2)], {
            type: "application/json",
          }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "lingovia-progress.json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      } else if (action === "delete") {
        await api("/privacy/delete", "POST");
        saved(true, false);
      } else {
        await api("/privacy/accept", "POST", {
          adult,
          course_id: data.course.id,
          accepted: agree,
          metrics,
        });
        saved(false, metrics);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={data.consented ? "Privacy settings" : "Save your learning journey"}
      icon={<ShieldCheck />}
      close={close}
    >
      <p>
        {data.username
          ? "Your account saves progress across devices. An essential cookie keeps you signed in on this browser."
          : "A private learner cookie remembers your progress on this device. You can explore the path without it."}
      </p>
      <div className="privacy-options">
        <label>
          <input
            type="checkbox"
            checked={adult}
            onChange={(e) => setAdult(e.target.checked)}
          />
          I’m 18 or older.
        </label>
        <label>
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          <span>
            I accept the{" "}
            <a target="_blank" rel="noreferrer" href="/policies/">
              privacy policy and terms
            </a>
            .
          </span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={metrics}
            onChange={(e) => setMetrics(e.target.checked)}
          />
          Allow optional page-speed measurement.
        </label>
      </div>
      <button
        className="primary wide"
        disabled={busy || !agree || !adult}
        onClick={() => act("save")}
      >
        Save preferences
      </button>
      {data.consented && (
        <>
          <button
            className="secondary wide"
            disabled={busy}
            onClick={() => act("export")}
          >
            Download my data
          </button>
          {confirm && (
            <p role="alert">
              {data.username
                ? "This permanently removes your username, all sessions, and progress in every course."
                : "This permanently removes your guest progress in every course."}
            </p>
          )}
          <button
            className="danger-link"
            disabled={busy}
            onClick={() => (confirm ? act("delete") : setConfirm(true))}
          >
            {confirm
              ? "Confirm permanent deletion"
              : data.username
                ? "Delete my account and progress"
                : "Delete my progress"}
          </button>
          {confirm && (
            <button className="secondary" onClick={() => setConfirm(false)}>
              Cancel deletion
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  );
}

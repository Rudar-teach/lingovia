const CHANNEL = "lingovia-sync";

export function notifyProgressChanged(reason = "update") {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  try {
    const ch = new BroadcastChannel(CHANNEL);
    ch.postMessage({ type: "progress-updated", reason, at: Date.now() });
    ch.close();
  } catch {}
}

export function onProgressChanged(handler: () => void): () => void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  const ch = new BroadcastChannel(CHANNEL);
  ch.onmessage = (event) => {
    if (event.data?.type === "progress-updated") {
      handler();
    }
  };
  return () => ch.close();
}

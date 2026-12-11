const by = (id) => document.getElementById(id),
  note = (text) => {
    by("status").textContent = text;
  };
const cards = [
    ["Water", "agua", "pan", "sal"],
    ["Bread", "leche", "pan", "té"],
    ["Milk", "leche", "agua", "sal"],
    ["Tea", "té", "pan", "agua"],
    ["Salt", "pan", "sal", "té"],
  ],
  keys = ["agua", "pan", "leche", "té", "sal"];
const ownerKey = "lingovia-pack-owner",
  queueKey = "lingovia-pack-queue";
let pos = 0,
  entries = [],
  busy = false;
function queue() {
  return JSON.parse(localStorage.getItem(queueKey) || "[]");
}
function render() {
  by("choices").replaceChildren();
  if (pos === 5) {
    by("question").textContent = "Market trip complete";
    const b = document.createElement("button");
    b.textContent = "Practise again";
    b.onclick = () => {
      pos = 0;
      entries = [];
      render();
    };
    by("choices").append(b);
    return;
  }
  by("question").textContent = pos + 1 + " / 5 · " + cards[pos][0];
  for (const value of cards[pos].slice(1)) {
    const b = document.createElement("button");
    b.textContent = value;
    b.onclick = () => {
      entries.push({ value, guessed: false });
      if (value !== keys[pos]) {
        note("Try again. Think of " + cards[pos][0].toLowerCase() + ".");
        return;
      }
      pos++;
      note("Correct!");
      if (pos === 5 && localStorage.getItem(ownerKey)) {
        const q = queue();
        q.push({ id: crypto.randomUUID(), key: "shelf", entries });
        localStorage.setItem(queueKey, JSON.stringify(q));
        note("Trip saved on device. Sync when online.");
      }
      render();
    };
    by("choices").append(b);
  }
}
async function user() {
  const r = await fetch("/api/dashboard", { cache: "no-store" });
  if (!r.ok) throw Error();
  return (await r.json()).username;
}
by("install").onclick = async () => {
  try {
    const username = await user();
    if (!username) {
      note("Log in on the main site, then download the pack.");
      return;
    }
    const owner = localStorage.getItem(ownerKey);
    if (owner && owner !== username) {
      note("Remove the previous account’s pack first.");
      return;
    }
    await navigator.serviceWorker.register("/pack/sw.js", { scope: "/pack/" });
    await navigator.serviceWorker.ready;
    localStorage.setItem(ownerKey, username);
    note("Downloaded. Bookmark this page to practise offline.");
  } catch {
    note(
      "Download needs a connection and a browser that supports offline storage.",
    );
  }
};
async function sync() {
  if (busy) return;
  busy = true;
  try {
    if (!queue().length) {
      note("No trips waiting to sync.");
      return;
    }
    if ((await user()) !== localStorage.getItem(ownerKey)) {
      note("Sign in to the account that downloaded this pack.");
      return;
    }
    while (queue().length) {
      const item = queue()[0];
      const r = await fetch("/api/field/finish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Lingovia-Action": "1",
        },
        body: JSON.stringify(item),
      });
      if (!r.ok) throw Error();
      localStorage.setItem(
        queueKey,
        JSON.stringify(queue().filter((x) => x.id !== item.id)),
      );
    }
    note("Trips synced to your passport.");
  } catch {
    note("Could not sync. Your trips are still on this device.");
  } finally {
    busy = false;
  }
}
by("sync").onclick = sync;
window.addEventListener("online", sync);
by("erase").onclick = async () => {
  if (!confirm("Remove the downloaded pack and any unsynced trips?")) return;
  localStorage.removeItem(ownerKey);
  localStorage.removeItem(queueKey);
  if ("caches" in window) await caches.delete("lingovia-market-v1");
  const r = await navigator.serviceWorker?.getRegistration("/pack/");
  await r?.unregister();
  pos = 0;
  entries = [];
  render();
  note("Removed from this device.");
};
render();
if (navigator.onLine && queue().length) void sync();

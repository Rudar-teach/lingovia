const by = (id) => document.getElementById(id),
  note = (text) => {
    by("status").textContent = text;
  };
let cards, keys, ownerKey, queueKey, passport;
const cacheKey = "lingovia-offline-passport";
const t = (key) => passport.labels[key] || key;
let pos = 0,
  entries = [],
  busy = false;
function queue() {
  return JSON.parse(localStorage.getItem(queueKey) || "[]");
}
function render() {
  by("choices").replaceChildren();
  if (pos === 5) {
    by("question").textContent = t("Done");
    const b = document.createElement("button");
    b.textContent = t("Practice again");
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
        note(t("Try again"));
        return;
      }
      pos++;
      note(t("Correct"));
      if (pos === 5 && localStorage.getItem(ownerKey)) {
        const q = queue();
        q.push({
          id: crypto.randomUUID(),
          key: "p" + passport.course.id + "-shelf",
          entries,
        });
        localStorage.setItem(queueKey, JSON.stringify(q));
        note(t("Saved"));
      }
      render();
    };
    by("choices").append(b);
  }
}
async function user() {
  const r = await fetch("/api/dashboard", { cache: "no-store" });
  if (!r.ok) throw Error();
  const data = await r.json();
  return data.account_id || data.username;
}
by("install").onclick = async () => {
  try {
    const username = await user();
    if (!username) {
      note(t("Sign in to sync this pack."));
      return;
    }
    const owner = localStorage.getItem(ownerKey);
    if (owner && owner !== username) {
      note(t("Sign in to sync this pack."));
      return;
    }
    await navigator.serviceWorker.register("/pack/sw.js", { scope: "/pack/" });
    await navigator.serviceWorker.ready;
    localStorage.setItem(ownerKey, username);
    localStorage.setItem(cacheKey, JSON.stringify(passport));
    note(t("Ready offline"));
  } catch {
    note(t("Please try again."));
  }
};
async function sync() {
  if (busy) return;
  busy = true;
  try {
    if (!queue().length) {
      note(t("No trips waiting"));
      return;
    }
    if ((await user()) !== localStorage.getItem(ownerKey)) {
      note(t("Sign in to sync this pack."));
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
    note(t("Saved"));
  } catch {
    note(t("Please try again."));
  } finally {
    busy = false;
  }
}
by("sync").onclick = sync;
window.addEventListener("online", sync);
by("erase").onclick = async () => {
  if (!confirm(t("Remove this pack and its unsynced trips?"))) return;
  localStorage.removeItem(ownerKey);
  localStorage.removeItem(cacheKey);
  localStorage.removeItem(queueKey);
  if ("caches" in window) await caches.delete("lingovia-market-v2");
  const r = await navigator.serviceWorker?.getRegistration("/pack/");
  await r?.unregister();
  pos = 0;
  entries = [];
  render();
  note(t("Done"));
};
async function start() {
  try {
    const response = await fetch("/api/passport", { cache: "no-store" });
    if (response.status === 401) {
      localStorage.removeItem(cacheKey);
      location.replace("/?auth=login");
      return;
    }
    if (!response.ok) throw Error("Unavailable");
    const { username, course, words, labels } = await response.json();
    passport = { username, course, words, labels };
  } catch {
    passport = JSON.parse(localStorage.getItem(cacheKey) || "null");
    if (!passport) {
      location.replace("/field/");
      return;
    }
  }
  const id = passport.username + "-" + passport.course.id;
  ownerKey = "lingovia-pack-owner-" + id;
  queueKey = "lingovia-pack-queue-" + id;
  keys = passport.words.slice(0, 5).map((w) => w.text);
  cards = keys.map((k, i) => [
    passport.words[i].icon,
    ...[k, keys[(i + 1) % 5], keys[(i + 2) % 5]].sort(),
  ]);
  document.documentElement.lang = passport.course.locale;
  document.title = t("Market pack") + " · Lingovia";
  document.querySelector("h1").textContent = t("Market pack");
  by("back").textContent = "← " + t("Passport adventures");
  ["install", "sync", "erase"].forEach(
    (id, i) => (by(id).textContent = t(["Download", "Sync", "Remove"][i])),
  );
  document.body.hidden = false;
  render();
  if (navigator.onLine && queue().length) void sync();
}
void start();

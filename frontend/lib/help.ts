export type Topic = {
  title: string;
  keywords: string;
  text: string;
  href: string;
  personal?: boolean;
};
export const topics: Topic[] = [
  {
    title: "Getting started",
    keywords:
      "start begin beginning use how offer features website overview help hello hi can do teach new demo",
    text: "Choose a language on the home page and try a sample question. Sign in with Google or create an account to start learning at 0 XP. For conversation practice, open Passport adventures.",
    href: "/",
  },
  {
    title: "Using hints",
    keywords: "hint hints stuck clue clues lightbulb recharge",
    text: "Use a hint on the current question in a saved lesson, field mission or journal review. You share three hints across these activities. One returns every five minutes until all three are available. Rereading an unlocked clue is free, and hints leave your hearts and XP unchanged.",
    href: "/learn/",
  },
  {
    title: "Choose a language",
    keywords:
      "course languages english british american spanish korean french japanese italian select switch change",
    text: "There are seven tracks. Each language card shows the real lesson count and three goals. Use Languages on your path to switch courses. Your completed skills stay saved.",
    href: "/",
  },
  {
    title: "Login and accounts",
    keywords:
      "login log sign signup register password account nickname recovery credentials device logout google",
    text: "Sign up with Google or a nickname and a password of at least 12 characters. Log in from another browser to resume. Log out from Profile. Password accounts have no email recovery in this demo.",
    href: "/?auth=login",
  },
  {
    title: "Your hearts",
    keywords:
      "hearts heart life lives cooldown refill regeneration restore wrong incorrect mistake guess wait timer",
    text: "A wrong answer in a saved course lesson or online field mission costs one heart. Each missing heart returns after five minutes, up to five. The countdown continues while you’re away. A correct guess costs no heart.",
    href: "/learn/",
    personal: true,
  },
  {
    title: "Your streak",
    keywords:
      "streak days streaks flame daily consecutive activity timezone midnight",
    text: "Answer a saved lesson question or online mission turn to record today’s activity. Consecutive learning dates count toward your streak. The day changes at midnight India Standard Time.",
    href: "/learn/#profile",
    personal: true,
  },
  {
    title: "XP and leaderboard",
    keywords:
      "xp rank leaderboard points chapter earn clearing clear increase scores promote promotion standings position league reward rivals",
    text: "The first completion of each course lesson earns 15 XP. A unit final also awards 15 XP the first time you clear it after its skills. Replays and retried completions keep the original total. You climb when your XP passes a seeded rival’s score.",
    href: "/learn/#league",
    personal: true,
  },
  {
    title: "Unlock a lesson",
    keywords:
      "locked unlock prerequisite skill lesson path trail exercises typed match bank blank translation",
    text: "Follow the available star on the path. Finish its five exercises to unlock the next skill. Use the word bank for translations, pair both columns for matches, and type when asked.",
    href: "/learn/",
  },
  {
    title: "Conversation missions",
    keywords:
      "passport adventures café cafe conversation roleplay role play tickets train madrid mission barista co op cooperative lunch scene",
    text: "Open Passport adventures and choose a mission. At the café, ordering tea leads to a different question than ordering coffee. Finish a saved mission to get its passport stamp.",
    href: "/field/?mission=cafe",
  },
  {
    title: "Neighborhood map",
    keywords:
      "map place neighborhood itinerary daylight room homestay scavenger pin phrasebook bakery market furnish",
    text: "Open Neighborhood to visit places, plan a route, furnish your room or guide Pip through the scavenger walk. Complete the café and station missions to open those map locations.",
    href: "/field/?section=Neighborhood",
  },
  {
    title: "Language lab",
    keywords:
      "audio sound mouth caption voice microphone camera photo recording script handwriting character pronounce pronunciation romanization tracing",
    text: "The Language lab has local voice postcards, character tracing, mouth-position practice and a photo vocabulary hunt. Use the listening missions for audio speed and transcripts. Recordings and photos stay in the tab.",
    href: "/field/?section=Language%20lab",
  },
  {
    title: "Travel journal",
    keywords:
      "journal vocabulary shelf mistakes review practice archive print printable postcard stamp capsule compare tomorrow creatures challenge share recap weekly hints",
    text: "Open Travel journal to replay mistakes, collect stamps, revise a capsule or print phrases. Save vocabulary to the shelf to build a five-question practice round.",
    href: "/field/?section=Travel%20journal",
  },
  {
    title: "Offline practice",
    keywords:
      "offline disconnect download pack internet network sync reconnect",
    text: "While logged in and online, open Market pack and select Download pack. Bookmark it. Complete five questions offline, then reconnect using the same account to sync.",
    href: "/pack/index.html",
  },
  {
    title: "Video and visual guides",
    keywords:
      "watch guide tour visuals video youtube reference media image tutorial walkthrough illustration",
    text: "The visual guide has an original Lingovia walkthrough and credited beginner Spanish videos from Easy Spanish. Start with the tour to see a complete café conversation.",
    href: "/guides/",
  },
  {
    title: "Privacy and settings",
    keywords:
      "privacy data delete export consent cookie trackers policy terms settings security payment cost subscriptions money gems",
    text: "Privacy settings on the learning path lets you download your records or delete your profile. Lessons are free. Gems are demo currency. Read the policy for retention and contact details.",
    href: "/policies/",
  },
];
export function findTopic(query: string, previous?: Topic) {
  const tokens =
    query
      .toLocaleLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z0-9]+/g) || [];
  const rank = topics
    .map((topic, i) => {
      const kwList = topic.keywords.split(" ");
      let score = 0;
      for (const w of tokens) {
        if (kwList.includes(w)) score += i === 0 ? 1.5 : 3;
        else if (topic.title.toLowerCase().split(" ").includes(w) && w.length > 2) score += 2.2;
        else if (w.length >= 4) {
          const bigrams = Array.from({ length: w.length - 1 }, (_, k) => w.slice(k, k + 2));
          const hits = bigrams.filter((bg) => topic.keywords.includes(bg)).length;
          if (hits / bigrams.length >= 0.7) score += 1.2;
        }
      }
      return { topic, score };
    })
    .sort((a, b) => b.score - a.score);
  if (
    previous &&
    tokens.some((w) =>
      ["where", "open", "again", "more", "there", "that", "why"].includes(w),
    ) &&
    rank[0].score <= 1
  )
    return previous;
  return rank[0].score ? rank[0].topic : null;
}

export type ExerciseContext = {
  prompt: string;
  text?: string;
  kind: string;
  solution?: string;
  correct?: boolean;
};

export function explainActiveExercise(query: string, ctx: ExerciseContext | null): string | null {
  if (!ctx) return null;
  const q = query.toLocaleLowerCase();
  if (!/(why|wrong|explain|this question|this answer|help me|what does|meaning)/.test(q)) {
    return null;
  }
  const source = ctx.text ? `“${ctx.text}”` : `“${ctx.prompt}”`;
  if (ctx.solution && ctx.correct === false) {
    return `For ${source}, the expected answer is “${ctx.solution}”. Notice the word order and accents in ${ctx.kind} exercises!`;
  }
  if (ctx.solution) {
    return `For ${source}, “${ctx.solution}” is correct. Tap individual words in the prompt to check literal meanings anytime.`;
  }
  return `Current question (${ctx.kind}): ${ctx.prompt}${ctx.text ? ` — “${ctx.text}”` : ""}. Tap words in the bubble for hints, or use your Hint button!`;
}

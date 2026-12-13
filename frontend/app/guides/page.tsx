import type { Metadata } from "next";
import { PublicNav } from "../../components/Chrome";
import { GuideAccess } from "../../components/GuideAccess";
import { GuideVideos } from "../../components/GuideVideos";

export const metadata: Metadata = {
  title: "Video & audio guides · Lingovia",
};

const YOUTUBE_LESSONS = [
  {
    language: "Spanish",
    title: "3 Ways to Order a Coffee in Spanish",
    url: "https://www.youtube.com/watch?v=JtLypQpGruo",
    creator: "Easy Spanish · Super Easy Spanish 74",
    channelUrl: "https://www.youtube.com/@EasySpanish",
    description:
      "Street-level beginner Spanish demonstration showing three natural ways to order coffee at a café with dual subtitles.",
  },
  {
    language: "Spanish & Italian",
    title: "Spanish & Italian Compared: Ordering Coffee",
    url: "https://www.youtube.com/watch?v=3TIx1BQQYTY",
    creator: "Easy Spanish with Easy Italian · Super Easy Spanish 106",
    channelUrl: "https://www.youtube.com/@EasySpanish",
    description:
      "Side-by-side comparison of Spanish and Italian café phrases so learners can hear pronunciation and vocabulary differences.",
  },
  {
    language: "Italian",
    title: "How to order a coffee in Italy? | Easy Italian 12",
    url: "https://www.youtube.com/watch?v=FTC4fRWez_w",
    creator: "Easy Languages (Easy Italian)",
    channelUrl: "https://www.youtube.com/@easylanguages",
    description:
      "Authentic café ordering lesson filmed in Italy showing greetings, espresso vocabulary, and polite requests.",
  },
  {
    language: "French",
    title: "How to Order at a French Bakery Like a Local | Super Easy French 67",
    url: "https://www.youtube.com/watch?v=-4p0fngSbUs",
    creator: "Easy French",
    channelUrl: "https://www.youtube.com/@EasyFrench",
    description:
      "Beginner French bakery conversation covering Bonjour etiquette, ordering bread and pastries, and paying politely.",
  },
  {
    language: "English",
    title: "Coffee shop dialogue | Pronunciation Shadowing",
    url: "https://www.youtube.com/watch?v=ywGo1GI9c2I",
    creator: "BBC Learning English",
    channelUrl: "https://www.youtube.com/@bbclearningenglish",
    description:
      "Guided English shadowing dialogue focused on natural rhythm, greetings, and polite coffee-shop requests.",
  },
  {
    language: "Japanese",
    title: "How to Say Hello in Japanese: 3 Essential Greetings",
    url: "https://www.youtube.com/watch?v=0mwaokElyr0",
    creator: "Learn Japanese with JapanesePod101.com",
    channelUrl: "https://www.youtube.com/@JapanesePod101",
    description:
      "Beginner Japanese overview explaining three essential greetings by time of day and social context.",
  },
  {
    language: "Korean",
    title: "Billy Go’s Beginner Korean Course | #10: Hello and Goodbye",
    url: "https://www.youtube.com/watch?v=uXZTSNNCBBU",
    creator: "Learn Korean with GO! Billy Korean",
    channelUrl: "https://www.youtube.com/@GoBillyKorean",
    description:
      "Clear beginner explanation of polite Korean greetings and goodbyes including 안녕하세요 (Annyeonghaseyo).",
  },
];

export default function Guides() {
  return (
    <>
      <PublicNav />
      <GuideAccess>
      <main className="policy-page visual-guide">
        <h1>Video &amp; audio guides</h1>
      <h2>Your first trip with Pip</h2>
      <video
        controls
        playsInline
        preload="metadata"
        poster="/art/tuscan-diorama.webp"
        aria-label="Lingovia walkthrough from course choice to café mission"
      >
        <source src="/media/lingovia-tour.webm" type="video/webm" />
      </video>
      <p>
        Take a quick 30-second tour with Pip: pick Spanish, test a sample
        question, and order tea like a Madrid regular.
      </p>
      <details>
        <summary>Read the walkthrough</summary>
        <ol>
          <li>Select Spanish on the welcome screen.</li>
          <li>Try a sample question and check the meaning of Buenos días.</li>
          <li>Open Passport adventures and choose Order at the café.</li>
          <li>Order un té, accept the lemon, then ask for la cuenta.</li>
        </ol>
      </details>
      <p>
        <a href="/field/?mission=cafe">Try the café mission →</a>
      </p>

      <h2>AI-generated language &amp; tracing mini-lessons</h2>
      <p>
        Bite-sized visual lessons and animated stroke-order tracing guides
        (Japanese Kana, Korean Hangul, and Romance accents) with built-in voice
        narration—press play to watch, trace along, and repeat aloud.
      </p>
      <GuideVideos />

      <h2>Watch credited lessons on YouTube</h2>
      <p>
        Ready for native voices in the real world? Watch these hand-picked
        beginner episodes straight on each creator’s official YouTube channel
        (fully credited—Lingovia never downloads, re-uploads, or claims ownership
        of third-party videos).
      </p>
      <ul className="youtube-credit-list">
        {YOUTUBE_LESSONS.map((v) => (
          <li key={v.url}>
            <strong>[{v.language}]</strong>{" "}
            <a href={v.url} target="_blank" rel="noopener noreferrer">
              {v.title}
            </a>
            <br />
            <small>
              Credit:{" "}
              <a
                href={v.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {v.creator}
              </a>{" "}
              (Official YouTube channel)
            </small>
            <p>{v.description}</p>
          </li>
        ))}
      </ul>
      </main>
      </GuideAccess>
    </>
  );
}

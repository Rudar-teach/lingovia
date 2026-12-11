import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy and terms · Lingovia" };

export default function Policies() {
  return (
    <main className="policy-page">
      <a href="/">← Choose a language</a>
      <h1>Privacy and terms</h1>
      <p>Effective December 12, 2026</p>
      <h2>About the demo</h2>
      <p>
        Lingovia is a free, independent language-learning take-home project
        maintained by Rudar-teach. Course writing, code, and original artwork
        were developed with AI assistance. The named leaderboard competitors and
        achievements are seeded examples.
      </p>
      <h2>Privacy and cookies</h2>
      <p>
        Anyone can browse courses or try sample questions without registering.
        Saved learning is for adults aged 18 or older. Guests can enable an
        essential cookie to keep progress on one browser. Optional accounts use
        either Google Sign-In (verified through Firebase Authentication) or a
        nickname and password to resume across devices. For password accounts,
        we store a salted password hash, hashed session tokens, and a count of
        recent failed sign-ins. A sign-in cookie lasts up to 30 days.
      </p>
      <p>
        We record the policy version and acceptance time, selected course,
        optional measurement preference, lesson answers, and progress. Use
        Privacy settings to download your learning records or permanently delete
        your guest progress or account. Hosted records expire after 30 days
        without a save. Clearing cookies removes access to a guest profile.
        Account holders can sign in again with their password. The demo has no
        email collection or password recovery.
      </p>
      <h2>Providers and measurement</h2>
      <p>Passport adventures save completed mission answers, guesses, study notes, and stamps with your learner profile. The camera and microphone activities keep media in the open tab. The optional offline pack saves its questions and pending attempts on this device. Use Remove pack in the pack screen to clear them.</p>
      <p>
        Vercel hosts the site, private database files, and operational logs.
        Infrastructure requests can include an IP address, time, and browser
        information. Application logs report slow routes and rejected owner
        sign-ins without recording passwords, answers, or cookie values. Vercel
        manages infrastructure log retention under its service terms.
      </p>
      <p>
        Optional page-speed measurement records a load duration in your learner
        database. Only an aggregate is retained. Lingovia has no advertising
        trackers or marketing mailing list. Learner data is not sent to AI
        services or used for model training.
      </p>
      <p>
        <a href="https://vercel.com/legal/sub-processors">
          Hosting sub-processors
        </a>{" "}
        ·{" "}
        <a href="https://vercel.com/legal/dpa">
          Vercel data processing addendum
        </a>
      </p>
      <h2>Terms of service</h2>
      <p>
        You may use this demo for personal learning and evaluation. Respect
        other people’s data and copyright. Do not interfere with the service.
        Automated grading uses a limited answer list, so valid alternative
        translations may receive a correction. Availability and ongoing support
        depend on the project host. There is no uptime guarantee.
      </p>
      <h2>Prices, renewals and refunds</h2>
      <p>
        All lessons and heart refills are free. There are no purchases,
        subscriptions, renewals, cancellation fees, or charges to refund. Gems
        have no monetary value.
      </p>
      <h2>Contact and credits</h2>
      <p>
        Contact the project maintainer for privacy or copyright questions. The
        issue tracker is public, so exclude personal details, passwords and
        cookie values. Data export and deletion are private in-app actions.
      </p>
      <p>
        Original AI-generated audio and mini-lesson videos in{" "}
        <a href="/guides/">Video &amp; audio guides</a> are produced by Lingovia
        with Pillow and eSpeak NG. External YouTube video recommendations open on
        the respective creators’ official channels with full source attribution;
        Lingovia does not re-host third-party video files.
      </p>
      <p>
        <a href="https://github.com/Rudar-teach/lingovia/issues">
          Contact Rudar-teach
        </a>{" "}
        · <a href="/licenses/nunito.txt">Nunito license</a> ·{" "}
        <a href="/licenses/lucide.txt">Lucide license</a> ·{" "}
        <a href="/licenses/flags.txt">Flag artwork license</a> ·{" "}
        <a href="/licenses/runtime.txt">Frontend code notices</a>
      </p>
    </main>
  );
}

import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy and terms · Lingovia" };

export default function Policies() {
  return (
    <main className="policy-page">
      <a href="/">← Learning path</a>
      <h1>Privacy and terms</h1>
      <p>Effective December 12, 2026</p>
      <h2>About the demo</h2>
      <p>
        Lingovia is a free, independent Italian-learning take-home project
        maintained by Rudar-teach. Course writing, code, and original artwork
        were developed with AI assistance. The named leaderboard competitors and
        achievements are seeded examples.
      </p>
      <h2>Privacy and cookies</h2>
      <p>
        You can preview the course without registering. Saved learning is for
        adults aged 18 or older. After you accept, an essential, secure browser
        cookie identifies your private learner database for up to 30 days. We
        record the policy version, acceptance time, optional measurement
        preference, lesson sessions, grading results, and progress. We do not
        ask for your name, email, or birth date.
      </p>
      <p>
        Use Privacy settings to download your records, change measurement
        preferences, or permanently delete saved progress. The hosted database
        expires after 30 days without a save. Clearing your browser cookie
        breaks the connection to that database. Use Delete my progress before
        clearing cookies for immediate removal.
      </p>
      <h2>Providers and measurement</h2>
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
        <a href="https://github.com/Rudar-teach/lingovia/issues">
          Contact Rudar-teach
        </a>{" "}
        · <a href="/licenses/nunito.txt">Nunito license</a> ·{" "}
        <a href="/licenses/lucide.txt">Lucide license</a> · <a href="/licenses/runtime.txt">Frontend code notices</a>
      </p>
    </main>
  );
}

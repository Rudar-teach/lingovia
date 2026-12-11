export default function Guides() {
  return (
    <main className="policy-page visual-guide">
      <a href="/">← Choose a language</a>
      <h1>Watch and practise</h1>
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
        Recorded in Lingovia. This silent walkthrough shows how to choose
        Spanish, try a sample, and order tea at a café.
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
      <h2>Watch the original lessons</h2>
      <p>These videos open on the creators’ YouTube channel.</p>
      <ul>
        <li>
          <a
            href="https://www.youtube.com/watch?v=JtLypQpGruo"
            target="_blank"
            rel="noreferrer"
          >
            3 Ways to Order a Coffee in Spanish
          </a>
          <br />
          Easy Spanish · Super Easy Spanish 74
        </li>
        <li>
          <a
            href="https://www.youtube.com/watch?v=3TIx1BQQYTY"
            target="_blank"
            rel="noreferrer"
          >
            Spanish &amp; Italian Compared: Ordering Coffee
          </a>
          <br />
          Easy Spanish with Easy Italian · Super Easy Spanish 106
        </li>
      </ul>
    </main>
  );
}

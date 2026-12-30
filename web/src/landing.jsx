// Public homepage. The header and hero mirror the static pre-render in
// index.html (same classes in landing.css), so nothing jumps when React loads.
function LandingPage({ onAuthChange, accountsUnavailable }) {
  const challenge = window.DhikrCompanion.challenge();
  return (
    <div className="lp">
      <div className="lp-wrap">
        <header className="lp-header">
          <a className="lp-brand" href="/">
            <span className="lp-brand-name">The Dhikr Challenge</span>
            <span className="lp-bismillah" lang="ar" dir="rtl">بِسْمِ ٱللَّهِ</span>
          </a>
          {!accountsUnavailable && <button className="lp-ghost" type="button" onClick={() => onAuthChange("signin")}>Sign in</button>}
        </header>

        <main>
          <section className="lp-hero" aria-labelledby="lp-title">
            <div>
              <p className="lp-eyebrow">A new challenge every few days</p>
              <h1 className="lp-title" id="lp-title">Small challenges that bring you back to dhikr.</h1>
              <p className="lp-lede">Every few days there’s one small challenge, with a short reminder of why it matters. Do it on your own or with your group. No account needed.</p>
              <div className="lp-actions">
                <a className="lp-primary" href="/challenge" data-open-companion="challenge">See the challenge</a>
                <a className="lp-outline" href="/practice" data-start-dhikr="">Start Dhikr</a>
              </div>
              <p className="lp-reassure lp-more"><a className="lp-textlink" href="/prayer" data-open-salah="prayer">Prayer times</a><a className="lp-textlink" href="/quran" data-open-companion="quran">Quran</a><a className="lp-textlink" href="/path" data-open-salah="path">30-day path</a></p>
              <p className="lp-reassure">What you do stays on this device.</p>
              {accountsUnavailable && <p className="lp-note" role="status">Accounts and Circles can’t be reached right now. Start Dhikr works fully on this device, and so do prayer times, the Quran and the 30-day path.</p>}
            </div>
            <div className="lp-card" data-open-companion="challenge" aria-hidden="true">
              <p className="lp-card-label">This challenge</p>
              {challenge.arabic && <p className="lp-card-ar" lang="ar" dir="rtl">{challenge.arabic}</p>}
              <p className="lp-card-tr">{challenge.ask}</p>
              {challenge.meaning && <p className="lp-card-mean">{challenge.meaning}</p>}
              <p className="lp-card-src">New challenge on {challenge.nextLabel}</p>
            </div>
          </section>

          <section className="lp-section" aria-labelledby="lp-how">
            <h2 className="lp-h2" id="lp-how">Built around understanding</h2>
            <p className="lp-sub">A counter alone is easy. The point is to know what you are saying, and to come back.</p>
            <ol className="lp-steps">
              <li><h3>Say it</h3><p>Arabic first, at a size you can read, with transliteration and meaning when you want them. A large counter for one hand, with undo.</p></li>
              <li><h3>Understand it</h3><p>When you finish, see what you said word by word, why it is said, and the narration it comes from.</p></li>
              <li><h3>Return any day</h3><p>No streaks to keep, nothing to catch up on, no scores. Your count waits for you on this device.</p></li>
            </ol>
          </section>

          <section className="lp-section lp-account" aria-labelledby="lp-account">
            <div>
              <h2 className="lp-h2" id="lp-account">Return with other people</h2>
              <p className="lp-sub">The challenge, Start Dhikr, prayer times, the Quran and the 30-day path never need an account. A free one adds:</p>
            </div>
            <div>
              <ul className="lp-list">
                <li><strong>A daily practice</strong> that follows you across devices.</li>
                <li><strong>Private reflections</strong>, kept to your account.</li>
                <li><strong>Invite-only Circles</strong> for family and friends. Members see only whether someone took part that day, never counts.</li>
              </ul>
              {accountsUnavailable
                ? <p className="lp-note">Accounts are unavailable right now. Please try again later.</p>
                : <button className="lp-outline" type="button" onClick={() => onAuthChange("signup")}>Create a free account</button>}
            </div>
          </section>

          <section className="lp-section" aria-label="Where it works">
            <div className="lp-platforms">
              <p>Works in your browser on iPhone, Android, tablets and desktop. Add it to your home screen from your browser’s menu. Native apps are in progress.</p>
              <a className="lp-ghost" href="/platforms">Platform details</a>
            </div>
          </section>
        </main>

        <footer className="lp-footer">
          <p>Sources link to the full narrations on sunnah.com. For personal rulings, please ask a qualified scholar.</p>
          <p>Start Dhikr keeps your count on this device. With an account, your journey, reflections and circle participation stay private to that account.</p>
        </footer>
      </div>
    </div>
  );
}

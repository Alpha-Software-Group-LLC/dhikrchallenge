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
              <p className="lp-lede">One small challenge every few days, on your own or with your group. No account needed.</p>
              <div className="lp-actions"><a className="lp-primary" href="/challenge" data-open-companion="challenge">See the challenge</a></div>
              <nav className="lp-tiles" aria-label="Also here">
                <a href="/quran" data-open-companion="quran"><strong>Quran</strong><span>Read and listen</span></a>
                <a href="/prayer" data-open-salah="prayer"><strong>Prayer times</strong><span>With qibla and alerts</span></a>
                <a href="/practice" data-start-dhikr=""><strong>Start Dhikr</strong><span>A simple counter</span></a>
                <a href="/path" data-open-salah="path"><strong>30-day path</strong><span>One dhikr a day</span></a>
              </nav>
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

          <section className="lp-section lp-account" aria-labelledby="lp-account">
            <div>
              <h2 className="lp-h2" id="lp-account">Return with other people</h2>
              <p className="lp-sub">Everything above works without an account, and what you do stays on this device. A free account adds:</p>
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

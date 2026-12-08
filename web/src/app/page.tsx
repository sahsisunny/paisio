import { GooglePlayIcon } from '@/components/GooglePlayIcon';
import { InteractivePreview } from '@/components/InteractivePreview';
import { SiteShell } from '@/components/SiteShell';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.sunnysahsi.paisio';

interface ReleaseInfo {
  tag: string;
  releaseUrl: string;
}

async function getLatestRelease(): Promise<ReleaseInfo> {
  const fallback: ReleaseInfo = {
    tag: 'v1.1.0',
    releaseUrl: 'https://github.com/sahsisunny/paisio/releases/latest',
  };

  try {
    const res = await fetch('https://api.github.com/repos/sahsisunny/paisio/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 300 },
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
    };
    return {
      tag: data.tag_name ?? fallback.tag,
      releaseUrl: data.html_url ?? fallback.releaseUrl,
    };
  } catch {
    return fallback;
  }
}

const FEATURES = [
  {
    icon: '₹',
    title: 'Everyday Expense Tracker',
    desc: 'See where your money goes each day without loan payments inflating your spending.',
  },
  {
    icon: '⚡',
    title: 'Fast Ledger & Smart Filters',
    desc: 'Type "chai 25 cash" in Quick-Add or filter your ledger by type, period, account, and category.',
  },
  {
    icon: '👥',
    title: 'Split Bills with Friends',
    desc: 'Split trips, rent, and dinners equally, by exact amounts, % or shares — plus Splitwise CSV import.',
  },
  {
    icon: '🏦',
    title: 'Loans, EMIs & Live Calculator',
    desc: 'Track borrowed or lent money with live EMI previews, prepayment savings, and Avalanche vs Snowball.',
  },
  {
    icon: '📊',
    title: 'Charts, Goals & Multi-Currency',
    desc: 'View daily to yearly cash-flow charts, savings goals, home screen widgets, and 6 display currencies.',
  },
  {
    icon: '🔒',
    title: 'Private & 24 Languages',
    desc: 'Biometric/PIN lock, encrypted .paisio backups, and 24 Indian & global languages with auto-detection.',
  },
];

export default async function LandingPage() {
  const release = await getLatestRelease();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Paisio',
    operatingSystem: 'Android, iOS',
    applicationCategory: 'FinanceApplication',
    softwareVersion: release.tag,
    downloadUrl: PLAY_STORE_URL,
    installUrl: PLAY_STORE_URL,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'INR',
    },
    author: {
      '@type': 'Person',
      name: 'Sunny Sahsi',
      url: 'https://sunnysahsi.com',
    },
  };

  return (
    <SiteShell tag={release.tag}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="container">
        {/* Hero */}
        <section className="hero">
          <div className="animate-in">
            <div className="pill-badge">100% Offline-First · {release.tag}</div>
            <h1>
              Your money, splits &amp; loans —{' '}
              <span className="accent">private on your device.</span>
            </h1>
            <p>
              One fast, offline app for your personal ledger, group splits, and loan EMIs. No
              accounts, no ads, and no SMS permissions.
            </p>

            <div className="hero-ctas">
              <a href={PLAY_STORE_URL} target="_blank" rel="noreferrer" className="btn-primary">
                <GooglePlayIcon size={18} />
                <span>Get on Google Play</span>
              </a>
              <a
                href="https://github.com/sahsisunny/paisio"
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
              >
                GitHub
              </a>
            </div>
          </div>

          <div className="hero-showcase animate-in delay-2">
            <div className="showcase-card">
              <div className="showcase-head">
                <img src="/icon.png" alt="Paisio app icon" className="showcase-icon" />
                <div>
                  <div className="showcase-title">Paisio {release.tag}</div>
                  <div className="showcase-sub">Private &amp; Offline · Android &amp; iOS</div>
                </div>
                <span className="showcase-pill">Offline</span>
              </div>

              <div className="showcase-balance">
                <span>Your Money, Clearly</span>
                <strong>All in One Place</strong>
              </div>

              <div className="showcase-rows">
                <div className="showcase-row">
                  <span className="dot dot-income" />
                  <span>Daily Expenses &amp; Income</span>
                  <span className="tag">Fast</span>
                </div>
                <div className="showcase-row">
                  <span className="dot dot-primary" />
                  <span>Group Splits &amp; Settlements</span>
                  <span className="tag">Easy</span>
                </div>
                <div className="showcase-row">
                  <span className="dot dot-warning" />
                  <span>Loans, EMIs &amp; Savings Goals</span>
                  <span className="tag">Clear</span>
                </div>
                <div className="showcase-row">
                  <span className="dot dot-expense" />
                  <span>Home Screen Widgets</span>
                  <span className="tag">Android</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Highlight Strip */}
        <section className="trust-bar animate-in delay-2">
          <div className="trust-item">
            <span className="trust-dot">✓</span>
            <div>
              <strong>100% Private</strong>
              <small>No ads or tracking</small>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-dot">✓</span>
            <div>
              <strong>No SMS Reading</strong>
              <small>Never reads messages</small>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-dot">✓</span>
            <div>
              <strong>Move from Splitwise</strong>
              <small>Import groups in 1 tap</small>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-dot">✓</span>
            <div>
              <strong>24 Languages</strong>
              <small>India &amp; global support</small>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="section">
          <div className="section-head">
            <h2>Built for everyday clarity</h2>
            <p>Everything you need to track money, settle with friends, and pay off loans.</p>
          </div>

          <div className="bento-grid">
            {FEATURES.map((f) => (
              <article key={f.title} className="bento-card">
                <div className="bento-icon">{f.icon}</div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Interactive iOS Preview */}
        <section id="screenshots" className="section">
          <div className="section-head">
            <h2>See Paisio in action</h2>
            <p>Tap through the screens to see how simple it is to use every day.</p>
          </div>

          <InteractivePreview />
        </section>

        {/* Download CTA */}
        <section className="section">
          <div className="cta-banner">
            <div>
              <h2>Get Paisio {release.tag}</h2>
              <p>Free, open source, and available on Google Play for Android.</p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a href={PLAY_STORE_URL} target="_blank" rel="noreferrer" className="btn-white">
                <GooglePlayIcon size={18} />
                <span>Get on Google Play</span>
              </a>
              <a href={release.releaseUrl} target="_blank" rel="noreferrer" className="btn-secondary">
                Release Notes
              </a>
            </div>
          </div>
        </section>
      </main>
    </SiteShell>
  );
}

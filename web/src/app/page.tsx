import { InteractivePreview } from '@/components/InteractivePreview';
import { SiteShell } from '@/components/SiteShell';

export const dynamic = 'force-dynamic';

interface ReleaseInfo {
  tag: string;
  apkUrl: string;
  apkSizeMb: string;
  releaseUrl: string;
}

async function getLatestRelease(): Promise<ReleaseInfo> {
  const fallback: ReleaseInfo = {
    tag: 'v1.1.0',
    apkUrl: 'https://github.com/sahsisunny/paisio/releases/download/v1.1.0/paisio-v1.1.0.apk',
    apkSizeMb: '107 MB',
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
      assets?: Array<{ name?: string; browser_download_url?: string; size?: number }>;
    };
    const apk = data.assets?.find((a) => a.name?.endsWith('.apk'));
    return {
      tag: data.tag_name ?? fallback.tag,
      apkUrl: apk?.browser_download_url ?? fallback.apkUrl,
      apkSizeMb: apk?.size ? `${Math.round(apk.size / (1024 * 1024))} MB` : fallback.apkSizeMb,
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
    title: 'Add Entries in Seconds',
    desc: 'Type "chai 25 cash" or pick a date and time in just two taps.',
  },
  {
    icon: '👥',
    title: 'Split Bills with Friends',
    desc: 'Split trips, rent, and dinners equally or by exact amounts — and import from Splitwise.',
  },
  {
    icon: '🏦',
    title: 'Loans & EMIs Made Clear',
    desc: 'Track money you borrowed or lent, upcoming EMIs, and how much you save by paying early.',
  },
  {
    icon: '📊',
    title: 'Charts, Goals & Widgets',
    desc: 'Check monthly spending charts, save toward your goals, and view balances on your home screen.',
  },
  {
    icon: '🔒',
    title: 'Private by Default',
    desc: 'Lock the app with Face ID or PIN and keep your own encrypted backups anytime.',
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
    downloadUrl: release.apkUrl,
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
    <SiteShell tag={release.tag} apkUrl={release.apkUrl}>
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
              <a href={release.apkUrl} className="btn-primary">
                Download APK · {release.apkSizeMb}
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
              <strong>6 Languages</strong>
              <small>Works with your currency</small>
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
              <h2>Download Paisio {release.tag}</h2>
              <p>Free, open source, and ready to install on Android ({release.apkSizeMb}).</p>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <a href={release.apkUrl} className="btn-white">
                Download APK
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

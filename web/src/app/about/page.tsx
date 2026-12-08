import { SiteShell } from '@/components/SiteShell';

export const metadata = {
  title: 'About Us',
  description: 'About Paisio and its creator Sunny Sahsi.',
};

export default function AboutPage() {
  return (
    <SiteShell>
      <main className="legal-wrap animate-in">
        <div className="page-header" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img
            src="/icon.png"
            alt="Paisio icon"
            style={{ width: 60, height: 60, borderRadius: 15 }}
          />
          <div>
            <h1>About Paisio</h1>
            <p>Simple, private money tracking built in India.</p>
          </div>
        </div>

        <section className="legal-card highlight">
          <h2>Why We Built Paisio</h2>
          <p>
            Most finance apps either read your SMS inbox, lock group splitting behind paywalls, or
            require cloud logins. Paisio puts your personal ledger, Splitwise-style group splits,
            and loan EMI schedules in one clean app that works 100% offline.
          </p>
        </section>

        <section className="legal-card">
          <h2>What Makes It Different</h2>
          <p>
            • <strong>Works Offline:</strong> Open it anywhere — no internet or sign-up needed.
            <br />• <strong>Clear Totals:</strong> Loan repayments and friend settlements never make
            your monthly spending look bigger than it is.
            <br />• <strong>Your Data, Your Copy:</strong> Save or share your own backups and
            reports whenever you want.
          </p>
        </section>

        <section className="legal-card">
          <h2>Built By</h2>
          <p style={{ marginBottom: 14 }}>
            <strong>Sunny Sahsi</strong> — Indie app &amp; web maker based in India.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a
              href="https://sunnysahsi.com"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
            >
              Website
            </a>
            <a
              href="https://github.com/sahsisunny/paisio"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary"
            >
              GitHub Repo
            </a>
            <a href="mailto:sahsisunny@gmail.com" className="btn-primary">
              Email Sunny
            </a>
          </div>
        </section>
      </main>
    </SiteShell>
  );
}

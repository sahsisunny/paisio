import { SiteShell } from '@/components/SiteShell';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Simple, plain-English Privacy Policy for Paisio (com.sunnysahsi.paisio).',
};

export default function PrivacyPage() {
  return (
    <SiteShell>
      <main className="legal-wrap animate-in">
        <div className="page-header">
          <h1>Privacy Policy</h1>
          <p>Updated December 2026 · Paisio (com.sunnysahsi.paisio)</p>
        </div>

        <section className="legal-card highlight">
          <h2>In Short</h2>
          <p>
            <strong>Your money data never leaves your phone.</strong> Paisio works 100% offline. We
            have no servers, no user accounts, no ads, and no tracking.
          </p>
        </section>

        <section className="legal-card">
          <h2>Where Your Data Lives</h2>
          <p>
            Every transaction, group split, loan, and setting is saved locally on your device in a
            private SQLite database. Uninstalling the app removes all local data unless you exported
            a backup file.
          </p>
        </section>

        <section className="legal-card">
          <h2>What We Do Not Collect</h2>
          <p>
            • No personal info, phone numbers, or emails collected
            <br />• No SMS reading (zero SMS permissions)
            <br />• No analytics SDKs, crash trackers, or ad networks
          </p>
        </section>

        <section className="legal-card">
          <h2>Permissions We Use</h2>
          <p>
            • <strong>Biometrics / PIN:</strong> Optional App Lock handled by your phone&apos;s OS.
            <br />• <strong>Notifications:</strong> Optional local reminders for EMIs and bills.
            <br />• <strong>Files / Sharing:</strong> Only used when you tap Import or Export.
          </p>
        </section>

        <section className="legal-card">
          <h2>Questions?</h2>
          <p>
            Email Sunny Sahsi at{' '}
            <a
              href="mailto:sahsisunny@gmail.com"
              style={{ color: 'var(--primary)', fontWeight: 700 }}
            >
              sahsisunny@gmail.com
            </a>
            .
          </p>
        </section>
      </main>
    </SiteShell>
  );
}

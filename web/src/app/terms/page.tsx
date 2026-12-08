import { SiteShell } from '@/components/SiteShell';

export const metadata = {
  title: 'Terms & Conditions',
  description: 'Simple, plain-English Terms & Conditions for Paisio.',
};

export default function TermsPage() {
  return (
    <SiteShell>
      <main className="legal-wrap animate-in">
        <div className="page-header">
          <h1>Terms &amp; Conditions</h1>
          <p>Effective December 2026 · Paisio (com.sunnysahsi.paisio)</p>
        </div>

        <section className="legal-card highlight">
          <h2>In Short</h2>
          <p>
            Paisio is a free, offline personal finance tool. You own your data, and you are in
            charge of keeping your backups and device safe.
          </p>
        </section>

        <section className="legal-card">
          <h2>1. Informational Use Only</h2>
          <p>
            Loan EMIs, interest breakdowns, and group split totals are provided to help you track
            your finances. They are not financial, tax, or legal advice — always double-check
            official bank statements for exact figures.
          </p>
        </section>

        <section className="legal-card">
          <h2>2. Your Backups &amp; Device</h2>
          <p>
            Because Paisio does not store your data in the cloud, please export a backup
            (<code>.paisio</code> or <code>.json</code>) from Settings before switching phones or
            uninstalling the app.
          </p>
        </section>

        <section className="legal-card">
          <h2>3. Open Source &amp; Liability</h2>
          <p>
            Paisio is provided &quot;as is&quot; without warranties. The developer is not liable for
            any data loss or damages resulting from device failure or missed backups.
          </p>
        </section>
      </main>
    </SiteShell>
  );
}

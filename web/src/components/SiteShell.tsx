import Link from 'next/link';
import React from 'react';

interface SiteShellProps {
  children: React.ReactNode;
  tag?: string;
  apkUrl?: string;
}

const DEFAULT_APK_URL =
  'https://github.com/sahsisunny/paisio/releases/download/v1.1.0/paisio-v1.1.0.apk';

export const SiteShell: React.FC<SiteShellProps> = ({
  children,
  tag = 'v1.1.0',
  apkUrl = DEFAULT_APK_URL,
}) => {
  return (
    <>
      <div className="bg-canvas" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
      </div>

      <header className="nav">
        <div className="container nav-inner">
          <Link href="/" className="brand">
            <img src="/icon.png" alt="Paisio app icon" className="brand-icon" />
            <span>Paisio</span>
          </Link>

          <nav className="nav-links">
            <Link href="/#features">Features</Link>
            <Link href="/#screenshots">Preview</Link>
            <a href="https://github.com/sahsisunny/paisio" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </nav>

          <a href={apkUrl} className="btn-primary">
            Download APK ({tag})
          </a>
        </div>
      </header>

      {children}

      <footer className="footer">
        <div className="container footer-inner">
          <div>
            <strong>Paisio {tag}</strong> · By{' '}
            <a href="https://sunnysahsi.com" target="_blank" rel="noreferrer">
              Sunny Sahsi
            </a>
          </div>
          <div className="footer-links">
            <Link href="/about">About Us</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/terms">Terms &amp; Conditions</Link>
            <a href="https://github.com/sahsisunny/paisio" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href="https://www.linkedin.com/in/sahsisunny/" target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </div>
        </div>
      </footer>
    </>
  );
};


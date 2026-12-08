'use client';

import React, { useEffect, useState } from 'react';

interface PreviewSlide {
  id: string;
  tab: string;
  title: string;
  subtitle: string;
  src: string;
}

const SLIDES: PreviewSlide[] = [
  {
    id: 'home',
    tab: 'Home & Balances',
    title: 'Your complete money picture at a glance',
    subtitle: 'See your net balance, upcoming bills, and recent expenses in one clean view.',
    src: '/screenshots/android-home.png',
  },
  {
    id: 'groups',
    tab: 'Groups & Splits',
    title: 'Split bills with friends without the headache',
    subtitle: 'Know who owes whom for trips, rent, or dinners — or bring your Splitwise groups over.',
    src: '/screenshots/android-groups.png',
  },
  {
    id: 'entry',
    tab: 'Ledger & Filters',
    title: 'Log & filter every expense in seconds',
    subtitle: 'Search by merchant or #tag, filter by period, and track every account cleanly.',
    src: '/screenshots/android-ledger.png',
  },
  {
    id: 'loan',
    tab: 'Loans & EMIs',
    title: 'Stay on top of every loan and EMI',
    subtitle: 'Track money you borrowed or lent and never miss a due date.',
    src: '/screenshots/android-loans.png',
  },
];

export const InteractivePreview: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SLIDES.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [paused]);

  const active = SLIDES[activeIdx];
  const prevIdx = (activeIdx - 1 + SLIDES.length) % SLIDES.length;
  const nextIdx = (activeIdx + 1) % SLIDES.length;

  return (
    <div
      className="interactive-preview"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Left Controls & Copy */}
      <div className="preview-controls">
        <div className="preview-tabs" role="tablist" aria-label="App screens">
          {SLIDES.map((s, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveIdx(idx)}
                className={`preview-tab ${isActive ? 'active' : ''}`}
              >
                <span className="preview-tab-num">0{idx + 1}</span>
                <span>{s.tab}</span>
              </button>
            );
          })}
        </div>

        <div key={active.id} className="preview-copy">
          <h3>{active.title}</h3>
          <p>{active.subtitle}</p>
        </div>

        <div className="preview-nav-row">
          <button
            type="button"
            onClick={() => setActiveIdx(prevIdx)}
            className="btn-secondary"
            aria-label="Previous screen"
          >
            ← Prev
          </button>
          <button
            type="button"
            onClick={() => setActiveIdx(nextIdx)}
            className="btn-secondary"
            aria-label="Next screen"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Right Interactive Stage */}
      <div className="preview-stage">
        <button
          type="button"
          className="stage-peek left"
          onClick={() => setActiveIdx(prevIdx)}
          aria-label={`View ${SLIDES[prevIdx].tab}`}
        >
          <img src={SLIDES[prevIdx].src} alt={SLIDES[prevIdx].tab} />
        </button>

        <div key={active.id} className="stage-main">
          <img src={active.src} alt={active.title} />
        </div>

        <button
          type="button"
          className="stage-peek right"
          onClick={() => setActiveIdx(nextIdx)}
          aria-label={`View ${SLIDES[nextIdx].tab}`}
        >
          <img src={SLIDES[nextIdx].src} alt={SLIDES[nextIdx].tab} />
        </button>
      </div>
    </div>
  );
};


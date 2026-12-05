import { useEffect } from 'react';
import { ArrowRight } from './Icon';

interface IntroProps {
  onDone: () => void;
}

export function Intro({ onDone }: IntroProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDone, 2600);
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onDone]);

  return (
    <div className="intro" aria-label="Presentación de Credits Studio">
      <div className="intro-bg" aria-hidden="true">
        <span className="intro-blob intro-blob-a" />
        <span className="intro-blob intro-blob-b" />
        <span className="intro-blob intro-blob-c" />
        <span className="intro-grain" />
      </div>

      <div className="intro-top">
        <span className="intro-brand">CREDITS STUDIO</span>
        <button type="button" className="intro-skip" onClick={onDone}>
          Saltar
          <ArrowRight size={14} />
        </button>
      </div>

      <div className="intro-content">
        <span className="intro-kicker">XV · BODAS · CRÉDITOS ANIMADOS</span>
        <h1 className="intro-title">CREDITOS</h1>
        <div className="intro-footer">
          <span className="intro-rule" aria-hidden="true" />
          <p>El último plano también se diseña.</p>
        </div>
      </div>

      <span className="intro-index" aria-hidden="true">
        01 / 04
      </span>
    </div>
  );
}

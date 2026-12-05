import type { ReactNode } from 'react';

export function ServerChip({ online }: { online: boolean | null }) {
  const label = online === null ? 'Comprobando' : online ? 'Servidor en línea' : 'Servidor apagado';
  return (
    <span className={`status-chip ${online === null ? 'is-pending' : online ? 'is-online' : 'is-offline'}`}>
      <span className="status-chip-dot" />
      {label}
    </span>
  );
}

interface AppHeaderProps {
  section?: string;
  onHome?: () => void;
  children?: ReactNode;
}

export function AppHeader({ section, onHome, children }: AppHeaderProps) {
  return (
    <header className="topbar">
      <button
        type="button"
        className="brand"
        onClick={onHome}
        disabled={!onHome}
        aria-label="Ir a Mis proyectos"
      >
        <span className="brand-mark" aria-hidden="true">
          <span />
        </span>
        <span className="brand-name">Credits Studio</span>
      </button>
      {section && (
        <>
          <span className="topbar-divider" aria-hidden="true" />
          <span className="topbar-section">{section}</span>
        </>
      )}
      <div className="topbar-actions">{children}</div>
    </header>
  );
}

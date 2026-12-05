import { useCallback, useEffect, useRef, useState } from 'react';
import type { Event, EventType } from '../data/schema';
import { loadEventFromText } from '../data/storage';
import {
  checkServer,
  deleteProject,
  getProject,
  listProjects,
  saveProject,
  type ProjectSummary,
} from '../lib/projects';
import { AppHeader, ServerChip } from './AppHeader';
import { ConfirmDialog } from './ConfirmDialog';
import { ArrowRight, Folder, Trash } from './Icon';

interface DashboardProps {
  onNewProject: (type: EventType) => void;
  onOpenProject: (event: Event) => void;
}

const DATE_FORMAT = new Intl.DateTimeFormat('es-MX', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Sin fecha' : DATE_FORMAT.format(date);
}

export function Dashboard({ onNewProject, onOpenProject }: DashboardProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<ProjectSummary | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const online = await checkServer();
    setServerOnline(online);
    if (online) {
      try {
        setProjects(await listProjects());
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los proyectos');
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openProject = async (summary: ProjectSummary) => {
    setOpeningId(summary.id);
    setError(null);
    try {
      const event = await getProject(summary.id);
      onOpenProject(event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el proyecto');
    } finally {
      setOpeningId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteProject(deleting.id);
      setDeleting(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el proyecto');
      setDeleting(null);
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const event = loadEventFromText(await file.text());
      if (!event || !Array.isArray(event.credits)) {
        throw new Error('No es un proyecto válido de Credits Studio');
      }
      try {
        await saveProject(event);
      } catch {
        // Si el servidor está apagado, el editor avisará y reintentará guardar.
      }
      onOpenProject(event);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo importar el proyecto');
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  return (
    <div className="screen dashboard-screen">
      <AppHeader section="Mis proyectos">
        <ServerChip online={serverOnline} />
      </AppHeader>

      <main className="page dashboard">
        <section className="hero">
          <div className="hero-main">
            <span className="eyebrow">Estudio local · postproducción</span>
            <h1>
              El último plano
              <br />
              también se diseña.
            </h1>
          </div>
          <div className="hero-side">
            <p>
              Créditos animados con canal alfa para XV y bodas. Del nombre al MOV, sin salir de tu
              equipo.
            </p>
            <div className="hero-meta">
              <span>ProRes 4444</span>
              <span>1920 × 1080</span>
              <span>4–8 s</span>
            </div>
          </div>
        </section>

        <section className="launch-grid" aria-label="Crear un proyecto">
          <button type="button" className="launch-card is-wedding" onClick={() => onNewProject('wedding')}>
            <span className="launch-index">01</span>
            <span className="launch-copy">
              <span className="launch-kicker">Nuevo proyecto</span>
              <span className="launch-title">Boda</span>
            </span>
            <span className="launch-arrow">
              <ArrowRight />
            </span>
          </button>

          <button type="button" className="launch-card is-xv" onClick={() => onNewProject('xv')}>
            <span className="launch-index">02</span>
            <span className="launch-copy">
              <span className="launch-kicker">Nuevo proyecto</span>
              <span className="launch-title">XV años</span>
            </span>
            <span className="launch-arrow">
              <ArrowRight />
            </span>
          </button>

          <a className="launch-card is-projects" href="#proyectos">
            <span className="launch-index">03</span>
            <span className="launch-copy">
              <span className="launch-kicker">Archivo</span>
              <span className="launch-title">Mis proyectos</span>
            </span>
            <span className="launch-count">
              <Folder size={16} />
              {loading ? '…' : `${projects.length} guardado${projects.length === 1 ? '' : 's'}`}
            </span>
            <span className="launch-arrow">
              <ArrowRight />
            </span>
          </a>
        </section>

        <section id="proyectos" className="projects-section" aria-label="Proyectos guardados">
          <div className="section-head">
            <div>
              <span className="eyebrow">Archivo local</span>
              <h2>Mis proyectos</h2>
            </div>
            <div className="section-actions">
              <label className="button ghost file-button">
                Abrir JSON
                <input
                  ref={fileInput}
                  type="file"
                  accept=".json,application/json"
                  onChange={(event) => void handleImport(event.target.files?.[0])}
                />
              </label>
              <button type="button" className="ghost" onClick={() => void load()} disabled={loading}>
                Actualizar
              </button>
            </div>
          </div>

          {serverOnline === false && (
            <div className="notice is-warning">
              <strong>Servidor local apagado.</strong> Inicia <code>npm start</code> o{' '}
              <code>npm run render-server</code> para ver y guardar tus proyectos.
            </div>
          )}

          {error && <div className="notice is-error">{error}</div>}

          {loading ? (
            <div className="project-list" aria-busy="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="project-row skeleton" />
              ))}
            </div>
          ) : projects.length === 0 ? (
            <div className="empty-projects">
              <span className="empty-icon">
                <Folder size={22} />
              </span>
              <h3>Todavía no hay proyectos guardados</h3>
              <p className="muted">
                Crea un proyecto de boda o XV años. Se guardará aquí automáticamente.
              </p>
              <div className="row">
                <button type="button" className="primary" onClick={() => onNewProject('xv')}>
                  Nuevos XV años
                </button>
                <button type="button" onClick={() => onNewProject('wedding')}>
                  Nueva boda
                </button>
              </div>
            </div>
          ) : (
            <div className="project-list">
              {projects.map((project) => (
                <article key={project.id} className="project-row">
                  <span className={`project-type ${project.type === 'xv' ? 'is-xv' : 'is-wedding'}`}>
                    {project.type === 'xv' ? 'XV' : 'BODA'}
                  </span>
                  <div className="project-name">
                    <strong>{project.name || 'Proyecto sin título'}</strong>
                    <span className="muted">{project.credits} crédito{project.credits === 1 ? '' : 's'}</span>
                  </div>
                  <span className="project-date">{formatDate(project.updatedAt)}</span>
                  <div className="project-actions">
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => void openProject(project)}
                      disabled={openingId === project.id || serverOnline === false}
                    >
                      {openingId === project.id ? 'Abriendo…' : 'Abrir'}
                    </button>
                    <button
                      type="button"
                      className="icon-button danger"
                      onClick={() => setDeleting(project)}
                      aria-label={`Eliminar ${project.name || 'proyecto'}`}
                      title="Eliminar proyecto"
                    >
                      <Trash size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {deleting && (
        <ConfirmDialog
          title="Eliminar proyecto"
          message={`Se eliminará "${deleting.name || 'Proyecto sin título'}" de la base local. Los videos ya exportados no se tocan.`}
          confirmLabel="Eliminar"
          danger
          onCancel={() => setDeleting(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}

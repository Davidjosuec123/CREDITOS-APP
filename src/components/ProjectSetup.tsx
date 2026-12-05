import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Event, EventType } from '../data/schema';
import { TEMPLATE_LABELS, newEvent } from '../data/schema';
import { defaultTemplateForEventType } from '../templates/registry';
import { AppHeader } from './AppHeader';
import { ArrowLeft, ArrowRight, Film } from './Icon';

interface ProjectSetupProps {
  type: EventType;
  onBack: () => void;
  onCreate: (event: Event) => void;
}

export function ProjectSetup({ type, onBack, onCreate }: ProjectSetupProps) {
  const [eventType, setEventType] = useState<EventType>(type);
  const [name, setName] = useState('');
  const template = defaultTemplateForEventType(eventType);
  const fallbackName = eventType === 'xv' ? 'Nuevo proyecto de XV' : 'Nuevo proyecto de boda';

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    onCreate(newEvent({ type: eventType, name: name.trim() || fallbackName }));
  };

  return (
    <div className="screen setup-screen">
      <AppHeader section="Nuevo proyecto" onHome={onBack}>
        <button type="button" className="ghost" onClick={onBack}>
          <ArrowLeft size={16} />
          Volver
        </button>
      </AppHeader>

      <main className="page setup">
        <div className="setup-grid">
          <aside className="setup-aside">
            <span className="eyebrow">Paso 01 / 03</span>
            <h1>Prepara el proyecto.</h1>
            <p className="muted">
              Elige el tipo de evento y ponle nombre. Después podrás importar los nombres, ajustar
              el estilo y exportar cada crédito.
            </p>
            <ol className="setup-steps">
              <li className="is-active">
                <span>01</span>
                <div>
                  <strong>Proyecto</strong>
                  <small>Tipo, nombre y plantilla</small>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <strong>Créditos</strong>
                  <small>Nombres, parentescos y grupos</small>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <strong>Exportación</strong>
                  <small>MOV ProRes 4444 con alfa</small>
                </div>
              </li>
            </ol>
          </aside>

          <form className="panel setup-form" onSubmit={handleSubmit}>
            <div className="panel-head">
              <span className="eyebrow">Configuración</span>
              <h2>Datos del evento</h2>
            </div>

            <div className="field">
              <label htmlFor="project-name">Nombre del proyecto</label>
              <input
                id="project-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={eventType === 'xv' ? 'XV de María Fernanda' : 'Boda de Ana y Luis'}
                autoFocus
                autoComplete="off"
              />
              <span className="hint">Solo para organizarte. No aparece en el video.</span>
            </div>

            <div className="field">
              <span className="field-label">Tipo de evento</span>
              <div className="segmented" role="group" aria-label="Tipo de evento">
                <button
                  type="button"
                  className={eventType === 'xv' ? 'active' : ''}
                  onClick={() => setEventType('xv')}
                >
                  XV años
                </button>
                <button
                  type="button"
                  className={eventType === 'wedding' ? 'active' : ''}
                  onClick={() => setEventType('wedding')}
                >
                  Boda
                </button>
              </div>
            </div>

            <div className="setup-summary">
              <div>
                <span className="summary-label">
                  <Film size={14} />
                  Plantilla
                </span>
                <strong>{TEMPLATE_LABELS[template]}</strong>
              </div>
              <div>
                <span className="summary-label">Formato</span>
                <strong>1920 × 1080 · 30 fps</strong>
              </div>
              <div>
                <span className="summary-label">Duración</span>
                <strong>4–8 s por crédito</strong>
              </div>
            </div>

            <div className="form-actions">
              <button type="button" onClick={onBack}>
                Cancelar
              </button>
              <button type="submit" className="primary">
                Crear y abrir editor
                <ArrowRight size={16} />
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

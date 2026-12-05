import type { Credit } from '../data/schema';
import { resumirValidacion } from '../lib/validation';
import type { Severity, ValidationIssue, ValidationResult } from '../lib/validation';
import type { ValidationAIProposal, ValidationAISuggestion } from '../lib/validation-ai';

interface ValidationPanelProps {
  result: ValidationResult;
  credits: readonly Credit[];
  ignored: ReadonlySet<string>;
  aiSuggestions: Record<string, ValidationAISuggestion>;
  aiErrors: Record<string, string>;
  aiLoadingId?: string | null;
  canUseAI: boolean;
  onApplyFix: (issue: ValidationIssue) => void;
  onIgnore: (issueId: string) => void;
  onRestoreIgnored: () => void;
  onAskAI: (issue: ValidationIssue) => void;
  onApplyAI: (issue: ValidationIssue, proposal: ValidationAIProposal) => void;
  onEditCredit: (creditId: string) => void;
}

const SEVERITY_LABEL: Record<Severity, string> = {
  error: 'Error',
  warning: 'Advertencia',
  info: 'Información',
};

const SEVERITY_TITLE: Record<Severity, string> = {
  error: 'Errores',
  warning: 'Advertencias',
  info: 'Información',
};

const SEVERITY_ORDER: Severity[] = ['error', 'warning', 'info'];

function targetLabel(target: ValidationIssue['targets'][number]): string {
  return `Crédito #${target.creditIndex + 1} · ${target.creditName || '(sin nombre)'}`;
}

function confidenceLabel(confidence: ValidationAISuggestion['confidence']): string {
  if (confidence === 'high') return 'confianza alta';
  if (confidence === 'medium') return 'confianza media';
  return 'confianza baja';
}

export function ValidationPanel({
  result,
  credits,
  ignored,
  aiSuggestions,
  aiErrors,
  aiLoadingId,
  canUseAI,
  onApplyFix,
  onIgnore,
  onRestoreIgnored,
  onAskAI,
  onApplyAI,
  onEditCredit,
}: ValidationPanelProps) {
  const visible = result.issues.filter((issue) => !ignored.has(issue.id));
  const summary = resumirValidacion(visible, credits);
  const counts: Record<Severity, number> = {
    error: summary.errors,
    warning: summary.warnings,
    info: summary.infos,
  };
  const correct = summary.correct;
  const ignoredCount = result.issues.length - visible.length;

  return (
    <section className="card validation" aria-label="Validación del proyecto">
      <div className="validation-head">
        <h2>Validación del proyecto</h2>
        <span className={`badge ${counts.error > 0 ? 'is-error' : 'is-ok'}`}>
          {counts.error > 0 ? `${counts.error} error${counts.error === 1 ? '' : 'es'}` : 'Sin errores críticos'}
        </span>
      </div>

      <p className="small validation-hint">
        Las advertencias no bloquean la exportación. Los errores críticos pedirán confirmación.
        Ninguna sugerencia se aplica sola: siempre decides tú.
      </p>

      <div className="validation-summary">
        <div className="validation-stat is-error">
          <span className="validation-stat-value">{counts.error}</span>
          <span className="validation-stat-label">Errores</span>
        </div>
        <div className="validation-stat is-warning">
          <span className="validation-stat-value">{counts.warning}</span>
          <span className="validation-stat-label">Advertencias</span>
        </div>
        <div className="validation-stat is-info">
          <span className="validation-stat-value">{counts.info}</span>
          <span className="validation-stat-label">Información</span>
        </div>
        <div className="validation-stat is-ok">
          <span className="validation-stat-value">
            {correct}/{credits.length}
          </span>
          <span className="validation-stat-label">Datos correctos</span>
        </div>
      </div>

      {ignoredCount > 0 && (
        <div className="validation-ignored">
          <span className="small">{ignoredCount} aviso(s) ignorado(s).</span>
          <button className="link" onClick={onRestoreIgnored}>
            Restaurar avisos ignorados
          </button>
        </div>
      )}

      {visible.length === 0 ? (
        <div className="result" style={{ marginTop: 12 }}>
          No hay incidencias activas. El proyecto está listo para exportar.
        </div>
      ) : (
        SEVERITY_ORDER.map((severity) => {
          const issues = visible.filter((issue) => issue.severity === severity);
          if (issues.length === 0) return null;
          return (
            <div key={severity} className="validation-group">
              <h3 className={`validation-group-title is-${severity}`}>
                {SEVERITY_TITLE[severity]} ({issues.length})
              </h3>
              <div className="validation-list">
                {issues.map((issue) => {
                  const suggestion = aiSuggestions[issue.id];
                  const error = aiErrors[issue.id];
                  const loading = aiLoadingId === issue.id;
                  const primary = issue.targets[0];
                  return (
                    <article key={issue.id} className={`validation-issue is-${severity}`}>
                      <div className="validation-issue-head">
                        <span className={`badge is-${severity}`}>{SEVERITY_LABEL[severity]}</span>
                        <strong className="validation-issue-title">{issue.title}</strong>
                      </div>

                      <p className="validation-message">{issue.message}</p>

                      {issue.targets.length > 0 && (
                        <ul className="validation-targets">
                          {issue.targets.map((target) => (
                            <li key={`${target.creditId}:${target.field ?? ''}`}>
                              <button
                                className="link"
                                onClick={() => onEditCredit(target.creditId)}
                                title="Ir a este crédito para corregirlo manualmente"
                              >
                                {targetLabel(target)}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {issue.suggestion && (
                        <p className="validation-suggestion">
                          <span>Solución sugerida:</span> {issue.suggestion}
                        </p>
                      )}

                      {suggestion && (
                        <div className="validation-ai">
                          <div className="validation-ai-head">
                            <span className="badge">Sugerencia de IA</span>
                            <span className="small">({confidenceLabel(suggestion.confidence)} · sin aplicar)</span>
                          </div>
                          <p className="validation-ai-text">{suggestion.suggestion}</p>
                          {suggestion.rationale && (
                            <p className="small validation-ai-rationale">{suggestion.rationale}</p>
                          )}
                          {suggestion.proposed && primary && (
                            <button onClick={() => onApplyAI(issue, suggestion.proposed!)}>
                              Aplicar sugerencia de IA al crédito #{primary.creditIndex + 1}
                            </button>
                          )}
                        </div>
                      )}

                      {error && <div className="result fail">{error}</div>}

                      <div className="validation-actions">
                        {issue.fix && (
                          <button className="primary" onClick={() => onApplyFix(issue)}>
                            Aplicar corrección
                          </button>
                        )}
                        {primary && (
                          <button onClick={() => onEditCredit(primary.creditId)}>
                            Corregir manualmente
                          </button>
                        )}
                        {issue.aiAssist && (
                          <button
                            onClick={() => onAskAI(issue)}
                            disabled={!canUseAI || loading}
                            title={
                              canUseAI
                                ? 'Pide una sugerencia puntual a la IA. Nunca se aplica sola.'
                                : 'La IA requiere el servidor de render en línea y, si aplica, una API key.'
                            }
                          >
                            {loading ? 'Consultando IA…' : 'Pedir sugerencia a la IA'}
                          </button>
                        )}
                        <button className="link" onClick={() => onIgnore(issue.id)}>
                          Ignorar
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}

/**
 * Pestaña Datos > Consistencia (oleada 3b, 5.8). Las direcciones históricas
 * def-consistencia/marco-validacion aterrizan aquí. Tres paneles:
 *  - "Coincidencia por curso y horario": medidor semicircular y embudo de tres
 *    filas (emparejados, solo en la base, solo en el catálogo), todo de
 *    `frame.relation_audit`;
 *  - "Llaves estudiante y curso-horario": filas leídas, estudiantes únicos y
 *    cursos-horario únicos, y los hallazgos del motor con sus ejemplos. Las
 *    filas con llave repetida no se muestran (D21): el motor no las publica;
 *  - "Inventario de valores únicos", por columna mapeada.
 * Con una sola base se auto-simplifica: no hay catálogo que validar.
 */
import { CheckCircle2, Database, Link2 } from "lucide-react";
import { CifrasEnTarjeta } from "../../../../components/CifrasEnTarjeta";
import { EstadoChip } from "../../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";
import { EmptyState } from "../../../../components/States";
import type {
  CalcMuestraAulasState,
  CalcMuestraWorkspace,
} from "../../../../api/client";
import { fmtInt } from "../../sharedCore";
import { decidirConsistenciaMarco, frameAuditNumber } from "../shared/frame";
import { InventarioValoresPanel } from "../definicion/InventarioValoresPanel";
import { MedidorCoincidencia } from "../definicion/MedidorCoincidencia";
import { computeInventarioUnicos, embudoCoincidencia, hallazgosDeRelacion } from "./inventarioUnicosModel";
import { recordNumber } from "./marcoCharts";
import "../../didactica/didactica.css";
import "./marco.css";
import "../definicion/fuentesConsistencia.css";
import { Panel } from "../../../../components/Panel";

/** Acción sugerida por código de hallazgo del motor R. */
const MARCO_ISSUE_ACTIONS: Record<string, string> = {
  base_sin_llave_aula: "Revisa en Datos → Variables las columnas de curso, horario y sección de la base principal.",
  catalogo_sin_llave_aula: "Revisa en Datos → Fuentes que la hoja de catálogo traiga curso, horario y sección legibles.",
  catalogo_llaves_duplicadas: "Depura las filas repetidas del catálogo o acepta el valor más frecuente, que la calculadora ya usa.",
  sin_empate_catalogo: "Confirma que ambas hojas usan la misma llave de curso-horario y vuelve a construir el marco.",
  empate_bajo_catalogo: "Busca diferencias de mayúsculas, tildes o códigos en la llave común antes de recalcular.",
  aulas_base_sin_catalogo: "Revisa si a esos cursos-horario les falta docente, salón u horario, o confírmalos como cursos-horario sin ficha.",
  catalogo_fuera_de_base: "Esos cursos-horario quedan como contexto. Revisa en Datos → Fuentes que no falte población en la base.",
  catalogo_sin_docente: 'Asigna la columna "Docente / contacto" en Datos → Variables para preparar la agenda.',
};

function issueAction(code: string) {
  return MARCO_ISSUE_ACTIONS[code] ?? "Revisa la relación entre bases en Datos → Fuentes y reconstruye el marco.";
}

/** Normaliza terminología heredada solo en presentación; no altera el motor. */
function courseScheduleText(value: string) {
  return value
    .replace(/\b1\s+(?:aulas?|curso-horario\/aulas?)\b/gi, "1 curso-horario")
    .replace(/\b(\d[\d.,]*)\s+(?:aulas?|curso-horario\/aulas?)\b/gi, "$1 cursos-horario")
    .replace(/\bde las aulas\b/gi, "de los cursos-horario")
    .replace(/\b(?:las|unas|estas|esas) aulas\b/gi, "los cursos-horario")
    .replace(/\b(?:la|una|esta|esa) aula\b/gi, "el curso-horario")
    .replace(/\baulas\b/gi, "cursos-horario")
    .replace(/\baula\b/gi, "curso-horario");
}

const TONO_RELACION: Record<"pending" | "ok" | "warn" | "danger", { tone: ChromeStatusTone; label: string }> = {
  ok: { tone: "success", label: "Las bases están relacionadas" },
  warn: { tone: "warn", label: "Relación por revisar" },
  danger: { tone: "danger", label: "Relación por revisar" },
  pending: { tone: "neutral", label: "Sin conciliar" },
};

const SEVERIDAD: Record<string, { tone: ChromeStatusTone; label: string }> = {
  alta: { tone: "danger", label: "Alta" },
  media: { tone: "warn", label: "Media" },
  baja: { tone: "info", label: "Baja" },
};

export function MarcoConsistenciaTab({
  workspace,
  aulasState,
}: {
  workspace: CalcMuestraWorkspace;
  aulasState: CalcMuestraAulasState | null;
}) {
  const frame = aulasState?.frame ?? null;
  const decision = decidirConsistenciaMarco(workspace.source_mode, frame);
  const relation = decision.evidence;
  const hallazgos = hallazgosDeRelacion(relation);
  const relationRate = recordNumber(relation, "match_rate_classrooms", Number.NaN);
  const auditRate = frameAuditNumber(frame, "catalog_match_rate_classrooms");
  const matchRate = Number.isFinite(relationRate) ? relationRate : auditRate > 0 ? auditRate : Number.NaN;
  const matched = recordNumber(relation, "matched_classrooms");
  const baseClassrooms = recordNumber(relation, "base_classrooms");
  const baseOnly = recordNumber(relation, "unmatched_base_classrooms");
  const catalogOnly = recordNumber(relation, "catalog_only_classrooms");
  const relationStatus = typeof relation.status === "string" ? relation.status : "";
  const relationTone = decision.status === "ready"
    ? "ok"
    : relationStatus === "critico" || hallazgos.some((h) => h.severidad === "alta")
      ? "danger"
      : Number.isFinite(matchRate)
        ? "warn"
        : "pending";
  const embudo = embudoCoincidencia({ matched, baseOnly, catalogOnly });
  const inventario = computeInventarioUnicos(frame);
  const chip = TONO_RELACION[relationTone];

  return (
    <div className="cmv2-marco-stack cmv2-consist">
      <Panel
        className="cmv2-consist-panel"
        aria-labelledby="cmv2-consist-coincidencia-titulo"
        title={<span id="cmv2-consist-coincidencia-titulo">Coincidencia por curso y horario</span>}
        actions={decision.showRelationEvidence ? <EstadoChip tone={chip.tone} label={chip.label} /> : undefined}
        data-surface-group="calc-muestra-datos"
        data-surface-contract="coincidencia-curso-horario"
        data-audit-ready="true"
      >
        {decision.showRelationEvidence ? (
          <div className="cmv2-consist-coincidencia" data-tone={relationTone}>
            <MedidorCoincidencia
              tasa={matchRate}
              detalle={baseClassrooms > 0
                ? `${fmtInt(matched)} de ${fmtInt(baseClassrooms)} cursos-horario emparejados`
                : "cursos-horario de la base encontrados en el catálogo"}
            />
            <ol
              className="cmv2-consist-embudo"
              aria-label={`Cursos-horario emparejados: ${fmtInt(matched)}; solo en la base: ${fmtInt(baseOnly)}; solo en el catálogo: ${fmtInt(catalogOnly)}`}
              data-qa-geometry-group="calc-muestra/consistencia-embudo"
              data-qa-geometry-contract="equal"
            >
              {embudo.map((fila) => (
                <li key={fila.id} data-id={fila.id} data-qa-geometry-member>
                  <small>{fila.rotulo}</small>
                  <span className="cmv2-consist-barra" aria-hidden="true">
                    <i style={{ width: `${fila.n > 0 ? Math.max(1.5, fila.fraccion * 100) : 0}%` }} />
                  </span>
                  <strong>{fmtInt(fila.n)}</strong>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <div className="cmv2-marco-vacio">
          <EmptyState
            variant="inline"
            icon={decision.status === "ready" ? <CheckCircle2 size={18} /> : decision.status === "pending" ? <Database size={18} /> : <Link2 size={18} />}
            title={decision.title}
            hint={decision.hint}
          />
        </div>
      </Panel>

      {inventario.hasData ? (
        <Panel
          className="cmv2-consist-panel"
          aria-labelledby="cmv2-consist-llaves-titulo"
          title={<span id="cmv2-consist-llaves-titulo">Llaves estudiante y curso-horario</span>}
          data-surface-group="calc-muestra-datos"
          data-surface-contract="llaves-estudiante-curso-horario"
          data-audit-ready="true"
        >
          <CifrasEnTarjeta
            grupo="calc-muestra/consistencia-llaves"
            cifras={[
              { id: "filas", rotulo: "Filas leídas", valor: fmtInt(inventario.filasLeidas) },
              { id: "estudiantes", rotulo: "Estudiantes únicos", valor: fmtInt(inventario.alumnos.unicos) },
              { id: "ch", rotulo: "Cursos-horario únicos", valor: fmtInt(inventario.cursosHorario.unicos) },
            ]}
          />

          {decision.showRelationEvidence ? (
            <div
              className="cmv2-consist-hallazgos cmv2-uni-stagger"
              role="table"
              aria-label="Hallazgos de relación"
              data-qa-geometry-group="calc-muestra/consistencia-hallazgos"
              data-qa-geometry-contract="intrinsic"
            >
              <div className="cmv2-consist-hallazgo is-cabecera" role="row">
                <span role="columnheader">Hallazgo</span>
                <span role="columnheader">Ejemplo</span>
                <span role="columnheader">Acción sugerida</span>
              </div>
              {hallazgos.length ? hallazgos.map((h) => {
                const severidad = SEVERIDAD[h.severidad] ?? SEVERIDAD.media!;
                return (
                  <div key={`${h.codigo}-${h.titulo}`} className="cmv2-consist-hallazgo" role="row" data-severidad={h.severidad}>
                    <span role="cell" className="cmv2-consist-hallazgo-texto">
                      <EstadoChip tone={severidad.tone} label={severidad.label} />
                      <strong>{courseScheduleText(h.titulo)}</strong>
                      {h.detalle ? <span>{courseScheduleText(h.detalle)}</span> : null}
                    </span>
                    <span role="cell" className="cmv2-consist-ejemplos">
                      {h.ejemplos.length
                        ? h.ejemplos.map((ejemplo) => <span key={ejemplo}>{ejemplo}</span>)
                        : <em>Sin ejemplos en la muestra de revisión</em>}
                    </span>
                    <span role="cell" className="cmv2-consist-accion">{issueAction(h.codigo)}</span>
                  </div>
                );
              }) : (
                <div className="cmv2-consist-hallazgo" role="row" data-severidad="ok">
                  <span role="cell" className="cmv2-consist-hallazgo-texto">
                    <strong>{decision.status === "ready" ? "Las bases están relacionadas" : "La auditoría requiere atención"}</strong>
                    <span>{decision.status === "ready" ? "No se detectaron problemas de relación en la auditoría del motor." : "El motor no entregó hallazgos detallados para este estado."}</span>
                  </span>
                  <span role="cell" />
                  <span role="cell" />
                </div>
              )}
            </div>
          ) : null}
        </Panel>
      ) : null}

      <InventarioValoresPanel workspace={workspace} />
    </div>
  );
}

import { PanelCard, PropRow } from "../kit";
import type { ArregloDiagnostico, BuilderDiagnostic, XlsformEditorSheet } from "../types";
import { COLUMN_HELP } from "./hojasModel";
import type { CeldaElegida } from "./BarraFormula";
import { agruparNotas } from "../shell/agruparNotas";

// Panel derecho del Editor XLSForm (revamp E7, 2026-10-16): la fila elegida columna por columna (solo las que
// tienen algo, con el nombre XLSForm y su ayuda) y la revisión del archivo, con los avisos de esa fila primero.

/** La lista se corta aquí para no alargar el panel; lo que queda fuera se cuenta al pie. */
const TOPE_LISTA = 40;

export function PanelFila({ hoja, celda, diagnosticos, nombreDeFila, onIrAFila, onArreglar }: {
  hoja: XlsformEditorSheet;
  celda: CeldaElegida | null;
  diagnosticos: BuilderDiagnostic[];
  /** Nombre interno de una fila de Preguntas. */
  nombreDeFila: (fila: number) => string;
  onIrAFila: (fila: number) => void;
  /** Corrección de un clic para los avisos que la tienen. */
  onArreglar?: (arreglo: ArregloDiagnostico) => void;
}) {
  const fila = celda ? hoja.rows[celda.fila] ?? [] : [];
  const llenas = celda ? hoja.columns.map((c, i) => [c, fila[i] ?? ""] as const).filter(([, v]) => v.trim()) : [];
  const deLaFila = celda && hoja.name !== "choices" ? diagnosticos.filter((d) => d.rowIndex === celda.fila) : [];
  // Los errores primero, como en el botón de la cabecera: un aviso arriba de lo que impide publicar se leía como lo
  // más importante (recorrido del 10-12).
  const gravedad = (nivel: string) => (nivel === "error" ? 0 : nivel === "warn" ? 1 : 2);
  const resto = diagnosticos.filter((d) => !d.nota && !deLaFila.includes(d)).sort((a, b) => gravedad(a.level) - gravedad(b.level));
  const lista = [...deLaFila, ...resto];
  const errores = diagnosticos.filter((d) => d.level === "error").length;
  const avisos = diagnosticos.filter((d) => d.level === "warn").length;
  // F18 de la auditoría (2026-12-09): un formulario sin preguntas abría aquí con "2 errores, 1 aviso" mientras la
  // cabecera decía "Formulario vacío". Con la misma regla de la cabecera (sin preguntas y solo faltan los ajustes),
  // la revisión dice lo mismo y lista lo que falta en neutro.
  const vacio = esFormularioVacio(diagnosticos);
  return (
    <aside className="xfx-panel" aria-label="Fila elegida y revisión">
      <PanelCard title={celda ? `Fila ${celda.fila + 1}` : "Fila"} meta={celda ? `${llenas.length} columnas con datos` : undefined} flush>
        {celda ? (
          <div className="xfx-panel__props">
            {llenas.map(([c, v]) => (
              <PropRow key={c} label={<span title={COLUMN_HELP[c]?.detail}>{c}</span>} mono={!["label", "hint", "constraint_message", "required_message"].some((x) => c.startsWith(x))}>
                {v}
              </PropRow>
            ))}
          </div>
        ) : (
          <p className="xfx-panel__nada">Elige una celda para ver su fila completa.</p>
        )}
      </PanelCard>
      <PanelCard title="Revisión del formulario" meta={vacio ? "Formulario vacío" : resumenRevision(errores, avisos, diagnosticos.length - errores - avisos)} flush fill>
        {diagnosticos.length === 0 ? (
          <p className="xfx-panel__nada">Sin problemas detectados.</p>
        ) : (
          <ul className="xfx-diag" data-qa-geometry-group="xlsform/hojas-diagnostico" data-qa-geometry-contract="intrinsic">
            {lista.slice(0, TOPE_LISTA).map((d) => (
              <li key={d.id} className={`is-${vacio ? "info" : d.level}${deLaFila.includes(d) ? " is-fila" : ""}`}>
                <span className="xfx-diag__marca" aria-hidden="true" />
                <span className="xfx-diag__txt">
                  <span className="xfx-diag__tit">{d.title}</span>
                  <span className="xfx-diag__det">{d.detail}</span>
                  {onArreglar ? [d.arreglo, d.revisar].map((a) => a ? (
                    <button key={a.etiqueta} type="button" className="xfx-diag__fix" onClick={() => onArreglar(a)}>{a.etiqueta}</button>
                  ) : null) : null}
                  {typeof d.rowIndex === "number" ? (
                    <button type="button" className="xfx-diag__ir" onClick={() => onIrAFila(d.rowIndex!)}>Cuestionario, fila {d.rowIndex + 1}</button>
                  ) : null}
                </span>
              </li>
            ))}
            {lista.length > TOPE_LISTA ? (
              <li className="xfx-diag__mas">Y {lista.length - TOPE_LISTA} más. Al corregir estos aparecen los siguientes.</li>
            ) : null}
            {agruparNotas(diagnosticos.filter((d) => d.nota && !deLaFila.includes(d))).map((g) => (
              <li key={g.clave} className="is-info">
                <span className="xfx-diag__marca" aria-hidden="true" />
                <span className="xfx-diag__txt">
                  <span className="xfx-diag__tit">{g.titulo}</span>
                  <span className="xfx-diag__det">{g.detalle}</span>
                  <details className="xfx-diag__filas">
                    <summary>{g.notas.length === 1 ? "1 pregunta" : `${g.notas.length} preguntas`}</summary>
                    {g.notas.map((n) => typeof n.rowIndex === "number" ? (
                      <button key={n.id} type="button" className="xfx-diag__ir" onClick={() => onIrAFila(n.rowIndex!)}>
                        {nombreDeFila(n.rowIndex) || `Fila ${n.rowIndex + 1}`}
                      </button>
                    ) : null)}
                  </details>
                </span>
              </li>
            ))}
          </ul>
        )}
      </PanelCard>
    </aside>
  );
}

/** "0 errores, 0 avisos" no cuadraba con una nota a la vista: se cuentan las tres clases, con número y concordancia. */
export function resumenRevision(errores: number, avisos: number, notas: number): string {
  const n = (k: number, uno: string, varios: string) => `${k} ${k === 1 ? uno : varios}`;
  const partes = [n(errores, "error", "errores"), n(avisos, "aviso", "avisos")];
  if (notas > 0) partes.push(n(notas, "nota", "notas"));
  return partes.join(", ");
}

/** Sin preguntas y con solo los ajustes pendientes: la misma regla que deja neutra la cabecera (editorHeaderStatus). */
export function esFormularioVacio(diagnosticos: readonly BuilderDiagnostic[]): boolean {
  return diagnosticos.some((d) => d.id === "no_substantive_questions")
    && diagnosticos.every((d) => d.level !== "error" || d.id.startsWith("settings-") || d.id === "no_substantive_questions");
}

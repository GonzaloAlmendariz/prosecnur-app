// Diseño de una respuesta aleatorizada en la pestaña Experimentos (diseño aprobado por Gonzalo el 2026-12-02): la
// pregunta, el sorteo (moneda o dado), la instrucción al encuestado y la fórmula para estimar el porcentaje. A la
// derecha, lo que ve el encuestado; en la base queda solo Sí o No.

import { useMemo, useState } from "react";
import { PulsoField } from "../../../components/PulsoField";
import { Segmented } from "../kit";
import { renderMarkdownInline } from "../helpers/markdown";
import { aleatorizadaInicial, estimar, INSTRUCCION, nombresAleatorizada, probabilidades, REGLAS, validarAleatorizada, type DisenoAleatorizada, type Dispositivo } from "./modeloAleatorizada";
import "./panelConjoint.css";

const MANDA: Record<string, string> = { verdad: "Responde la verdad", si: "Responde \"Sí\"", no: "Responde \"No\"" };
const pct = (x: number) => `${Math.round(x * 1000) / 10} %`;

export function DisenoAleatorizada({ prefijoSugerido, existente, onInsertar }: {
  prefijoSugerido: string;
  existente?: { diseno: DisenoAleatorizada } | null;
  onInsertar: (d: DisenoAleatorizada) => string[];
}) {
  const [d, setD] = useState<DisenoAleatorizada>(() => existente?.diseno ?? aleatorizadaInicial(prefijoSugerido));
  const [rechazo, setRechazo] = useState<string[]>([]);
  const editando = Boolean(existente);
  const problemas = useMemo(() => validarAleatorizada(d), [d]);
  const { verdad, si } = probabilidades(d.dispositivo);
  const ejemplo = estimar(d.dispositivo, 0.6, 400);
  const cambiarDispositivo = (v: Dispositivo) =>
    // La instrucción sigue al sorteo mientras no se haya reescrito a mano.
    setD((prev) => ({ ...prev, dispositivo: v, instruccion: prev.instruccion.trim() === INSTRUCCION[prev.dispositivo] ? INSTRUCCION[v] : prev.instruccion }));

  return (
    <div className="xfe-conjoint-pagina">
      <div className="xfe-conjoint">
        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-ra-pregunta">
          <h3 id="xfe-ra-pregunta">Pregunta</h3>
          <PulsoField label="Pregunta sensible (se responde Sí o No)">
            <textarea className="pulso-input xfe-conjoint__texto" rows={2} value={d.pregunta} onChange={(e) => setD((prev) => ({ ...prev, pregunta: e.target.value }))} />
          </PulsoField>
        </section>

        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-ra-sorteo">
          <h3 id="xfe-ra-sorteo">Sorteo</h3>
          <Segmented size="sm" aria-label="Con qué sortea el encuestado" value={d.dispositivo} onChange={cambiarDispositivo} options={[{ value: "moneda", label: "Moneda" }, { value: "dado", label: "Dado" }]} />
          <ul className="xfe-ra-reglas">
            {REGLAS[d.dispositivo].map((r) => (
              <li key={r.resultado}>
                <strong>{r.resultado}</strong>
                <span>{MANDA[r.manda]}</span>
                <span className="xfe-ra-reglas__p">{pct(r.probabilidad)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-ra-instruccion">
          <h3 id="xfe-ra-instruccion">Instrucción al encuestado</h3>
          <textarea className="pulso-input xfe-conjoint__texto" rows={3} aria-labelledby="xfe-ra-instruccion" value={d.instruccion} onChange={(e) => setD((prev) => ({ ...prev, instruccion: e.target.value }))} />
        </section>

        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-ra-estimacion">
          <h3 id="xfe-ra-estimacion">Estimación</h3>
          <p className="xfe-ra-formula">% estimado = (% de Sí − {pct(si)}) ÷ {pct(verdad)}</p>
          <p className="xfe-conjoint__explica">
            Ejemplo: si 60 % responde Sí, el estimado es (60 − {Math.round(si * 1000) / 10}) ÷ {Math.round(verdad * 1000) / 10} = {pct(ejemplo.estimado)}. Con 400 casos, el margen al 95 % es de ± {Math.round(ejemplo.margen * 1000) / 10} puntos.
          </p>
        </section>

        {problemas.length || rechazo.length ? (
          <section className="xfe-conjoint__avisos" role="status">
            <strong>Por corregir</strong>
            <ul>
              {[...problemas, ...rechazo].map((p) => <li key={p}>{p}</li>)}
            </ul>
          </section>
        ) : null}
      </div>
      <aside className="xfe-conjoint-lateral" aria-label="Lo que ve el encuestado y aplicar">
        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-ra-ve">
          <h3 id="xfe-ra-ve">Lo que ve el encuestado</h3>
          <div className="xfe-ra-telefono">
            <p dangerouslySetInnerHTML={{ __html: renderMarkdownInline(d.instruccion) }} />
            {d.pregunta.trim() ? <strong dangerouslySetInnerHTML={{ __html: renderMarkdownInline(d.pregunta) }} /> : <p className="xfe-conjoint__vacio">Sin pregunta.</p>}
            <span className="xfe-ra-telefono__opciones"><span>Sí</span><span>No</span></span>
          </div>
          <p className="xfe-conjoint__explica">En la base: <code>{nombresAleatorizada(d.prefijo).respuesta}</code> con Sí o No. El sorteo no se registra.</p>
        </section>
        <div className="xfe-conjoint-lateral__aplicar">
          <span className="xfe-conjoint-lateral__cifras">{problemas.length ? `${problemas.length} por corregir` : "1 nota y 1 pregunta"}</span>
          <button type="button" className="pulso-primary" onClick={() => setRechazo(onInsertar(d))} disabled={problemas.length > 0}>
            {editando ? "Aplicar cambios" : "Insertar en el formulario"}
          </button>
        </div>
      </aside>
    </div>
  );
}

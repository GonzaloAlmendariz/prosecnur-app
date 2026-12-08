// Diseño de un MaxDiff en la pestaña Experimentos (diseño aprobado por Gonzalo el 2026-12-02): los ítems (una lista
// del formulario o escritos aquí), cuántos por pantalla, cuántas pantallas y cuántas versiones. El diseño se arma solo
// y "Otro diseño" lo vuelve a sortear. A la derecha, las pantallas que le tocarían a un encuestado.

import { useMemo, useState } from "react";
import { Plus, RefreshCw, Shuffle, Trash2 } from "../../../vendor/lucide-react";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { renderMarkdownInline } from "../helpers/markdown";
import { semillaNueva } from "../shell/simulador/calculosPrueba";
import { armarDiseno, maxDiffInicial, pantallasSugeridas, validarMaxDiff, vecesPorItem, type DisenoMaxDiff } from "./modeloMaxDiff";
import "./panelConjoint.css";

export type ListaDeItems = { listName: string; items: { name: string; label: string }[] };

const PROPIA = "__propia__";

export function DisenoMaxDiff({ prefijoSugerido, listas, existente, onInsertar }: {
  prefijoSugerido: string;
  listas: ListaDeItems[];
  existente?: { diseno: DisenoMaxDiff } | null;
  onInsertar: (d: DisenoMaxDiff) => string[];
}) {
  const [d, setD] = useState<DisenoMaxDiff>(() => existente?.diseno ?? maxDiffInicial(prefijoSugerido));
  const [semillaDiseno, setSemillaDiseno] = useState(1);
  const [version, setVersion] = useState(0);
  const [rechazo, setRechazo] = useState<string[]>([]);
  const editando = Boolean(existente);
  const lista = listas.find((l) => l.listName === d.lista) ?? null;
  const items = lista ? lista.items.map((it) => ({ codigo: it.name, texto: it.label || it.name })) : d.items.map((t, i) => ({ codigo: String(i + 1), texto: t }));
  const codigos = items.map((it) => it.codigo);
  const problemas = useMemo(() => validarMaxDiff(d, codigos, listas.map((l) => l.listName)), [d, codigos, listas]);
  const veces = vecesPorItem(d.diseno, codigos);
  const textoDe = (c: string) => items.find((it) => it.codigo === c)?.texto || c;

  // Cambiar un parámetro vuelve a armar el diseño con la misma semilla; "Otro diseño" cambia la semilla.
  const rearmar = (cambios: Partial<DisenoMaxDiff>, semilla = semillaDiseno) =>
    setD((prev) => {
      const sig = { ...prev, ...cambios };
      const lst = listas.find((l) => l.listName === sig.lista);
      const cods = lst ? lst.items.map((it) => it.name) : sig.items.map((_, i) => String(i + 1));
      return { ...sig, diseno: armarDiseno(cods, sig.porPantalla, sig.pantallas, sig.versiones, semilla) };
    });
  const pantallasDeMuestra = d.diseno[Math.min(version, d.diseno.length - 1)] ?? [];

  return (
    <div className="xfe-conjoint-pagina">
      <div className="xfe-conjoint">
        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-md-items">
          <h3 id="xfe-md-items">Ítems</h3>
          <PulsoField label="Lista de ítems">
            <PulsoSelect
              ariaLabel="Lista de ítems"
              value={d.lista || PROPIA}
              onValueChange={(v) => {
                const propios = d.items.length ? d.items : ["", "", "", "", "", ""];
                const n = v === PROPIA ? propios.length : listas.find((l) => l.listName === v)?.items.length ?? 0;
                // Con otra cantidad de ítems, las pantallas vuelven a la sugerencia (cada ítem unas 3 veces).
                rearmar(v === PROPIA ? { lista: "", items: propios, pantallas: pantallasSugeridas(n, d.porPantalla) } : { lista: v, items: [], pantallas: pantallasSugeridas(n, d.porPantalla) });
              }}
              options={[{ value: PROPIA, label: "Escribirlos aquí" }, ...listas.map((l) => ({ value: l.listName, label: `${l.listName} (${l.items.length})` }))]}
            />
          </PulsoField>
          {d.lista ? null : (
            <>
              <ol className="xfe-conjoint__versiones">
                {d.items.map((t, i) => (
                  <li key={i}>
                    <span className="xfe-conjoint__codigo">Ítem {i + 1}</span>
                    <PulsoInput aria-label={`Texto del ítem ${i + 1}`} value={t} onChange={(e) => setD((prev) => ({ ...prev, items: prev.items.map((x, k) => (k === i ? e.target.value : x)) }))} />
                    <button type="button" className="xfe-conjoint__quitar" aria-label={`Quitar el ítem ${i + 1}`} disabled={d.items.length <= 4} onClick={() => rearmar({ items: d.items.filter((_, k) => k !== i) })}>
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ol>
              <div className="xfe-conjoint__acciones">
                <button type="button" onClick={() => rearmar({ items: [...d.items, ""] })}>
                  <Plus size={13} /> Ítem
                </button>
              </div>
            </>
          )}
        </section>

        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-md-diseno">
          <h3 id="xfe-md-diseno">Diseño</h3>
          <PulsoFieldRow geometryGroup="xlsform/maxdiff-diseno" className="xfe-conjoint__trio">
            <PulsoField label="Ítems por pantalla">
              <PulsoSelect ariaLabel="Ítems por pantalla" value={String(d.porPantalla)} onValueChange={(v) => rearmar({ porPantalla: Number(v), pantallas: pantallasSugeridas(codigos.length, Number(v)) })} options={[3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
            </PulsoField>
            <PulsoField label="Pantallas">
              <PulsoInput numeric type="number" min={2} max={30} value={d.pantallas} onChange={(e) => rearmar({ pantallas: Number(e.target.value) })} />
            </PulsoField>
            <PulsoField label="Versiones">
              <PulsoInput numeric type="number" min={1} max={10} value={d.versiones} onChange={(e) => rearmar({ versiones: Number(e.target.value) })} />
            </PulsoField>
          </PulsoFieldRow>
          <p className="xfe-conjoint__explica">
            {veces.max ? (veces.min === veces.max ? `Cada ítem sale ${veces.min} veces por versión.` : `Cada ítem sale de ${veces.min} a ${veces.max} veces por versión.`) : "El diseño aparece cuando hay ítems suficientes."}
          </p>
          <div className="xfe-conjoint__acciones">
            <button type="button" onClick={() => { const s = semillaNueva(); setSemillaDiseno(s); rearmar({}, s); }}>
              <RefreshCw size={13} /> Otro diseño
            </button>
          </div>
          <PulsoFieldRow geometryGroup="xlsform/maxdiff-preguntas" className="xfe-tc-grupo__fila">
            <PulsoField label="Pregunta del más importante">
              <PulsoInput value={d.textoMas} onChange={(e) => setD((prev) => ({ ...prev, textoMas: e.target.value }))} />
            </PulsoField>
            <PulsoField label="Pregunta del menos importante">
              <PulsoInput value={d.textoMenos} onChange={(e) => setD((prev) => ({ ...prev, textoMenos: e.target.value }))} />
            </PulsoField>
          </PulsoFieldRow>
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
      <aside className="xfe-conjoint-lateral" aria-label="Pantallas de muestra y aplicar">
        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-md-muestra">
          <h3 id="xfe-md-muestra">Lo que le tocaría a un encuestado</h3>
          {!problemas.length && pantallasDeMuestra.length ? (
            <>
              <span className="xfe-conjoint__codigo is-version">Versión {Math.min(version, d.diseno.length - 1) + 1}</span>
              <p className="xfe-conjoint__explica" dangerouslySetInnerHTML={{ __html: `${renderMarkdownInline(d.textoMas)} / ${renderMarkdownInline(d.textoMenos)}` }} />
              <ol className="xfe-md-pantallas">
                {pantallasDeMuestra.slice(0, 3).map((p, t) => (
                  <li key={t}><strong>Pantalla {t + 1}</strong> {p.map(textoDe).join(", ")}</li>
                ))}
              </ol>
              {pantallasDeMuestra.length > 3 ? <p className="xfe-conjoint__vacio">y {pantallasDeMuestra.length - 3} pantallas más</p> : null}
            </>
          ) : (
            <p className="xfe-conjoint__vacio">Las pantallas aparecen cuando el diseño no tiene nada por corregir.</p>
          )}
          <button type="button" onClick={() => setVersion(Math.floor(Math.random() * Math.max(1, d.versiones)))} disabled={problemas.length > 0}>
            <Shuffle size={13} /> Otro ejemplo
          </button>
        </section>
        <div className="xfe-conjoint-lateral__aplicar">
          <span className="xfe-conjoint-lateral__cifras">{problemas.length ? `${problemas.length} por corregir` : `${d.pantallas} pantallas, ${d.versiones} ${d.versiones === 1 ? "versión" : "versiones"}`}</span>
          <button type="button" className="pulso-primary" onClick={() => setRechazo(onInsertar(d))} disabled={problemas.length > 0}>
            {editando ? "Aplicar cambios" : "Insertar en el formulario"}
          </button>
        </div>
      </aside>
    </div>
  );
}

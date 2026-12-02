// Diseño de un experimento de tratamiento y control en la pestaña Experimentos (diseño aprobado por Gonzalo el
// 2026-12-02): de 2 a 6 grupos, cada uno con su nombre, su peso opcional y lo que ve (nada, una nota o preguntas que
// ya están en el formulario). A la derecha, el grupo que le tocaría a un encuestado, y se inserta o se reemplaza.

import { useMemo, useState } from "react";
import { Plus, Shuffle, Trash2, X } from "../../../vendor/lucide-react";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { renderMarkdownInline } from "../helpers/markdown";
import { calcularValores, semillaNueva } from "../shell/simulador/calculosPrueba";
import type { BuilderNode } from "../types";
import { generarTratamiento, nombresTratamiento, tratamientoInicial, validarTratamiento, type ContenidoGrupo, type DisenoTratamiento } from "./modeloTratamiento";
import "./panelConjoint.css";

export type PreguntaAsignable = { name: string; label: string };

const CONTENIDOS: { value: ContenidoGrupo["tipo"]; label: string }[] = [
  { value: "nada", label: "Nada (grupo de control)" },
  { value: "nota", label: "Una nota" },
  { value: "preguntas", label: "Preguntas del formulario" },
];

const MAX_GRUPOS = 6;

/** Pesos iguales que suman 1 exacto (el último absorbe el redondeo). */
function pesosIguales(n: number): number[] {
  const p = Math.round((1 / n) * 100) / 100;
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? Math.round((1 - p * (n - 1)) * 100) / 100 : p));
}

/** El número del grupo que le tocaría a un encuestado con esta semilla. */
function grupoDeMuestra(d: DisenoTratamiento, semilla: number): number | null {
  if (validarTratamiento(d).length) return null;
  const filas = generarTratamiento(d).survey.slice(0, 2);
  const nodos = filas.map((f, i) => ({ ...f, rowIndex: i, kind: "calculate", relevant: "", typeInfo: { raw: f.type, base: f.type, listName: "" } })) as unknown as BuilderNode[];
  const numero = Number(calcularValores(nodos, {}, semilla)[nombresTratamiento(d.prefijo).grupo]);
  return Number.isInteger(numero) ? numero : null;
}

export function DisenoTratamiento({ prefijoSugerido, preguntas, existente, onInsertar }: {
  prefijoSugerido: string;
  /** Preguntas del formulario que pueden ser lo que ve un grupo. */
  preguntas: PreguntaAsignable[];
  existente?: { diseno: DisenoTratamiento } | null;
  onInsertar: (d: DisenoTratamiento) => string[];
}) {
  const [d, setD] = useState<DisenoTratamiento>(() => existente?.diseno ?? tratamientoInicial(prefijoSugerido));
  const editando = Boolean(existente);
  const [semilla, setSemilla] = useState(semillaNueva);
  const [rechazo, setRechazo] = useState<string[]>([]);
  const nombres = useMemo(() => preguntas.map((p) => p.name), [preguntas]);
  const problemas = useMemo(() => validarTratamiento(d, nombres), [d, nombres]);
  const muestra = useMemo(() => grupoDeMuestra(d, semilla), [d, semilla]);
  const conPesos = d.grupos.every((g) => g.peso != null);
  const etiqueta = (n: string) => preguntas.find((p) => p.name === n)?.label || n;

  const cambiarGrupo = (i: number, cambios: Partial<DisenoTratamiento["grupos"][number]>) =>
    setD((prev) => ({ ...prev, grupos: prev.grupos.map((g, k) => (k === i ? { ...g, ...cambios } : g)) }));
  const conGrupos = (grupos: DisenoTratamiento["grupos"]) => {
    const pesos = conPesos ? pesosIguales(grupos.length) : null;
    setD((prev) => ({ ...prev, grupos: grupos.map((g, k) => (pesos ? { ...g, peso: pesos[k] } : (({ peso: _p, ...resto }) => resto)(g))) }));
  };
  const contenidoNuevo = (tipo: ContenidoGrupo["tipo"]): ContenidoGrupo =>
    tipo === "nota" ? { tipo, texto: "" } : tipo === "preguntas" ? { tipo, nombres: [] } : { tipo: "nada" };
  const elegidas = new Set(d.grupos.flatMap((g) => (g.contenido.tipo === "preguntas" ? g.contenido.nombres : [])));
  const grupoMuestra = muestra != null ? d.grupos[muestra - 1] : null;

  return (
    <div className="xfe-conjoint-pagina">
      <div className="xfe-conjoint">
        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-tc-grupos">
          <h3 id="xfe-tc-grupos">Grupos</h3>
          <p className="xfe-conjoint__explica">
            A cada encuestado le toca un grupo al azar y ve solo lo de ese grupo. El grupo queda en la base, en {nombresTratamiento(d.prefijo).grupo}.
          </p>
          <ol className="xfe-conjoint__versiones">
            {d.grupos.map((g, i) => (
              <li key={i} className="xfe-tc-grupo">
                <span className="xfe-conjoint__codigo">Grupo {i + 1}</span>
                <div className="xfe-tc-grupo__campos">
                  <PulsoFieldRow geometryGroup="xlsform/tratamiento-grupo" className="xfe-tc-grupo__fila">
                    <PulsoField label="Nombre">
                      <PulsoInput value={g.nombre} onChange={(e) => cambiarGrupo(i, { nombre: e.target.value })} />
                    </PulsoField>
                    <PulsoField label="Ve">
                      <PulsoSelect ariaLabel={`Lo que ve el grupo ${i + 1}`} value={g.contenido.tipo} onValueChange={(v) => cambiarGrupo(i, { contenido: contenidoNuevo(v as ContenidoGrupo["tipo"]) })} options={CONTENIDOS} />
                    </PulsoField>
                  </PulsoFieldRow>
                  {g.contenido.tipo === "nota" ? (
                    <textarea className="pulso-input xfe-conjoint__texto" rows={2} aria-label={`Nota del grupo ${i + 1}`} value={g.contenido.texto} onChange={(e) => cambiarGrupo(i, { contenido: { tipo: "nota", texto: e.target.value } })} />
                  ) : null}
                  {g.contenido.tipo === "preguntas" ? (
                    <div className="xfe-tc-grupo__preguntas">
                      {g.contenido.nombres.map((n) => (
                        <span key={n} className="xfe-tc-chip" title={etiqueta(n)}>
                          <code>{n}</code>
                          <button type="button" aria-label={`Quitar ${n} del grupo ${i + 1}`} onClick={() => cambiarGrupo(i, { contenido: { tipo: "preguntas", nombres: (g.contenido as { nombres: string[] }).nombres.filter((x) => x !== n) } })}>
                            <X size={11} />
                          </button>
                        </span>
                      ))}
                      <PulsoSelect
                        size="sm"
                        ariaLabel={`Agregar una pregunta al grupo ${i + 1}`}
                        value=""
                        placeholder="Agregar pregunta"
                        onValueChange={(v) => v && cambiarGrupo(i, { contenido: { tipo: "preguntas", nombres: [...(g.contenido as { nombres: string[] }).nombres, v] } })}
                        options={preguntas.filter((p) => !elegidas.has(p.name)).map((p) => ({ value: p.name, label: `${p.name}: ${p.label}`.slice(0, 80) }))}
                      />
                    </div>
                  ) : null}
                </div>
                {conPesos ? (
                  <PulsoInput size="sm" numeric className="xfe-conjoint__peso" aria-label={`Peso del grupo ${i + 1} en %`} type="number" step={5} min={0} max={100} value={Math.round((g.peso ?? 0) * 100)} onChange={(e) => cambiarGrupo(i, { peso: Number(e.target.value) / 100 })} />
                ) : null}
                <button type="button" className="xfe-conjoint__quitar" aria-label={`Quitar el grupo ${i + 1}`} disabled={d.grupos.length <= 2} onClick={() => conGrupos(d.grupos.filter((_, k) => k !== i))}>
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ol>
          <div className="xfe-conjoint__acciones">
            <button type="button" onClick={() => conGrupos([...d.grupos, { nombre: `Tratamiento ${d.grupos.length}`, contenido: { tipo: "nota", texto: "" } }])} disabled={d.grupos.length >= MAX_GRUPOS}>
              <Plus size={13} /> Grupo
            </button>
            <PulsoSwitch size="sm" label="Con pesos (%)" checked={conPesos} onCheckedChange={(usar) => {
              const pesos = pesosIguales(d.grupos.length);
              setD((prev) => ({ ...prev, grupos: prev.grupos.map((g, k) => (usar ? { ...g, peso: pesos[k] } : (({ peso: _p, ...resto }) => resto)(g))) }));
            }} />
          </div>
        </section>

        {problemas.length || rechazo.length ? (
          <section className="xfe-conjoint__avisos" role="status">
            <strong>Por corregir</strong>
            <ul>
              {[...problemas, ...rechazo].map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
      <aside className="xfe-conjoint-lateral" aria-label="Grupo de muestra y aplicar">
        <section className="xfe-conjoint__bloque" aria-labelledby="xfe-tc-muestra">
          <h3 id="xfe-tc-muestra">Lo que le tocaría a un encuestado</h3>
          {grupoMuestra ? (
            <>
              <span className="xfe-conjoint__codigo is-version">Grupo {muestra}: {grupoMuestra.nombre}</span>
              {grupoMuestra.contenido.tipo === "nota" ? (
                <p className="xfe-conjoint__escenario" dangerouslySetInnerHTML={{ __html: renderMarkdownInline(grupoMuestra.contenido.texto) }} />
              ) : grupoMuestra.contenido.tipo === "preguntas" ? (
                <ul className="xfe-tc-muestra__preguntas">
                  {grupoMuestra.contenido.nombres.map((n) => <li key={n}><code>{n}</code> {etiqueta(n)}</li>)}
                </ul>
              ) : (
                <p className="xfe-conjoint__vacio">No ve nada del experimento.</p>
              )}
            </>
          ) : (
            <p className="xfe-conjoint__vacio">El grupo aparece cuando el diseño no tiene nada por corregir.</p>
          )}
          <button type="button" onClick={() => setSemilla(semillaNueva())} disabled={!grupoMuestra}>
            <Shuffle size={13} /> Otro sorteo
          </button>
        </section>
        <div className="xfe-conjoint-lateral__aplicar">
          <span className="xfe-conjoint-lateral__cifras">{problemas.length ? `${problemas.length} por corregir` : `2 cálculos y ${d.grupos.length} grupos`}</span>
          <button type="button" className="pulso-primary" onClick={() => setRechazo(onInsertar(d))} disabled={problemas.length > 0}>
            {editando ? "Aplicar cambios" : "Insertar en el formulario"}
          </button>
        </div>
      </aside>
    </div>
  );
}

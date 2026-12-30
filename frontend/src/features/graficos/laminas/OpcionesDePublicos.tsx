// Dos opciones de la lámina sobre los públicos (Gonzalo, 2026-12-29):
// - "Una sola lista de respuestas": dos gráficos de barras con las mismas respuestas van en una lista, con una columna por
//   público (lamina_lista_publicos.R). Encendida de fábrica; se apaga con `meta.lista_unica = false`.
// - "Orden de los públicos", en el separador del capítulo: por su resultado en cada lámina o el mismo en todo el capítulo
//   (lamina_orden_publicos.R). Se guarda en `meta.orden_publicos = "fijo"`.

import { useId } from "react";
import type { GraficadorRef, Slide } from "../../../api/graficos";
import { Switch } from "../../../components/Switch";
import { conSlideMeta, leerSlideMeta } from "../slideMeta";
import { usePlanStore } from "../store";
import { RadioSegmentado } from "../subpestanas/RadioSegmentado";
import { parseVarRef, useVariables, type VarWithSource } from "../useVariables";
import "./disposicion/disposicionLamina.css";

const BARRAS_DE_UNA_LISTA: ReadonlySet<string> = new Set(["p_barras_agrupadas", "p_barras_categoricas", "p_lollipop"]);

const rotulosDe = (v: Pick<VarWithSource, "choices">) => new Set((v.choices ?? []).map((c) => String(c.label ?? "").trim().toLowerCase()).filter(Boolean));

/** La misma pregunta en dos bases con listas casi iguales: tres cuartos de sus opciones en común (`.lam_lista_misma_pregunta`). */
function casiIguales(a: Pick<VarWithSource, "name" | "choices">, b: Pick<VarWithSource, "name" | "choices">): boolean {
  const x = rotulosDe(a), y = rotulosDe(b), comunes = [...x].filter((r) => y.has(r)).length;
  return a.name === b.name && comunes >= 3 && comunes / Math.max(x.size, y.size) >= 0.75;
}

/** ¿Los dos gráficos son barras sobre las mismas respuestas del formulario? Entonces la lámina las junta. */
export function admiteListaUnica(slide: Slide, variables: readonly Pick<VarWithSource, "name" | "source" | "choices">[]): boolean {
  if (slide.tipo !== "p_slide_2_graficos" || leerSlideMeta(slide).dependencia) return false;
  const preguntas = ["izquierda", "derecha"].map((slot) => {
    const g = (slide.payload as Record<string, unknown>)?.[slot] as GraficadorRef | undefined;
    if (!g || !BARRAS_DE_UNA_LISTA.has(g.graficador) || typeof g.args?.var !== "string") return null;
    const cruces = g.args.cruces;
    if (Array.isArray(cruces) ? cruces.length > 0 : !!cruces) return null;
    const ref = parseVarRef(g.args.var);
    const v = variables.find((x) => x.name === ref.name && (!ref.source || x.source === ref.source));
    return v?.choices?.length ? v : null;
  });
  const [a, b] = preguntas;
  if (!a || !b) return false;
  const lista = (v: Pick<VarWithSource, "choices">) => JSON.stringify((v.choices ?? []).map((c) => [String(c.name), String(c.label ?? "")]));
  return lista(a) === lista(b) || casiIguales(a, b);
}

export function ListaUnicaLamina({ slide }: { slide: Slide }) {
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const { variables } = useVariables();
  if (!admiteListaUnica(slide, variables)) return null;
  const junta = leerSlideMeta(slide).lista_unica !== false;
  return (
    <div className="pulso-f6-dato">
      <span className="pulso-f6-dato-rotulo">Una sola lista de respuestas</span>
      <Switch checked={junta} ariaLabel="Una sola lista de respuestas para los dos gráficos"
        onToggle={() => updatePayload(slide.id, { meta: conSlideMeta(slide, { lista_unica: junta ? false : undefined }).payload.meta })} />
    </div>
  );
}

export function OrdenPublicosCapitulo({ slide }: { slide: Slide }) {
  const updatePayload = usePlanStore((s) => s.updateSlidePayload);
  const { sources } = useVariables();
  const id = useId();
  const meta = leerSlideMeta(slide);
  if (slide.tipo !== "p_slide_seccion" || meta.nivel === "subcapitulo") return null;
  if (sources.length < 2 && meta.orden_publicos !== "fijo") return null;   // con un solo público no hay orden que conservar
  return (
    <div className="pulso-f6-disposicion" role="group" aria-labelledby={id}
      data-qa-geometry-group="graficos/f6-orden-publicos" data-qa-geometry-contract="intrinsic">
      <span id={id} className="pulso-f6-disposicion-rotulo">Orden de los públicos en el capítulo</span>
      <RadioSegmentado etiqueta="Orden de los públicos en el capítulo" valor={meta.orden_publicos === "fijo" ? "fijo" : "resultado"}
        opciones={[{ clave: "resultado", rotulo: "Por resultado" }, { clave: "fijo", rotulo: "Fijo" }]} ancho
        onCambiar={(v) => updatePayload(slide.id, { meta: conSlideMeta(slide, { orden_publicos: v === "fijo" ? "fijo" : undefined }).payload.meta })} />
    </div>
  );
}

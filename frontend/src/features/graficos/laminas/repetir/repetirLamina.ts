// Repetir una lámina para otras preguntas (decisión de Gonzalo, 20-12): el analista arma a mano una lámina que compara
// públicos en una premisa y una acción la copia para las premisas que elige. Cada copia conserva la forma, los públicos,
// el formato y los textos; sólo cambia la pregunta. El informe sigue empezando en blanco: esto parte de una lámina hecha.

import type { Slide } from "../../../../api/graficos";
import { esRefIndicador } from "../../refIndicador";
import { formatVarRef, parseVarRef, type VarWithSource } from "../../useVariables";
import { graficosDeLamina } from "../selectores/cambioTipoLamina";
import { formatoConteo } from "../../../../lib/formatoNumero";

/** Las claves de los gráficos que nombran sus preguntas. */
const CLAVES = ["var", "vars", "variable", "variables"] as const;

/** La pregunta de la lámina y las bases (públicos) donde la lee. `bases` vacía: una sola base, refs sin prefijo. */
export type Premisa = { nombre: string; bases: string[] };

export type LecturaPremisa = { ok: true; premisa: Premisa } | { ok: false; motivo: string };

function refsDe(v: unknown): string[] {
  if (typeof v === "string") return v.trim() ? [v.trim()] : [];
  if (Array.isArray(v)) return v.flatMap(refsDe);
  if (v && typeof v === "object") return Object.values(v as Record<string, unknown>).flatMap(refsDe);
  return [];
}

function cambiarRefs(v: unknown, cambio: (ref: string) => string): unknown {
  if (typeof v === "string") return cambio(v);
  if (Array.isArray(v)) return v.map((x) => cambiarRefs(x, cambio));
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, cambiarRefs(x, cambio)]));
  }
  return v;
}

/** La pregunta que dibuja la lámina, si es una sola (en una o varias bases). */
export function premisaDeLamina(slide: Pick<Slide, "tipo" | "payload">): LecturaPremisa {
  const graficos = graficosDeLamina(slide);
  if (!graficos.length) return { ok: false, motivo: "La lámina no tiene gráficos." };
  const refs = graficos.flatMap((g) => CLAVES.flatMap((k) => refsDe(g.grafico.args?.[k])))
    .filter((r) => !esRefIndicador(r));
  const sobreConjunto = refs.some((r) => parseVarRef(r).name === "*")
    || graficos.some((g) => Array.isArray(g.grafico.args?.bases) || !!g.grafico.args?.regla || !!g.grafico.args?.temas);
  const nombres = new Set<string>();
  const bases = new Set<string>();
  for (const r of refs) {
    const { name, source } = parseVarRef(r);
    if (!name || name === "*") continue;
    nombres.add(name);
    if (source) bases.add(source);
  }
  if (nombres.size === 0) {
    return { ok: false, motivo: sobreConjunto ? "Esta lámina no se arma sobre una pregunta." : "Los gráficos de la lámina todavía no tienen pregunta." };
  }
  if (nombres.size > 1) return { ok: false, motivo: "Se repite una lámina de una sola pregunta; esta dibuja varias." };
  return { ok: true, premisa: { nombre: [...nombres][0], bases: [...bases] } };
}

/** Las variables de la premisa (una por base), para leer su rótulo y su escala. */
function variablesDePremisa(premisa: Premisa, variables: readonly VarWithSource[]): VarWithSource[] {
  return variables.filter((v) => v.name === premisa.nombre && (premisa.bases.length === 0 || premisa.bases.includes(v.source)));
}

/** El rótulo de la premisa (la pregunta como la ve el analista). */
export function rotuloDePremisa(premisa: Premisa, variables: readonly VarWithSource[]): string {
  return variablesDePremisa(premisa, variables)[0]?.label?.trim() || premisa.nombre;
}

export type Candidata = { nombre: string; rotulo: string; seccion: string };

/**
 * Las preguntas a las que se puede repetir la lámina: las que existen en todas sus bases, se pueden graficar y usan la
 * misma escala (lista de opciones) que la premisa, en el orden del cuestionario. Sin escala conocida, las del mismo tipo.
 */
export function candidatas(premisa: Premisa, variables: readonly VarWithSource[]): Candidata[] {
  const propia = variablesDePremisa(premisa, variables)[0];
  const misma = (v: VarWithSource) => {
    if (!propia) return true;
    if (propia.scale_signature && v.scale_signature) return v.scale_signature === propia.scale_signature;
    if (propia.list_name && v.list_name) return v.list_name === propia.list_name;
    return v.tipo === propia.tipo;
  };
  const porNombre = new Map<string, VarWithSource[]>();
  for (const v of variables) {
    if (v.name === premisa.nombre || v.graphable === false || !misma(v)) continue;
    if (premisa.bases.length && !premisa.bases.includes(v.source)) continue;
    porNombre.set(v.name, [...(porNombre.get(v.name) ?? []), v]);
  }
  return [...porNombre.entries()]
    .filter(([, vs]) => premisa.bases.length === 0 || premisa.bases.every((b) => vs.some((v) => v.source === b)))
    .map(([nombre, vs]) => ({ nombre, rotulo: vs[0].label?.trim() || nombre, seccion: vs[0].seccion?.trim() || "" }));
}

/**
 * La copia de la lámina con otra pregunta: los mismos gráficos, públicos y ajustes, con la pregunta cambiada en cada
 * referencia. Un título que era la pregunta pasa a ser la nueva; un título propio del analista se conserva.
 */
export function payloadConPregunta(
  slide: Pick<Slide, "tipo" | "payload">,
  premisa: Premisa,
  nueva: { nombre: string; rotulo: string },
  rotuloViejo: string,
): Record<string, unknown> {
  const payload = JSON.parse(JSON.stringify(slide.payload ?? {})) as Record<string, unknown>;
  const cambio = (ref: string) => {
    const { name, source } = parseVarRef(ref);
    return name === premisa.nombre ? formatVarRef(source, nueva.nombre, !!source) : ref;
  };
  const igualAlViejo = (t: unknown) => typeof t === "string" && t.trim() !== "" && t.trim() === rotuloViejo.trim();
  for (const { slot } of graficosDeLamina(slide)) {
    const g = payload[slot] as { args?: Record<string, unknown> };
    if (!g?.args) continue;
    for (const k of CLAVES) if (k in g.args) g.args[k] = cambiarRefs(g.args[k], cambio);
    if (igualAlViejo(g.args.titulo)) g.args.titulo = nueva.rotulo;
  }
  if (igualAlViejo(payload.titulo)) payload.titulo = nueva.rotulo;
  return payload;
}

/** Las láminas con las copias puestas justo después de la original, en el orden elegido. */
export function insertarCopias(slides: readonly Slide[], id: string, copias: readonly Slide[]): Slide[] {
  const i = slides.findIndex((s) => s.id === id);
  if (i < 0 || !copias.length) return [...slides];
  return [...slides.slice(0, i + 1), ...copias, ...slides.slice(i + 1)];
}

const NO_RESPUESTA = /^(no sabe|no responde|no aplica|ns\b|nr\b|ns\/nr|ninguna de las anteriores|prefiero no)/;
const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** La escala de la premisa como la ve el analista: cuántas opciones y entre cuáles va. `null` si no se conoce. */
export function escalaDePremisa(premisa: Premisa, variables: readonly VarWithSource[]): string | null {
  // Las opciones de no respuesta no marcan los extremos de la escala ni se cuentan.
  const opciones = (variablesDePremisa(premisa, variables)[0]?.choices ?? []).map((c) => c.label?.trim() || c.name)
    .filter((o) => o && !NO_RESPUESTA.test(normalizar(o)));
  if (opciones.length < 2) return null;
  return `${formatoConteo(opciones.length)} opciones, de "${opciones[0]}" a "${opciones[opciones.length - 1]}"`;
}

/** Las láminas (posición desde 1) que ya dibujan cada pregunta, sin contar la que se repite. */
export function laminasPorPregunta(slides: readonly Slide[], excluir: string): Map<string, number[]> {
  const m = new Map<string, number[]>();
  slides.forEach((s, i) => {
    if (s.id === excluir) return;
    const nombres = new Set(graficosDeLamina(s)
      .flatMap((g) => CLAVES.flatMap((k) => refsDe(g.grafico.args?.[k])))
      .filter((r) => !esRefIndicador(r))
      .map((r) => parseVarRef(r).name)
      .filter((n) => n && n !== "*"));
    for (const n of nombres) m.set(n, [...(m.get(n) ?? []), i + 1]);
  });
  return m;
}

/** "En la lámina 20", "En las láminas 20 y 24", "En las láminas 20, 24 y 31". */
export function rotuloLaminas(posiciones: readonly number[]): string {
  if (posiciones.length === 0) return "";
  if (posiciones.length === 1) return `En la lámina ${posiciones[0]}`;
  return `En las láminas ${posiciones.slice(0, -1).join(", ")} y ${posiciones[posiciones.length - 1]}`;
}

// Gráfico sugerido para una pregunta de perfil (Gonzalo, 29-12: "puede servir como sugerencia únicamente"). Se muestra
// junto al gráfico elegido y nada cambia hasta que el analista pulsa Aplicar. Reglas: con dos o tres respuestas, una
// barra partida; las respuestas con orden (edad, ciclo), columnas en ese orden; una escala, la barra con sus colores;
// varias preguntas de Sí o No, una fila por pregunta con la parte que respondió "Sí".

import type { GraficadorMetadata, GraficadorRef, Slide, SlideType } from "../../../../api/graficos";
import type { TipoDePregunta } from "../../../../api/graficosInventario";
import { parseVarRef, type VarWithSource } from "../../useVariables";
import { esLaminaPoblacion } from "../contenidoEspecial/modeloContenidoEspecial";
import { conEspejoEnOverrides, valorDeMando } from "../mandosPorOverrides";
import { leerOrden } from "../ordenCategorias";
import { graficosDeLamina, planearCambioTipo, type CambioTipoLamina } from "../selectores/cambioTipoLamina";
import { argDePregunta, conPregunta, formaDeFabrica } from "../selectores/preguntaPrimero";
import { ranurasDeTipo } from "../selectores/tiposLamina";

const NO_RESPUESTA = /^(no sabe|no responde|no aplica|no precisa|ns\b|nr\b|sin inf|prefier[eo] no|otr[oa]s?\b|ningun[oa])/;
const normal = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

type Opcion = { name: string; label: string };
const opcionesPropias = (v: Pick<VarWithSource, "choices">): Opcion[] =>
  (v.choices ?? []).map((c) => ({ name: c.name, label: c.label?.trim() || c.name })).filter((c) => !NO_RESPUESTA.test(normal(c.label)));

const ORDINALES = ["primer", "segund", "tercer", "cuart", "quint", "sext", "septim", "octav", "noven", "decim", "undecim", "duodecim"];
const ROMANOS = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];

/** El lugar que nombra el rótulo: su primer número, su ordinal o su número romano. `null` si no nombra ninguno. */
function lugarDe(rotulo: string): number | null {
  const t = normal(rotulo);
  const numero = t.match(/\d+(?:[.,]\d+)?/);
  if (numero) return Number(numero[0].replace(",", "."));
  const palabras = t.split(/[^a-z]+/).filter(Boolean);
  for (const p of palabras) {
    const o = ORDINALES.findIndex((x) => p.startsWith(x));
    if (o >= 0) return o + 1;
    const r = ROMANOS.indexOf(p);
    if (r >= 0) return r + 1;
  }
  return null;
}

/** ¿Las respuestas tienen orden propio? Todas nombran un lugar y van de menor a mayor o al revés ("18 a 24", "Quinto ciclo"). */
export function conOrdenPropio(v: Pick<VarWithSource, "choices">): boolean {
  const lugares = opcionesPropias(v).map((o) => lugarDe(o.label));
  if (lugares.length < 3 || lugares.some((x) => x === null)) return false;
  const n = lugares as number[];
  // "Menos de 18" y "18 a 24" empiezan en el mismo número: basta con que no retroceda y que avance en alguno.
  const sube = n.every((x, i) => i === 0 || x >= n[i - 1]);
  const baja = n.every((x, i) => i === 0 || x <= n[i - 1]);
  return (sube || baja) && new Set(n).size >= Math.min(3, n.length);
}

/** El código de "Sí" en una pregunta de Sí o No; `null` en las demás. */
export function codigoDeSi(v: Pick<VarWithSource, "tipo" | "choices">): string | null {
  if (!v.tipo.startsWith("select_one")) return null;
  const propias = opcionesPropias(v);
  // "No" no es una no respuesta: el filtro solo quita "No sabe", "No responde" y parecidas.
  if (propias.length !== 2) return null;
  const si = propias.find((o) => normal(o.label) === "si");
  return si && propias.some((o) => normal(o.label) === "no") ? si.name : null;
}

export type Sugerencia = { graficador: string; args: Record<string, unknown>; motivo: string; dosRespuestas?: boolean };

/** El gráfico sugerido para la pregunta, o `null` si no hay una regla para ella. */
export function sugerenciaDePregunta(v: Pick<VarWithSource, "tipo" | "choices">, tipo: TipoDePregunta | null): Sugerencia | null {
  if (!tipo) return null;
  if (tipo === "escala") return { graficador: "p_barras_apiladas", args: {}, motivo: "Pregunta de escala" };
  if (tipo !== "opcion_unica") return { graficador: formaDeFabrica(tipo), args: {}, motivo: "" };
  const n = opcionesPropias(v).length;
  if (n === 2 || n === 3) return { graficador: "p_barras_apiladas", args: {}, motivo: n === 2 ? "Dos respuestas" : "Tres respuestas", dosRespuestas: n === 2 };
  if (conOrdenPropio(v)) {
    return { graficador: "p_barras_categoricas", args: { orden_categorias: { modo: "instrumento", lista: [], invertir: false }, direccion_barras: "columnas" }, motivo: "Respuestas con orden" };
  }
  return null;
}

/** ¿El gráfico ya es el sugerido? Cuentan el orden y la dirección: unas barras horizontales o de mayor a menor no lo son. */
export function yaEsElSugerido(g: GraficadorRef, s: Sugerencia): boolean {
  // "Sí o no" también parte la barra en dos: no se sugiere lo mismo con otro nombre.
  if (s.dosRespuestas && g.graficador === "p_dicotomica") return true;
  if (g.graficador !== s.graficador) return false;
  const args = (g.args ?? {}) as Record<string, unknown>;
  if (s.args.direccion_barras && valorDeMando(args, "direccion_barras", g.graficador) !== s.args.direccion_barras) return false;
  return !s.args.orden_categorias || leerOrden(args).modo === "instrumento";
}

// Lo que no depende de la forma: pasa al gráfico sugerido.
const ARGS_QUE_PASAN = ["titulo", "filtros", "base", "excluir_opciones"] as const;

/** El gráfico sugerido con la pregunta, el título y los filtros del que reemplaza. */
export function aplicarSugerencia(
  actual: GraficadorRef, ref: string, s: Sugerencia, metas: Readonly<Record<string, Pick<GraficadorMetadata, "args">>>,
): GraficadorRef {
  const previos = (actual.args ?? {}) as Record<string, unknown>;
  const pasan = Object.fromEntries(ARGS_QUE_PASAN.filter((k) => previos[k] !== undefined).map((k) => [k, previos[k]]));
  return conPregunta({ graficador: s.graficador, args: { ...pasan, ...conEspejoEnOverrides(undefined, { ...s.args }, s.graficador) } }, metas[s.graficador], ref);
}

/** La única pregunta que dibuja el gráfico; `null` si dibuja varias o ninguna. */
export function preguntaUnica(g: GraficadorRef, meta: Pick<GraficadorMetadata, "args"> | undefined): string | null {
  const arg = argDePregunta(meta, g.args);
  const v = arg ? (g.args as Record<string, unknown> | undefined)?.[arg.nombre] : null;
  if (typeof v === "string") return v.trim() || null;
  return Array.isArray(v) && v.length === 1 && typeof v[0] === "string" ? v[0] : null;
}

/** ¿La lámina puede ser un perfil? Las de población y las de tres gráficos o más: la de cuatro que hoy se inserta es "Cuatro
 *  gráficos" (la de población de cuatro se retiró el 10-10). */
const esDePerfil = (tipo: SlideType): boolean => esLaminaPoblacion(tipo) || ranurasDeTipo(tipo).graficos >= 3;

/** ¿La lámina lleva sugerencias? Las de perfil y "Resumen de un público". */
export const llevaSugerencias = (tipo: SlideType): boolean => esDePerfil(tipo) || tipo === "p_slide_resumen_publico";

export function buscarVariable(ref: string | null, variables: readonly VarWithSource[], baseActiva: string | null): VarWithSource | null {
  if (!ref) return null;
  const { source, name } = parseVarRef(ref);
  const candidatas = variables.filter((v) => v.name === name && (!source || v.source === source));
  return candidatas.find((v) => v.source === (source ?? baseActiva)) ?? (candidatas.length === 1 ? candidatas[0] : null);
}

export type SugerenciaSiNo = { slots: string[]; refs: string[]; corte: string };

/** Las preguntas de Sí o No de la lámina que caben en un solo gráfico: dos o más, de la misma base y con el mismo código. */
export function sugerenciaSiNo(
  slide: Pick<Slide, "tipo" | "payload">, metas: Readonly<Record<string, Pick<GraficadorMetadata, "args">>>,
  variables: readonly VarWithSource[], baseActiva: string | null,
): SugerenciaSiNo | null {
  if (!esDePerfil(slide.tipo) || slide.tipo === "p_slide_resumen_publico") return null;
  const grupos = new Map<string, SugerenciaSiNo>();
  for (const { slot, grafico } of graficosDeLamina(slide)) {
    if ((grafico.args as Record<string, unknown> | undefined)?.filtros) continue;
    const ref = preguntaUnica(grafico, metas[grafico.graficador]);
    const v = buscarVariable(ref, variables, baseActiva);
    const si = v ? codigoDeSi(v) : null;
    if (!ref || !v || !si) continue;
    const clave = `${v.source}\u001F${si}`;
    const g = grupos.get(clave) ?? { slots: [], refs: [], corte: si };
    g.slots.push(slot);
    g.refs.push(ref);
    grupos.set(clave, g);
  }
  return [...grupos.values()].sort((a, b) => b.slots.length - a.slots.length).find((g) => g.slots.length >= 2) ?? null;
}

// La lámina que recibe los gráficos que quedan al reunir las de Sí o No.
const LAMINA_POR_CANTIDAD: Readonly<Record<number, SlideType>> = {
  1: "p_slide_1_grafico", 2: "p_slide_2_graficos", 3: "p_slide_3_graficos_poblacion_corona", 4: "p_slide_4_graficos", 5: "p_slide_5_graficos_poblacion",
};

/** La lámina con las preguntas de Sí o No en un solo gráfico y la composición para los que quedan. */
export function reunirSiNo(slide: Pick<Slide, "tipo" | "payload">, s: SugerenciaSiNo): CambioTipoLamina | null {
  const payload = { ...((slide.payload ?? {}) as Record<string, unknown>) };
  const [primero, ...otros] = s.slots;
  payload[primero] = { graficador: "p_sintesis_premisas", args: { vars: s.refs, corte: [s.corte], corte_etiqueta: "Sí", orden: "mayor", titulo: 'Respuesta "Sí"' } };
  for (const o of otros) payload[o] = null;
  const destino = LAMINA_POR_CANTIDAD[graficosDeLamina({ tipo: slide.tipo, payload }).length];
  return destino ? planearCambioTipo({ tipo: slide.tipo, payload }, destino) : null;
}

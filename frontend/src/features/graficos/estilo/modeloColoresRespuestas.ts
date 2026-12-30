// Identidad › Colores de las respuestas (P1–P7, aprobado por Gonzalo 2026-10-11): «en identidad se reconozcan las
// listas de categorías y se puedan definir sus paletas desde allí con una dinámica super amable para el usuario no
// técnico». Las listas salen del instrumento de CADA proyecto (nada fijo): las que tienen las mismas opciones forman un
// grupo y se pintan juntas, que es como el motor reparte una paleta (misma firma de opciones, ADR 0097).

import {
  coloresPorEtiqueta,
  etiquetaEquivalente,
  firmaOpciones,
  normalizarEtiquetaPaleta,
  resolverPaleta,
  type MapaPaletas,
  type VinculosPaletas,
} from "../paletasResolver";
import { esListaDeTramos } from "../../dashboard/tablero/modelo/listaDeTramos";
import { ESTANDAR_NOMINAL, LIKERT_RECETARIO, PULSO_PUCP_COLORS, SUGERIDAS_PALETAS, paletaDeTramos } from "../paletasSugeridas";
import { formatoConteo } from "../../../lib/formatoNumero";

export type ListaRespuestas = {
  list_name: string;
  choices: ReadonlyArray<{ name: string; label: string }>;
  fuentes?: readonly string[];
  variables?: readonly string[];
};

export type PreguntaDelGrupo = { ref: string; texto: string; base: string | null };

export type GrupoRespuestas = {
  id: string;
  opciones: string[];
  listas: string[];
  preguntas: PreguntaDelGrupo[];
  bases: string[];
  /** Color de cada opción cuando TODAS las listas del grupo lo tienen; ausente = a alguna le falta. */
  colores: Record<string, string>;
  /** El color que la opción ya tiene en alguna lista del grupo: lo primero que se usa para completar. */
  enAlguna: Record<string, string>;
  faltan: number;
};

/** Respuestas que no son una opción sustantiva: van en gris para no competir con las demás. */
const RESIDUAL = /^(no sabe|no responde|no precisa|no aplica|no corresponde|ns\s*\/?\s*nr|prefiero no|sin inf|otros?\b|otras?\b|ninguna de las anteriores)/;

export function esRespuestaResidual(etiqueta: string): boolean {
  return RESIDUAL.test(normalizarEtiquetaPaleta(etiqueta).replace(/^\(|\)$/g, ""));
}

function textoPregunta(ref: string, etiquetas: ReadonlyMap<string, string>): PreguntaDelGrupo {
  const [base, nombre] = ref.includes("$") ? (ref.split("$", 2) as [string, string]) : [null, ref];
  const texto = etiquetas.get(ref) ?? etiquetas.get(nombre) ?? nombre;
  return { ref, texto, base };
}

/**
 * Agrupa las listas por sus opciones y lee el color vigente de cada opción: el de la lista misma o, si no tiene, el
 * que el motor le daría por un vínculo o por otra lista con las mismas opciones.
 */
export function gruposDeRespuestas(
  listas: readonly ListaRespuestas[],
  paletas: MapaPaletas,
  vinculos: VinculosPaletas,
  etiquetasPregunta: ReadonlyMap<string, string>,
): GrupoRespuestas[] {
  const porFirma = new Map<string, GrupoRespuestas>();
  const coloresPorLista: { g: GrupoRespuestas; deLista: Record<string, string> }[] = [];
  for (const lista of listas) {
    const opciones = lista.choices.map((c) => c.label).filter((l) => l.trim() !== "");
    const id = firmaOpciones(opciones);
    if (!id) continue;
    let g = porFirma.get(id);
    if (!g) {
      g = { id, opciones, listas: [], preguntas: [], bases: [], colores: {}, enAlguna: {}, faltan: 0 };
      porFirma.set(id, g);
    }
    if (!g.listas.includes(lista.list_name)) g.listas.push(lista.list_name);
    for (const f of lista.fuentes ?? []) if (f && f !== "default" && !g.bases.includes(f)) g.bases.push(f);
    for (const ref of lista.variables ?? []) {
      // Columnas internas del importador («__district»): no son preguntas que alguien grafique.
      if ((ref.split("$").pop() ?? "").startsWith("_")) continue;
      if (!g.preguntas.some((p) => p.ref === ref)) g.preguntas.push(textoPregunta(ref, etiquetasPregunta));
    }
    const r = resolverPaleta(lista, paletas, vinculos);
    const deLista: Record<string, string> = {};
    if (r) {
      for (const { label, color } of coloresPorEtiqueta(paletas[r.clave] ?? {}, lista.choices)) {
        const propia = g.opciones.find((o) => normalizarEtiquetaPaleta(o) === normalizarEtiquetaPaleta(label));
        if (propia) deLista[propia] = color;
      }
    }
    for (const [o, c] of Object.entries(deLista)) g.enAlguna[o] ??= c;
    coloresPorLista.push({ g, deLista });
  }
  // El motor resuelve lista por lista: una opción cuenta como pintada sólo si lo está en TODAS las listas del grupo.
  const falta = new Set<string>();
  for (const { g, deLista } of coloresPorLista) {
    for (const o of g.opciones) if (!deLista[o]) falta.add(`${g.id}\u0000${o}`);
  }
  for (const { g, deLista } of coloresPorLista) {
    for (const o of g.opciones) if (deLista[o] && !falta.has(`${g.id}\u0000${o}`)) g.colores[o] ??= deLista[o];
  }
  // Una lista que ninguna pregunta usa no pinta nada; se omite cuando el instrumento sí dice qué preguntas usan cada
  // lista (un backend viejo no lo manda y ahí se muestran todas).
  const todos = Array.from(porFirma.values());
  const grupos = todos.some((g) => g.preguntas.length) ? todos.filter((g) => g.preguntas.length) : todos;
  for (const g of grupos) g.faltan = g.opciones.filter((o) => !g.colores[o]).length;
  return grupos.sort((a, b) => b.preguntas.length - a.preguntas.length || a.opciones.length - b.opciones.length);
}

export type EstadoGrupo = "completo" | "incompleto" | "sin-colores";

export function estadoGrupo(g: GrupoRespuestas): EstadoGrupo {
  if (g.faltan === 0) return "completo";
  return g.faltan === g.opciones.length ? "sin-colores" : "incompleto";
}

export type Combinacion = { nombre: string; colores: Record<string, string> };

/** Combinaciones de la marca para las opciones del grupo; las respuestas residuales van siempre en gris. */
export function combinacionesPara(opciones: readonly string[]): Combinacion[] {
  const sustantivas = opciones.filter((o) => !esRespuestaResidual(o));
  const conGris = (colores: readonly string[]): Record<string, string> => {
    const out: Record<string, string> = {};
    sustantivas.forEach((o, i) => { out[o] = colores[i % colores.length]; });
    for (const o of opciones) if (!out[o]) out[o] = PULSO_PUCP_COLORS.gris;
    return out;
  };
  const n = sustantivas.length;
  if (n === 0) return [{ nombre: "Gris", colores: conGris([PULSO_PUCP_COLORS.gris]) }];
  if (n === 1) return [{ nombre: "Azul institucional", colores: conGris([PULSO_PUCP_COLORS.azul]) }];
  const sugeridas = SUGERIDAS_PALETAS[n] ?? SUGERIDAS_PALETAS[7] ?? [];
  // Las rampas de escala de la tabla terminan en el gris de "Sin información" porque suponen que la última opción es la
  // residual. Aquí las residuales ya se apartaron (van en gris), así que ese gris caería sobre la última respuesta
  // sustantiva ("Muy relevante" en gris, igual que SIN INF). Se usa la rampa de escala de n pasos, como el motor.
  const sinGrisFinal = (colors: readonly string[]): readonly string[] =>
    colors.length === n && colors[n - 1] === LIKERT_RECETARIO.sinInformacion ? rampaEscala(n) ?? colors : colors;
  // Unos tramos de edad o de tiempo no tienen un extremo desfavorable: su primera combinación es de un solo tono.
  const tramos = esListaDeTramos(sustantivas.map((etiqueta) => ({ etiqueta }))) ? [{ nombre: "Un solo tono", colores: conGris(paletaDeTramos(n)) }] : [];
  return [...tramos, ...sugeridas.map((s) => ({ nombre: s.label.replace(/^Pulso\s+/, "").replace(/^./, (c) => c.toUpperCase()), colores: conGris(sinGrisFinal(s.colors)) }))];
}

/** La rampa de una escala de `n` pasos sin neutro marcado (`.paleta_rampa_escala` de graficador_paleta.R). */
function rampaEscala(n: number): readonly string[] | null {
  const L = LIKERT_RECETARIO;
  if (n === 3) return L.rampa3;
  if (n === 4) return [L.desacuerdoFuerte, L.desacuerdo, L.acuerdo, L.acuerdoFuerte];
  if (n === 5) return [L.desacuerdoFuerte, L.desacuerdo, L.neutro, L.acuerdo, L.acuerdoFuerte];
  if (n === 6) return L.rampa6;
  if (n === 7) return L.rampa7;
  return null;
}

/** Muestras para elegir un color a mano: las del estándar, en el orden en que se suelen usar (sin coral: va en los títulos). */
export const MUESTRAS_MARCA: ReadonlyArray<{ nombre: string; hex: string }> = [
  { nombre: "Azul institucional", hex: ESTANDAR_NOMINAL.categorica[0] },
  { nombre: "Celeste", hex: ESTANDAR_NOMINAL.dicotomica[1] },
  { nombre: "Azul medio", hex: ESTANDAR_NOMINAL.categorica[1] },
  { nombre: "Azul tenue", hex: ESTANDAR_NOMINAL.categorica[2] },
  { nombre: "Azul claro", hex: ESTANDAR_NOMINAL.categorica[3] },
  { nombre: "Azul público", hex: ESTANDAR_NOMINAL.actores[0] },
  { nombre: "Verde azulado", hex: ESTANDAR_NOMINAL.actores[1] },
  { nombre: "Dorado", hex: ESTANDAR_NOMINAL.actores[2] },
  { nombre: "Desacuerdo fuerte", hex: LIKERT_RECETARIO.desacuerdoFuerte },
  { nombre: "Desacuerdo", hex: LIKERT_RECETARIO.desacuerdo },
  { nombre: "Neutro", hex: LIKERT_RECETARIO.neutro },
  { nombre: "Acuerdo", hex: LIKERT_RECETARIO.acuerdo },
  { nombre: "Acuerdo fuerte", hex: LIKERT_RECETARIO.acuerdoFuerte },
  { nombre: "Gris azulado", hex: ESTANDAR_NOMINAL.categorica[4] },
  { nombre: "Gris", hex: PULSO_PUCP_COLORS.gris },
];

/**
 * Pinta TODAS las listas del grupo con los colores dados (por etiqueta del grupo), cada una con su propia escritura de
 * la etiqueta. Un color `null` quita ese color. Devuelve un mapa nuevo; el original no se toca.
 */
export function conColoresDelGrupo(
  paletas: MapaPaletas,
  grupo: GrupoRespuestas,
  listas: readonly ListaRespuestas[],
  colores: Record<string, string | null>,
): MapaPaletas {
  const next: MapaPaletas = { ...paletas };
  for (const lista of listas) {
    if (!grupo.listas.includes(lista.list_name) || firmaOpciones(lista.choices.map((c) => c.label)) !== grupo.id) continue;
    const paleta = { ...(next[lista.list_name] ?? {}) };
    for (const [opcion, color] of Object.entries(colores)) {
      const etiqueta = etiquetaEquivalente(lista, opcion) ?? opcion;
      if (color) paleta[etiqueta] = color;
      else delete paleta[etiqueta];
    }
    if (Object.keys(paleta).length) next[lista.list_name] = paleta;
    else delete next[lista.list_name];
  }
  return next;
}

/** Busca por opción, pregunta o base, sin importar tildes ni mayúsculas. */
export function grupoCoincide(g: GrupoRespuestas, consulta: string): boolean {
  const q = normalizarEtiquetaPaleta(consulta);
  if (!q) return true;
  return [...g.opciones, ...g.preguntas.map((p) => p.texto), ...g.bases].some((t) => normalizarEtiquetaPaleta(t).includes(q));
}

/** Si el texto sobre un color va claro u oscuro (luminancia relativa, como la que usa el motor para las etiquetas). */
export function textoSobre(hex: string | undefined): "claro" | "oscuro" {
  return luzDe(hex) < 0.4 ? "claro" : "oscuro";
}

/** Cifra dentro de una barra simple: blanca o azul, la que más contrasta, como el PPT (`.lam_cifra_dentro_color`). */
export function cifraSobreBarra(hex: string | undefined): "claro" | "oscuro" {
  return luzDe(hex) <= 0.211 ? "claro" : "oscuro";
}

/** Luminancia relativa de un color; un color que no se puede leer cuenta como claro. */
function luzDe(hex: string | undefined): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return 1;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

/** G7: lo que la leyenda resumida de una fila deja sin nombrar ("y 3 respuestas más"); la lista completa está al abrirla. */
export function restoDeLeyenda(n: number): string {
  return n === 1 ? "y 1 respuesta más" : `y ${formatoConteo(n)} respuestas más`;
}

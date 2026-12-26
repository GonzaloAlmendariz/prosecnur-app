// Nombres que el Word necesita y la presentación no: una lámina sin título la explica quien expone, pero en el documento
// queda "Gráfico N° 2" y así pasa al índice. Aquí se listan esas figuras, con un título propuesto, y los capítulos que
// se llaman igual. Puro: la lista de Salida lo muestra y nada de esto detiene la exportación.

import type { GraficadorRef, Slide } from "../../../api/graficos";
import { esGraficadorRef } from "../laminas/selectores/cambioTipoLamina";
import { nombreSinTitulo, tituloQueSale } from "../laminas/tituloQueSale";
import { nombreTipoLamina, tituloDeLamina } from "../rotuloLamina";
import { SLIDE_GRAF_SLOTS } from "../store";
import type { VarWithSource } from "../useVariables";

export type FiguraSinTitulo = {
  slideId: string;
  posicion: number;
  /** El gráfico que se titula; `null` si es el único de la lámina y basta con el título de esta. */
  slot: string | null;
  /** Nombre del gráfico en el editor, para reconocerlo y como título propuesto. */
  propuesta: string;
};

export type CapituloRepetido = { slideId: string; posicion: number; titulo: string };

const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const lleno = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v && typeof v === "object" ? Object.keys(v).length > 0 : !!texto(v));

/** Una cobertura de un solo público sin padrón ni metas es una cifra: el Word la escribe como texto, sin figura. */
function esCifraSuelta({ graficador, args = {} }: GraficadorRef): boolean {
  return graficador === "p_cobertura" && Array.isArray(args.bases) && args.bases.length === 1 && !["universos", "metas", "extras"].some((k) => lleno(args[k]));
}

/** El gráfico lleva su propio rótulo: el escrito o el enunciado de su única pregunta. */
const conNombre = ({ args = {} }: GraficadorRef) => !!(texto(args.word_titulo_figura) || texto(args.titulo) || texto(args.var));

export function figurasSinTitulo(slides: readonly Slide[], variables: readonly VarWithSource[]): FiguraSinTitulo[] {
  return slides.flatMap((s, k) => {
    const payload = s.payload as Record<string, unknown>;
    const graficos = (SLIDE_GRAF_SLOTS[s.tipo] ?? []).flatMap((slot) => {
      const g = payload[slot];
      return esGraficadorRef(g) ? [{ slot, g }] : [];
    });
    const unico = graficos.length === 1;
    if (unico && tituloQueSale(s, variables, nombreTipoLamina(s.tipo))) return [];
    return graficos.filter(({ g }) => !conNombre(g) && !esCifraSuelta(g)).map(({ slot, g }) => ({
      slideId: s.id,
      posicion: k + 1,
      slot: unico ? null : slot,
      propuesta: nombreSinTitulo(unico ? s : { ...s, payload: { [slot]: g } as Slide["payload"] }),
    }));
  });
}

/** Escribe el título: en la lámina si su gráfico es el único, o en el gráfico. */
export function conTituloDeFigura(slides: Slide[], figura: Pick<FiguraSinTitulo, "slideId" | "slot">, titulo: string): Slide[] {
  const escrito = titulo.trim();
  if (!escrito) return slides;
  return slides.map((s) => {
    if (s.id !== figura.slideId) return s;
    if (figura.slot === null) return { ...s, payload: { ...s.payload, titulo: escrito } };
    const g = (s.payload as Record<string, unknown>)[figura.slot];
    return esGraficadorRef(g) ? { ...s, payload: { ...s.payload, [figura.slot]: { ...g, args: { ...g.args, titulo: escrito } } } } : s;
  });
}

const clave = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").replace(/^\s*\d+(\.\d+)*\.?\s+/, "").toLowerCase().trim();
/** Capítulo que el Word abre solo cuando hay gráficos antes del primer separador. */
const AUTOMATICO = "resultados";

/** Los capítulos que comparten nombre, también con "Resultados", el que el Word abre solo. */
export function capitulosRepetidos(slides: readonly Slide[]): CapituloRepetido[] {
  const separadores = slides.flatMap((s, k) => (s.tipo === "p_slide_seccion" && (s.payload as { meta?: { nivel?: string } }).meta?.nivel !== "subcapitulo"
    ? [{ slideId: s.id, posicion: k + 1, titulo: tituloDeLamina(s.payload) }] : []));
  const primero = separadores[0]?.posicion ?? Infinity;
  const abreSolo = slides.some((s, k) => k + 1 < primero && (SLIDE_GRAF_SLOTS[s.tipo] ?? []).some((slot) => esGraficadorRef((s.payload as Record<string, unknown>)[slot])));
  const veces = new Map<string, number>(abreSolo ? [[AUTOMATICO, 1]] : []);
  for (const c of separadores) veces.set(clave(c.titulo), (veces.get(clave(c.titulo)) ?? 0) + 1);
  return separadores.filter((c) => c.titulo && (veces.get(clave(c.titulo)) ?? 0) > 1);
}

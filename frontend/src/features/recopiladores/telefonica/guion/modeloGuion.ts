// modeloGuion.ts: lo calculable del guion de llamada, sin React. Los campos se escriben `{{Nombre}}` en el texto y
// la vista del operador y el impreso los muestran con el valor de ejemplo o con un hueco rotulado.

import type { ObjecionDelGuion, PasoDelGuion } from "../../../../api/materialTelefonicaGuion";
import type { StatusDelBarrido, ClaseDeStatus } from "../../../../api/materialTelefonica";

export type Trozo = { tipo: "texto"; valor: string } | { tipo: "campo"; campo: string; valor: string | null };

const CAMPO = /\{\{\s*([^{}]*?)\s*\}\}/g;

/** El texto partido en trozos: texto suelto y campos con su valor (null si no hay valor de ejemplo). */
export function trozosDe(texto: string, valores: Readonly<Record<string, string>>): Trozo[] {
  const out: Trozo[] = [];
  let desde = 0;
  for (const m of texto.matchAll(CAMPO)) {
    const i = m.index ?? 0;
    if (i > desde) out.push({ tipo: "texto", valor: texto.slice(desde, i) });
    const campo = m[1];
    const v = valores[campo];
    out.push({ tipo: "campo", campo, valor: v && v.trim() ? v.trim() : null });
    desde = i + m[0].length;
  }
  if (desde < texto.length) out.push({ tipo: "texto", valor: texto.slice(desde) });
  return out;
}

/** Los campos que usa un texto y no existen. */
export function camposAjenos(texto: string, campos: readonly string[]): string[] {
  return [...texto.matchAll(CAMPO)].map((m) => m[1]).filter((c) => !campos.includes(c));
}

/** Inserta `{{campo}}` en la posición del cursor y devuelve el texto nuevo y la posición tras el campo. */
export function insertarCampo(texto: string, campo: string, inicio: number, fin: number): { texto: string; cursor: number } {
  const a = Math.max(0, Math.min(inicio, texto.length));
  const b = Math.max(a, Math.min(fin, texto.length));
  const antes = texto.slice(0, a);
  const pieza = `${antes && !/\s$/.test(antes) ? " " : ""}{{${campo}}}`;
  return { texto: antes + pieza + texto.slice(b), cursor: a + pieza.length };
}

export function mover<T>(lista: readonly T[], desde: number, hacia: number): T[] {
  if (desde === hacia || desde < 0 || hacia < 0 || desde >= lista.length || hacia >= lista.length) return [...lista];
  const out = [...lista];
  const [x] = out.splice(desde, 1);
  out.splice(hacia, 0, x);
  return out;
}

let contador = 0;
/** Un id nuevo, único en la pantalla; R lo normaliza al guardar. */
export function idNuevo(prefijo: "paso" | "objecion", usados: readonly string[]): string {
  let id = "";
  do {
    contador += 1;
    id = `${prefijo}-n${contador}`;
  } while (usados.includes(id));
  return id;
}

export type BorradorDelGuion = {
  pasos: PasoDelGuion[];
  objeciones: ObjecionDelGuion[];
  /** El nombre con que se menciona el estudio en la llamada; vacío, el de la Ficha. */
  estudio?: string;
};

/** Lo que se lee donde el texto dice {{Estudio}}. */
export function estudioEnLaLlamada(g: Pick<BorradorDelGuion, "estudio">, deLaFicha: string): string {
  return g.estudio?.trim() || deLaFicha;
}

/** El guion menciona al estudio y nadie declaró su nombre. `deLaFicha` sin definir es que la Ficha no se pudo leer: no se afirma. */
export function faltaElEstudio(g: BorradorDelGuion, deLaFicha: string | undefined): boolean {
  if (deLaFicha === undefined || estudioEnLaLlamada(g, deLaFicha)) return false;
  return [...g.pasos.map((p) => p.texto), ...g.objeciones.map((o) => o.respuesta)]
    .some((t) => trozosDe(t, {}).some((x) => x.tipo === "campo" && x.campo === "Estudio"));
}

export function mismoGuion(a: BorradorDelGuion, b: BorradorDelGuion): boolean {
  const p = (x: PasoDelGuion) => `${x.id}\u0000${x.titulo.trim()}\u0000${x.texto.trim()}\u0000${Boolean(x.indicacion)}`;
  const o = (x: ObjecionDelGuion) => `${x.id}\u0000${x.objecion.trim()}\u0000${x.respuesta.trim()}`;
  return (a.estudio ?? "").trim() === (b.estudio ?? "").trim() && a.pasos.length === b.pasos.length && a.objeciones.length === b.objeciones.length
    && a.pasos.every((x, i) => p(x) === p(b.pasos[i])) && a.objeciones.every((x, i) => o(x) === o(b.objeciones[i]));
}

/** Lo que impide guardar, en el orden en que se ve; vacío si el borrador se puede guardar. */
export function problemasDelGuion(g: BorradorDelGuion, campos: readonly string[]): string[] {
  const out: string[] = [];
  if (!g.pasos.length) out.push("El guion necesita al menos un paso.");
  g.pasos.forEach((p, i) => {
    if (!p.titulo.trim()) out.push(`Falta el título del paso ${i + 1}.`);
    if (!p.texto.trim()) out.push(`Falta el texto del paso ${i + 1}.`);
    const ajenos = camposAjenos(`${p.titulo} ${p.texto}`, campos);
    if (ajenos.length) out.push(`El paso ${i + 1} usa {{${ajenos[0]}}}, que no es un campo de esta campaña.`);
  });
  g.objeciones.forEach((o, i) => {
    if (!o.objecion.trim()) out.push(`Falta la objeción ${i + 1}.`);
    if (!o.respuesta.trim()) out.push(`Falta la respuesta de la objeción ${i + 1}.`);
    const ajenos = camposAjenos(`${o.objecion} ${o.respuesta}`, campos);
    if (ajenos.length) out.push(`La objeción ${i + 1} usa {{${ajenos[0]}}}, que no es un campo de esta campaña.`);
  });
  return out;
}

/**
 * Los rellenos entre corchetes que siguen en el guion ("[tema del estudio]", "[minutos]"): lo que el guion de partida
 * deja para que el estudio lo complete. Sin repetir, en el orden en que aparecen. Un corchete largo (más de 40
 * caracteres) no se toma como relleno: es texto del estudio.
 */
export function rellenosPendientes(g: BorradorDelGuion): string[] {
  const textos = [
    ...g.pasos.flatMap((p) => [p.titulo, p.texto]),
    ...g.objeciones.flatMap((o) => [o.objecion, o.respuesta]),
  ];
  const vistos: string[] = [];
  for (const t of textos) {
    for (const m of t.matchAll(/\[([^\[\]{}]{2,40})\]/g)) {
      const r = `[${m[1].trim()}]`;
      if (!vistos.includes(r)) vistos.push(r);
    }
  }
  return vistos;
}

/** Cuánto se tarda en leer el guion en voz alta, a 150 palabras por minuto (ritmo de una llamada), sin las indicaciones. */
export function minutosDeLectura(g: BorradorDelGuion): number {
  const palabras = g.pasos.filter((p) => !p.indicacion).reduce((n, p) => n + p.texto.split(/\s+/).filter(Boolean).length, 0);
  return palabras / 150;
}

/** "6 pasos, menos de 1 minuto de lectura en voz alta." */
export function resumenDeLectura(g: BorradorDelGuion): string {
  const pasos = `${g.pasos.length} ${g.pasos.length === 1 ? "paso" : "pasos"}`;
  const minutos = minutosDeLectura(g);
  const n = Math.round(minutos);
  return `${pasos}, ${minutos < 1 ? "menos de 1 minuto" : `cerca de ${n} ${n === 1 ? "minuto" : "minutos"}`} de lectura en voz alta.`;
}

export const CLASES_EN_ORDEN: readonly ClaseDeStatus[] = ["efectiva", "pendiente", "no_contacto", "rechazo", "invalido"];

export const ROTULO_DE_CLASE: Readonly<Record<ClaseDeStatus, string>> = {
  efectiva: "Efectiva",
  pendiente: "Pendiente",
  no_contacto: "No contacto",
  rechazo: "Rechazo",
  invalido: "Inválido",
};

export type StatusNumerado = StatusDelBarrido & { orden: number };

/**
 * El catálogo de estados agrupado por clase, en el orden de Monitoreo; las clases sin estados no salen. Cada estado
 * lleva su número en la lista completa (el mismo que muestra Origen › Estados del barrido); el código interno no se
 * muestra.
 */
export function statusPorClase(status: readonly StatusDelBarrido[]): { clase: ClaseDeStatus; status: StatusNumerado[] }[] {
  const numerados = status.map((s, i) => ({ ...s, orden: i + 1 }));
  return CLASES_EN_ORDEN.map((clase) => ({ clase, status: numerados.filter((s) => s.clase === clase) })).filter((g) => g.status.length > 0);
}

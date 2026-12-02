// Respuesta aleatorizada (diseño aprobado por Gonzalo el 2026-12-02). El encuestado sortea en privado, con una moneda
// o un dado, si responde la verdad o una respuesta fijada por el sorteo. El formulario no sortea ni guarda el sorteo:
// si el resultado quedara en la base, se podría reconstruir la respuesta real de cada persona.
//
// Filas que escribe (prefijo `ra`):
//   - `ra_instruccion` (nota): cómo sortear y cómo responder; sale también en el Impreso;
//   - `ra_respuesta` (select_one `ra_si_no`, obligatoria): la pregunta sensible. En la base queda solo Sí o No;
//   - lista `ra_si_no` en choices: 1 = Sí, 2 = No.
// El sorteo se reconoce al leer por la palabra "dado" en la instrucción; si no, es moneda.

import { deleteRow, insertRecord, rowToRecord } from "../parsing/sheetUtils";
import { indiceInsercion, type DestinoInsercion } from "../state/accionesConstructor";
import type { BuilderStructure, XlsformEditorWorkbook } from "../types";

export type Dispositivo = "moneda" | "dado";
export type DisenoAleatorizada = { prefijo: string; dispositivo: Dispositivo; pregunta: string; instruccion: string };

/** Lo que manda cada resultado del sorteo y con qué probabilidad sale. */
export type ReglaSorteo = { resultado: string; manda: "verdad" | "si" | "no"; probabilidad: number };

export const REGLAS: Record<Dispositivo, ReglaSorteo[]> = {
  moneda: [
    { resultado: "Cara", manda: "verdad", probabilidad: 1 / 2 },
    { resultado: "Sello", manda: "si", probabilidad: 1 / 2 },
  ],
  dado: [
    { resultado: "1, 2, 3 o 4", manda: "verdad", probabilidad: 4 / 6 },
    { resultado: "5", manda: "si", probabilidad: 1 / 6 },
    { resultado: "6", manda: "no", probabilidad: 1 / 6 },
  ],
};

export const INSTRUCCION: Record<Dispositivo, string> = {
  moneda: "Lance la moneda sin mostrarla a nadie. Si salió cara, responda con la verdad. Si salió sello, responda \"Sí\", sea cual sea su respuesta real.",
  dado: "Lance el dado sin mostrarlo a nadie. Si salió 1, 2, 3 o 4, responda con la verdad. Si salió 5, responda \"Sí\". Si salió 6, responda \"No\".",
};

const NOMBRE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export const nombresAleatorizada = (prefijo: string) => ({
  instruccion: `${prefijo}_instruccion`,
  respuesta: `${prefijo}_respuesta`,
  lista: `${prefijo}_si_no`,
});

/** Probabilidad de responder la verdad y de responder "Sí" por el sorteo. */
export function probabilidades(dispositivo: Dispositivo): { verdad: number; si: number } {
  const reglas = REGLAS[dispositivo];
  const suma = (m: ReglaSorteo["manda"]) => reglas.filter((r) => r.manda === m).reduce((s, r) => s + r.probabilidad, 0);
  return { verdad: suma("verdad"), si: suma("si") };
}

/**
 * Porcentaje estimado de quienes tienen la conducta, a partir de la proporción de "Sí" observada:
 * (Sí observado − Sí por sorteo) ÷ probabilidad de responder la verdad. Su margen al 95 % con n casos.
 */
export function estimar(dispositivo: Dispositivo, siObservado: number, n: number): { estimado: number; margen: number } {
  const { verdad, si } = probabilidades(dispositivo);
  const estimado = (siObservado - si) / verdad;
  const margen = n > 0 ? (1.96 * Math.sqrt((siObservado * (1 - siObservado)) / n)) / verdad : Number.NaN;
  return { estimado, margen };
}

export function validarAleatorizada(d: DisenoAleatorizada): string[] {
  const out: string[] = [];
  if (!NOMBRE.test(d.prefijo)) out.push(`El prefijo "${d.prefijo}" no sirve como nombre de variable: usa letras, números y _.`);
  if (!d.pregunta.trim()) out.push("Falta la pregunta.");
  if (!d.instruccion.trim()) out.push("Falta la instrucción al encuestado.");
  return out;
}

export function generarAleatorizada(d: DisenoAleatorizada): { survey: Record<string, string>[]; choices: Record<string, string>[] } {
  const n = nombresAleatorizada(d.prefijo);
  return {
    survey: [
      { type: "note", name: n.instruccion, label: d.instruccion.trim() },
      { type: `select_one ${n.lista}`, name: n.respuesta, label: d.pregunta.trim(), required: "yes" },
    ],
    choices: [
      { list_name: n.lista, name: "1", label: "Sí" },
      { list_name: n.lista, name: "2", label: "No" },
    ],
  };
}

export function aleatorizadaInicial(prefijo: string): DisenoAleatorizada {
  return { prefijo, dispositivo: "moneda", pregunta: "", instruccion: INSTRUCCION.moneda };
}

// ---------------------------------------------------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------------------------------------------------

export type LecturaAleatorizada = { diseno: DisenoAleatorizada; filas: number[]; ancla: number };

const registro = (wb: Pick<XlsformEditorWorkbook, "survey">, i: number) => rowToRecord(wb.survey, i);

/** Una nota `<p>_instruccion` seguida de `<p>_respuesta` con la lista `<p>_si_no`. */
export function leerAleatorizadas(wb: Pick<XlsformEditorWorkbook, "survey" | "choices"> | null): LecturaAleatorizada[] {
  if (!wb) return [];
  const out: LecturaAleatorizada[] = [];
  const listas = new Set(wb.choices.rows.map((_, i) => (rowToRecord(wb.choices, i).list_name ?? "").trim()));
  wb.survey.rows.forEach((_, i) => {
    const r = registro(wb, i);
    const m = /^(.+)_respuesta$/.exec((r.name ?? "").trim());
    if (!m) return;
    const prefijo = m[1]!;
    const n = nombresAleatorizada(prefijo);
    if ((r.type ?? "").trim().split(/\s+/).join(" ") !== `select_one ${n.lista}` || !listas.has(n.lista)) return;
    const j = wb.survey.rows.findIndex((__, k) => (registro(wb, k).name ?? "").trim() === n.instruccion && (registro(wb, k).type ?? "").trim() === "note");
    if (j < 0) return;
    const instruccion = (registro(wb, j).label ?? "").trim();
    out.push({
      diseno: { prefijo, dispositivo: /\bdado\b/i.test(instruccion) ? "dado" : "moneda", pregunta: (r.label ?? "").trim(), instruccion },
      filas: [j, i].sort((a, b) => a - b),
      ancla: i,
    });
  });
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------------------------------------------------

export type ResultadoAleatorizada = { ok: true; rowIndex: number } | { ok: false; motivos: string[] };

const nombresDel = (draft: XlsformEditorWorkbook) => new Set(draft.survey.rows.map((_, i) => (registro(draft, i).name ?? "").trim()));
const listasDel = (draft: XlsformEditorWorkbook) => new Set(draft.choices.rows.map((_, i) => (rowToRecord(draft.choices, i).list_name ?? "").trim()));

function escribirEn(draft: XlsformEditorWorkbook, indice: number, d: DisenoAleatorizada): ResultadoAleatorizada {
  const { survey, choices } = generarAleatorizada(d);
  survey.forEach((f, k) => insertRecord(draft.survey, indice + k, f));
  choices.forEach((c) => insertRecord(draft.choices, draft.choices.rows.length, c));
  return { ok: true, rowIndex: indice };
}

export function insertarAleatorizada(draft: XlsformEditorWorkbook, structure: BuilderStructure, destino: DestinoInsercion, d: DisenoAleatorizada): ResultadoAleatorizada {
  const problemas = validarAleatorizada(d);
  if (problemas.length) return { ok: false, motivos: problemas };
  const n = nombresAleatorizada(d.prefijo);
  const usados = nombresDel(draft);
  const choque = [n.instruccion, n.respuesta].find((x) => usados.has(x)) ?? (listasDel(draft).has(n.lista) ? n.lista : null);
  if (choque) return { ok: false, motivos: [`El prefijo "${d.prefijo}" ya se usa en el formulario (${choque}). Elige otro.`] };
  return escribirEn(draft, indiceInsercion(structure, destino, draft.survey.rows.length), d);
}

/** Borra la nota, la pregunta y la lista. No se borra si otra fila usa la respuesta. */
export function quitarAleatorizada(draft: XlsformEditorWorkbook, lectura: LecturaAleatorizada, revisarUsos = true): ResultadoAleatorizada {
  const n = nombresAleatorizada(lectura.diseno.prefijo);
  const propias = new Set(lectura.filas);
  for (let i = 0; revisarUsos && i < draft.survey.rows.length; i++) {
    if (propias.has(i)) continue;
    const r = registro(draft, i);
    if (Object.values(r).some((v) => (v ?? "").includes(`\${${n.respuesta}}`))) {
      return { ok: false, motivos: [`"${(r.name ?? "").trim() || `fila ${i + 2}`}" usa "${n.respuesta}", que se borraría con el experimento.`] };
    }
  }
  [...propias].sort((a, b) => b - a).forEach((i) => deleteRow(draft.survey, i));
  draft.choices.rows
    .map((_, i) => i)
    .filter((i) => (rowToRecord(draft.choices, i).list_name ?? "").trim() === n.lista)
    .sort((a, b) => b - a)
    .forEach((i) => deleteRow(draft.choices, i));
  return { ok: true, rowIndex: Math.max(0, lectura.filas[0]! - 1) };
}

/** El experimento ya escrito, con el diseño editado: se reescriben sus filas donde estaban. */
export function reemplazarAleatorizada(draft: XlsformEditorWorkbook, lectura: LecturaAleatorizada, d: DisenoAleatorizada): ResultadoAleatorizada {
  const problemas = validarAleatorizada(d);
  if (problemas.length) return { ok: false, motivos: problemas };
  const inicio = lectura.filas[0]!;
  if (d.prefijo !== lectura.diseno.prefijo) {
    const n = nombresAleatorizada(d.prefijo);
    const usados = nombresDel(draft);
    const choque = [n.instruccion, n.respuesta].find((x) => usados.has(x)) ?? (listasDel(draft).has(n.lista) ? n.lista : null);
    if (choque) return { ok: false, motivos: [`El prefijo "${d.prefijo}" ya se usa en el formulario (${choque}). Elige otro.`] };
  }
  // Con el mismo prefijo, quien cite la respuesta la sigue encontrando: no se revisan los usos.
  const q = quitarAleatorizada(draft, lectura, d.prefijo !== lectura.diseno.prefijo);
  if (!q.ok) return q;
  return escribirEn(draft, inicio, d);
}

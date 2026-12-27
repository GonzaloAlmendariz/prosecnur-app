// La pregunta de lugar del formulario (decisión de Gonzalo, 2026-12-19): una pregunta de una sola respuesta se marca
// como lugar con su nivel (departamento, provincia o distrito) en la columna `pulso_lugar` de survey, que no viaja a
// Kobo (el export quita `pulso_*`). Cada opción lleva su código del INEI en la columna `ubigeo` de choices y, si el
// estudio las usa, su zona en `zona`. Si el código de la opción ya es su ubigeo (las listas del banco de Lugares), la
// columna `ubigeo` puede quedar vacía. Lo lee el motor en api/R/territorio_estudio.R: mapas de Gráficos y Dashboard.

import type { FilaTerritorio } from "../../../api/catalogoUbigeo";
import { cloneWorkbook, rowToRecord, setCell } from "../parsing/sheetUtils";
import { nombreDelLugar } from "./nombreDelLugar";
import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../types";

export const COLUMNA_LUGAR = "pulso_lugar";
export const COLUMNA_UBIGEO = "ubigeo";
export const COLUMNA_ZONA = "zona";

export type NivelLugar = "departamento" | "provincia" | "distrito";
export const NIVELES_LUGAR: readonly NivelLugar[] = ["departamento", "provincia", "distrito"];
export const DIGITOS: Record<NivelLugar, number> = { departamento: 2, provincia: 4, distrito: 6 };

export const leerNivel = (valor: string | undefined): NivelLugar | null => {
  const v = (valor ?? "").trim().toLowerCase();
  return (NIVELES_LUGAR as readonly string[]).includes(v) ? (v as NivelLugar) : null;
};

/** Una opción de la lista con su ubigeo escrito, el efectivo y su estado. */
export type OpcionLugar = {
  fila: number;
  codigo: string;
  etiqueta: string;
  ubigeoEscrito: string;
  /** El que usa el motor: el escrito o, si falta, el código cuando ya es un ubigeo del nivel. */
  ubigeo: string;
  /** El ubigeo sale del código de la opción (no está escrito). */
  delCodigo: boolean;
  zona: string;
  estado: "con_area" | "sin_ubigeo" | "no_existe";
  /** Nombre del lugar en el catálogo (para confirmar a simple vista). */
  lugar: string | null;
};

/** Índice del catálogo por ubigeo, en los tres niveles (Lima Metropolitana, 1501, también es área de departamento). */
export type IndiceLugares = { nombre: Map<string, string>; porNombre: Map<string, Map<string, string[]>> };

const quitarTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export const nombreComparable = (s: string) =>
  quitarTildes(s).toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();

const MENORES = new Set(["de", "del", "la", "las", "los", "y"]);
// Los nombres del catálogo vienen en mayúsculas: iniciales en cada palabra salvo los conectores ("San Martin de Porres").
const titulo = (s: string) =>
  s.toLowerCase().split(/(\s+|-)/).map((p, i) => (i > 0 && MENORES.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join("");

export function indiceLugares(territorio: readonly FilaTerritorio[]): IndiceLugares {
  const nombre = new Map<string, string>();
  const porNombre = new Map<string, Map<string, string[]>>(NIVELES_LUGAR.map((n) => [n, new Map()]));
  const anotar = (nivel: NivelLugar, ubigeo: string, n: string) => {
    if (nombre.has(ubigeo)) return;
    nombre.set(ubigeo, nombreDelLugar(titulo(n), ubigeo));
    const m = porNombre.get(nivel)!;
    const k = nombreComparable(n);
    m.set(k, [...(m.get(k) ?? []), ubigeo]);
  };
  for (const f of territorio) {
    anotar("departamento", f.ubigeo.slice(0, 2), f.departamento);
    anotar("provincia", f.ubigeo.slice(0, 4), f.provincia);
    anotar("distrito", f.ubigeo, f.distrito);
  }
  return { nombre, porNombre };
}

/** ¿Es un ubigeo del nivel? En departamento también una provincia (Lima Metropolitana como área propia). */
export function ubigeoDelNivel(u: string, nivel: NivelLugar, indice: IndiceLugares | null): boolean {
  const largo = DIGITOS[nivel];
  const forma = nivel === "departamento" ? /^\d{2}(\d{2})?$/.test(u) : new RegExp(`^\\d{${largo}}$`).test(u);
  if (!forma) return false;
  return indice ? indice.nombre.has(u) : true;
}

/** Un ubigeo al que se le perdió el cero inicial ("40101") se completa; nada más se corrige solo. */
const completar = (u: string, nivel: NivelLugar) => (/^\d+$/.test(u) && u.length === DIGITOS[nivel] - 1 ? `0${u}` : u);

export function opcionesDeLugar(choices: XlsformEditorSheet, lista: string, nivel: NivelLugar, indice: IndiceLugares | null): OpcionLugar[] {
  const out: OpcionLugar[] = [];
  choices.rows.forEach((_, fila) => {
    const r = rowToRecord(choices, fila);
    if ((r.list_name ?? "").trim() !== lista) return;
    const codigo = (r.name ?? "").trim();
    const ubigeoEscrito = completar((r[COLUMNA_UBIGEO] ?? "").trim(), nivel);
    // El código cuenta como ubigeo solo con sus dígitos completos: "1" es un código de opción, no el departamento 01.
    const codigoComo = codigo;
    const delCodigo = !ubigeoEscrito && ubigeoDelNivel(codigoComo, nivel, indice);
    const ubigeo = ubigeoEscrito || (delCodigo ? codigoComo : "");
    const estado = !ubigeo ? "sin_ubigeo" : ubigeoDelNivel(ubigeo, nivel, indice) ? "con_area" : "no_existe";
    out.push({ fila, codigo, etiqueta: (r.label ?? "").trim() || codigo, ubigeoEscrito, ubigeo, delCodigo, zona: (r[COLUMNA_ZONA] ?? "").trim(),
      estado, lugar: ubigeo && indice ? indice.nombre.get(ubigeo) ?? null : null });
  });
  return out;
}

/** Los lugares del nivel que llevan ese nombre. "Cercado de Lima" es el distrito capital de su provincia (código que
 *  termina en 01). */
function candidatos(etiqueta: string, nivel: NivelLugar, indice: IndiceLugares): string[] {
  const k = nombreComparable(etiqueta.replace(/\*+/g, ""));
  if (!k) return [];
  const m = indice.porNombre.get(nivel);
  const directos = m?.get(k) ?? [];
  if (directos.length || nivel !== "distrito") return directos;
  const cercado = /^cercado de (.+)$/.exec(k);
  return cercado ? (m?.get(cercado[1]) ?? []).filter((u) => u.endsWith("01")) : [];
}

/** El ubigeo por nombre: solo cuando el nombre de la opción corresponde a un único lugar del nivel. */
export function sugerirUbigeo(etiqueta: string, nivel: NivelLugar, indice: IndiceLugares): string | null {
  const c = candidatos(etiqueta, nivel, indice);
  return c.length === 1 ? c[0] : null;
}

/**
 * Las sugerencias para las opciones sin ubigeo: fila -> ubigeo. Un nombre que se repite en el país ("Miraflores" en
 * Lima y en Arequipa) se resuelve solo si uno de sus lugares está en la provincia (o el departamento) donde caen todas
 * las demás opciones de la lista; si no, queda sin sugerir.
 */
export function sugerencias(opciones: readonly OpcionLugar[], nivel: NivelLugar, indice: IndiceLugares): Map<number, string> {
  const out = new Map<number, string>();
  const dudosos: [OpcionLugar, string[]][] = [];
  for (const o of opciones) {
    if (o.estado === "con_area") continue;
    const c = candidatos(o.etiqueta, nivel, indice);
    if (c.length === 1) out.set(o.fila, c[0]);
    else if (c.length > 1) dudosos.push([o, c]);
  }
  if (dudosos.length) {
    const seguros = [...opciones.filter((o) => o.estado === "con_area").map((o) => o.ubigeo), ...out.values()];
    for (const largo of [4, 2]) {
      if (largo >= DIGITOS[nivel]) continue;
      const zonas = new Set(seguros.map((u) => u.slice(0, largo)));
      if (zonas.size !== 1) continue;
      const [zona] = zonas;
      for (const [o, c] of dudosos) {
        if (out.has(o.fila)) continue;
        const dentro = c.filter((u) => u.startsWith(zona));
        if (dentro.length === 1) out.set(o.fila, dentro[0]);
      }
    }
  }
  return out;
}

/** El libro con valores escritos en una columna de choices (ubigeo o zona), fila por fila. */
export function conColumnaDeOpciones(workbook: XlsformEditorWorkbook, columna: string, valores: ReadonlyMap<number, string>): XlsformEditorWorkbook {
  const next = cloneWorkbook(workbook);
  for (const [fila, v] of valores) setCell(next.choices, fila, columna, v.trim());
  return next;
}

/** ¿Los códigos de la lista parecen ubigeos de un nivel? Sirve para proponer marcar las listas del banco de Lugares. */
export function nivelProbable(opciones: readonly Pick<OpcionLugar, "codigo">[], indice: IndiceLugares | null): NivelLugar | null {
  const cods = opciones.map((o) => o.codigo).filter((c) => !/^(9+|otro|ns|nr)$/i.test(c));
  if (cods.length < 2) return null;
  for (const n of NIVELES_LUGAR) {
    if (cods.every((c) => c.length === DIGITOS[n] && ubigeoDelNivel(c, n, indice))) return n;
  }
  return null;
}

export const NOMBRE_NIVEL: Record<NivelLugar, string> = { departamento: "Departamento", provincia: "Provincia", distrito: "Distrito" };

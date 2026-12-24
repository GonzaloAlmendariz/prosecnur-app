// Escala del banco que se parece a las opciones que se están escribiendo. "Muy buena, Buena, Mala" son tres de los
// cinco puntos de la escala de calidad: se ofrece la escala completa. Si lo escrito ya es una escala entera, o tiene
// una opción que la escala no trae, no se ofrece nada.

import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { ENTRADAS_BANCO, listasDeEntrada, type EntradaBanco, type OpcionBanco } from "../banco/modeloBanco";

const SIN_DATOS = { territorio: null, paises: null };

export type EscalaDelBanco = { entrada: EntradaBanco; opciones: readonly OpcionBanco[] };

/** Sin tildes, mayúsculas ni género: "Muy satisfecha" y "Muy satisfecho" son la misma opción. */
const clave = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[^a-z\s]/g, " ").trim().split(/\s+/).map((p) => p.replace(/[ao]s?$/, "")).join(" ");

const ESCALAS: readonly (EscalaDelBanco & { claves: ReadonlySet<string> })[] = ENTRADAS_BANCO
  .filter((e) => e.dato === "fijo")
  .map((entrada) => {
    const opciones = listasDeEntrada(entrada.id, SIN_DATOS)?.[0]?.opciones ?? [];
    return { entrada, opciones, claves: new Set(opciones.map((o) => clave(o.etiqueta))) };
  });

export function escalaParecida(textos: readonly string[]): EscalaDelBanco | null {
  const escritas = new Set(textos.map(clave).filter(Boolean));
  if (escritas.size < 2) return null;
  const candidatas = ESCALAS.filter((e) => [...escritas].every((t) => e.claves.has(t)));
  if (candidatas.some((e) => e.claves.size === escritas.size)) return null;
  const elegida = candidatas[0];
  return elegida ? { entrada: elegida.entrada, opciones: elegida.opciones } : null;
}

/** Cambia las opciones de la lista por las de la escala, en el mismo lugar y con el mismo nombre de lista. */
export function usarEscala(workbook: XlsformEditorWorkbook, listName: string, escala: EscalaDelBanco): XlsformEditorWorkbook {
  const { choices } = workbook;
  const col = (nombre: string) => choices.columns.findIndex((c) => c.trim().toLowerCase() === nombre);
  const lista = col("list_name");
  const codigo = col("name");
  // El texto va en la columna que usa el formulario, que con idiomas es `label::Español (es)`.
  const texto = choices.columns.findIndex((c) => /^label(::|$)/i.test(c.trim()));
  if (lista < 0 || codigo < 0 || texto < 0) return workbook;
  const propia = (fila: readonly string[]) => (fila[lista] ?? "").trim() === listName;
  const primera = choices.rows.findIndex(propia);
  if (primera < 0) return workbook;
  const nuevas = escala.opciones.map((o) => choices.columns.map((_, i) => (i === lista ? listName : i === codigo ? o.codigo : i === texto ? o.etiqueta : "")));
  const rows = choices.rows.flatMap((fila, i) => (i === primera ? nuevas : propia(fila) ? [] : [fila]));
  return { ...workbook, choices: { ...choices, rows } };
}

/** Las etiquetas son una escala del banco entera, en cualquier sentido. "Sí, No" no cuenta: no es una escala. */
export function esEscalaDelBanco(textos: readonly string[]): boolean {
  const escritas = new Set(textos.map(clave).filter(Boolean));
  return ESCALAS.some((e) => e.claves.size >= 4 && e.claves.size === escritas.size && [...escritas].every((t) => e.claves.has(t)));
}

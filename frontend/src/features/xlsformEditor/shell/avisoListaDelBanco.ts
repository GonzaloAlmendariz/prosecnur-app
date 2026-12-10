// Lugares escritos a mano cuando el banco tiene su lista (propuesta "Formularios como herramienta de registro de
// datos", principio 5, aprobada por Gonzalo el 9 dic 2026).
//
// Un distrito, una provincia o un país pedidos como texto libre llegan escritos de diez maneras ("Lima", "lima",
// "Cercado de Lima") y no se pueden contar ni cruzar. El banco de listas ya trae esas listas: el aviso lo dice en la
// fila y no bloquea nada. Se mira el nombre de la variable y, si la pregunta es corta, su texto: una pregunta larga
// que menciona "distrito" (por qué se mudó de distrito) no es la pregunta del distrito.

import type { BuilderDiagnostic, XlsformEditorWorkbook } from "../types";

export const PREFIJO_AVISO_LISTA_BANCO = "lista-del-banco-";

const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

type Lugar = { claves: readonly string[]; nombre: string; lista: string };

const LUGARES: readonly Lugar[] = [
  { claves: ["distrito", "dist"], nombre: "distrito", lista: "Distritos del Perú (o de Lima Metropolitana)" },
  { claves: ["provincia", "prov"], nombre: "provincia", lista: "Provincias del Perú (o de Lima)" },
  { claves: ["departamento", "depto", "dpto", "region"], nombre: "departamento", lista: "Departamentos del Perú" },
  { claves: ["pais", "nacionalidad"], nombre: "país", lista: "Países" },
];

function lugarDe(nombre: string, etiqueta: string): Lugar | null {
  const partesNombre = normalizar(nombre.replace(/_/g, " ")).split(" ").filter(Boolean);
  const palabras = normalizar(etiqueta).split(" ").filter(Boolean);
  for (const lugar of LUGARES) {
    if (partesNombre.some((p) => lugar.claves.includes(p))) return lugar;
    if (palabras.length > 0 && palabras.length <= 4 && palabras.some((p) => lugar.claves.includes(p))) return lugar;
  }
  return null;
}

/** Un aviso por pregunta de texto libre que pide un lugar que el banco de listas ya tiene. */
export function avisosListaDelBanco(workbook: XlsformEditorWorkbook | null | undefined): BuilderDiagnostic[] {
  if (!workbook) return [];
  const { columns, rows } = workbook.survey;
  const iTipo = columns.indexOf("type");
  const iNombre = columns.indexOf("name");
  const iEtiqueta = columns.findIndex((c) => c === "label" || c.startsWith("label::"));
  if (iTipo < 0 || iNombre < 0) return [];
  const avisos: BuilderDiagnostic[] = [];
  rows.forEach((fila, rowIndex) => {
    const tipo = String(fila[iTipo] ?? "").trim().toLowerCase();
    if (tipo !== "text") return;
    const nombre = String(fila[iNombre] ?? "").trim();
    const etiqueta = iEtiqueta >= 0 ? String(fila[iEtiqueta] ?? "").trim() : "";
    const lugar = lugarDe(nombre, etiqueta);
    if (!lugar) return;
    const rotulo = etiqueta || nombre;
    avisos.push({
      id: `${PREFIJO_AVISO_LISTA_BANCO}${nombre || rowIndex}`,
      level: "warn",
      rowIndex,
      title: `El ${lugar.nombre} se escribe a mano`,
      detail:
        `"${rotulo}" es una pregunta de texto libre. El banco de listas trae "${lugar.lista}": con una lista ` +
        "todos eligen el mismo nombre y las respuestas se pueden contar y cruzar.",
    });
  });
  return avisos;
}

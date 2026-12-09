// Qué guarda un campo oculto (pedido de Gonzalo, 2026-12-02: "un campo oculto a secas no debería ser"). Un `hidden`
// no se pregunta: lo llena el enlace, la precarga o el propio formulario. El analista dice qué es en la columna
// `pulso_oculto`, que no viaja a Kobo (el export quita `pulso_*`). Con un oculto importado nadie lo adivina: queda
// "Campo oculto" hasta que el analista lo elige.

import { rowToRecord } from "../parsing/sheetUtils";
import type { BuilderNode, BuilderStructure, XlsformEditorSheet } from "../types";
import type { ProsecnurModuleSlug } from "../../../lib/modules";

export const COLUMNA_OCULTO = "pulso_oculto";

export type RolOculto = "token" | "publico" | "fijo" | "unidad";

export type DefinicionRol = {
  rol: RolOculto;
  nombre: string;
  /** Código que se propone al crearlo desde cero. */
  codigo: string;
  /** Qué lo llena y para qué sirve, en una frase. */
  explicacion: string;
  /** Una línea para el menú "Añadir pieza", que corta lo que pase de dos renglones. */
  resumen: string;
  /** Qué módulo escribe el valor, cuando lo escribe otro módulo del estudio (2026-12-09). */
  loEscribe?: { texto: string; modulo: ProsecnurModuleSlug; ruta: string };
  /** Solo puede haber uno por formulario. */
  unico: boolean;
  /** Lo llena el enlace: dentro de una sección la ruta cambia y el enlace no llega. */
  desdeEnlace: boolean;
};

export const ROLES_OCULTO: readonly DefinicionRol[] = [
  {
    rol: "token",
    nombre: "Código del enlace personal",
    codigo: "t",
    explicacion: "Lo llena el enlace personal de cada correo. Con él se sabe quién respondió y se le marca como \"Respondió\".",
    resumen: "Lo llena el enlace personal de cada correo.",
    loEscribe: { texto: "Lo escriben los enlaces personales de las campañas de correo.", modulo: "material-campo", ruta: "/material-campo" },
    unico: true,
    desdeEnlace: true,
  },
  {
    rol: "publico",
    nombre: "Público del enlace",
    codigo: "publico",
    explicacion: "Lo llena el enlace de cada público (por ejemplo estudiantes o docentes). Sirve para mostrar a cada público sus preguntas y para separar los resultados.",
    resumen: "Lo llena el enlace de cada público.",
    loEscribe: { texto: "Lo escriben los enlaces de cada público que se reparten en campo.", modulo: "material-campo", ruta: "/material-campo" },
    unico: true,
    desdeEnlace: true,
  },
  {
    rol: "fijo",
    nombre: "Valor fijo",
    codigo: "valor_fijo",
    explicacion: "Guarda el mismo valor en todas las respuestas, como la ola, la versión o la sede.",
    resumen: "El mismo valor en todas las respuestas.",
    unico: false,
    desdeEnlace: false,
  },
  {
    rol: "unidad",
    nombre: "Identificador de la unidad",
    codigo: "id_unidad",
    explicacion: "Lo llena el enlace o la precarga con el código del caso, el aula o la vivienda. Sirve para cruzar la respuesta con el marco.",
    resumen: "El código del caso, del aula o de la vivienda.",
    loEscribe: { texto: "Lo escriben los enlaces y códigos QR de cada unidad.", modulo: "material-campo", ruta: "/material-campo" },
    unico: false,
    desdeEnlace: true,
  },
];

const POR_ROL = new Map(ROLES_OCULTO.map((r) => [r.rol, r] as const));

export function definicionRol(rol: RolOculto): DefinicionRol {
  return POR_ROL.get(rol)!;
}

/** El rol escrito en la fila, o null si el analista todavía no lo eligió. */
export function rolDeFila(record: Record<string, string>): RolOculto | null {
  const v = (record[COLUMNA_OCULTO] ?? "").trim().toLowerCase();
  return POR_ROL.has(v as RolOculto) ? (v as RolOculto) : null;
}

/** Clave de "Añadir pieza" para crear un oculto con su rol. */
export const claveAltaOculto = (rol: RolOculto) => `oculto:${rol}`;

export function rolDeClave(clave: string): RolOculto | null {
  const m = /^oculto:(.+)$/.exec(clave);
  return m && POR_ROL.has(m[1] as RolOculto) ? (m[1] as RolOculto) : null;
}

/** La pieza está dentro de una sección o repetición (no en el nivel principal). */
export function estaEnSeccion(node: Pick<BuilderNode, "rowIndex" | "sectionId">, structure: Pick<BuilderStructure, "rowToSectionId" | "sections"> | null): boolean {
  if (!structure) return false;
  const id = structure.rowToSectionId.get(node.rowIndex) ?? node.sectionId;
  const meta = id ? structure.sections.get(id) : undefined;
  return Boolean(meta && meta.kind !== "root");
}

export type ValorUsado = { valor: string; usos: { rowIndex: number; name: string; label: string }[] };

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Valores del oculto que el formulario compara en sus reglas (`${publico} = 'docentes'`, `selected(${publico}, 'x')`),
 * con las piezas que los usan. Es lo que el enlace de cada público tiene que traer.
 */
export function valoresUsados(nombre: string, outline: readonly BuilderNode[]): ValorUsado[] {
  if (!nombre) return [];
  const ref = `\\$\\{${escapar(nombre)}\\}`;
  const patrones = [
    new RegExp(`${ref}\\s*!?=\\s*'([^']*)'`, "g"),
    new RegExp(`'([^']*)'\\s*!?=\\s*${ref}`, "g"),
    new RegExp(`selected\\(\\s*${ref}\\s*,\\s*'([^']*)'\\s*\\)`, "g"),
  ];
  const porValor = new Map<string, ValorUsado>();
  for (const n of outline) {
    const texto = [n.relevant, n.constraint, n.calculation, n.choiceFilter].join("\n");
    const vistos = new Set<string>();
    for (const rx of patrones) {
      for (const m of texto.matchAll(rx)) {
        const valor = m[1] ?? "";
        if (vistos.has(valor)) continue;
        vistos.add(valor);
        const v = porValor.get(valor) ?? { valor, usos: [] };
        v.usos.push({ rowIndex: n.rowIndex, name: n.name, label: n.label });
        porValor.set(valor, v);
      }
    }
  }
  return [...porValor.values()];
}

/** Fila del primer oculto con ese rol, o null. */
export function filaConRol(survey: XlsformEditorSheet, rol: RolOculto): number | null {
  for (let i = 0; i < survey.rows.length; i++) {
    const r = rowToRecord(survey, i);
    if ((r.type ?? "").trim() === "hidden" && rolDeFila(r) === rol) return i;
  }
  return null;
}

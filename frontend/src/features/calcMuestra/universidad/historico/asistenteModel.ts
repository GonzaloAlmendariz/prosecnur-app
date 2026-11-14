/**
 * Asistente "Agregar estudio anterior" (ADR 0146, D-6 a): el mismo libro
 * agregado por curso-horario que se sube hoy, en cuatro pasos.
 *
 * El motor valida el libro al registrarlo; aquí solo se adelanta lo que ya se
 * sabe antes de mandarlo (hoja elegida, columnas reconocidas, nombre y año).
 */
import type { CalcMuestraAsistenciaRequisito, CalcMuestraAulasSheetInspectionSheet } from "../../../../api/calcMuestra";

export const PASOS_ASISTENTE = [
  { key: "archivo", label: "Archivo" },
  { key: "hoja", label: "Hoja" },
  { key: "columnas", label: "Columnas" },
  { key: "revision", label: "Revisión" },
] as const;

export type PasoAsistente = (typeof PASOS_ASISTENTE)[number]["key"];

export type BorradorEstudio = {
  fileId: string | null;
  fileName: string;
  hojas: CalcMuestraAulasSheetInspectionSheet[];
  hoja: string;
  nombre: string;
  anio: string;
};

export const BORRADOR_VACIO: BorradorEstudio = {
  fileId: null,
  fileName: "",
  hojas: [],
  hoja: "",
  nombre: "",
  anio: "",
};

const norm = (x: string) =>
  x
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export type RequisitoLeido = { campo: string; columna: string | null };

/**
 * Cada columna que pide el motor, con la columna de la hoja que la cubre (por
 * su nombre o por uno de sus alias). `columns_sample` trae hasta 100 columnas:
 * en un libro más ancho una columna puede existir y no estar en la muestra, y
 * por eso la falta se avisa y no bloquea; el motor decide al registrar.
 */
export function requisitosEnHoja(
  requisitos: readonly CalcMuestraAsistenciaRequisito[],
  columnas: readonly string[],
): RequisitoLeido[] {
  const porClave = new Map(columnas.map((c) => [norm(c), c]));
  return requisitos.map((r) => {
    const candidatos = [r.campo, ...r.alias].map(norm);
    const hit = candidatos.map((c) => porClave.get(c)).find((c): c is string => c != null);
    return { campo: r.campo, columna: hit ?? null };
  });
}

/** Año tecleado: vacío es válido (sin año); si no, cuatro cifras entre 1900 y 2100. */
export function leerAnio(texto: string): { valido: boolean; anio: number | null } {
  const t = texto.trim();
  if (!t) return { valido: true, anio: null };
  if (!/^\d{4}$/.test(t)) return { valido: false, anio: null };
  const n = Number(t);
  return n >= 1900 && n <= 2100 ? { valido: true, anio: n } : { valido: false, anio: null };
}

/** Nombre sugerido desde el archivo, sin extensión. */
export function nombreSugerido(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " ").trim();
}

/** Año que trae el nombre del archivo, si trae uno. */
export function anioSugerido(fileName: string): string {
  return /(?:19|20)\d{2}/.exec(fileName)?.[0] ?? "";
}

/** Hoja que se propone: la que el inspector reconoce como asistencia o, si no, la primera. */
export function hojaSugerida(hojas: readonly CalcMuestraAulasSheetInspectionSheet[], sugerida?: string): string {
  if (sugerida && hojas.some((h) => h.name === sugerida)) return sugerida;
  const asistencia = hojas.find((h) => /asistencia|referencia|resumen/i.test(`${h.role ?? ""} ${h.name}`));
  return asistencia?.name ?? hojas[0]?.name ?? "";
}

/** Qué falta para avanzar desde un paso; `null` si se puede. */
export function faltaParaAvanzar(paso: PasoAsistente, b: BorradorEstudio): string | null {
  switch (paso) {
    case "archivo":
      // La maqueta pide Nombre y Año en el primer paso, junto al archivo.
      if (!b.fileId) return "Sube el libro del estudio anterior.";
      if (!b.nombre.trim()) return "Escribe el nombre del estudio.";
      if (!leerAnio(b.anio).valido) return "El año va con cuatro cifras, por ejemplo 2025.";
      return null;
    case "hoja":
      return b.hojas.length === 0 || b.hoja ? null : "Elige la hoja con las aulas aplicadas.";
    case "columnas":
      return null;
    case "revision":
      if (!b.fileId) return "Sube el libro del estudio anterior.";
      if (!b.nombre.trim()) return "Escribe el nombre del estudio.";
      if (!leerAnio(b.anio).valido) return "El año va con cuatro cifras, por ejemplo 2025.";
      return null;
  }
}

/** Mensaje de un error del motor al registrar, por su código. */
export function textoErrorAgregar(code: string | undefined, mensaje: string): string {
  if (code === "E_CALC_MUESTRA_HISTORICO_DUPLICADO") {
    return "Ese estudio ya está cargado: el mismo archivo y hoja, o las mismas cifras con otro nombre.";
  }
  if (code === "E_NO_FILE") return "El archivo ya no está en la sesión. Vuelve a subirlo.";
  return mensaje;
}

/**
 * Revisión de los recorridos contra la base (contrato E7, 13.1:
 * `GET /api/dashboard/tablero/recorridos/revision`).
 *
 * R avisa, por paso, lo que solo se sabe con la base o quedó huérfano por un cambio
 * posterior: un filtro sin cifras, un filtro que el bloque no admite, una anotación o
 * una opción destacada que el bloque ya no tiene, una imagen que ya no está. Mientras
 * un paso tenga un aviso, el paquete no se arma (`E_TABLERO_RECORRIDO`).
 *
 * El mensaje de R nombra variables y códigos internos; la tira y el panel de la lámina
 * lo dicen en llano con `textoDelAviso`, con el nombre de la pregunta que ve el usuario.
 *
 * Archivo puro: lo usan el cliente de la API y el editor.
 */

export const CODIGOS_DE_AVISO_DE_PASO = [
  "filtro_sin_estado",
  "filtro_fuera_del_tope",
  "filtro_fijo_prevalece",
  "ancla_huerfana",
  "enfasis_huerfano",
  "anotacion_sin_bloque",
  "imagen_no_existe",
] as const;
export type CodigoDeAvisoDePaso = (typeof CODIGOS_DE_AVISO_DE_PASO)[number] | "otro";

export type AvisoDePaso = {
  codigo: CodigoDeAvisoDePaso;
  /** Mensaje de R, tal cual: solo para el registro, no se muestra. */
  mensaje: string;
  campo: string | null;
  variable: string | null;
  valor: string | null;
  bloque: string | null;
  anotacion: string | null;
};

export type RevisionDeRecorridos = {
  total: number;
  /** Avisos por recorrido y por paso. Solo vienen los pasos con algún aviso. */
  porPaso: Readonly<Record<string, Readonly<Record<string, readonly AvisoDePaso[]>>>>;
};

export const REVISION_VACIA: RevisionDeRecorridos = { total: 0, porPaso: {} };

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);

function texto(x: unknown): string | null {
  const v = Array.isArray(x) && x.length === 1 ? x[0] : x;
  if (typeof v === "string") return v.trim() ? v : null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function codigoDe(x: unknown): CodigoDeAvisoDePaso {
  const c = texto(x);
  return c && (CODIGOS_DE_AVISO_DE_PASO as readonly string[]).includes(c) ? (c as CodigoDeAvisoDePaso) : "otro";
}

/** Forma defensiva de la respuesta: lo que no se entiende se descarta, un código desconocido queda como `otro`. */
export function normalizarRevisionDeRecorridos(body: unknown): RevisionDeRecorridos {
  if (!esObjeto(body)) return REVISION_VACIA;
  const porPaso: Record<string, Record<string, AvisoDePaso[]>> = {};
  let total = 0;
  for (const r of lista(body.recorridos)) {
    if (!esObjeto(r)) continue;
    const rid = texto(r.recorrido);
    if (!rid) continue;
    for (const p of lista(r.pasos)) {
      if (!esObjeto(p)) continue;
      const pid = texto(p.paso);
      if (!pid) continue;
      const avisos = lista(p.avisos)
        .filter(esObjeto)
        .map((a): AvisoDePaso => ({
          codigo: codigoDe(a.codigo),
          mensaje: texto(a.mensaje) ?? "",
          campo: texto(a.campo),
          variable: texto(a.variable),
          valor: texto(a.valor),
          bloque: texto(a.bloque),
          anotacion: texto(a.anotacion),
        }));
      if (!avisos.length) continue;
      porPaso[rid] = { ...(porPaso[rid] ?? {}), [pid]: avisos };
      total += avisos.length;
    }
  }
  return { total, porPaso };
}

export function avisosDelPaso(revision: RevisionDeRecorridos, recorrido: string, paso: string): readonly AvisoDePaso[] {
  return revision.porPaso[recorrido]?.[paso] ?? [];
}

/**
 * El aviso en llano, con el nombre de la pregunta que ve el usuario. Dice la causa y lo
 * que pasa con la lámina, sin códigos ni nombres internos.
 */
export function textoDelAviso(aviso: AvisoDePaso, rotulo: (variable: string) => string): string {
  const pregunta = aviso.variable ? rotulo(aviso.variable) : "la pregunta";
  switch (aviso.codigo) {
    case "filtro_sin_estado":
      return `El filtro de ${pregunta} usa una categoría que la base ya no tiene: la lámina no tendría cifras.`;
    case "filtro_fuera_del_tope":
      return `El bloque ya combina dos preguntas: el filtro de ${pregunta} no se le aplica.`;
    case "filtro_fijo_prevalece":
      return `El bloque tiene un filtro fijo en ${pregunta} con otra categoría: manda el del bloque.`;
    case "ancla_huerfana":
      return "Una anotación apunta a una opción que el bloque ya no tiene.";
    case "enfasis_huerfano":
      return "La opción destacada ya no está en el bloque.";
    case "anotacion_sin_bloque":
      return "La lámina tiene anotaciones u opción destacada, pero no muestra ningún bloque.";
    case "imagen_no_existe":
      return "La imagen de la lámina ya no está en el proyecto.";
    default:
      return "La lámina tiene un problema que impide publicarla.";
  }
}

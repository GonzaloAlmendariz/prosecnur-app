/**
 * Revisión de los recorridos contra la base (contrato E7, 13.1:
 * `GET /api/dashboard/tablero/recorridos/revision`).
 *
 * R avisa, por escena, lo que solo se sabe con la base o quedó huérfano por un cambio
 * posterior: un filtro sin cifras, un filtro que el bloque no admite, una anotación, una
 * cifra o una opción destacada que el bloque ya no tiene, una imagen que ya no está, una
 * comparación que no se puede calcular y un gráfico propio con una pregunta que su base no
 * tiene (contrato de escenas, 2.2). Mientras un paso tenga un aviso, el paquete no se arma
 * (`E_TABLERO_RECORRIDO`).
 *
 * El mensaje de R nombra variables y códigos internos; la tira y el panel de la escena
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
  "imagen_no_existe",
  "comparar_no_aplica",
  "comparar_fuera_del_tope",
  "comparar_sin_bloque",
  "grafico_sin_variable",
  "diferencias_no_aplica",
  "diferencias_fuera_del_tope",
  "diferencias_no_calcula",
  "comparar_grupos_no_aplica",
  "comparar_no_calcula",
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
  /** Lado de una comparación, en los avisos de una entrada del encuadre. */
  lado: string | null;
  /** Elemento de la escena (cifra, anotación o imagen) que causa el aviso. */
  elemento: string | null;
  /**
   * Causa de `comparar_no_aplica` (`no_esta`, `no_es_unica`, `cruce_fuera_de_la_activa`, `excluida`, `estricta`, `misma`,
   * `mapa_sin_declarar`), de `comparar_grupos_no_aplica` (`codigo_no_esta`), de `diferencias_no_aplica` (contrato E3,
   * 21.2) o, en `diferencias_no_calcula` y `comparar_no_calcula`, el código del error.
   */
  motivo: string | null;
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
          lado: texto(a.lado),
          // Antes de las escenas el aviso nombraba la anotación; se lee igual.
          elemento: texto(a.elemento) ?? texto(a.anotacion),
          motivo: texto(a.motivo),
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

/** Causa de `diferencias_no_calcula` según el código del error (su mensaje nombra variables internas y no se muestra). */
const CAUSAS_DE_NO_CALCULA: Readonly<Record<string, string>> = {
  E_TABLERO_VARIABLE: "una de sus preguntas ya no está en la base",
  E_TABLERO_BLOQUE: "su gráfico ya no está en el tablero",
  E_TABLERO_BASE: "la base de su gráfico ya no está en el tablero",
  E_TABLERO_CORTE: "sus filtros no se pueden combinar",
};

/**
 * El aviso en llano, con el nombre de la pregunta que ve el usuario. Dice la causa y lo
 * que pasa con la lámina, sin códigos ni nombres internos.
 */
export function textoDelAviso(aviso: AvisoDePaso, rotulo: (variable: string) => string): string {
  const pregunta = aviso.variable ? rotulo(aviso.variable) : "la pregunta";
  const comparada = aviso.valor ? rotulo(aviso.valor) : "esa pregunta";
  switch (aviso.codigo) {
    case "filtro_sin_estado":
      return `El filtro de ${pregunta} usa una categoría que la base ya no tiene: la escena no tendría cifras.`;
    case "filtro_fuera_del_tope":
      return `El bloque ya combina dos preguntas: el filtro de ${pregunta} no se le aplica.`;
    case "filtro_fijo_prevalece":
      return `El bloque tiene un filtro fijo en ${pregunta} con otra categoría: manda el del bloque.`;
    case "ancla_huerfana":
      return aviso.campo === "codigo"
        ? "La cifra destacada toma una opción que el bloque ya no tiene."
        : "Una anotación apunta a una opción que el bloque ya no tiene.";
    case "enfasis_huerfano":
      return "La opción destacada ya no está en el bloque.";
    case "imagen_no_existe":
      return "La imagen de la escena ya no está en el proyecto.";
    case "comparar_no_aplica":
      if (aviso.motivo === "no_es_unica") return `La escena compara por ${comparada}, pero esa pregunta no es de respuesta única.`;
      if (aviso.motivo === "cruce_fuera_de_la_activa") return `La escena compara por ${comparada}, pero el bloque es de una base de repeats que no es la activa, y ahí no se compara.`;
      if (aviso.motivo === "estricta") return `La escena compara por ${comparada}, pero la protección estricta de las cifras no pide este gráfico grupo por grupo.`;
      if (aviso.motivo === "misma") return `La escena compara por ${comparada}, pero el gráfico ya está partido por esa pregunta.`;
      if (aviso.motivo === "mapa_sin_declarar") return `La escena compara un mapa por ${comparada}, pero esa pregunta no está declarada como filtro en Datos.`;
      return `La escena compara por ${comparada}, pero esa pregunta no está en la base del bloque.`;
    case "comparar_fuera_del_tope":
      return `El bloque ya combina dos preguntas entre sus filtros y los de la escena: no admite además comparar por ${comparada}.`;
    case "comparar_sin_bloque":
      return `La escena compara por ${comparada}, pero ninguno de sus bloques es de una sola pregunta.`;
    case "grafico_sin_variable":
      return `Un gráfico propio del recorrido usa ${pregunta}, que su base ya no tiene.`;
    case "diferencias_no_aplica":
      return textoDeDiferenciasNoAplica(aviso, rotulo);
    case "diferencias_fuera_del_tope":
      return `Los filtros del gráfico y de la escena ya suman dos preguntas: la tarjeta de diferencias no admite además comparar por ${comparada}.`;
    case "diferencias_no_calcula":
      return `La tarjeta de diferencias no se pudo calcular: ${CAUSAS_DE_NO_CALCULA[aviso.motivo ?? ""] ?? "su consulta falló al publicar"}.`;
    case "comparar_grupos_no_aplica":
      return "Un grupo guardado para comparar ya no está en la pregunta de comparar: elige los grupos de nuevo.";
    case "comparar_no_calcula":
      return `Un gráfico comparado no se pudo calcular: ${CAUSAS_DE_NO_CALCULA[aviso.motivo ?? ""] ?? "su consulta falló al publicar"}.`;
    default:
      return "La escena tiene un problema que impide publicarla.";
  }
}

/**
 * `diferencias_no_aplica` en llano, según su `motivo` (contrato E3, 21.2). El `valor` es la pregunta, el grupo o el
 * código que lo causa, según el `campo`.
 */
function textoDeDiferenciasNoAplica(aviso: AvisoDePaso, rotulo: (variable: string) => string): string {
  const valor = aviso.valor ? rotulo(aviso.valor) : "esa pregunta";
  switch (aviso.motivo) {
    case "bloque_sin_pregunta":
      return `La tarjeta de diferencias compara ${valor}, pero su gráfico ya no muestra esa pregunta o no tiene cifras.`;
    case "compara_bases":
      return "La tarjeta de diferencias sale de un gráfico que compara bases, y la tarjeta se calcula sobre una sola base.";
    case "no_esta":
      return `La tarjeta de diferencias compara ${valor}, pero esa pregunta no está en la base de su gráfico.`;
    case "codigo_no_esta":
      return aviso.campo === "estado.diferencias.otra"
        ? "La otra respuesta de la tarjeta de diferencias ya no es una respuesta de la pregunta."
        : "La opción de la tarjeta de diferencias ya no es una respuesta de la pregunta.";
    case "grupo_no_esta":
      return `La tarjeta de diferencias compara por ${valor}, pero esa pregunta no está en la base de su gráfico.`;
    case "grupo_no_es_unica":
      return `La tarjeta de diferencias compara por ${valor}, pero esa pregunta no es de respuesta única.`;
    case "excluida":
      return `${valor} está entre las preguntas excluidas de la base del gráfico de la tarjeta de diferencias.`;
    case "cruce_fuera_de_la_activa":
      return "El gráfico de la tarjeta de diferencias es de una base de repeats que no es la activa, y ahí no se calculan diferencias.";
    case "sin_filtros":
      return "La tarjeta de diferencias compara con el total, pero el tablero no declara filtros.";
    default:
      return "La tarjeta de diferencias ya no se puede calcular en su gráfico.";
  }
}

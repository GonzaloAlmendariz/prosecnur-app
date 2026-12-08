/**
 * Ficha técnica y casos del estudio en el paquete publicado (contrato E3, sección 16).
 *
 *   indice.ficha                  "ficha.json" si el paquete trae la ficha del estudio; null si no
 *   indice.resumen.casos          casos de la base predeterminada, sin filtro
 *   indice.resumen.casos_por_base con varias bases, `{base_datos, casos}` por base (códigos b1, b2)
 *   indice.resumen.casos_por_estado  los casos de cada estado del lector (sin filtro, cada categoría y cada par):
 *                                 `{estado, corte, casos, casos_por_base?}`; `casos` es de la base predeterminada y
 *                                 viaja `null` si no se publica. Un paquete anterior no lo trae.
 *   indice.resumen.campo          `{inicio, fin}` (AAAA-MM-DD): la ventana de campo que declara la Ficha del estudio.
 *                                 Sin ventana declarada la clave no viaja y la cabecera no dice nada del campo.
 *   ficha.json                    `{resultado: <resultado del bloque Ficha técnica>}`; su `.js` hermano la deja
 *                                 en `window.__TABLERO_DATOS["ficha.json"]`, como los demás datos
 *
 * Se lee de forma defensiva sobre el índice crudo: un paquete anterior no trae esos campos y sigue abriendo.
 *
 * Archivo puro: sin React, sin `src/api`, `src/lib` ni `src/components`.
 */

import { rangoDeFechas } from "../features/dashboard/tablero/bloques/filasDeLaFicha";
import { normalizarResultado } from "../features/dashboard/tablero/modelo/normalizar";
import type { Filtro, Resultado } from "../features/dashboard/tablero/modelo/tipos";

/** Lo que el paquete publica del estudio completo. */
export type EstudioDelPaquete = {
  /** Ruta de la ficha técnica en el paquete, o `null` si no la trae (paquete anterior o sin láminas que la pidan). */
  ficha: string | null;
  /** Casos de la base predeterminada sin filtro; `null` si no se publican o el paquete no los trae. */
  casos: number | null;
  /** Casos por código de base (`b1`, `b2`); vacío con una sola base o en un paquete anterior. */
  casosPorBase: Readonly<Record<string, number>>;
  /** Casos de cada estado del lector; ausente en un paquete anterior a `casos_por_estado`. */
  casosPorEstado?: readonly CasosDeUnEstado[];
  /** Ventana de campo declarada (`resumen.campo`); ausente si el paquete no la trae o no tiene ninguna fecha válida. */
  campo?: CampoDelEstudio;
};

/** Fechas AAAA-MM-DD de `indice.resumen.campo`; `null` en la que no viaja o no es una fecha. */
export type CampoDelEstudio = { inicio: string | null; fin: string | null };

/** Un registro de `indice.resumen.casos_por_estado`. `null` en una cifra que el paquete no publica. */
export type CasosDeUnEstado = {
  corte: readonly Filtro[];
  casos: number | null;
  /** Con varias bases, los casos de cada base por su código. */
  porBase: Readonly<Record<string, number | null>>;
};

/** Un paquete anterior a la sección 16: sin ficha propia ni casos en el índice. */
export const ESTUDIO_SIN_DATOS: EstudioDelPaquete = { ficha: null, casos: null, casosPorBase: {} };

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
// R puede escribir un escalar como lista de largo 1.
const escalar = (x: unknown): unknown => (Array.isArray(x) && x.length === 1 ? x[0] : x);
const texto = (x: unknown): string | null => {
  const v = escalar(x);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const casos = (x: unknown): number | null => {
  const v = escalar(x);
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
};

/** Ficha y casos del estudio según el índice crudo del paquete. Lo ausente o mal formado se lee como no publicado. */
export function estudioDelIndice(crudo: unknown): EstudioDelPaquete {
  if (!esObjeto(crudo)) return ESTUDIO_SIN_DATOS;
  const resumen = esObjeto(crudo.resumen) ? crudo.resumen : {};
  const porBase: Record<string, number> = {};
  for (const item of Array.isArray(resumen.casos_por_base) ? resumen.casos_por_base : []) {
    if (!esObjeto(item)) continue;
    const base = texto(item.base_datos);
    const n = casos(item.casos);
    if (base !== null && n !== null) porBase[base] = n;
  }
  const porEstado = casosPorEstadoDe(resumen.casos_por_estado);
  const campo = campoDe(resumen.campo);
  return {
    ficha: texto(crudo.ficha),
    casos: casos(resumen.casos),
    casosPorBase: porBase,
    ...(porEstado ? { casosPorEstado: porEstado } : {}),
    ...(campo ? { campo } : {}),
  };
}

const fechaIso = (x: unknown): string | null => {
  const v = texto(x);
  return v !== null && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

/** `resumen.campo` del índice crudo; `null` si no viaja o no trae ninguna fecha AAAA-MM-DD. */
function campoDe(crudo: unknown): CampoDelEstudio | null {
  if (!esObjeto(crudo)) return null;
  const inicio = fechaIso(crudo.inicio);
  const fin = fechaIso(crudo.fin);
  return rangoDeFechas(inicio, fin) ? { inicio, fin } : null;
}

/** "Campo: 3 al 21 de noviembre de 2026" para la cabecera del visor; `null` si el paquete no trae la ventana. */
export function textoDelCampo(estudio: EstudioDelPaquete | undefined): string | null {
  const rango = estudio?.campo ? rangoDeFechas(estudio.campo.inicio, estudio.campo.fin) : null;
  return rango ? `Campo: ${rango}` : null;
}

/** `casos_por_estado` del índice crudo; `null` si no está (paquete anterior). Un registro mal formado se descarta. */
function casosPorEstadoDe(crudo: unknown): CasosDeUnEstado[] | null {
  if (!Array.isArray(crudo)) return null;
  const out: CasosDeUnEstado[] = [];
  for (const item of crudo) {
    if (!esObjeto(item) || !Array.isArray(item.corte)) continue;
    const corte: Filtro[] = [];
    for (const par of item.corte) {
      const variable = esObjeto(par) ? texto(par.variable) : null;
      // Un código numérico (R puede escribirlo sin comillas) se lee como su texto.
      const crudoDelCodigo = esObjeto(par) ? escalar(par.codigo) : null;
      const codigo = typeof crudoDelCodigo === "number" && Number.isFinite(crudoDelCodigo) ? String(crudoDelCodigo) : texto(crudoDelCodigo);
      if (variable !== null && codigo !== null) corte.push({ variable, codigo });
    }
    if (corte.length !== item.corte.length) continue;
    const porBase: Record<string, number | null> = {};
    for (const b of Array.isArray(item.casos_por_base) ? item.casos_por_base : []) {
      const base = esObjeto(b) ? texto(b.base_datos) : null;
      if (base !== null && esObjeto(b)) porBase[base] = casos(b.casos);
    }
    out.push({ corte, casos: casos(item.casos), porBase });
  }
  return out;
}

const claveDelCorte = (corte: readonly Filtro[]) =>
  corte
    .map((f) => `${f.variable}=${f.codigo}`)
    .sort()
    .join("+");

/**
 * Casos con el filtro del lector según `casos_por_estado`: los del estado de ese corte en la base de la página.
 * `undefined` si el paquete no trae `casos_por_estado` (paquete anterior: queda el préstamo entre páginas) o no
 * tiene ese estado; `null` si el estado viaja sin cifra publicada.
 */
export function casosDelEstado(estudio: EstudioDelPaquete | undefined, filtro: readonly Filtro[], base: string, predeterminada: string): number | null | undefined {
  const lista = estudio?.casosPorEstado;
  if (!lista) return undefined;
  const buscada = claveDelCorte(filtro);
  const registro = lista.find((r) => claveDelCorte(r.corte) === buscada);
  if (!registro) return undefined;
  if (base in registro.porBase) return registro.porBase[base];
  return base === predeterminada ? registro.casos : undefined;
}

/**
 * Casos del estudio de una base, tal como los publica el índice: los de esa base con varias bases y, en la
 * predeterminada, `resumen.casos`. `null` si el paquete no los trae.
 */
export function casosDeLaBase(estudio: EstudioDelPaquete | undefined, base: string, predeterminada: string): number | null {
  const e = estudio ?? ESTUDIO_SIN_DATOS;
  return e.casosPorBase[base] ?? (base === predeterminada ? e.casos : null);
}

/** El resultado de la ficha técnica a partir del contenido de `ficha.json`. */
export function resultadoDeLaFicha(crudo: unknown): Resultado | null {
  if (!esObjeto(crudo)) throw new Error("La ficha técnica del paquete no tiene la forma esperada.");
  return normalizarResultado(crudo.resultado);
}

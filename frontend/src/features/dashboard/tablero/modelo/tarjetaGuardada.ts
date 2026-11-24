/**
 * La tarjeta de diferencias guardada en una escena (contrato E3, sección 21): qué se le pide al motor, qué se lee del
 * paquete publicado y cómo se nombran sus fichas. La comparten la app y el visor.
 *
 * - `pedidoDeLaEscena(escena)`: el cuerpo de la consulta de diferencias, con el filtro de la escena y el de su lado, el
 *   mismo que arma el motor al publicar (`.tablero_paquete_diferencias_entrada`).
 * - `normalizarTarjetaPublicada(x)`: la tarjeta de `diferencias~<escena>.json`. Tolera claves que falten y lo que no
 *   puede leer queda en `null`: nunca inventa una cifra. Sin un modo o un estado que conozca, `null`: de ellos depende
 *   cómo se dibuja.
 * - `fichasDeLaEscena` y `opcionDeLaEscena`: los grupos que se ven y el encabezado, con los nombres de quien monta.
 * - `sinCapaDePresentacion(escena)`: con la tarjeta se retiran la columna de texto y las anotaciones, como en vivo.
 *
 * Archivo puro: lo prueba `tarjetaGuardada.test.ts`.
 */

import { claveDeCorte } from "./corteDeBloque";
import { filtrosDelLado } from "./maquetas";
import { desenvolver, esNulo } from "./normalizar";
import {
  DIRECCIONES,
  ESTADOS_DE_CELDA,
  ESTADOS_DE_DIFERENCIAS,
  MARCAS,
  MODOS_DE_DIFERENCIAS,
  MOTIVOS_DE_GRUPO,
  MOTIVOS_DE_LA_TARJETA,
  MOTIVOS_DE_OMISION,
  PROTECCIONES,
  VEREDICTOS,
} from "./respuestaDeDiferencias";
import { POR_EL_TOTAL, type CuerpoDibujable, type FichasDeTarjeta, type GrupoDibujable, type OpcionDeTarjeta, type TarjetaDibujable, type TotalDibujable } from "./tarjetaDeDiferencias";
import type { DiferenciasDeEscena, Escena, Filtro } from "./tipos";

// --- El pedido --------------------------------------------------------------------------------------

/** Lo que se le pide al motor por la tarjeta de una escena. */
export type PedidoDeTarjeta = { variable: string; codigo: string; por: string; otra: string | null; corte: Filtro[]; bloque: string };

/** El pedido de la tarjeta guardada, o `null` si la escena no guarda una o su gráfico no está en el encuadre. */
export function pedidoDeLaEscena(e: Pick<Escena, "clase" | "encuadre" | "estado">): PedidoDeTarjeta | null {
  const d = e.estado.diferencias;
  if (e.clase !== null || d === null) return null;
  const entrada = e.encuadre.bloques.find((x) => x.bloque === d.bloque && x.lado === d.lado);
  if (!entrada) return null;
  return { variable: d.variable, codigo: d.codigo, por: d.por, otra: d.por === POR_EL_TOTAL ? null : d.otra, corte: filtrosDelLado(e.estado.filtro, entrada.filtro), bloque: d.bloque };
}

/** ¿Dos pedidos piden la misma comparación, con o sin el mismo filtro? */
export const mismaComparacion = (a: PedidoDeTarjeta, b: PedidoDeTarjeta): boolean =>
  a.bloque === b.bloque && a.variable === b.variable && a.codigo === b.codigo && a.por === b.por && a.otra === b.otra;

/** ¿Y con el mismo filtro, en cualquier orden? */
export const mismoFiltro = (a: PedidoDeTarjeta, b: PedidoDeTarjeta): boolean => {
  const clave = (f: readonly Filtro[]) => claveDeCorte([...f].sort((x, y) => x.variable.localeCompare(y.variable)));
  return clave(a.corte) === clave(b.corte);
};

// --- La escena con su tarjeta -----------------------------------------------------------------------

/** Con la tarjeta, la escena retira su capa de presentación: cifras, citas, imágenes, formas, anotaciones y apoyo. */
export function sinCapaDePresentacion(e: Escena): Escena {
  return e.elementos.length || e.apoyo ? { ...e, elementos: [], apoyo: "" } : e;
}

// --- Fichas y encabezado ----------------------------------------------------------------------------

/** Los nombres que pone quien monta: la app, de la fuente de preguntas; el visor, del índice del paquete. */
export type NombresDeLaTarjeta = {
  /** Nombre corto de una pregunta ("Distrito"). */
  pregunta: (variable: string) => string;
  /** Rótulo de una opción, o `null` si no se sabe. */
  opcion: (variable: string, codigo: string) => string | null;
  /** Los grupos que se ofrecen para comparar la pregunta `propia`. */
  grupos: (propia: string) => readonly string[];
  /** Las opciones de una pregunta; vacío si no se saben. */
  opciones: (variable: string) => readonly { codigo: string; etiqueta: string }[];
  /** Por qué no se puede comparar por `por`, o `null`. */
  causa?: (por: string) => string | null;
};

/** Las fichas de la tarjeta guardada. El grupo guardado se ve aunque ya no esté entre los que el tablero ofrece. */
export function fichasDeLaEscena(d: DiferenciasDeEscena, n: NombresDeLaTarjeta, tarjeta: TarjetaDibujable | null): FichasDeTarjeta {
  const ofrecidos = n.grupos(d.variable).filter((v) => v !== d.variable);
  const lista = d.por === POR_EL_TOTAL || ofrecidos.includes(d.por) ? ofrecidos : [...ofrecidos, d.por];
  const otras = n.opciones(d.variable).filter((o) => o.codigo !== d.codigo);
  const deLaOtra = d.otra === null || otras.some((o) => o.codigo === d.otra) ? [] : [{ codigo: d.otra, etiqueta: tarjeta?.etiqueta_otra ?? n.opcion(d.variable, d.otra) ?? d.otra }];
  return {
    grupos: lista.map((v) => ({ por: v, texto: n.pregunta(v), causa: n.causa?.(v) ?? null })),
    elegida: d.por,
    otras: [...otras.map((o) => ({ codigo: o.codigo, etiqueta: o.etiqueta })), ...deLaOtra],
    otra: d.otra,
  };
}

/** La opción comparada y su pregunta, para el encabezado. Sin su rótulo todavía, el del motor al llegar. */
export function opcionDeLaEscena(d: DiferenciasDeEscena, n: NombresDeLaTarjeta, tarjeta: TarjetaDibujable | null): OpcionDeTarjeta {
  return { etiqueta: n.opcion(d.variable, d.codigo) ?? tarjeta?.etiqueta ?? "", pregunta: n.pregunta(d.variable) };
}

// --- Lo que se lee del paquete ----------------------------------------------------------------------

type Objeto = Record<string, unknown>;
const esObjeto = (x: unknown): x is Objeto => typeof x === "object" && x !== null && !Array.isArray(x);

/** R puede dar una lista como `[]`, como `{}` (vacía con nombres), como un solo elemento o no darla. */
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : esObjeto(x) ? (Object.keys(x).length ? [x] : []) : esNulo(x) ? [] : [x]);

const texto = (x: unknown): string | null => {
  if (esNulo(x)) return null;
  const v = desenvolver(x);
  return typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : null;
};

const numero = (x: unknown): number | null => {
  const v = desenvolver(x);
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};

function uno<T extends string>(x: unknown, validos: readonly T[]): T | null {
  const v = texto(x);
  return validos.find((k) => k === v) ?? null;
}

function grupoPublicado(x: unknown, conOtra: boolean): GrupoDibujable {
  const g = esObjeto(x) ? x : {};
  return {
    codigo: texto(g.codigo),
    etiqueta: texto(g.etiqueta),
    base: numero(g.base),
    valor: numero(g.valor),
    estado_celda: uno(g.estado_celda, ESTADOS_DE_CELDA),
    ...(conOtra ? { valor_otra: numero(g.valor_otra) } : {}),
    resto: numero(g.resto),
    diferencia: numero(g.diferencia),
    veredicto: uno(g.veredicto, VEREDICTOS),
    direccion: uno(g.direccion, DIRECCIONES),
    marca: uno(g.marca, MARCAS),
    motivo: uno(g.motivo, MOTIVOS_DE_GRUPO),
    motivo_texto: texto(g.motivo_texto),
  };
}

function cuerpoPublicado(x: unknown, conOtra: boolean): CuerpoDibujable | null {
  const c = esObjeto(x) ? x : {};
  const estado = uno(c.estado, ESTADOS_DE_DIFERENCIAS);
  if (estado === null) return null;
  const t = esObjeto(c.total) ? c.total : {};
  const total: TotalDibujable = { valor: numero(t.valor), base: numero(t.base), estado: uno(t.estado, ESTADOS_DE_CELDA), ...(conOtra ? { valor_otra: numero(t.valor_otra) } : {}) };
  return {
    estado,
    variable: texto(c.variable),
    codigo: texto(c.codigo),
    etiqueta: texto(c.etiqueta),
    otra: texto(c.otra),
    etiqueta_otra: texto(c.etiqueta_otra),
    por: texto(c.por),
    etiqueta_por: texto(c.etiqueta_por),
    corte: lista(c.corte).flatMap((f): Filtro[] => {
      const variable = esObjeto(f) ? texto(f.variable) : null;
      const codigo = esObjeto(f) ? texto(f.codigo) : null;
      return variable === null || codigo === null ? [] : [{ variable, codigo }];
    }),
    total,
    grupos: lista(c.grupos).map((g) => grupoPublicado(g, conOtra)),
    partes: lista(c.partes).flatMap((p) => cuerpoPublicado(p, false) ?? []),
    omitidos: lista(c.omitidos).map((o) => ({ por: esObjeto(o) ? texto(o.por) : null, motivo: esObjeto(o) ? uno(o.motivo, MOTIVOS_DE_OMISION) : null, mensaje: (esObjeto(o) ? texto(o.mensaje) : null) ?? "" })),
    motivo: uno(c.motivo, MOTIVOS_DE_LA_TARJETA),
    avisos: lista(c.avisos).flatMap((a) => (esObjeto(a) ? [{ codigo: texto(a.codigo) ?? "", mensaje: texto(a.mensaje) ?? "" }] : [])),
    lineas: lista(c.lineas).flatMap((l) => texto(l) ?? []),
  };
}

/** La tarjeta de `diferencias~<escena>.json`, o `null` si no se puede leer. */
export function normalizarTarjetaPublicada(x: unknown): TarjetaDibujable | null {
  if (!esObjeto(x)) return null;
  const modo = uno(x.modo, MODOS_DE_DIFERENCIAS);
  const cuerpo = modo === null ? null : cuerpoPublicado(x, modo === "otra");
  if (modo === null || cuerpo === null) return null;
  const ponderado = desenvolver(x.ponderado);
  return { ...cuerpo, modo, ponderado: typeof ponderado === "boolean" ? ponderado : null, proteccion: uno(x.proteccion, PROTECCIONES) };
}

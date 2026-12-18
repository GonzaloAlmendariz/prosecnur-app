/**
 * Formato de un bloque (plan, fila 18 y etapa E3): decimales, orden, cuántas
 * opciones se muestran, etiquetas de valor, línea de referencia y color por
 * valor. Vive en `aspecto.formato`, salvo `orden` y `primeras`, que el
 * documento ya guardaba en `aspecto` (fixture `documento-v1-completo.json`).
 *
 * Todo es presentación de cifras ya publicadas: ordenar, recortar o pintar una
 * celda no calcula nada (plan, filas 15 y 18). Una línea de referencia es un
 * número que escribe el analista, no una cifra del estudio.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`. Lo
 * comparten la app y el visor.
 */

import type { Celda, ObjetoLibre, ValorJson } from "./tipos";

export const ORDENES = ["cuestionario", "mayor", "menor", "alfabetico"] as const;
export type OrdenDeFilas = (typeof ORDENES)[number];

export const ETIQUETAS = ["porcentaje", "ambos", "casos", "ninguna"] as const;
export type EtiquetaDeValor = (typeof ETIQUETAS)[number];

/** Tramos del color por valor. Los tonos los pone la hoja con tokens, no el documento. */
export const TONOS_CONDICIONALES = ["bajo", "medio", "alto"] as const;
export type TonoCondicional = (typeof TONOS_CONDICIONALES)[number];

/** Color por valor: bajo hasta un umbral, alto desde otro, medio entre ambos. Umbrales en la escala de la cifra (proporción de 0 a 1 o promedio). */
export type ReglaCondicional = { bajoHasta: number | null; altoDesde: number | null };

/** Línea de referencia: un valor que fija el analista (una meta, un estándar) y su nombre. */
export type Referencia = { valor: number; rotulo: string };

export type FormatoDeBloque = {
  decimales: number;
  orden: OrdenDeFilas;
  /** `null`: todas las opciones. */
  primeras: number | null;
  etiquetas: EtiquetaDeValor;
  referencia: Referencia | null;
  condicional: ReglaCondicional | null;
};

export const FORMATO_DE_PARTIDA: FormatoDeBloque = {
  decimales: 1,
  orden: "cuestionario",
  primeras: null,
  etiquetas: "porcentaje",
  referencia: null,
  condicional: null,
};

type Objeto = { [clave: string]: ValorJson };
const esObjeto = (x: ValorJson | undefined): x is Objeto => !!x && typeof x === "object" && !Array.isArray(x);
const numero = (x: ValorJson | undefined): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const deLista = <T extends string>(lista: readonly T[], x: ValorJson | undefined, partida: T): T =>
  typeof x === "string" && (lista as readonly string[]).includes(x) ? (x as T) : partida;

/** Opciones sustantivas hasta las que una pregunta nominal se lee como Sí o No y conserva el orden del formulario. */
export const OPCIONES_DE_SI_O_NO = 2;

/**
 * El orden de partida de las filas de una pregunta: la misma regla de Gráficos y Analítica
 * (`api/R/analitica_orden_tablas.R`, `.orden_por_frecuencia_idx`). Una pregunta nominal se lee de mayor a menor; una
 * escala, una lista ordinal y una de Sí o No (dos opciones sustantivas) conservan el orden del formulario. Las
 * residuales ("Otros", "No sabe") van al final en cualquier orden (`bloques/opcionesResiduales.ts`).
 *
 * Antes solo se ordenaban las nominales de más de 8 opciones (D12, "Lugar de nacimiento" con 27 departamentos); con la
 * regla común una pregunta de 4 medios de información tampoco sale en el orden en que se escribió el cuestionario.
 *
 * Sin saber cómo es la lista (un paquete anterior sin listas), en el del cuestionario: una escala de 0 a 10 nunca se
 * reordena por error.
 */
export function ordenDePartida(
  lista: { escala: boolean; ordinal?: boolean; opciones: readonly unknown[]; noSustantivas?: readonly unknown[] } | null | undefined,
): OrdenDeFilas {
  if (!lista || lista.escala !== false || lista.ordinal === true) return "cuestionario";
  const fuera = new Set(lista.noSustantivas ?? []);
  const sustantivas = lista.opciones.filter((o) => !fuera.has(o)).length;
  return sustantivas > OPCIONES_DE_SI_O_NO ? "mayor" : "cuestionario";
}

/**
 * Formato del bloque con los valores de partida donde el documento no dice nada o dice algo que no se conoce. `partida`
 * es el orden cuando el bloque no guarda uno (`ordenDePartida`).
 */
export function leerFormato(aspecto: ObjetoLibre, partida: OrdenDeFilas = "cuestionario"): FormatoDeBloque {
  const f = esObjeto(aspecto.formato) ? aspecto.formato : {};
  const dec = numero(f.decimales) ?? numero(aspecto.decimales);
  const primeras = numero(aspecto.primeras);
  const ref = esObjeto(f.referencia) ? f.referencia : null;
  const refValor = ref ? numero(ref.valor) : null;
  const cond = esObjeto(f.condicional) ? f.condicional : null;
  const bajo = cond ? numero(cond.bajo_hasta) : null;
  const alto = cond ? (numero(cond.alto_desde) ?? numero(cond.desde)) : null;
  return {
    decimales: dec === null ? FORMATO_DE_PARTIDA.decimales : Math.max(0, Math.min(3, Math.round(dec))),
    orden: deLista(ORDENES, aspecto.orden, partida),
    primeras: primeras === null ? null : Math.max(1, Math.min(50, Math.round(primeras))),
    etiquetas: deLista(ETIQUETAS, f.etiquetas ?? f.mostrar, "porcentaje"),
    referencia: refValor === null ? null : { valor: refValor, rotulo: typeof ref?.rotulo === "string" ? ref.rotulo.trim() : "" },
    condicional: bajo === null && alto === null ? null : { bajoHasta: bajo, altoDesde: alto },
  };
}

/**
 * El aspecto con el formato cambiado. Lo que vuelve al valor de partida se
 * quita, para no guardar ruido; `decimales` sueltos de E2 se pasan a `formato`.
 * `partida` es el orden de partida del bloque (`ordenDePartida`): elegir el del
 * cuestionario en una pregunta que de partida va de mayor a menor se guarda.
 */
export function conFormato(aspecto: ObjetoLibre, parche: Partial<FormatoDeBloque>, partida: OrdenDeFilas = "cuestionario"): ObjetoLibre {
  const actual = { ...leerFormato(aspecto, partida), ...parche };
  const siguiente: ObjetoLibre = { ...aspecto };
  delete siguiente.decimales;
  const previo = esObjeto(aspecto.formato) ? { ...aspecto.formato } : {};
  delete previo.mostrar;
  delete previo.desde;
  const formato: Objeto = { ...previo };
  const poner = (clave: string, valor: ValorJson, partida: ValorJson) => {
    if (valor === partida) delete formato[clave];
    else formato[clave] = valor;
  };
  poner("decimales", actual.decimales, FORMATO_DE_PARTIDA.decimales);
  poner("etiquetas", actual.etiquetas, FORMATO_DE_PARTIDA.etiquetas);
  if (actual.referencia) formato.referencia = { valor: actual.referencia.valor, rotulo: actual.referencia.rotulo };
  else delete formato.referencia;
  if (actual.condicional) {
    const c: Objeto = {};
    if (actual.condicional.bajoHasta !== null) c.bajo_hasta = actual.condicional.bajoHasta;
    if (actual.condicional.altoDesde !== null) c.alto_desde = actual.condicional.altoDesde;
    formato.condicional = c;
  } else delete formato.condicional;
  if (Object.keys(formato).length) siguiente.formato = formato;
  else delete siguiente.formato;
  if (actual.orden === partida) delete siguiente.orden;
  else siguiente.orden = actual.orden;
  if (actual.primeras === null) delete siguiente.primeras;
  else siguiente.primeras = actual.primeras;
  return siguiente;
}

/** Valor con que se ordena una celda: su cifra publicada o, en conteos, sus casos. Sin cifra, al final. */
const valorDeOrden = (c: Celda, conteos: boolean) => (conteos ? c.n : c.estado === "publicable" ? c.valor : null);

/**
 * Celdas en el orden pedido. Estable: a igual valor, el del cuestionario. Las
 * que no tienen cifra quedan al final, en su orden.
 */
export function ordenarCeldas(celdas: readonly Celda[], orden: OrdenDeFilas, conteos = false): Celda[] {
  const conIndice = celdas.map((c, i) => ({ c, i }));
  if (orden === "cuestionario") return [...celdas];
  if (orden === "alfabetico") {
    return conIndice.sort((a, b) => a.c.etiqueta.localeCompare(b.c.etiqueta, "es") || a.i - b.i).map((x) => x.c);
  }
  const signo = orden === "mayor" ? -1 : 1;
  return conIndice
    .sort((a, b) => {
      const va = valorDeOrden(a.c, conteos);
      const vb = valorDeOrden(b.c, conteos);
      if (va === null && vb === null) return a.i - b.i;
      if (va === null) return 1;
      if (vb === null) return -1;
      return signo * (va - vb) || a.i - b.i;
    })
    .map((x) => x.c);
}

/** Tramo del color por valor de una cifra publicada, o `null` sin regla o sin cifra. */
export function tonoCondicional(valor: number | null, regla: ReglaCondicional | null): TonoCondicional | null {
  if (!regla || valor === null || !Number.isFinite(valor)) return null;
  if (regla.bajoHasta !== null && valor <= regla.bajoHasta) return "bajo";
  if (regla.altoDesde !== null && valor >= regla.altoDesde) return "alto";
  return "medio";
}

/** ¿Una regla deja algún valor en dos tramos? Bajo tiene que quedar por debajo de alto. */
export function reglaValida(regla: ReglaCondicional): boolean {
  return regla.bajoHasta === null || regla.altoDesde === null || regla.bajoHasta < regla.altoDesde;
}

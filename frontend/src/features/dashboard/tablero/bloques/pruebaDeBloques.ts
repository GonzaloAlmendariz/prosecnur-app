/**
 * Piezas de prueba de los bloques: un bloque, su contexto y resultados con la
 * forma exacta que escribe R (pasan por `normalizarResultado`). Las cifras son
 * las de los paquetes reales de `acnur_acg` y `acrconta` armados con
 * `.tablero_paquete_armar` (E1, carril B).
 *
 * Solo lo importan los tests (`*.test.tsx`).
 */

import { CATALOGO } from "../modelo/catalogo";
import type { ContextoDeBloque, FiltroActivo } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Consulta, Filtro, Medida, ObjetoLibre, Resultado, TipoBloque } from "../modelo/tipos";
import { esMedidaNumerica } from "../modelo/medidaNumerica";

export function bloqueDePrueba(
  tipo: TipoBloque,
  consulta: Partial<Consulta> = {},
  aspecto: ObjetoLibre = {},
  id = "b1",
): Bloque {
  return {
    id,
    tipo,
    // El tamaño de partida del tipo: un bloque de prueba no nace por debajo de su mínimo (`modelo/capacidadDeTipos.ts`).
    posicion: { col: 0, fila: 0, ancho: CATALOGO[tipo].ancho, alto: CATALOGO[tipo].alto },
    consulta: { medida: "frecuencia", variables: ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...consulta },
    aspecto,
    interaccion: {},
    animacion: {},
  };
}

export function contextoDePrueba(filtro: FiltroActivo = [], rotulos: Record<string, string> = {}): ContextoDeBloque {
  return {
    rotulos,
    paletas: {},
    tema: {},
    minimo: { suprimir: 5, insuficiente: 30 },
    filtro,
    modo: "lector",
    movimientoReducido: true,
    filtroDePagina: null,
    territorio: null,
  };
}

type CeldaCruda = [codigo: string, etiqueta: string, valor: number | null, n: number | null, estado: string, denominador?: number | null];

/** Resultado tal como lo escribe R, normalizado. */
export function resultadoDePrueba(medida: Medida, base: number | null, celdas: CeldaCruda[], corte: Filtro[] = []): Resultado {
  const r = normalizarResultado({
    medida,
    variables: ["P1"],
    cruce: null,
    corte,
    ponderado: false,
    escala: medida === "conteo" ? "conteo" : esMedidaNumerica(medida) ? "media" : "proporcion",
    orden_filas: "cuestionario",
    proporciones_suman_uno: medida === "frecuencia" ? true : medida === "multiple" ? false : null,
    base,
    avisos: [],
    celdas: celdas.map(([codigo, etiqueta, valor, n, estado, denominador]) => ({
      codigo,
      etiqueta,
      segmento_codigo: null,
      segmento_etiqueta: null,
      valor,
      n,
      denominador: denominador === undefined ? base : denominador,
      estado,
    })),
  });
  if (!r) throw new Error("resultado de prueba vacío");
  return r;
}

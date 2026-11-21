/**
 * Pedido de resultados que no rompe la página por el tope de dos preguntas (ADR 0151
 * §7; contrato E3, D9). Si R rechaza el pedido entero con `E_TABLERO_CORTE` (un bloque
 * suma más de dos preguntas entre sus filtros fijos, el filtro del lector y el
 * segmento), se pide bloque por bloque; el que sigue fallando se pide sin el segundo
 * filtro del lector, y su resultado lleva un aviso que lo dice junto al bloque.
 *
 * Sin React: lo prueba `resolverConTope.test.ts` con un resolver de mentira.
 */

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import type { Aviso, Filtro, RespuestaResolver, Resultado } from "../modelo/tipos";

export const AVISO_SIN_SEGUNDO_FILTRO = "sin_segundo_filtro";

export type ResultadoConTope = {
  /** Resultados por id de bloque o de consulta suelta. */
  resultados: Record<string, Resultado | null>;
  /** Causa por id de lo que no se pudo calcular ni sin el segundo filtro. */
  errores: Record<string, string>;
};

const codigoDe = (error: unknown): string | null =>
  typeof error === "object" && error !== null && typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : null;

const mensajeDe = (error: unknown): string =>
  error instanceof Error && error.message.trim() ? error.message : "No se pudieron calcular las cifras de este bloque.";

/** Aviso que lleva un resultado pedido sin el segundo filtro del lector. */
export function avisoSinSegundoFiltro(quitado: Filtro, rotulo: string): Aviso {
  return {
    codigo: AVISO_SIN_SEGUNDO_FILTRO,
    mensaje: `Esta cifra no aplica el filtro de ${rotulo}: con él sumaría más de dos preguntas entre filtros y cruce.`,
    etiquetas: [rotulo],
    codigos: [quitado.codigo],
    casos: null,
  };
}

function deRespuesta(r: RespuestaResolver): Record<string, Resultado | null> {
  return { ...r.resultados, ...r.consultas };
}

function idsDe(p: PedidoResolver): string[] {
  return [...(p.bloques ?? []), ...Object.keys(p.consultas ?? {})];
}

function soloEste(p: PedidoResolver, id: string, corte: readonly Filtro[] | undefined): PedidoResolver {
  const esConsulta = p.consultas && id in p.consultas;
  return {
    ...(esConsulta ? { consultas: { [id]: p.consultas![id] } } : { bloques: [id] }),
    ...(corte && corte.length ? { corte } : {}),
  };
}

export async function resolverConTope(
  resolver: (p: PedidoResolver) => Promise<RespuestaResolver>,
  pedido: PedidoResolver,
  rotulo: (variable: string) => string = (v) => v,
): Promise<ResultadoConTope> {
  try {
    return { resultados: deRespuesta(await resolver(pedido)), errores: {} };
  } catch (error) {
    if (codigoDe(error) !== "E_TABLERO_CORTE") {
      const mensaje = mensajeDe(error);
      return { resultados: {}, errores: Object.fromEntries(idsDe(pedido).map((id) => [id, mensaje])) };
    }
  }
  const salida: ResultadoConTope = { resultados: {}, errores: {} };
  for (const id of idsDe(pedido)) {
    try {
      Object.assign(salida.resultados, deRespuesta(await resolver(soloEste(pedido, id, pedido.corte))));
      continue;
    } catch (error) {
      const corte = pedido.corte ?? [];
      if (codigoDe(error) !== "E_TABLERO_CORTE" || corte.length < 2) {
        salida.errores[id] = mensajeDe(error);
        continue;
      }
    }
    const corte = pedido.corte ?? [];
    const quitado = corte[corte.length - 1];
    try {
      const r = deRespuesta(await resolver(soloEste(pedido, id, corte.slice(0, -1))));
      for (const [clave, resultado] of Object.entries(r)) {
        salida.resultados[clave] = resultado
          ? { ...resultado, avisos: [...resultado.avisos, avisoSinSegundoFiltro(quitado, rotulo(quitado.variable))] }
          : resultado;
      }
    } catch (error) {
      salida.errores[id] = mensajeDe(error);
    }
  }
  return salida;
}

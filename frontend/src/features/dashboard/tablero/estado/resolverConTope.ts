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
import type { Aviso, ErrorDeBloque, Filtro, RespuestaResolver, Resultado } from "../modelo/tipos";

export const AVISO_SIN_SEGUNDO_FILTRO = "sin_segundo_filtro";

export type ResultadoConTope = {
  /** Resultados por id de bloque o de consulta suelta. */
  resultados: Record<string, Resultado | null>;
  /**
   * Error del motor por id de lo que no se pudo calcular ni sin el segundo filtro. Va crudo: quien lo
   * muestra lo traduce a una causa en llano (`causaDeError.ts`).
   */
  errores: Record<string, unknown>;
};

const codigoDe = (error: unknown): string | null =>
  typeof error === "object" && error !== null && typeof (error as { code?: unknown }).code === "string" ? (error as { code: string }).code : null;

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
  const todos: Record<string, Resultado | null> = { ...r.resultados, ...r.consultas };
  // Un bloque que falló (`errores_por_bloque`) llega con resultado nulo: su causa va aparte.
  for (const id of Object.keys(r.errores ?? {})) delete todos[id];
  return todos;
}

/**
 * La causa de un bloque que el motor no pudo calcular (`errores` de la respuesta), con la forma de un error de
 * la API: `code`, `message` y, si es de bases, `motivo` y `detalles`.
 */
export function errorDeBloque(e: ErrorDeBloque): Error & { code: string; motivo: string | null; detalles: Record<string, unknown> } {
  const motivo = typeof e.details.motivo === "string" ? e.details.motivo : null;
  return Object.assign(new Error(e.mensaje || e.codigo), { code: e.codigo, motivo, detalles: e.details });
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
  // `errores_por_bloque` (contrato E3, 15.4): un bloque cuya base ya no existe, o cuyo cruce no se calcula en su
  // base, no rompe a los demás. Un motor anterior ignora la clave y falla el pedido entero, como antes.
  const conErrores: PedidoResolver = { ...pedido, errores_por_bloque: true };
  let pendientes = idsDe(pedido);
  const salida: ResultadoConTope = { resultados: {}, errores: {} };
  try {
    const r = await resolver(conErrores);
    Object.assign(salida.resultados, deRespuesta(r));
    const fallidos = r.errores ?? {};
    // El tope de dos preguntas se reintenta sin el segundo filtro; los demás errores quedan con su causa.
    pendientes = Object.keys(fallidos).filter((id) => fallidos[id].codigo === "E_TABLERO_CORTE");
    for (const [id, e] of Object.entries(fallidos)) if (!pendientes.includes(id)) salida.errores[id] = errorDeBloque(e);
    if (!pendientes.length) return salida;
  } catch (error) {
    if (codigoDe(error) !== "E_TABLERO_CORTE") {
      return { resultados: {}, errores: Object.fromEntries(idsDe(pedido).map((id) => [id, error])) };
    }
  }
  for (const id of pendientes) {
    try {
      const r = await resolver(soloEste(pedido, id, pedido.corte));
      const propio = r.errores?.[id];
      if (propio) throw errorDeBloque(propio);
      Object.assign(salida.resultados, deRespuesta(r));
      continue;
    } catch (error) {
      const corte = pedido.corte ?? [];
      if (codigoDe(error) !== "E_TABLERO_CORTE" || corte.length < 2) {
        salida.errores[id] = error;
        continue;
      }
    }
    const corte = pedido.corte ?? [];
    const quitado = corte[corte.length - 1];
    try {
      const respuesta = await resolver(soloEste(pedido, id, corte.slice(0, -1)));
      const propio = respuesta.errores?.[id];
      if (propio) throw errorDeBloque(propio);
      const r = deRespuesta(respuesta);
      for (const [clave, resultado] of Object.entries(r)) {
        salida.resultados[clave] = resultado
          ? { ...resultado, avisos: [...resultado.avisos, avisoSinSegundoFiltro(quitado, rotulo(quitado.variable))] }
          : resultado;
      }
    } catch (error) {
      salida.errores[id] = error;
    }
  }
  return salida;
}

/**
 * "Guardar como escena" de un paso (diseño del gráfico en foco, sección 2, "Qué se guarda"): lo que se ve, como la acepta el
 * documento, después de su escena del guion. La opción resaltada en vivo pasa a ser la de la escena, y la tarjeta abierta se
 * guarda con su grupo y su otra respuesta. La raya del total no se guarda, salvo en un gráfico traído (su consulta es propia).
 *
 * Archivo puro: lo prueba `guardarPaso.test.ts`.
 */

import { causaDeNoGuardar, hayVivo, PREFIJO_TRAIDO, type ContextoEnVivo, type EstadoEnVivo } from "../modelo/consultasEnVivo";
import { guardarLoEnVivo, type GuardadoEnVivo } from "../modelo/escenaDeLoEnVivo";
import type { ComparacionDeTarjeta, Paso } from "../modelo/exploracion";
import { POR_EL_TOTAL } from "../modelo/tarjetaDeDiferencias";
import type { DiferenciasDeEscena, Escena, Tablero } from "../modelo/tipos";
import { causaDeLaAgrupacion } from "../vista/opcion/modeloDelMenu";
import { escenaDelPaso, escenaParaGuardar, type EscenaDelPaso } from "./escenaDelPaso";

/** La tarjeta abierta en vivo tal como se guarda en la escena (contrato E3, 21.1), o `null` sin una abierta. */
export function diferenciasDeLoEnVivo(vivo: Pick<EstadoEnVivo, "tarjeta">, comparacion: ComparacionDeTarjeta | null): DiferenciasDeEscena | null {
  const t = vivo.tarjeta;
  if (!t || !comparacion) return null;
  return { bloque: t.bloque, lado: t.lado, variable: t.variable, codigo: t.codigo, por: comparacion.por, otra: comparacion.por === POR_EL_TOTAL ? null : comparacion.otra };
}

/** Por qué lo que se ve en un paso no se guarda, o `null`. */
export const causaDeNoGuardarElPaso = (ctx: ContextoEnVivo, vista: EscenaDelPaso): string | null =>
  causaDeNoGuardar(vista.escena, vista.paso.condiciones) ?? causaDeLaAgrupacion(ctx, vista.paso.condiciones, vista.paso.comparacion);

export const SIN_NADA_QUE_GUARDAR = "No hay nada respondido en vivo que guardar.";

export type PasoGuardado = GuardadoEnVivo & { sinTotal?: boolean };

export type PedidoDeGuardar = {
  ctx: ContextoEnVivo;
  documento: Tablero;
  /** La escena del guion del paso. */
  escena: Escena;
  paso: Paso;
  declarar?: boolean;
  /** Después de qué escena entra; la del guion, si no se dice. */
  despuesDe?: string;
};

export function guardarPaso({ ctx, documento, escena, paso, declarar = false, despuesDe = escena.id }: PedidoDeGuardar): PasoGuardado {
  if (!hayVivo(paso.condiciones) && paso.disposicion.tipo === "escena") return { tipo: "no_se_puede", causa: SIN_NADA_QUE_GUARDAR };
  const vista = escenaDelPaso(ctx, escena, paso, 1);
  const causa = causaDeNoGuardarElPaso(ctx, vista);
  if (causa) return { tipo: "no_se_puede", causa };
  const { condiciones: c, comparacion } = vista.paso;
  const diferencias = diferenciasDeLoEnVivo(c, comparacion);
  // En foco solo se guarda la resaltada del gráfico a la vista: la de otro no se veía.
  const resaltada = c.resaltada && vista.escena.encuadre.bloques.some((x) => x.bloque === c.resaltada?.bloque) ? c.resaltada.codigo : null;
  const estado = { ...vista.escena.estado, ...(resaltada !== null ? { resaltada } : {}), ...(diferencias ? { diferencias } : {}) };
  const r = guardarLoEnVivo(documento, ctx.recorrido.id, despuesDe, { recorrido: vista.recorrido, escena: escenaParaGuardar(ctx, { recorrido: vista.recorrido, escena: { ...vista.escena, estado } }) }, { declarar, preguntas: ctx.preguntas });
  const sinTotal = c.conTotal === true && vista.totales.some((t) => t.causa === null && !t.siempre && !t.bloque.startsWith(PREFIJO_TRAIDO));
  return { ...r, sinTotal };
}

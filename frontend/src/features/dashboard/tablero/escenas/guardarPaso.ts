/**
 * "Guardar como escena" de un paso (diseño del gráfico en foco, sección 2, "Qué se guarda"): lo que se ve, como la acepta el
 * documento, después de su escena del guion. La opción resaltada en vivo pasa a ser la de la escena, y la tarjeta abierta se
 * guarda con su grupo y su otra respuesta. La raya del total no se guarda, salvo en un gráfico traído (su consulta es propia).
 * La forma y los grupos elegidos en "Ver como" se guardan en cada entrada comparada (`comparar_forma`, `comparar_grupos`;
 * contrato comparar-guardar-publicar, 2.5): la automática y los de partida, sin clave.
 *
 * Archivo puro: lo prueba `guardarPaso.test.ts`.
 */

import { causaDeNoGuardar, hayVivo, PREFIJO_TRAIDO, type ContextoEnVivo, type EstadoEnVivo } from "../modelo/consultasEnVivo";
import { guardarLoEnVivo, type GuardadoEnVivo } from "../modelo/escenaDeLoEnVivo";
import type { ComparacionDeTarjeta, Paso } from "../modelo/exploracion";
import { POR_EL_TOTAL } from "../modelo/tarjetaDeDiferencias";
import type { DiferenciasDeEscena, EntradaDeEncuadre, Escena, Tablero } from "../modelo/tipos";
import { eleccionDeLaEntrada, entradaConEleccion, type EleccionDeForma } from "../vista/fichas/modeloDeForma";
import { causaDeLaAgrupacion } from "../vista/opcion/modeloDelMenu";
import { claveDeEntrada } from "./entradas";
import { escenaDelPaso, escenaParaGuardar, type EscenaDelPaso } from "./escenaDelPaso";

/** La tarjeta abierta en vivo tal como se guarda en la escena (contrato E3, 21.1), o `null` sin una abierta. */
export function diferenciasDeLoEnVivo(vivo: Pick<EstadoEnVivo, "tarjeta">, comparacion: ComparacionDeTarjeta | null): DiferenciasDeEscena | null {
  const t = vivo.tarjeta;
  if (!t || !comparacion) return null;
  return { bloque: t.bloque, lado: t.lado, variable: t.variable, codigo: t.codigo, por: comparacion.por, otra: comparacion.por === POR_EL_TOTAL ? null : comparacion.otra };
}

/** Por qué lo que se ve en un paso no se guarda, o `null`. */
export const causaDeNoGuardarElPaso = (ctx: ContextoEnVivo, vista: EscenaDelPaso): string | null =>
  (vista.paso.disposicion.tipo === "gemelo" ? CAUSA_GEMELO_NO_SE_GUARDA : null) ?? causaDeNoGuardar(vista.escena, vista.paso.condiciones) ?? causaDeLaAgrupacion(ctx, vista.paso.condiciones, vista.paso.comparacion);

/** Una escena guardada compara todos sus gráficos o ninguno: el mismo gráfico con y sin comparar no se guarda. */
export const CAUSA_GEMELO_NO_SE_GUARDA = "El mismo gráfico con y sin comparar no se guarda como escena.";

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
  /** "Ver como" en vivo: la forma y los grupos elegidos por la clave de cada entrada. Se superponen a los guardados. */
  elecciones?: Readonly<Record<string, EleccionDeForma>>;
};

/**
 * Las entradas como se guardan: con la elección en vivo de cada una o, sin ella, la que ya guardaba (si la escena sigue
 * comparando por la misma pregunta). Con otra pregunta, lo guardado se suelta: sus códigos eran de la anterior.
 */
export function entradasConLasElecciones(bloques: readonly EntradaDeEncuadre[], comparar: string | null, delGuion: string | null, elecciones: Readonly<Record<string, EleccionDeForma>> = {}): EntradaDeEncuadre[] {
  return bloques.map((x) => {
    const viva = elecciones[claveDeEntrada(x)];
    const guardada = comparar !== null && comparar === delGuion ? eleccionDeLaEntrada(x, comparar) : null;
    return entradaConEleccion(x, viva ?? guardada, comparar);
  });
}

/** La escena con la elección de "Ver como" escrita en la entrada de esa clave (Armar escribe sobre lo guardado). */
export function escenaConEleccion(e: Escena, clave: string, eleccion: EleccionDeForma | null): Escena {
  const bloques = e.encuadre.bloques.map((x) => (claveDeEntrada(x) === clave ? entradaConEleccion(x, eleccion, e.estado.comparar) : x));
  return { ...e, encuadre: { ...e.encuadre, bloques } };
}

/** Lo guardado en cada entrada, por su clave: lo que "Ver como" muestra marcado en Armar. */
export function eleccionesDeLaEscena(e: Escena): Record<string, EleccionDeForma> {
  const out: Record<string, EleccionDeForma> = {};
  for (const x of e.encuadre.bloques) {
    const g = eleccionDeLaEntrada(x, e.estado.comparar);
    if (g) out[claveDeEntrada(x)] = g;
  }
  return out;
}

export function guardarPaso({ ctx, documento, escena, paso, declarar = false, despuesDe = escena.id, elecciones }: PedidoDeGuardar): PasoGuardado {
  if (!hayVivo(paso.condiciones) && paso.disposicion.tipo === "escena") return { tipo: "no_se_puede", causa: SIN_NADA_QUE_GUARDAR };
  // El orden puesto en vivo no se guarda, como la raya del total: la escena guardada usa el orden de cada gráfico.
  const vista = escenaDelPaso(ctx, escena, paso.condiciones.orden ? { ...paso, condiciones: { ...paso.condiciones, orden: false } } : paso, 1);
  const causa = causaDeNoGuardarElPaso(ctx, vista);
  if (causa) return { tipo: "no_se_puede", causa };
  const { condiciones: c, comparacion } = vista.paso;
  const diferencias = diferenciasDeLoEnVivo(c, comparacion);
  // En foco solo se guarda la resaltada del gráfico a la vista: la de otro no se veía.
  const resaltada = c.resaltada && vista.escena.encuadre.bloques.some((x) => x.bloque === c.resaltada?.bloque) ? c.resaltada.codigo : null;
  const estado = { ...vista.escena.estado, ...(resaltada !== null ? { resaltada } : {}), ...(diferencias ? { diferencias } : {}) };
  const bloques = entradasConLasElecciones(vista.escena.encuadre.bloques, estado.comparar, escena.estado.comparar, elecciones);
  const conEleccion: Escena = { ...vista.escena, estado, encuadre: { ...vista.escena.encuadre, bloques } };
  const r = guardarLoEnVivo(documento, ctx.recorrido.id, despuesDe, { recorrido: vista.recorrido, escena: escenaParaGuardar(ctx, { recorrido: vista.recorrido, escena: conEleccion }) }, { declarar, preguntas: ctx.preguntas });
  const sinTotal = c.conTotal === true && vista.totales.some((t) => t.causa === null && !t.siempre && !t.bloque.startsWith(PREFIJO_TRAIDO));
  return { ...r, sinTotal };
}

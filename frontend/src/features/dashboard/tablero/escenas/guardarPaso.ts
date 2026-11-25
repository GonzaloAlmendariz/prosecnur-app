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

/**
 * Lo que se ve y una escena no guarda, porque es presentación de cifras ya publicadas: la marca del total (salvo en un
 * gráfico traído, que la lleva en su consulta), el orden de mayor a menor y el reparto entre gráfico y tabla.
 */
export type SinGuardar = { total: boolean; orden: boolean; reparto: boolean };

/** `vista`: la escena del paso como se ve (con su orden). */
export function loQueNoSeGuarda(vista: EscenaDelPaso): SinGuardar {
  const c = vista.paso.condiciones;
  return {
    total: c.conTotal === true && vista.totales.some((t) => t.causa === null && !t.siempre && !t.bloque.startsWith(PREFIJO_TRAIDO)),
    orden: c.orden === true && vista.ordenados.length > 0,
    reparto: !!c.reparto && vista.escena.estado.comparar !== null,
  };
}

const NOMBRE_DE_LO_QUE_NO_SE_GUARDA: Readonly<Record<keyof SinGuardar, string>> = { total: "la marca del total", orden: "el orden de mayor a menor", reparto: "el reparto entre gráfico y tabla" };

/** "la marca del total no se guarda", "el orden de mayor a menor y el reparto entre gráfico y tabla no se guardan"; `null` sin nada. */
function fraseDeLoQueNoSeGuarda(sin: SinGuardar): string | null {
  const l = (["total", "orden", "reparto"] as const).filter((k) => sin[k]).map((k) => NOMBRE_DE_LO_QUE_NO_SE_GUARDA[k]);
  if (!l.length) return null;
  if (l.length === 1) return `${l[0]} no se guarda`;
  return `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]} no se guardan`;
}

const conMayuscula = (t: string) => t.charAt(0).toLocaleUpperCase("es") + t.slice(1);

/** Lo que se añade al aviso de una escena guardada: " El orden de mayor a menor no se guarda."; vacío sin nada que decir. */
export function notaDeLoQueNoSeGuarda(sin: SinGuardar): string {
  const f = fraseDeLoQueNoSeGuarda(sin);
  return f ? ` ${conMayuscula(f)}.` : "";
}

/**
 * Con la escena completa a la vista y solo el orden o el reparto puestos en vivo, guardar repetiría la escena del guion sin
 * ninguno de los dos: no hay nada que guardar, y se dice cuál no se guarda (revisión de contratos, K9). Con un gráfico en
 * foco o dos a la vista se guarda ese encuadre, y el aviso dice lo que no entró.
 */
export function causaDeSoloPresentacion(paso: Paso, sin: SinGuardar): string | null {
  const c = paso.condiciones;
  if (paso.disposicion.tipo !== "escena" || (!c.orden && !c.reparto)) return null;
  if (hayVivo({ ...c, orden: false, reparto: null, conTotal: false })) return null;
  const f = fraseDeLoQueNoSeGuarda({ ...sin, total: false });
  return f ? `No hay nada que guardar: ${f} en una escena.` : SIN_NADA_QUE_GUARDAR;
}

/** Por qué lo que se ve en un paso no se guarda, o `null`. `vista`: la escena del paso como se ve. */
export const causaDeNoGuardarElPaso = (ctx: ContextoEnVivo, vista: EscenaDelPaso): string | null =>
  causaDeSoloPresentacion(vista.paso, loQueNoSeGuarda(vista)) ??
  (vista.paso.disposicion.tipo === "gemelo" ? CAUSA_GEMELO_NO_SE_GUARDA : null) ??
  causaDeNoGuardar(vista.escena, vista.paso.condiciones) ??
  causaDeLaAgrupacion(ctx, vista.paso.condiciones, vista.paso.comparacion);

/** Una escena guardada compara todos sus gráficos o ninguno: el mismo gráfico con y sin comparar no se guarda. */
export const CAUSA_GEMELO_NO_SE_GUARDA = "El mismo gráfico con y sin comparar no se guarda como escena.";

export const SIN_NADA_QUE_GUARDAR = "No hay nada respondido en vivo que guardar.";

/** `sin`: lo que se veía y no entró en la escena guardada (para decirlo en el aviso). */
export type PasoGuardado = GuardadoEnVivo & { sinTotal?: boolean; sin?: SinGuardar };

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
  // El orden puesto en vivo no se guarda, como la raya del total y el reparto: la escena guardada usa el orden de cada
  // gráfico. Lo que se ve (con su orden) dice qué no entra; lo que se guarda sale de la escena sin él.
  const sinOrden = paso.condiciones.orden ? { ...paso, condiciones: { ...paso.condiciones, orden: false } } : paso;
  const vista = escenaDelPaso(ctx, escena, sinOrden, 1);
  const comoSeVe = sinOrden === paso ? vista : escenaDelPaso(ctx, escena, paso, 1);
  const sin = loQueNoSeGuarda(comoSeVe);
  const causa = causaDeNoGuardarElPaso(ctx, comoSeVe);
  if (causa) return { tipo: "no_se_puede", causa };
  const { condiciones: c, comparacion } = vista.paso;
  const diferencias = diferenciasDeLoEnVivo(c, comparacion);
  // En foco solo se guarda la resaltada del gráfico a la vista: la de otro no se veía.
  const resaltada = c.resaltada && vista.escena.encuadre.bloques.some((x) => x.bloque === c.resaltada?.bloque) ? c.resaltada.codigo : null;
  const estado = { ...vista.escena.estado, ...(resaltada !== null ? { resaltada } : {}), ...(diferencias ? { diferencias } : {}) };
  const bloques = entradasConLasElecciones(vista.escena.encuadre.bloques, estado.comparar, escena.estado.comparar, elecciones);
  const conEleccion: Escena = { ...vista.escena, estado, encuadre: { ...vista.escena.encuadre, bloques } };
  const r = guardarLoEnVivo(documento, ctx.recorrido.id, despuesDe, { recorrido: vista.recorrido, escena: escenaParaGuardar(ctx, { recorrido: vista.recorrido, escena: conEleccion }) }, { declarar, preguntas: ctx.preguntas });
  return { ...r, sinTotal: sin.total, sin };
}

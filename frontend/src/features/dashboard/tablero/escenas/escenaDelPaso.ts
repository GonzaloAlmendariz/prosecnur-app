/**
 * La escena que se dibuja en un paso del hilo (`exploracion.ts`): la escena viva de siempre (`escenaEnVivo`) y, con un
 * gráfico en foco o dos a la vista, solo con ellos. Así cada disposición pide las cifras de lo que se ve y nada más: los
 * gráficos de la repisa no piden ninguna. Un gráfico conserva su clave (lado e id del bloque), de modo que vuela desde donde
 * estaba, y en una comparación conserva el filtro de su lado.
 *
 * Con la tarjeta de diferencias queda a la vista solo su gráfico; el otro de la pareja espera en la repisa. "Frente al total"
 * cambia el tablero con que se piden las cifras (`frenteAlTotal.ts`), nunca el documento.
 *
 * `escenaParaGuardar` es la misma escena como la acepta el documento: fuera de una comparación una entrada no lleva lado ni
 * filtro propio, así que su filtro pasa a ser el de la escena; con un solo gráfico, el filtro sobre su propia pregunta no
 * parte nada y se guarda como lo que se ve, su opción resaltada. Dos a la vista se guardan lado a lado; una relación, con su
 * fuente como principal: la línea se deduce (`lineaDeRelacion.ts`).
 *
 * Archivo puro: lo prueba `escenaDelPaso.test.ts`.
 */

import { claveDeEntrada, ordenDeEntradas, type EntradaDelPaso } from "./entradas";
import { dibujarOrdenados, ordenablesDeLaEscena } from "./ordenEnVivo";
import { escenaEnVivo, MARCA_DE_ESCENA_VIVA, rotuloDeFiltroEnVivo, titularEnVivo, ubicar, type ContextoEnVivo, type EscenaEnVivo } from "../modelo/consultasEnVivo";
import { clavesDeLaDisposicion, coherente, type Disposicion, type Paso } from "../modelo/exploracion";
import { hayFiltroEnLaEscena, pedirConTotal, totalesDeLaEscena, type TotalDeGrafico } from "../modelo/frenteAlTotal";
import { variablesPropias } from "../modelo/corteDeBloque";
import { consultaCompleta } from "../modelo/consultaIncompleta";
import { filtrosDelLado } from "../modelo/maquetas";
import type { Bloque, EntradaDeEncuadre, Escena, Tablero, TipoBloque } from "../modelo/tipos";

/**
 * Tipos sin un gráfico que crecer: una cifra sola, un texto, una imagen o un control del tablero. La fila de cifras sí
 * se pone en foco (S4 de la prueba con un estudio real): son varias cifras que se comparan, filtran y leen como un gráfico.
 */
const SIN_FOCO: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cifra", "hallazgo", "texto", "imagen", "ficha_tecnica", "corte", "comparar"]);

/** ¿La entrada dibuja un gráfico que se puede poner en foco? */
export const esEnfocable = (b: Bloque | null, e: Pick<EntradaDeEncuadre, "forma">): boolean => b !== null && b.consulta !== null && !SIN_FOCO.has(b.tipo) && consultaCompleta(b) && e.forma !== "cifra" && e.forma !== "cifras";

/** Un gráfico de la escena que se puede poner en foco. */
export type GraficoEnfocable = { clave: string; bloque: string; lado: "a" | "b" | null; nombre: string; tipo: TipoBloque };

/** Los gráficos enfocables de la escena viva, en su orden, con el nombre que los distingue. */
export function graficosEnfocables(ctx: ContextoEnVivo, viva: EscenaEnVivo): GraficoEnfocable[] {
  const e = viva.escena;
  if (e.clase !== null) return [];
  const entradas = ordenDeEntradas(e);
  return entradas.flatMap((x): GraficoEnfocable[] => {
    const u = ubicar(ctx.tablero, viva.recorrido.graficos, x.bloque);
    if (!u || !esEnfocable(u.bloque, x)) return [];
    // En una comparación el mismo gráfico está dos veces: cada lado se nombra con su filtro.
    const repetido = entradas.some((y) => y !== x && y.bloque === x.bloque);
    const filtro = repetido ? filtrosDelLado(e.estado.filtro, x.filtro) : [];
    const lado = repetido ? ` (${filtro.length ? filtro.map((f) => rotuloDeFiltroEnVivo(ctx.tablero, ctx.preguntas, f)).join(" y ") : "Total del estudio"})` : "";
    return [{ clave: claveDeEntrada(x), bloque: x.bloque, lado: x.lado, nombre: `${ctx.nombreDe(u.bloque, u.pagina)}${lado}`, tipo: u.bloque.tipo }];
  });
}

/** El título del marco: el nombre de los gráficos a la vista; en una relación, la frase que la lee. */
export function tituloDelFoco(d: Disposicion, visibles: readonly string[], nombreDe: (clave: string) => string, frase: (origen: string, variable: string, codigo: string, destino: string) => string): string {
  if (d.tipo === "relacion") return frase(d.origen, d.variable, d.codigo, d.destino);
  // El mismo gráfico dos veces: su nombre una vez.
  if (d.tipo === "gemelo") return titularEnVivo([nombreDe(d.clave)], null);
  return titularEnVivo(visibles.map(nombreDe), null);
}

/**
 * La entrada gemela de `x`: el mismo gráfico, del otro lado, para dibujarlo comparado junto al original (que queda sin
 * comparar). Lleva su propia clave para volar, pedir y dibujar aparte.
 */
export const entradaGemela = (x: EntradaDeEncuadre): EntradaDelPaso => ({ ...x, lado: x.lado === "b" ? "a" : "b" });

/** La clave de la entrada gemela del gráfico `clave` (lado e id del bloque). */
export function claveGemela(clave: string): string {
  const i = clave.indexOf("~");
  return `${clave.slice(0, i) === "b" ? "a" : "b"}${clave.slice(i)}`;
}

/**
 * La escena con solo los gráficos de `claves`, en ese orden. El primero es el principal de dos. `gemelo`: el único gráfico
 * se ve dos veces, sin comparar y comparado.
 */
export function escenaEnFoco(e: Escena, claves: readonly string[], titulo: string, gemelo = false): Escena {
  const elegidos = claves.flatMap((k) => e.encuadre.bloques.filter((x) => claveDeEntrada(x) === k));
  const bloques: EntradaDelPaso[] = gemelo && elegidos.length === 1 && e.estado.comparar ? [{ ...elegidos[0], sinComparar: true }, entradaGemela(elegidos[0])] : elegidos;
  const d = e.estado.diferencias;
  // Los dos lados de una comparación solo conviven en una comparación: son el mismo gráfico o llevan su propio filtro.
  const lados = e.composicion === "comparacion" && bloques.length > 1;
  return {
    ...e,
    composicion: lados && !gemelo ? "comparacion" : bloques.length > 1 ? "dos-lado" : "uno-ancho",
    division: null,
    encuadre: { ...e.encuadre, bloques, principal: bloques.length > 1 && !lados && bloques[0].bloque !== bloques[1].bloque ? bloques[0].bloque : null },
    titular: titulo,
    apoyo: "",
    puntos: [],
    elementos: [],
    estado: { ...e.estado, resaltada: null, diferencias: d && claves.includes(claveDeEntrada(d)) ? d : null },
    movimiento: { ...e.movimiento, llegada: null },
  };
}

export type EscenaDelPaso = EscenaEnVivo & {
  /** El tablero con que se piden y dibujan sus cifras: el del documento o, frente al total, una copia que lo pide. */
  tablero: Tablero;
  /** La escena viva completa, con todos sus gráficos. */
  completa: EscenaEnVivo;
  enfocables: GraficoEnfocable[];
  /** El paso, coherente con su escena. */
  paso: Paso;
  titulo: string;
  /** Claves de los gráficos a la vista; en la escena completa, ninguna en particular. */
  visibles: string[];
  /** El otro gráfico de la pareja mientras la tarjeta deja a la vista uno solo. */
  pareja: string | null;
  /** Los gráficos a la vista, con la causa por la que no marcan el total. */
  totales: TotalDeGrafico[];
  /** La raya del total está a la vista. */
  conTotal: boolean;
  /** Los gráficos que se dibujan de mayor a menor por el orden puesto en vivo (ids de bloque); sin orden, ninguno. */
  ordenados: string[];
};

/** Lo que hay que saber de la escena con las condiciones de un paso. */
export function escenaDelPaso(ctx: ContextoEnVivo, escena: Escena, paso: Paso, version: number): EscenaDelPaso {
  const { conTotal: _sin, ...sinTotal } = paso.condiciones;
  const base = escenaEnVivo(ctx, escena, paso.condiciones, version);
  const enfocables = graficosEnfocables(ctx, base);
  const claves = enfocables.map((g) => g.clave);
  const propio = coherente(paso, { claves, claveDeLaTarjeta: claveDeEntrada, conFiltro: hayFiltroEnLaEscena(ctx, base) });
  // Sin el total (ya no hay filtro) la escena puede ser la del guion.
  const completa = propio.condiciones.conTotal === paso.condiciones.conTotal || !paso.condiciones.conTotal ? base : escenaEnVivo(ctx, escena, sinTotal, version);
  const pareja = clavesDeLaDisposicion(propio.disposicion);
  const t = propio.condiciones.tarjeta ?? completa.escena.estado.diferencias;
  const deLaTarjeta = t ? claveDeEntrada(t) : null;
  const gemelo = propio.disposicion.tipo === "gemelo" && completa.escena.estado.comparar !== null;
  const visibles = gemelo ? [pareja[0], claveGemela(pareja[0])] : deLaTarjeta && pareja.includes(deLaTarjeta) ? [deLaTarjeta] : pareja;
  const enEscena = !visibles.length || escena.clase !== null;
  const nombreDe = (k: string) => enfocables.find((g) => g.clave === k)?.nombre ?? "";
  const titulo = enEscena
    ? completa.escena.titular
    : tituloDelFoco(propio.disposicion, visibles, nombreDe, (origen, variable, codigo, destino) => {
        const p = ctx.preguntas.get(variable);
        const opcion = p?.opciones.find((o) => o.codigo === codigo)?.etiqueta ?? codigo;
        return `${nombreDe(destino)}, entre quienes respondieron "${opcion}" en ${nombreDeLaFuente(ctx, completa, origen, variable) ?? nombreDe(origen)}`;
      });
  const viva: EscenaEnVivo = enEscena
    ? completa
    : { recorrido: completa.recorrido, escena: { ...escenaEnFoco(completa.escena, gemelo ? visibles.slice(0, 1) : visibles, titulo, gemelo), id: `${escena.id}${MARCA_DE_ESCENA_VIVA}${version}` } };
  const totales = escena.clase === null ? totalesDeLaEscena(ctx, viva) : [];
  const marcan = new Set(propio.condiciones.conTotal ? totales.filter((x) => x.causa === null).map((x) => x.bloque) : []);
  const pedido = pedirConTotal(ctx.tablero, viva.recorrido, marcan);
  // Ordenar no pide otra consulta: los gráficos se dibujan con su orden de mayor a menor (`ordenEnVivo.ts`).
  const ordenados = propio.condiciones.orden && escena.clase === null ? ordenablesDeLaEscena(ctx, viva) : new Set<string>();
  const dibujo = ordenados.size ? dibujarOrdenados(pedido.tablero, pedido.recorrido, ordenados) : pedido;
  return {
    escena: viva.escena,
    recorrido: dibujo.recorrido,
    tablero: dibujo.tablero,
    completa,
    enfocables,
    paso: propio,
    titulo,
    visibles: enEscena ? [] : visibles,
    pareja: enEscena ? null : (pareja.find((k) => !visibles.includes(k)) ?? null),
    totales,
    conTotal: marcan.size > 0 || totales.some((x) => x.causa === null && x.siempre),
    ordenados: [...ordenados],
  };
}

/** El nombre de la pregunta que filtra una relación, si no es la del gráfico de donde sale (un gráfico partido por grupos). */
function nombreDeLaFuente(ctx: ContextoEnVivo, viva: EscenaEnVivo, origen: string, variable: string): string | null {
  const u = ubicar(ctx.tablero, viva.recorrido.graficos, origen.slice(origen.indexOf("~") + 1));
  return u?.bloque.consulta?.variables.includes(variable) ? null : (ctx.preguntas.get(variable)?.nombre ?? null);
}

/** La escena de un paso como la acepta el documento. */
export function escenaParaGuardar(ctx: Pick<ContextoEnVivo, "tablero">, { escena: e, recorrido }: EscenaEnVivo): Escena {
  if (e.composicion === "comparacion" || e.encuadre.bloques.length !== 1) return e;
  const x = e.encuadre.bloques[0];
  const u = ubicar(ctx.tablero, recorrido.graficos, x.bloque);
  const propias = u ? variablesPropias(u.bloque) : new Set<string>();
  const filtro = filtrosDelLado(e.estado.filtro, x.filtro);
  const propio = filtro.find((f) => propias.has(f.variable)) ?? null;
  if (x.lado === null && !x.filtro.length && !propio) return e;
  const d = e.estado.diferencias;
  return {
    ...e,
    encuadre: { ...e.encuadre, bloques: [{ ...x, lado: null, filtro: [] }] },
    estado: {
      ...e.estado,
      filtro: filtro.filter((f) => !propias.has(f.variable)),
      resaltada: e.estado.resaltada ?? (propio && u?.bloque.consulta?.variables.length === 1 && u.bloque.consulta.variables[0] === propio.variable ? propio.codigo : null),
      diferencias: d && d.bloque === x.bloque ? { ...d, lado: null } : d,
    },
  };
}

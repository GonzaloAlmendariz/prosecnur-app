/**
 * La escena que se dibuja en un paso del hilo (`exploracion.ts`): la escena viva de siempre (`escenaEnVivo`) y, con un
 * gráfico en foco o dos a la vista, solo con ellos. Así cada disposición pide las cifras de lo que se ve y nada más: los
 * gráficos de la repisa no piden ninguna. Un gráfico conserva su clave (lado e id del bloque), de modo que vuela desde donde
 * estaba, y en una comparación conserva el filtro de su lado.
 *
 * `escenaParaGuardar` es la misma escena como la acepta el documento: fuera de una comparación una entrada no lleva lado ni
 * filtro propio, así que su filtro pasa a ser el de la escena; con un solo gráfico, el filtro sobre su propia pregunta no
 * parte nada y se guarda como lo que se ve, su opción resaltada.
 *
 * Archivo puro: lo prueba `escenaDelPaso.test.ts`.
 */

import { claveDeEntrada, ordenDeEntradas } from "./entradas";
import { escenaEnVivo, MARCA_DE_ESCENA_VIVA, rotuloDeFiltroEnVivo, titularEnVivo, ubicar, type ContextoEnVivo, type EscenaEnVivo } from "../modelo/consultasEnVivo";
import { clavesDeLaDisposicion, coherente, type Disposicion, type Paso } from "../modelo/exploracion";
import { variablesPropias } from "../modelo/corteDeBloque";
import { consultaCompleta } from "../modelo/consultaIncompleta";
import { filtrosDelLado } from "../modelo/maquetas";
import type { Bloque, EntradaDeEncuadre, Escena, TipoBloque } from "../modelo/tipos";

/** Tipos sin un gráfico que crecer: una cifra, un texto, una imagen o un control del tablero. */
const SIN_FOCO: ReadonlySet<TipoBloque> = new Set<TipoBloque>(["cifra", "fila_cifras", "hallazgo", "texto", "imagen", "ficha_tecnica", "corte", "comparar"]);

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

/** El título del marco: el nombre del gráfico o de los dos; en una relación, la frase que la lee. */
export function tituloDelFoco(d: Disposicion, nombreDe: (clave: string) => string, frase: (origen: string, variable: string, codigo: string, destino: string) => string): string {
  if (d.tipo === "relacion") return frase(d.origen, d.variable, d.codigo, d.destino);
  return titularEnVivo(clavesDeLaDisposicion(d).map(nombreDe), null);
}

/** La escena con solo los gráficos de `claves`, en ese orden. */
export function escenaEnFoco(e: Escena, claves: readonly string[], titulo: string): Escena {
  const bloques = claves.flatMap((k) => e.encuadre.bloques.filter((x) => claveDeEntrada(x) === k));
  const d = e.estado.diferencias;
  return {
    ...e,
    composicion: bloques.length > 1 ? "dos-lado" : "uno-ancho",
    division: null,
    encuadre: { ...e.encuadre, bloques, principal: null },
    titular: titulo,
    apoyo: "",
    puntos: [],
    elementos: [],
    estado: { ...e.estado, resaltada: null, diferencias: d && claves.includes(claveDeEntrada(d)) ? d : null },
    movimiento: { ...e.movimiento, llegada: null },
  };
}

export type EscenaDelPaso = EscenaEnVivo & {
  /** La escena viva completa, con todos sus gráficos. */
  completa: EscenaEnVivo;
  enfocables: GraficoEnfocable[];
  /** El paso, coherente con su escena. */
  paso: Paso;
  titulo: string;
};

/** Lo que hay que saber de la escena con las condiciones de un paso. */
export function escenaDelPaso(ctx: ContextoEnVivo, escena: Escena, paso: Paso, version: number): EscenaDelPaso {
  const completa = escenaEnVivo(ctx, escena, paso.condiciones, version);
  const enfocables = graficosEnfocables(ctx, completa);
  const claves = enfocables.map((g) => g.clave);
  const propio = coherente(paso, { claves, claveDeLaTarjeta: claveDeEntrada });
  const visibles = clavesDeLaDisposicion(propio.disposicion);
  if (!visibles.length || escena.clase !== null) return { ...completa, completa, enfocables, paso: propio, titulo: completa.escena.titular };
  const nombreDe = (k: string) => enfocables.find((g) => g.clave === k)?.nombre ?? "";
  const titulo = tituloDelFoco(propio.disposicion, nombreDe, (origen, variable, codigo, destino) => {
    const opcion = ctx.preguntas.get(variable)?.opciones.find((o) => o.codigo === codigo)?.etiqueta ?? codigo;
    return `${nombreDe(destino)}, entre quienes respondieron "${opcion}" en ${nombreDe(origen)}`;
  });
  const enFoco = escenaEnFoco(completa.escena, visibles, titulo);
  return { recorrido: completa.recorrido, escena: { ...enFoco, id: `${escena.id}${MARCA_DE_ESCENA_VIVA}${version}` }, completa, enfocables, paso: propio, titulo };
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

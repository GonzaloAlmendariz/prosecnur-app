/**
 * Las distribuciones que dibujan las tarjetas de la biblioteca: la de cada pregunta en todo el estudio, pedida al
 * motor (`POST /resolver` con consultas sueltas, sin filtros). Nada se calcula aquí.
 *
 * - Se piden por sección, cuando la sección entra a la vista, y una sola vez por pregunta y base.
 * - Van en tandas de `TANDA` preguntas, una tras otra: el motor atiende antes las cifras del lienzo que una fila de
 *   la biblioteca que nadie mira todavía.
 * - Una pregunta que el motor no pudo calcular queda sin distribución (`sin`); la tarjeta conserva su pista vacía.
 * - Cuando cambia la base activa, la configuración de Analítica o lo codificado, lo leído ya no vale
 *   (`olvidarDistribuciones`, que la biblioteca llama con los mismos avisos que vacían las cifras del lienzo).
 *
 * Estado de interfaz, fuera del documento.
 */

import { create } from "zustand";

import { apiTableroResolver, type PedidoResolver } from "../../../../../api/dashboardTablero";
import type { Consulta, RespuestaResolver, Resultado, TipoPregunta } from "../../modelo/tipos";
import { tieneDistribucion } from "./distribucion";

export type DistribucionLeida = { estado: "pedida" } | { estado: "lista"; resultado: Resultado | null } | { estado: "sin" };

type Resolver = (pedido: PedidoResolver) => Promise<RespuestaResolver>;

export type PreguntaPedida = { variable: string; tipo: TipoPregunta };

/** Preguntas por pedido. */
export const TANDA = 40;

const SEPARADOR = " :: ";

export function claveDeDistribucion(base: string | null, variable: string): string {
  return `${base ?? ""}${SEPARADOR}${variable}`;
}

/** La consulta de la distribución de una pregunta en todo el estudio, sin filtros. */
export function consultaDeDistribucion(p: PreguntaPedida, base: string | null): Consulta {
  return { medida: p.tipo === "multiple" ? "multiple" : "frecuencia", variables: [p.variable], cruce: null, cortes: false, filtro: null, items: [], comparar_total: false, base_datos: base };
}

export const useDistribucionesStore = create<{ leidas: Record<string, DistribucionLeida> }>(() => ({ leidas: {} }));

type EnCola = { clave: string; pregunta: PreguntaPedida; base: string | null; resolver: Resolver };

let cola: EnCola[] = [];
let ocupada = false;
/** Sube al olvidar: lo que llega de un pedido anterior no se guarda. */
let epoca = 0;

function guardar(nuevas: Record<string, DistribucionLeida>): void {
  useDistribucionesStore.setState((s) => ({ leidas: { ...s.leidas, ...nuevas } }));
}

function atender(): void {
  if (ocupada || !cola.length) return;
  // Una tanda es de un mismo motor y de una misma base.
  const { base, resolver } = cola[0];
  const tanda = cola.filter((x) => x.base === base && x.resolver === resolver).slice(0, TANDA);
  const enTanda = new Set(tanda);
  cola = cola.filter((x) => !enTanda.has(x));
  ocupada = true;
  const alPedir = epoca;
  // El motor recibe ids cortos (`q0`, `q1`): el nombre de una pregunta puede traer cualquier signo.
  const consultas = Object.fromEntries(tanda.map((x, i) => [`q${i}`, consultaDeDistribucion(x.pregunta, base)]));
  const cerrar = (leida: (i: number) => DistribucionLeida) => {
    // Lo que llega después de olvidar es de otra base o de otra configuración: no se guarda ni mueve la cola nueva.
    if (alPedir !== epoca) return;
    ocupada = false;
    guardar(Object.fromEntries(tanda.map((x, i) => [x.clave, leida(i)])));
    atender();
  };
  resolver({ consultas, errores_por_bloque: true })
    .then((r) => {
      const fallidas = r.errores ?? {};
      cerrar((i) => (`q${i}` in fallidas || !(`q${i}` in r.consultas) ? { estado: "sin" } : { estado: "lista", resultado: r.consultas[`q${i}`] ?? null }));
    })
    .catch(() => cerrar(() => ({ estado: "sin" })));
}

/** Pide las distribuciones que todavía no se pidieron. Las numéricas no tienen. */
export function pedirDistribuciones(base: string | null, preguntas: readonly PreguntaPedida[], resolver: Resolver = apiTableroResolver): void {
  const leidas = useDistribucionesStore.getState().leidas;
  const nuevas: Record<string, DistribucionLeida> = {};
  for (const pregunta of preguntas) {
    if (!tieneDistribucion(pregunta.tipo)) continue;
    const clave = claveDeDistribucion(base, pregunta.variable);
    if (leidas[clave] || nuevas[clave]) continue;
    nuevas[clave] = { estado: "pedida" };
    cola.push({ clave, pregunta, base, resolver });
  }
  if (!Object.keys(nuevas).length) return;
  guardar(nuevas);
  atender();
}

/** Otra base activa, otra configuración de Analítica u otro proyecto: lo leído ya no vale. */
export function olvidarDistribuciones(): void {
  epoca += 1;
  cola = [];
  ocupada = false;
  useDistribucionesStore.setState({ leidas: {} });
}

/** La distribución leída de una pregunta; `undefined` si todavía no se pidió. */
export function useDistribucionLeida(base: string | null, variable: string): DistribucionLeida | undefined {
  return useDistribucionesStore((s) => s.leidas[claveDeDistribucion(base, variable)]);
}

/**
 * "Respuestas" al presentar (diseño del gráfico en foco, sección 2, N1): lo respondido en todas las escenas, es decir, el
 * último paso de cada hilo y los anclados. Reabrir una lleva a su escena y vuelve a pedir sus cifras: un paso no las guarda.
 * Guardar las elegidas las suma al guion, cada una después de su escena.
 */

import { useCallback, useEffect, useMemo } from "react";

import { escenaDelPaso } from "../escenas/escenaDelPaso";
import { causaDeNoGuardarElPaso, guardarPaso, notaDeLoQueNoSeGuarda, type SinGuardar } from "../escenas/guardarPaso";
import type { ControlDeRespuestas, RespuestaVista, ResultadoDeGuardarVarias } from "../escenas/fuente";
import type { ContextoEnVivo } from "../modelo/consultasEnVivo";
import { textoDeDeclarar } from "../modelo/escenaDeLoEnVivo";
import { condicionesDelPaso, mismoPaso, pasoActual, reabrir, respuestas as respuestasDe, type Paso, type Respuesta } from "../modelo/exploracion";
import type { Escena } from "../modelo/tipos";
import { nombresDelHilo } from "./useExploracion";
import { useTableroStore } from "./useTableroStore";
import { hiloDe, useVivoStore } from "./useVivoStore";

export type EntradaDeRespuestas = {
  ctx: ContextoEnVivo;
  /** Las escenas del guion. */
  escenas: readonly Escena[];
  escena: Escena;
  propia: boolean;
  cohere: (p: Paso) => Paso;
};

type Ubicada = Respuesta & { clave: string; indice: number; delGuion: Escena };

export function useRespuestas({ ctx, escenas, escena, propia, cohere }: EntradaDeRespuestas): ControlDeRespuestas {
  const hilos = useVivoStore((s) => s.hilos);
  const porReabrir = useVivoStore((s) => s.porReabrir);

  // En el orden del guion; la clave vale mientras la respuesta siga en su lugar.
  const ubicadas = useMemo(
    (): Ubicada[] =>
      escenas.flatMap((e, indice) =>
        hilos[e.id] ? respuestasDe([hilos[e.id]]).map((r, i) => ({ ...r, clave: `${e.id}:${i}`, indice, delGuion: e })) : [],
      ),
    [escenas, hilos],
  );

  const listar = useCallback(
    (): RespuestaVista[] =>
      ubicadas.map((r) => {
        const vista = escenaDelPaso(ctx, r.delGuion, r.paso, 1);
        const actual = r.delGuion.id === escena.id && propia && mismoPaso(pasoActual(hiloDe({ hilos }, escena.id)), r.paso);
        return { clave: r.clave, escena: r.indice + 1, titulo: vista.titulo, condiciones: condicionesDelPaso(vista.paso, nombresDelHilo(ctx, vista)), anclada: r.anclada, actual, causaSinGuardar: causaDeNoGuardarElPaso(ctx, vista) };
      }),
    [ubicadas, ctx, escena.id, propia, hilos],
  );

  const anclar = useCallback(
    (clave: string) => {
      const r = ubicadas.find((x) => x.clave === clave);
      if (r) useVivoStore.getState().anclar(r.delGuion.id, r.paso);
    },
    [ubicadas],
  );

  const abrir = useCallback(
    (clave: string): number | null => {
      const r = ubicadas.find((x) => x.clave === clave);
      if (!r) return null;
      useVivoStore.getState().pedirReabrir(r.delGuion.id, r.paso);
      return r.indice;
    },
    [ubicadas],
  );
  // La respuesta se reabre cuando su escena ya es la de la pantalla.
  useEffect(() => {
    if (!porReabrir || !propia || porReabrir.escena !== escena.id) return;
    const s = useVivoStore.getState();
    s.olvidarReabrir();
    const h = hiloDe(s, escena.id);
    const destino = reabrir(h, cohere(porReabrir.paso));
    if (destino.cursor !== h.cursor) s.mover(escena.id, destino);
  }, [porReabrir, propia, escena.id, cohere]);

  const guardar = useCallback(
    (claves: readonly string[], declarar = false): ResultadoDeGuardarVarias => {
      const { documento, editar } = useTableroStore.getState();
      if (!documento) return { tipo: "no_se_puede", causa: "El tablero no está abierto." };
      let doc = documento;
      const ultima = new Map<string, string>();
      const faltan = new Set<string>();
      let combinar = false;
      const sin: SinGuardar = { total: false, orden: false, reparto: false };
      let hechas = 0;
      for (const r of ubicadas.filter((x) => claves.includes(x.clave))) {
        // La forma y los grupos elegidos en "Ver como" (solo los de la escena en pantalla) se guardan en sus entradas.
        const elecciones = useVivoStore.getState().formas[r.delGuion.id];
        const g = guardarPaso({ ctx, documento: doc, escena: r.delGuion, paso: r.paso, declarar, despuesDe: ultima.get(r.delGuion.id), elecciones });
        if (g.tipo === "no_se_puede") return { tipo: "no_se_puede", causa: `Escena ${r.indice + 1}: ${g.causa}` };
        if (g.tipo === "declarar") {
          g.variables.forEach((v) => faltan.add(v));
          combinar = combinar || g.combinar;
          continue;
        }
        doc = g.documento;
        ultima.set(r.delGuion.id, g.id);
        if (g.sin) for (const k of ["total", "orden", "reparto"] as const) sin[k] = sin[k] || g.sin[k];
        hechas += 1;
      }
      const { preguntas } = ctx;
      if (faltan.size || combinar) return { tipo: "declarar", texto: textoDeDeclarar([...faltan], combinar, (v) => preguntas.get(v)?.nombre ?? v, (v) => preguntas.get(v)?.opciones.length ?? 0) };
      if (!hechas) return { tipo: "no_se_puede", causa: "Ninguna respuesta elegida." };
      editar(doc);
      useVivoStore.getState().avisar("guardada", `${hechas === 1 ? "1 escena guardada" : `${hechas} escenas guardadas`} en el guion.${notaDeLoQueNoSeGuarda(sin)}`);
      return { tipo: "guardadas", cuantas: hechas };
    },
    [ubicadas, ctx],
  );

  return { total: ubicadas.length, listar, abrir, anclar, guardar };
}

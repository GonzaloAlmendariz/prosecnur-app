/**
 * El hilo de pasos de la escena que se presenta, sobre el estado en vivo (`useVivoStore`): qué se ve (guion, escena con
 * cambios, gráfico en foco), los pasos dados y lo que se puede hacer con ellos (poner en foco, pasar a otro gráfico, deshacer,
 * rehacer, retomar, volver al guion). El modelo es `modelo/exploracion.ts`; aquí solo se conecta.
 *
 * Ir a un paso propone su estado como cualquier respuesta: pasa a la vista cuando tiene todas sus cifras (las de un paso ya
 * visto están en la caché) o un aviso dice por qué no.
 */

import { useCallback, useMemo } from "react";

import { claveDeEntrada } from "../escenas/entradas";
import type { ControlDeExploracion, FocoDeEscena } from "../escenas/fuente";
import { clavesDeLaRepisa } from "../escenas/disposicion";
import { ubicar, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import type { EscenaDelPaso } from "../escenas/escenaDelPaso";
import {
  clavesDeLaDisposicion,
  ESCENA_COMPLETA,
  irAlPaso,
  nivelDelHilo,
  pasoAtras,
  pasosDelHilo,
  puedeRehacer,
  puedeRetomar,
  rehacer,
  retomar,
  vecinoDeFoco,
  type Condiciones,
  type Hilo,
  type NombresDelHilo,
} from "../modelo/exploracion";
import { POR_EL_TOTAL } from "../modelo/tarjetaDeDiferencias";
import { hiloDe, useVivoStore, type CambioDePaso } from "./useVivoStore";

export type EntradaDeExploracion = {
  ctx: ContextoEnVivo;
  escena: string;
  clase: boolean;
  hilo: Hilo;
  /** El hilo como quedará con la respuesta que espera sus cifras, o `null`. */
  propuesto: Hilo | null;
  vista: EscenaDelPaso;
  proponer: (escena: string, condiciones: Condiciones, cambio?: CambioDePaso) => void;
};

export function useExploracion({ ctx, escena, clase, hilo, propuesto, vista, proponer }: EntradaDeExploracion): ControlDeExploracion {
  const { mover, volver } = useVivoStore.getState();
  const { enfocables, completa, paso, titulo } = vista;

  const nombres = useMemo((): NombresDelHilo => {
    const bloque = (id: string): string => {
      const g = enfocables.find((x) => x.bloque === id);
      if (g) return g.nombre;
      const u = ubicar(ctx.tablero, completa.recorrido.graficos, id);
      return u ? ctx.nombreDe(u.bloque, u.pagina) : "gráfico";
    };
    const pregunta = (v: string) => ctx.preguntas.get(v)?.nombre ?? "otra pregunta";
    return {
      grafico: (clave) => enfocables.find((g) => g.clave === clave)?.nombre ?? bloque(clave.slice(clave.indexOf("~") + 1)),
      pregunta,
      opcion: (v, c) => ctx.preguntas.get(v)?.opciones.find((x) => x.codigo === c)?.etiqueta ?? c,
      grupo: (por) => (por === POR_EL_TOTAL ? null : pregunta(por)),
    };
  }, [ctx, enfocables, completa.recorrido.graficos]);

  const claves = useMemo(() => enfocables.map((g) => g.clave), [enfocables]);
  // Mientras se espera una respuesta, se está donde se estará: deshacer o volver al guion es dejar de esperarla.
  const nivel = clase ? "guion" : nivelDelHilo(propuesto ?? hilo);
  const pasos = useMemo(() => pasosDelHilo(hilo, nombres), [hilo, nombres]);

  const foco = useMemo((): FocoDeEscena | null => {
    const visibles = clavesDeLaDisposicion(paso.disposicion);
    if (!visibles.length) return null;
    const t = vista.paso.condiciones.tarjeta ?? vista.escena.estado.diferencias;
    const deLaTarjeta = t ? claveDeEntrada(t) : null;
    const aLaVista = deLaTarjeta && visibles.includes(deLaTarjeta) ? [deLaTarjeta] : visibles;
    const pareja = aLaVista.length < visibles.length ? (visibles.find((k) => k !== deLaTarjeta) ?? null) : null;
    return {
      claves: aLaVista,
      relacion: paso.disposicion.tipo === "relacion",
      titulo,
      repisa: clavesDeLaRepisa(claves, aLaVista, pareja).flatMap((k) => enfocables.filter((g) => g.clave === k).map((g) => ({ clave: k, nombre: g.nombre, tipo: g.tipo }))),
    };
  }, [paso, vista, titulo, claves, enfocables]);

  const enfocar = useCallback(
    (clave: string) => {
      if (clase || !claves.includes(clave)) return;
      proponer(escena, paso.condiciones, { disposicion: { tipo: "foco", clave } });
    },
    [clase, claves, paso, proponer, escena],
  );

  const ir = useCallback((h: (x: Hilo) => Hilo) => {
    const s = useVivoStore.getState();
    if (s.propuesta?.escena === escena) return false;
    const actual = hiloDe(s, escena);
    const destino = h(actual);
    if (destino !== actual) mover(escena, destino);
    return destino !== actual;
  }, [escena, mover]);

  const enFoco = paso.disposicion.tipo === "foco" ? paso.disposicion.clave : null;
  const hayVecino = useCallback((s: 1 | -1) => enFoco !== null && !paso.condiciones.tarjeta && !vista.escena.estado.diferencias && vecinoDeFoco(claves, enFoco, s) !== null, [enFoco, paso.condiciones.tarjeta, vista.escena.estado.diferencias, claves]);

  return {
    nivel,
    pasos,
    foco,
    enfocables: claves,
    puede: propuesto ? { atras: true, rehacer: false, retomar: false } : { atras: hilo.cursor > 0, rehacer: puedeRehacer(hilo), retomar: puedeRetomar(hilo) },
    enfocar,
    escenaCompleta: useCallback(() => proponer(escena, paso.condiciones, { disposicion: ESCENA_COMPLETA }), [proponer, escena, paso.condiciones]),
    hayVecino,
    otroGrafico: useCallback(
      (s: 1 | -1) => {
        const k = enFoco === null || !hayVecino(s) ? null : vecinoDeFoco(claves, enFoco, s);
        if (k) enfocar(k);
        return k !== null;
      },
      [enFoco, hayVecino, claves, enfocar],
    ),
    // Con una respuesta esperando sus cifras, deshacer es dejar de esperarla.
    atras: useCallback(() => {
      if (useVivoStore.getState().propuesta?.escena === escena) {
        useVivoStore.getState().desistir();
        return true;
      }
      return ir(pasoAtras);
    }, [ir, escena]),
    rehacer: useCallback(() => void ir(rehacer), [ir]),
    retomar: useCallback(() => void ir(retomar), [ir]),
    irAlPaso: useCallback((i: number) => void ir((h) => irAlPaso(h, i)), [ir]),
    volverAlGuion: volver,
  };
}

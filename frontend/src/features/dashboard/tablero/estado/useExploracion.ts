/**
 * El hilo de pasos de la escena que se presenta, sobre el estado en vivo (`useVivoStore`): qué se ve (guion, escena con
 * cambios, gráfico en foco), los pasos dados y lo que se puede hacer con ellos (poner en foco, pasar a otro gráfico, deshacer,
 * rehacer, retomar, volver al guion). El modelo es `modelo/exploracion.ts`; aquí solo se conecta.
 *
 * Ir a un paso propone su estado como cualquier respuesta: pasa a la vista cuando tiene todas sus cifras (las de un paso ya
 * visto están en la caché) o un aviso dice por qué no.
 */

import { useCallback, useMemo } from "react";

import type { ControlDeExploracion, FocoDeEscena } from "../escenas/fuente";
import { clavesDeLaRepisa } from "../escenas/disposicion";
import { etiquetaDeRespuesta, ubicar, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import type { EscenaDelPaso } from "../escenas/escenaDelPaso";
import type { Escena } from "../modelo/tipos";
import { alternandoTotal, causaDelTotal, modeloDeFichas, sinTarjetaDe } from "../vista/fichas/modeloDeFichas";
import type { HechoDelMenu } from "../vista/opcion/modeloDelMenu";
import {
  disposicionAlLado,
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
  /** La escena del guion. */
  escena: Escena;
  hilo: Hilo;
  /** El hilo como quedará con la respuesta que espera sus cifras, o `null`. */
  propuesto: Hilo | null;
  vista: EscenaDelPaso;
  proponer: (escena: string, condiciones: Condiciones, cambio?: CambioDePaso) => void;
};

/** Los nombres con que se rotulan los pasos de una escena. */
export function nombresDelHilo(ctx: ContextoEnVivo, { enfocables, completa }: Pick<EscenaDelPaso, "enfocables" | "completa">): NombresDelHilo {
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
    opcion: (v, c) => etiquetaDeRespuesta(ctx, v, c),
    grupo: (por) => (por === POR_EL_TOTAL ? null : pregunta(por)),
  };
}

export function useExploracion({ ctx, escena: delGuion, hilo, propuesto, vista, proponer }: EntradaDeExploracion): ControlDeExploracion {
  const { mover, volver } = useVivoStore.getState();
  const { id: escena } = delGuion;
  const clase = delGuion.clase !== null;
  const { enfocables, paso, titulo, visibles, pareja } = vista;

  const nombres = useMemo(() => nombresDelHilo(ctx, vista), [ctx, vista]);

  const claves = useMemo(() => enfocables.map((g) => g.clave), [enfocables]);
  // Mientras se espera una respuesta, se está donde se estará: deshacer o volver al guion es dejar de esperarla.
  const nivel = clase ? "guion" : nivelDelHilo(propuesto ?? hilo);
  const pasos = useMemo(() => pasosDelHilo(hilo, nombres), [hilo, nombres]);

  const foco = useMemo((): FocoDeEscena | null => {
    if (!visibles.length) return null;
    const d = paso.disposicion;
    const opcionDe = (k: string) => (d.tipo === "relacion" && k === d.origen ? etiquetaDeRespuesta(ctx, d.variable, d.codigo) : null);
    return {
      claves: visibles,
      relacion: d.tipo === "relacion" && visibles.length > 1,
      titulo,
      repisa: clavesDeLaRepisa(claves, visibles, pareja).flatMap((k) => enfocables.filter((g) => g.clave === k).map((g) => ({ clave: k, nombre: g.nombre, tipo: g.tipo, opcion: opcionDe(k) }))),
    };
  }, [paso, visibles, pareja, titulo, claves, enfocables, ctx]);

  const fichas = useMemo(() => (visibles.length ? modeloDeFichas({ ctx, escena: delGuion, vista }) : []), [visibles.length, ctx, delGuion, vista]);

  const hacer = useCallback(
    (h: HechoDelMenu) => {
      if (clase) return;
      if (h.tipo === "estado") proponer(escena, h.estado, h.disposicion ? { disposicion: h.disposicion } : {});
      else if (h.tipo === "foco") proponer(escena, paso.condiciones, { disposicion: { tipo: "foco", clave: h.clave } });
    },
    [clase, proponer, escena, paso.condiciones],
  );

  // La raya del total también se pone en la escena completa (tecla T).
  const alternarTotal = useCallback((): string | null => {
    if (clase) return null;
    const causa = paso.condiciones.conTotal ? null : causaDelTotal(vista);
    if (causa === null) proponer(escena, alternandoTotal(paso.condiciones));
    return causa;
  }, [clase, paso.condiciones, vista, proponer, escena]);

  const alLado = useCallback(
    (clave: string) => {
      if (clase || !claves.includes(clave)) return;
      proponer(escena, sinTarjetaDe(paso.condiciones, delGuion), { disposicion: disposicionAlLado(paso.disposicion, clave) });
    },
    [clase, claves, proponer, escena, paso, delGuion],
  );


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
    fichas,
    hacer,
    alternarTotal,
    alLado,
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

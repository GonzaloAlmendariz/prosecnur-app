/**
 * El menú de una opción y la tarjeta de diferencias en Presentar (diseño `docs/qa/diseno-menu-de-opcion-2026-11-23.md`):
 * lo que `usarVivo` suma al control en vivo.
 *
 * - Un clic en una opción abre su menú (decisión 1a); filtrar los demás gráficos pasa a ser una de sus acciones y
 *   sigue la misma respuesta en vivo de siempre (se propone y espera sus cifras, pide solo lo que cambia).
 * - Elegir "Comparar por", "Con el total" u "Otra respuesta" abre la tarjeta: la escena se recompone (cambia lo hecho
 *   en vivo) y la tarjeta pide sus cifras al motor con cancelación (`useDiferencias`). Cambiar el grupo dentro de la
 *   tarjeta no recompone la escena: solo cambia el pedido.
 * - La opción del menú abierto, la de la tarjeta y la resaltada quedan marcadas en su gráfico.
 *
 * Ninguna cifra se calcula aquí: la del menú es la de la celda pulsada y la de la tarjeta, la del motor.
 */

import { useCallback, useMemo } from "react";
import type { PedidoDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import type { Resaltado } from "../modelo/contratoVista";
import { conTarjeta, escenaEnVivo, PREFIJO_TRAIDO, sinTarjeta, type ContextoEnVivo, type EstadoEnVivo, type PreguntaEnVivo } from "../modelo/consultasEnVivo";
import { POR_EL_TOTAL, type TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import type { Escena } from "../modelo/tipos";
import type { OpcionDeEscena } from "../escenas/fuente";
import {
  CAUSA_TARJETA_SIN_GUARDAR,
  causaDelGrupo,
  corteDeLaTarjeta,
  gruposDeComparar,
  modeloDelMenu,
  variablesDelCorte,
  type HechoDelMenu,
  type ModeloDelMenu,
  type OpcionDelMenu,
} from "../vista/opcion/modeloDelMenu";
import { useDiferencias, type PedirDiferencias } from "./useDiferencias";
import { useVivoStore } from "./useVivoStore";

/**
 * La opción del menú a partir de lo que dijo la marca. En un gráfico partido por grupos (escala apilada, mapa de calor)
 * la marca puede nombrar el grupo: la opción es la de la pregunta y el grupo va aparte.
 */
export function opcionDelMenuDesde(op: OpcionDeEscena, preguntas: ReadonlyMap<string, PreguntaEnVivo>): OpcionDelMenu {
  const { celda, resultado } = op;
  const cruce = resultado?.cruce ?? null;
  const conGrupo = !!celda && celda.segmento_codigo !== null && !!cruce;
  const variable = conGrupo && op.categoria.variable === cruce && resultado?.variables.length === 1 ? resultado.variables[0] : op.categoria.variable;
  const codigo = conGrupo && variable !== op.categoria.variable && celda?.codigo ? celda.codigo : op.categoria.codigo;
  const deLaPregunta = preguntas.get(variable)?.opciones.find((o) => o.codigo === codigo)?.etiqueta;
  return {
    bloque: op.bloque,
    variable,
    codigo,
    etiqueta: deLaPregunta ?? (conGrupo ? celda?.etiqueta.split(", ").pop() : celda?.etiqueta) ?? codigo,
    segmento: conGrupo && cruce && celda?.segmento_codigo ? { variable: cruce, codigo: celda.segmento_codigo } : null,
    etiquetaSegmento: conGrupo ? (celda?.segmento_etiqueta ?? null) : null,
    valor: celda?.valor ?? null,
    n: celda?.n ?? null,
    base: conGrupo ? (celda?.denominador ?? null) : (resultado?.base ?? celda?.denominador ?? null),
  };
}

export type EntradaDeLaOpcion = {
  ctx: ContextoEnVivo;
  escena: Escena;
  vigente: EstadoEnVivo;
  /** La escena es la del store (lo hecho en vivo es suyo). */
  propia: boolean;
  proponer: (escena: string, estado: EstadoEnVivo) => void;
  pedir?: PedirDiferencias;
};

export function usarOpcionEnVivo({ ctx, escena, vigente, propia, proponer, pedir }: EntradaDeLaOpcion) {
  const menuGuardado = useVivoStore((s) => s.menu);
  const comparacionGuardada = useVivoStore((s) => s.comparacion);
  const { abrirMenu, cerrarMenu, fijarComparacion } = useVivoStore.getState();
  const opcion = propia ? menuGuardado : null;
  const t = vigente.tarjeta ?? null;
  const comparacion = propia && t ? comparacionGuardada : null;

  const menu: ModeloDelMenu | null = useMemo(
    () => (opcion && escena.clase === null ? modeloDelMenu({ ctx, escena, vivo: vigente, comparacion, opcion }) : null),
    [opcion, ctx, escena, vigente, comparacion],
  );

  const alOpcion = useCallback(
    (op: OpcionDeEscena) => {
      if (escena.clase !== null) return;
      abrirMenu(opcionDelMenuDesde(op, ctx.preguntas));
    },
    [escena.clase, abrirMenu, ctx.preguntas],
  );

  const elegirDelMenu = useCallback(
    (h: HechoDelMenu) => {
      const o = useVivoStore.getState().menu;
      cerrarMenu();
      if (!o || escena.clase !== null) return;
      if (h.tipo === "tarjeta") {
        fijarComparacion({ por: h.por, otra: h.otra });
        proponer(escena.id, conTarjeta(vigente, { bloque: o.bloque, variable: o.variable, codigo: o.codigo, segmento: o.segmento }));
      } else if (h.tipo === "estado") proponer(escena.id, h.estado);
    },
    [cerrarMenu, escena, fijarComparacion, proponer, vigente],
  );

  // La tarjeta: el pedido con lo que se ve (filtros de la escena y de en vivo), el bloque y el grupo elegido.
  const viva = useMemo(() => escenaEnVivo(ctx, escena, vigente), [ctx, escena, vigente]);
  const pedido: PedidoDeDiferencias | null = useMemo(() => {
    if (!t || !comparacion) return null;
    // Un gráfico traído en vivo no está en el documento: se pide por su base, sin bloque.
    const traido = t.bloque.startsWith(PREFIJO_TRAIDO);
    return {
      variable: t.variable,
      codigo: t.codigo,
      por: comparacion.por,
      otra: comparacion.por === POR_EL_TOTAL ? null : comparacion.otra,
      corte: corteDeLaTarjeta(viva, t.bloque),
      bloque: traido ? null : t.bloque,
      base_datos: traido ? ctx.activa : null,
    };
  }, [t, comparacion, viva, ctx.activa]);
  const rotulo = useCallback((v: string) => ctx.preguntas.get(v)?.nombre ?? v, [ctx.preguntas]);
  const pedida = useDiferencias(pedido, rotulo, pedir);

  const tarjeta: TarjetaParaDibujar | null = useMemo(() => {
    if (!t || !comparacion) return null;
    const corte = variablesDelCorte(ctx, viva, t.bloque);
    const pregunta = ctx.preguntas.get(t.variable);
    const grupos = gruposDeComparar(ctx, t.variable, t.segmento?.variable ?? null).map((v) => ({ por: v, texto: ctx.preguntas.get(v)?.nombre || v, causa: causaDelGrupo(corte, t.variable, v) }));
    return {
      tarjeta: pedida.tarjeta,
      carga: pedida.carga,
      fichas: { grupos, elegida: comparacion.por, otras: (pregunta?.opciones ?? []).filter((o) => o.codigo !== t.codigo), otra: comparacion.otra },
      opcion: { etiqueta: pregunta?.opciones.find((o) => o.codigo === t.codigo)?.etiqueta ?? t.codigo, pregunta: pregunta?.nombre ?? "" },
    };
  }, [t, comparacion, ctx, viva, pedida]);

  const alFicha = useCallback(
    (por: string, otra: string | null) => {
      const c = useVivoStore.getState().comparacion;
      if (!c) return;
      // "Con otra respuesta" desde "Con el total" se parte por el primer grupo que cabe.
      const primero = tarjeta?.fichas.grupos.find((g) => g.causa === null)?.por ?? null;
      const porFinal = otra && por === POR_EL_TOTAL ? primero : por;
      if (!porFinal) return;
      fijarComparacion({ por: porFinal, otra: porFinal === POR_EL_TOTAL ? null : otra });
    },
    [fijarComparacion, tarjeta],
  );

  const cerrarTarjeta = useCallback(() => {
    if (!vigente.tarjeta || escena.clase !== null) return;
    proponer(escena.id, sinTarjeta(vigente));
  }, [vigente, escena, proponer]);

  const resaltados = useMemo(() => {
    const out: Record<string, Resaltado> = {};
    if (vigente.resaltada) out[vigente.resaltada.bloque] = { variable: vigente.resaltada.variable, codigo: vigente.resaltada.codigo };
    if (t) out[t.bloque] = { variable: t.variable, codigo: t.codigo };
    if (opcion) out[opcion.bloque] = { variable: opcion.variable, codigo: opcion.codigo };
    return out;
  }, [vigente.resaltada, t, opcion]);

  return { menu, alOpcion, elegirDelMenu, cerrarMenu, tarjeta, alFicha, cerrarTarjeta, resaltados, causaSinGuardar: t ? CAUSA_TARJETA_SIN_GUARDAR : null };
}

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
 * - La tarjeta guardada de una escena pasa al modo en vivo al elegir una de sus fichas (la tarjeta abierta parte de ella)
 *   o al cerrarla; "Volver al guion" la trae de vuelta. "Guardar como escena" escribe la abierta (`diferenciasDeLoEnVivo`).
 *
 * Ninguna cifra se calcula aquí: la del menú es la de la celda pulsada y la de la tarjeta, la del motor.
 */

import { useCallback, useMemo } from "react";
import type { PedidoDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import type { Resaltado } from "../modelo/contratoVista";
import { causaDeNoGuardar, conTarjeta, PREFIJO_TRAIDO, sinTarjeta, type ContextoEnVivo, type EstadoEnVivo, type PreguntaEnVivo } from "../modelo/consultasEnVivo";
import { POR_EL_TOTAL, type TarjetaParaDibujar } from "../modelo/tarjetaDeDiferencias";
import type { DiferenciasDeEscena, Escena } from "../modelo/tipos";
import { esGrupo } from "../bloques/grupos";
import { claveDeEntrada } from "../escenas/entradas";
import type { EscenaDelPaso } from "../escenas/escenaDelPaso";
import type { Paso } from "../modelo/exploracion";
import type { AccionesDeTarjeta, OpcionDeEscena } from "../escenas/fuente";
import {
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
import { pasoVigente, useVivoStore, type CambioDePaso } from "./useVivoStore";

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
    lado: op.lado,
    variable,
    codigo,
    etiqueta: deLaPregunta ?? (conGrupo ? celda?.etiqueta.split(", ").pop() : celda?.etiqueta) ?? codigo,
    segmento: conGrupo && cruce && celda?.segmento_codigo ? { variable: cruce, codigo: celda.segmento_codigo } : null,
    etiquetaSegmento: conGrupo ? (celda?.segmento_etiqueta ?? null) : null,
    valor: celda?.valor ?? null,
    n: celda?.n ?? null,
    base: conGrupo ? (celda?.denominador ?? null) : (resultado?.base ?? celda?.denominador ?? null),
    // El motor rechaza comparar o filtrar por una agrupación ("Otros", un extremo).
    agrupacion: celda !== null && esGrupo(celda),
  };
}

export type EntradaDeLaOpcion = {
  ctx: ContextoEnVivo;
  escena: Escena;
  /** El paso que se ve y su escena. */
  paso: Paso;
  vista: EscenaDelPaso;
  /** La escena es la del store (lo hecho en vivo es suyo). */
  propia: boolean;
  proponer: (escena: string, estado: EstadoEnVivo, cambio?: CambioDePaso) => void;
  /** La tarjeta guardada de la escena del guion, si tiene una: la abierta en vivo parte de ella mientras llega la suya. */
  guardada: TarjetaParaDibujar | null;
  pedir?: PedirDiferencias;
};

/** La tarjeta abierta en vivo tal como se guarda en la escena (contrato E3, 21.1), o `null` sin una abierta. */
export function diferenciasDeLoEnVivo(vivo: Pick<EstadoEnVivo, "tarjeta">, comparacion: { por: string; otra: string | null } | null): DiferenciasDeEscena | null {
  const t = vivo.tarjeta;
  if (!t || !comparacion) return null;
  return { bloque: t.bloque, lado: t.lado, variable: t.variable, codigo: t.codigo, por: comparacion.por, otra: comparacion.por === POR_EL_TOTAL ? null : comparacion.otra };
}

export function usarOpcionEnVivo({ ctx, escena, paso, vista: viva, propia, proponer, guardada, pedir }: EntradaDeLaOpcion) {
  const vigente: EstadoEnVivo = paso.condiciones;
  const menuGuardado = useVivoStore((s) => s.menu);
  const { abrirMenu, cerrarMenu, fijarComparacion } = useVivoStore.getState();
  const opcion = propia ? menuGuardado : null;
  const t = vigente.tarjeta ?? null;
  const comparacion = propia && t ? paso.comparacion : null;

  const menu: ModeloDelMenu | null = useMemo(
    () =>
      opcion && escena.clase === null
        ? modeloDelMenu({ ctx, escena, vivo: vigente, comparacion, opcion, disposicion: paso.disposicion, enfocables: viva.enfocables.map((g) => g.clave), clave: claveDeEntrada(opcion) })
        : null,
    [opcion, ctx, escena, vigente, comparacion, paso.disposicion, viva.enfocables],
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
        const { tarjeta } = pasoVigente(useVivoStore.getState(), escena.id).condiciones;
        // La misma tarjeta con otro grupo es el mismo paso y no recompone la escena.
        if (tarjeta && tarjeta.bloque === o.bloque && tarjeta.lado === o.lado && tarjeta.variable === o.variable && tarjeta.codigo === o.codigo) fijarComparacion({ por: h.por, otra: h.otra });
        else proponer(escena.id, conTarjeta(vigente, { bloque: o.bloque, lado: o.lado, variable: o.variable, codigo: o.codigo, segmento: o.segmento }), { comparacion: { por: h.por, otra: h.otra } });
      } else if (h.tipo === "foco") proponer(escena.id, vigente, { disposicion: { tipo: "foco", clave: h.clave } });
      else if (h.tipo === "estado") proponer(escena.id, h.estado, h.disposicion ? { disposicion: h.disposicion } : {});
    },
    [cerrarMenu, escena, fijarComparacion, proponer, vigente],
  );

  // La tarjeta: el pedido con lo que se ve (filtros de la escena y de en vivo), el bloque y el grupo elegido.
  const pedido: PedidoDeDiferencias | null = useMemo(() => {
    if (!t || !comparacion) return null;
    // Un gráfico traído en vivo no está en el documento: se pide por su base, sin bloque.
    const traido = t.bloque.startsWith(PREFIJO_TRAIDO);
    return {
      variable: t.variable,
      codigo: t.codigo,
      por: comparacion.por,
      otra: comparacion.por === POR_EL_TOTAL ? null : comparacion.otra,
      corte: corteDeLaTarjeta(viva, t.bloque, t.lado),
      bloque: traido ? null : t.bloque,
      base_datos: traido ? ctx.activa : null,
    };
  }, [t, comparacion, viva, ctx.activa]);
  const rotulo = useCallback((v: string) => ctx.preguntas.get(v)?.nombre ?? v, [ctx.preguntas]);
  const pedida = useDiferencias(pedido, rotulo, pedir);

  const tarjeta: TarjetaParaDibujar | null = useMemo(() => {
    if (!t || !comparacion) return null;
    const corte = variablesDelCorte(ctx, viva, t.bloque, t.lado);
    const pregunta = ctx.preguntas.get(t.variable);
    // Al pasar de la tarjeta guardada a otro grupo, se queda la guardada mientras llegan las cifras: no se vacía. Con un
    // filtro puesto en vivo, no: sus cifras son de otro corte.
    const d = escena.estado.diferencias;
    const deLaGuardada = d && !vigente.filtro.length && d.bloque === t.bloque && d.lado === t.lado && d.variable === t.variable && d.codigo === t.codigo ? (guardada?.tarjeta ?? null) : null;
    const grupos = gruposDeComparar(ctx, t.variable, t.segmento?.variable ?? null).map((v) => ({ por: v, texto: ctx.preguntas.get(v)?.nombre || v, causa: causaDelGrupo(corte, t.variable, v) }));
    return {
      tarjeta: pedida.tarjeta ?? (pedida.carga.estado === "cargando" ? deLaGuardada : null),
      carga: pedida.carga,
      fichas: { grupos, elegida: comparacion.por, otras: (pregunta?.opciones ?? []).filter((o) => o.codigo !== t.codigo), otra: comparacion.otra },
      opcion: { etiqueta: pregunta?.opciones.find((o) => o.codigo === t.codigo)?.etiqueta ?? t.codigo, pregunta: pregunta?.nombre ?? "" },
    };
  }, [t, comparacion, ctx, viva, pedida, escena, guardada, vigente.filtro.length]);

  const alFicha = useCallback(
    (por: string, otra: string | null) => {
      const c = pasoVigente(useVivoStore.getState(), escena.id).comparacion;
      if (!c) return;
      // "Con otra respuesta" desde "Con el total" se parte por el primer grupo que cabe.
      const primero = tarjeta?.fichas.grupos.find((g) => g.causa === null)?.por ?? null;
      const porFinal = otra && por === POR_EL_TOTAL ? primero : por;
      if (!porFinal) return;
      fijarComparacion({ por: porFinal, otra: porFinal === POR_EL_TOTAL ? null : otra });
    },
    [fijarComparacion, tarjeta, escena.id],
  );

  const cerrarTarjeta = useCallback(() => {
    if (!vigente.tarjeta || escena.clase !== null) return;
    proponer(escena.id, sinTarjeta(vigente, escena));
  }, [vigente, escena, proponer]);

  // La tarjeta guardada que se ve: una ficha la abre en vivo con ese grupo; cerrarla también es fuera del guion.
  const d = viva.escena.estado.diferencias;
  const primerGrupo = guardada?.fichas.grupos.find((g) => g.causa === null)?.por ?? null;
  const accionesDeLaGuardada: AccionesDeTarjeta | null = useMemo(() => {
    if (!d || escena.clase !== null) return null;
    return {
      alFicha: (por, otra) => {
        const porFinal = otra && por === POR_EL_TOTAL ? primerGrupo : por;
        if (!porFinal) return;
        proponer(escena.id, conTarjeta(vigente, { bloque: d.bloque, lado: d.lado, variable: d.variable, codigo: d.codigo, segmento: null }), { comparacion: { por: porFinal, otra: porFinal === POR_EL_TOTAL ? null : otra } });
      },
      alCerrar: () => proponer(escena.id, sinTarjeta(vigente, escena)),
    };
  }, [d, escena, vigente, proponer, primerGrupo]);
  const vista = t ?? d;
  const opcionDeLaTarjeta = useMemo(() => (vista ? { bloque: vista.bloque, lado: vista.lado, codigo: vista.codigo } : null), [vista]);

  const resaltados = useMemo(() => {
    const out: Record<string, Resaltado> = {};
    if (vigente.resaltada) out[vigente.resaltada.bloque] = { variable: vigente.resaltada.variable, codigo: vigente.resaltada.codigo };
    if (t) out[claveDeEntrada(t)] = { variable: t.variable, codigo: t.codigo };
    if (opcion) out[claveDeEntrada(opcion)] = { variable: opcion.variable, codigo: opcion.codigo };
    return out;
  }, [vigente.resaltada, t, opcion]);

  return {
    menu,
    alOpcion,
    elegirDelMenu,
    cerrarMenu,
    tarjeta,
    alFicha,
    cerrarTarjeta,
    guardada: accionesDeLaGuardada,
    opcionDeLaTarjeta,
    resaltados,
    causaSinGuardar: causaDeNoGuardar(viva.escena, vigente),
    diferencias: diferenciasDeLoEnVivo(vigente, comparacion),
    /** La tarjeta que se ve y el pedido con que llegó, para no volver a pedirla al guardarla. */
    pedida: pedido && pedida.carga.estado === "listo" ? { pedido, tarjeta: pedida.tarjeta } : null,
  };
}

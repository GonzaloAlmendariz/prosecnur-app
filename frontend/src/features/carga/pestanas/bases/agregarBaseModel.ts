// "Agregar base" (Carga › Bases, R2): un solo recorrido por pasos. Primero el
// origen, después lo que ese origen pide. Qué orígenes se ofrecen depende de la
// relación entre las bases: con una base, los cuatro de la carga simple; con
// bases separadas, los seis de "Bases del estudio"; con una base integrada o
// bases independientes, el asistente de varias fuentes o varias encuestas que
// ya existía, más Monitoreo y el archivo .sav.
//
// El paso vive en la dirección: `panel=agregar-base` elige el origen y
// `panel=agregar-base&foco=<origen>` abre ese origen. Así cada origen se enlaza
// y se audita sin pulsar nada.

import { conNivel } from "../../../../lib/navegacion/direccion";
import type { MultiBaseStrategy } from "../../store";
import { PANEL_AGREGAR_BASE, PANEL_AGREGAR_FUENTE, PANEL_RELACION } from "../../panelesCarga";
import { PANEL_COMPARAR_FUENTES, focoAlCerrar } from "../../fuentes/compararFuentesModel";

export type OrigenDeAlta = "formulario" | "surveymonkey" | "kobo" | "archivos" | "sav" | "monitoreo" | "varias";

export const ORIGENES_DE_ALTA: readonly OrigenDeAlta[] = ["formulario", "surveymonkey", "kobo", "archivos", "sav", "monitoreo", "varias"];

export type OpcionDeOrigen = { id: OrigenDeAlta; rotulo: string; ayuda: string };

const OPCION: Record<Exclude<OrigenDeAlta, "varias">, OpcionDeOrigen> = {
  formulario: { id: "formulario", rotulo: "Formulario publicado", ayuda: "Un formulario de Formularios con sus respuestas" },
  surveymonkey: { id: "surveymonkey", rotulo: "SurveyMonkey", ayuda: "Una encuesta de tu cuenta" },
  kobo: { id: "kobo", rotulo: "KoboToolbox", ayuda: "Un proyecto de tu cuenta" },
  archivos: { id: "archivos", rotulo: "Archivos", ayuda: "Formulario y respuestas desde tu equipo" },
  sav: { id: "sav", rotulo: "Archivo .sav", ayuda: "Solo el .sav, sin formulario" },
  monitoreo: { id: "monitoreo", rotulo: "Monitoreo", ayuda: "El trabajo de campo que sigue el proyecto" },
};

/** El asistente que monta varias bases o fuentes a la vez, según la relación. */
const VARIAS: Record<MultiBaseStrategy, OpcionDeOrigen> = {
  separate: { id: "varias", rotulo: "Varias bases desde archivos", ayuda: "Un formulario y sus respuestas por base" },
  integrated: { id: "varias", rotulo: "Varias fuentes en una base", ayuda: "Formularios compatibles que se leen juntos" },
  independent: { id: "varias", rotulo: "Varias encuestas a la vez", ayuda: "Encuestas de SurveyMonkey con reglas comunes" },
};

export function origenesDeAlta({
  varias,
  estrategia,
  hayPublicados,
}: {
  varias: boolean;
  estrategia: MultiBaseStrategy;
  hayPublicados: boolean;
}): OpcionDeOrigen[] {
  if (!varias) return [OPCION.archivos, OPCION.surveymonkey, OPCION.kobo, OPCION.monitoreo];
  if (estrategia === "separate") {
    return [
      ...(hayPublicados ? [OPCION.formulario] : []),
      OPCION.surveymonkey,
      OPCION.kobo,
      OPCION.archivos,
      OPCION.sav,
      OPCION.monitoreo,
      VARIAS.separate,
    ];
  }
  return [VARIAS[estrategia], OPCION.monitoreo, OPCION.sav];
}

/** El rótulo y el tope del número previsto, según el asistente (topes de `CargaSourcesPlan`). */
export function entradasPrevistasDe(estrategia: MultiBaseStrategy): { rotulo: string; maximo: number } {
  if (estrategia === "integrated") return { rotulo: "Fuentes previstas", maximo: 16 };
  if (estrategia === "independent") return { rotulo: "Bases previstas", maximo: 10 };
  return { rotulo: "Bases previstas", maximo: 16 };
}

/**
 * El número previsto que ve el usuario, coherente con lo que el asistente
 * dibuja. Con bases separadas el asistente de archivos siempre deja un lugar
 * libre tras las bases que ya existen (`CargaManualBaseLanes`): el número no
 * baja de ahí, así "Bases previstas" dice lo mismo que la lista de abajo.
 */
export function previstasVisibles({
  estrategia,
  previstas,
  existentes,
}: {
  estrategia: MultiBaseStrategy;
  previstas: number;
  existentes: number;
}): { valor: number; minimo: number } {
  const minimo = estrategia === "separate" ? existentes + 1 : Math.max(1, existentes);
  return { valor: Math.max(previstas, minimo), minimo };
}

/** La ayuda del número previsto: sus topes y lo que resulta. */
export function ayudaDeEntradas(estrategia: MultiBaseStrategy, minimo: number, maximo: number, existentes: number): string {
  const topes = `Entre ${minimo} y ${maximo}`;
  if (estrategia === "integrated") return `${topes}; se unen en una base.`;
  if (existentes <= 0) return `${topes}.`;
  return existentes === 1 ? `${topes}; 1 base ya está en el estudio.` : `${topes}; ${existentes} bases ya están en el estudio.`;
}

/** Un número tecleado, entero y dentro de los topes. */
export function acotarEntradas(valor: number, minimo: number, maximo: number): number {
  if (!Number.isFinite(valor)) return minimo;
  return Math.min(maximo, Math.max(minimo, Math.trunc(valor)));
}

function params(search: string): URLSearchParams {
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

/** El origen que pide la dirección, o `null` si el recorrido está en el primer paso o cerrado. */
export function origenDeLaDireccion(search: string): OrigenDeAlta | null {
  const p = params(search);
  if (p.get("panel") !== PANEL_AGREGAR_BASE.id) return null;
  const foco = (p.get("foco") ?? "").trim().split(SEPARADOR_DE_PASO)[0];
  return (ORIGENES_DE_ALTA as readonly string[]).includes(foco) ? (foco as OrigenDeAlta) : null;
}

/**
 * Con una base, "Archivos" tiene un paso por archivo, y el paso también vive en
 * la dirección: `foco=archivos~respuestas`. Sin paso (`foco=archivos`) se entra
 * al que corresponde según lo que la base ya tiene (`pasoAlEntrar`).
 */
export type PasoDeArchivos = "formulario" | "respuestas";
const SEPARADOR_DE_PASO = "~";

/** El paso que pide la dirección; `null` si no lo dice. */
export function pasoDeLaDireccion(search: string): PasoDeArchivos | null {
  if (origenDeLaDireccion(search) !== "archivos") return null;
  const paso = (params(search).get("foco") ?? "").trim().split(SEPARADOR_DE_PASO)[1];
  return paso === "formulario" || paso === "respuestas" ? paso : null;
}

/** El paso al entrar sin uno en la dirección: con solo el formulario cargado, las respuestas; si no, el formulario. */
export function pasoAlEntrar(estado: { tieneFormulario: boolean; tieneRespuestas: boolean }): PasoDeArchivos {
  return estado.tieneFormulario && !estado.tieneRespuestas ? "respuestas" : "formulario";
}

/**
 * La base del inspector: el `foco`, salvo cuando un panel lo usa para su propio
 * objeto. El recorrido de alta lo usa para el origen (sin inspector); "Comparar
 * fuentes" para el par `a~b`, y entonces la base es la que estaba enfocada al
 * abrirlo (estado de la navegación), para que el inspector siga abierto debajo.
 */
export function focoDelInspector(panel: string | null, foco: string | null, estado?: unknown): string | null {
  if (panel === PANEL_AGREGAR_BASE.id) return null;
  if (esFocoParaAgregar(foco)) return null;
  if (panel === PANEL_COMPARAR_FUENTES.id) return focoAlCerrar(estado);
  return foco?.trim() || null;
}

/** Abre el recorrido de alta, en el primer paso o en un origen. */
export function searchConAgregarBase(search: string, origen: OrigenDeAlta | null, paso?: PasoDeArchivos): string {
  const foco = origen && paso ? `${origen}${SEPARADOR_DE_PASO}${paso}` : origen;
  return conNivel(conNivel(search, "panel", PANEL_AGREGAR_BASE.id), "foco", foco);
}

/** Abre el inspector de una base (o lo cierra con `null`). */
export function searchConInspector(search: string, base: string | null): string {
  const p = params(search);
  const sinPanel = p.get("panel") === PANEL_AGREGAR_BASE.id ? conNivel(search, "panel", null) : search;
  return conNivel(sinPanel, "foco", base);
}

/** Cierra un panel que usa `foco` para su propio objeto (el origen del alta). */
export function searchSinPanelNiFoco(search: string): string {
  return conNivel(conNivel(search, "panel", null), "foco", null);
}

/** Abre "Agregar una fuente" para una base; el inspector de esa base queda debajo. */
export function searchConAgregarFuente(search: string, base: string): string {
  return conNivel(conNivel(search, "panel", PANEL_AGREGAR_FUENTE.id), "foco", base);
}

/** Abre la relación entre las bases sin tocar la base enfocada. */
export function searchConRelacion(search: string): string {
  return conNivel(search, "panel", PANEL_RELACION.id);
}

/**
 * El `foco` de la relación abierta para agregar otra base (2.5 del checklist de
 * la subida): `~agregar`, o `~agregar~<origen>` si se pidió desde un origen.
 * Empieza con `~`, que un nombre de base no lleva (es el separador del par de
 * "Comparar fuentes"), para no confundirse con la base enfocada.
 */
const FOCO_PARA_AGREGAR = "~agregar";

function esFocoParaAgregar(foco: string | null): boolean {
  const limpio = (foco ?? "").trim();
  return limpio === FOCO_PARA_AGREGAR || limpio.startsWith(`${FOCO_PARA_AGREGAR}~`);
}

/** Cerrada la relación, su `foco` para agregar no queda en la dirección; `null` si no hay nada que limpiar. */
export function searchSinFocoParaAgregar(search: string): string | null {
  const p = params(search);
  if (p.get("panel") === PANEL_RELACION.id || !esFocoParaAgregar(p.get("foco"))) return null;
  return conNivel(search, "foco", null);
}

/** Abre la relación para agregar otra base, con el origen pedido si lo hay. */
export function searchConRelacionParaAgregar(search: string, origen: OrigenDeAlta | null): string {
  return conNivel(searchConRelacion(search), "foco", origen ? `${FOCO_PARA_AGREGAR}~${origen}` : FOCO_PARA_AGREGAR);
}

/**
 * Si la relación se abrió para agregar otra base: `{ origen }` (el origen pedido
 * o `null`). Abierta desde "Cambiar", `null`: sin línea de causa ni continuación.
 */
export function altaPedidaEnLaRelacion(search: string): { origen: OrigenDeAlta | null } | null {
  const p = params(search);
  if (p.get("panel") !== PANEL_RELACION.id) return null;
  const foco = (p.get("foco") ?? "").trim();
  if (!esFocoParaAgregar(foco)) return null;
  const pedido = foco.slice(FOCO_PARA_AGREGAR.length + 1);
  return { origen: (ORIGENES_DE_ALTA as readonly string[]).includes(pedido) ? (pedido as OrigenDeAlta) : null };
}

/**
 * Tras preparar el estudio para varias bases desde la relación abierta para
 * agregar: el recorrido "Agregar base", en el origen pedido si la relación
 * elegida lo ofrece y, si no, en el paso Origen.
 */
export function searchTrasPrepararParaAgregar(search: string, origen: OrigenDeAlta | null, estrategia: MultiBaseStrategy): string {
  const ofrecido = origen !== null && origenesDeAlta({ varias: true, estrategia, hayPublicados: false }).some((o) => o.id === origen);
  return searchConAgregarBase(search, ofrecido ? origen : null);
}

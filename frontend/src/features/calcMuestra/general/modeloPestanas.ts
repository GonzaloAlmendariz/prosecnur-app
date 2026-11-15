/**
 * Pestañas de Muestra general y Acreditación (E15 · aulas como patrón): qué
 * pestaña está activa, cuál abre por defecto y adónde lleva la siguiente
 * condición de la cabecera. Puro: la dirección entra como texto y sale como
 * texto; el componente sólo lo conecta a React Router.
 */
import {
  CALC_MUESTRA_ACREDITACION_PESTANAS,
  CALC_MUESTRA_GENERAL_PESTANAS,
  type PestanaCalcMuestraUniversidad,
} from "../../../lib/navegacion/catalogos/calcMuestra";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import type { CalcMuestraComponente } from "../../../api/calcMuestra";
import type { CalcMuestraGeneralCorrida, CalcMuestraGeneralMarco } from "../../../api/calcMuestraGeneral";
import { nDelMarco, requisitosReporteAcreditacion, vigenciaSorteo, type AccionSiguiente } from "./bandaDisenoModelo";
import { modalidadDeTecnica } from "./modelo";
import { hayResultado, type ModoMesa } from "./secciones";

export type PestanaMesa = PestanaCalcMuestraUniversidad;

/** Las pestañas que declara el manifiesto para esa sección; vacío si no se parte. */
export function pestanasDeSeccion(modo: ModoMesa, seccion: string): readonly PestanaMesa[] {
  if (modo === "acreditacion") {
    return seccion === "seleccion" ? CALC_MUESTRA_ACREDITACION_PESTANAS.seleccion : [];
  }
  if (seccion === "marco" || seccion === "metodo" || seccion === "seleccion") {
    return CALC_MUESTRA_GENERAL_PESTANAS[seccion];
  }
  return [];
}

/**
 * La pestaña activa: la de la dirección si la sección la declara (un enlace
 * pegado aterriza donde dice); si no, la que la mesa propone por defecto; y
 * como piso, la primera.
 */
export function resolverPestana(
  pedida: string | null | undefined,
  pestanas: readonly Pick<PestanaMesa, "id">[],
  porDefecto?: string | null,
): string {
  if (pedida && pestanas.some((p) => p.id === pedida)) return pedida;
  if (porDefecto && pestanas.some((p) => p.id === porDefecto)) return porDefecto;
  return pestanas[0]?.id ?? "";
}

/** Marco de Muestra general: con el marco declarado se abre en su archivo (P3). */
export function pestanaPorDefectoMarco(hayMarcoDeclarado: boolean): string {
  return hayMarcoDeclarado ? "marco-archivo" : "marco-forma";
}

/** Selección de un actor: sin su archivo, primero el archivo; con él, el sorteo. */
export function pestanaPorDefectoActor(conMarco: boolean): string {
  return conMarco ? "seleccion-sorteo" : "seleccion-marco";
}

/** Id del tab del rail y de su panel: estables por sección para `aria-*`. */
export function idTabMesa(seccion: string, pestana: string): string {
  return `cmg-tab-${seccion}-${pestana}`;
}

export function idPanelMesa(seccion: string): string {
  return `cmg-panel-${seccion}`;
}

/** El `search` con sección y pestaña escritas; el `foco` se conserva. */
export function searchConSeccionYPestana(search: string, seccion: string, pestana: string | null): string {
  const conSeccion = searchConNivel(search, "seccion", seccion);
  return pestana ? conNivel(conSeccion, "pestana", pestana) : conSeccion;
}

export type EnlaceSiguiente = { etiqueta: string; seccion: string; pestana: string | null };

/**
 * Adónde lleva la siguiente condición (P4, patrones 9–10 de aulas): la
 * cabecera no ejecuta nada, enlaza con la pestaña donde se resuelve. Calcular
 * vive en Método › Parámetros (Muestra general) o en Actores (Acreditación,
 * donde se declaran N, canal y meta); sortear, en Selección › Sorteo.
 *
 * `null` cuando ya se está donde se resuelve: un enlace a sí mismo no dice nada.
 */
export function enlaceSiguiente(
  modo: ModoMesa,
  accion: AccionSiguiente | null,
  actual: { seccion: string; pestana: string | null },
): EnlaceSiguiente | null {
  if (!accion) return null;
  const destino = destinoDeAccion(modo, accion);
  if (destino.seccion !== actual.seccion) return destino;
  if (!destino.pestana || destino.pestana === actual.pestana) return null;
  // Ya en la sección: «Ir a Selección» no dice nada; se nombra la pestaña.
  const label = pestanasDeSeccion(modo, destino.seccion).find((p) => p.id === destino.pestana)?.label;
  return label && accion.tipo !== "calcular" ? { ...destino, etiqueta: `Ir a ${label}` } : destino;
}

function destinoDeAccion(modo: ModoMesa, accion: AccionSiguiente): EnlaceSiguiente {
  if (accion.tipo === "calcular") {
    return modo === "acreditacion"
      ? { etiqueta: "Calcular en Meta", seccion: "meta", pestana: null }
      : { etiqueta: "Calcular en Parámetros", seccion: "metodo", pestana: "metodo-parametros" };
  }
  const pestana = pestanaDestino(modo, accion.seccion);
  return { etiqueta: accion.etiqueta, seccion: accion.seccion, pestana };
}

function pestanaDestino(modo: ModoMesa, seccion: string): string | null {
  if (seccion === "seleccion") return "seleccion-sorteo";
  if (modo === "marco_disponible" && seccion === "marco") return "marco-archivo";
  return null;
}


/**
 * Estado de una pestaña (C5, oleada 2): sale de que la superficie tenga su
 * contenido, no de que la mesa haya leído. Decía "Listo" en todas, también
 * sobre "Falta el marco muestral" y "Todavía no hay selección". `null` es una
 * pestaña sin empezar: no dice estado.
 */
export type EstadoPestana = "listo" | "parcial" | "atencion" | null;

export type ContenidoDeLaMesa = {
  /** Se eligió la forma del marco (Muestra general). */
  formaElegida: boolean;
  /** Hay archivo de unidades declarado en el motor. */
  archivoDeclarado: boolean;
  /** N del marco (archivo o declarado a mano). */
  N: number;
  /** La ficha tiene nombre del estudio. */
  fichaConTitulo: boolean;
  /** Hay un n calculado. */
  calculado: boolean;
  /** La técnica reparte el n por estratos y hay más de un estrato. */
  estratifica: boolean;
  /** La técnica selecciona unidades (da π o un orden de contacto). */
  sorteable: boolean;
  /** Vigencia de la última selección. */
  sorteo: "sin-sorteo" | "vigente" | "desactualizado";
};

function estadoDeSorteo(c: ContenidoDeLaMesa): EstadoPestana {
  if (!c.sorteable || c.sorteo === "sin-sorteo") return null;
  return c.sorteo === "vigente" ? "listo" : "atencion";
}

export function estadoDePestana(pestana: string, c: ContenidoDeLaMesa): EstadoPestana {
  switch (pestana) {
    case "marco-forma":
      return c.formaElegida ? "listo" : null;
    case "marco-archivo":
    case "seleccion-marco":
      if (c.archivoDeclarado) return "listo";
      return c.N > 0 ? "parcial" : null;
    case "marco-ficha":
      return c.fichaConTitulo ? "listo" : null;
    case "metodo-tecnica":
      return c.N > 0 ? "listo" : null;
    case "metodo-parametros":
      if (c.calculado) return "listo";
      return c.N > 0 ? "parcial" : null;
    case "metodo-memoria":
      return c.calculado ? "listo" : null;
    case "metodo-estratos":
      return c.estratifica && c.calculado ? "listo" : null;
    case "seleccion-sorteo":
    case "seleccion-corrida":
    case "seleccion-unidades":
      return estadoDeSorteo(c);
    default:
      return null;
  }
}

/** El estado de cada pestaña de la sección, por id. */
export function estadosDePestanas(
  pestanas: readonly Pick<PestanaMesa, "id">[],
  c: ContenidoDeLaMesa,
): Record<string, EstadoPestana> {
  return Object.fromEntries(pestanas.map((p) => [p.id, estadoDePestana(p.id, c)]));
}

/**
 * Rótulo de cada pestaña en el indicador de pasos de la sección (3.5, 4.12):
 * la palabra que la maqueta pone bajo la cabecera, no el título entero.
 */
const ROTULO_DE_PASO: Readonly<Record<string, string>> = {
  "marco-forma": "Forma",
  "marco-archivo": "Archivo",
  "marco-ficha": "Ficha",
  "metodo-tecnica": "Técnica",
  "metodo-parametros": "Parámetros",
  "metodo-memoria": "Cálculo del n",
  "metodo-estratos": "Estratos",
  "seleccion-marco": "Archivo",
  "seleccion-sorteo": "Selección aleatoria",
  "seleccion-corrida": "Resumen",
  "seleccion-unidades": "Unidades",
};

export type PasoDeSeccion = { id: string; n: number; rotulo: string; actual: boolean; hecho: boolean };

/** Los pasos de la sección: uno por pestaña, en su orden, con el actual y los hechos. */
export function pasosDeSeccion(
  pestanas: readonly Pick<PestanaMesa, "id" | "label">[],
  activa: string,
  estados: Readonly<Record<string, EstadoPestana>> = {},
): PasoDeSeccion[] {
  return pestanas.map((p, i) => ({
    id: p.id,
    n: i + 1,
    rotulo: ROTULO_DE_PASO[p.id] ?? p.label,
    actual: p.id === activa,
    hecho: p.id !== activa && estados[p.id] === "listo",
  }));
}

/**
 * Lo que tiene la mesa de un componente (el único de Muestra general o el
 * actor en foco de Barridos por grupo), leído con las mismas definiciones que
 * la banda y la barra "Siguiente": N, cálculo y vigencia de la selección.
 */
export function contenidoDeLaMesa(args: {
  comp: CalcMuestraComponente | null;
  marco: CalcMuestraGeneralMarco | null;
  corrida: CalcMuestraGeneralCorrida | null;
  formaElegida?: boolean;
  fichaConTitulo?: boolean;
}): ContenidoDeLaMesa {
  const { comp, marco, corrida } = args;
  const vigencia = vigenciaSorteo({ comp, corrida, marco }).estado;
  return {
    formaElegida: Boolean(args.formaElegida),
    archivoDeclarado: Boolean(marco),
    N: nDelMarco(comp, marco),
    fichaConTitulo: Boolean(args.fichaConTitulo),
    calculado: Boolean(comp && hayResultado([comp])),
    estratifica: Boolean(comp && (comp.tecnica === "prob_estratificado" || (comp.marco?.estratos?.length ?? 0) > 1)),
    sorteable: Boolean(comp && modalidadDeTecnica(comp.tecnica) !== "sin_sorteo"),
    sorteo: vigencia,
  };
}

/**
 * Barridos por grupo, secciones sin pestañas (D12): Actores, Meta y Contexto
 * llevan la cabecera de sección con su estado, que sale del contenido como el
 * de las pestañas. Los conteos usan las definiciones de los requisitos del
 * reporte (`requisitosReporteAcreditacion`): una sola lectura de N y cálculo.
 */
/** Secciones de Barridos por grupo sin pestañas que llevan cabecera visible: su `h2` nombra la región. */
export const SECCIONES_CON_CABECERA_BARRIDOS = ["actores", "meta", "contexto"] as const;
export type SeccionConCabeceraBarridos = (typeof SECCIONES_CON_CABECERA_BARRIDOS)[number];

export function tieneCabeceraVisible(seccion: string): seccion is SeccionConCabeceraBarridos {
  return (SECCIONES_CON_CABECERA_BARRIDOS as readonly string[]).includes(seccion);
}

/** `id` del `h2` visible de la sección, al que apunta su `aria-labelledby`. */
export function idTituloSeccionBarridos(seccion: SeccionConCabeceraBarridos): string {
  return `cmg-seccion-${seccion}-titulo`;
}

export type ContenidoDeBarridos = {
  /** Actores declarados. */
  actores: number;
  /** Actores con canal definido (no "Por definir"). */
  conCanal: number;
  /** Actores con N en su marco. */
  conN: number;
  /** Actores con n calculado. */
  calculados: number;
  /** Requisitos del reporte y cuántos están completos. */
  requisitos: number;
  requisitosListos: number;
};

export function contenidoDeBarridos(args: {
  componentes: readonly CalcMuestraComponente[];
  titulo: string;
  institucion: string;
  fuente: string;
  alcance: string;
}): ContenidoDeBarridos {
  const { componentes } = args;
  const requisitos = requisitosReporteAcreditacion(args);
  return {
    actores: componentes.length,
    conCanal: componentes.filter((c) => c.canal_recojo !== "sin_definir").length,
    conN: componentes.filter((c) => nDelMarco(c, null) > 0).length,
    calculados: componentes.filter((c) => hayResultado([c])).length,
    requisitos: requisitos.length,
    requisitosListos: requisitos.filter((r) => r.listo).length,
  };
}

export function estadoDeSeccionBarridos(seccion: string, c: ContenidoDeBarridos): EstadoPestana {
  switch (seccion) {
    case "actores":
      if (c.actores === 0) return null;
      return c.conCanal === c.actores ? "listo" : "parcial";
    case "meta":
      if (c.actores === 0) return null;
      if (c.calculados === c.actores) return "listo";
      return c.calculados > 0 || c.conN > 0 ? "parcial" : null;
    case "contexto":
      if (c.requisitosListos === 0) return null;
      return c.requisitosListos === c.requisitos ? "listo" : "parcial";
    default:
      return null;
  }
}

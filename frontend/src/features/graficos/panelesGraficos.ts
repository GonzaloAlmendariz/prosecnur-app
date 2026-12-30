import { conNivel } from "../../lib/navegacion/direccion";
import { panelAbiertoEn, searchConPanel, type PanelDeclarado } from "../../lib/navegacion/paneles";
import { PANEL_EMPAREJADO } from "./laminas/emparejado/panelEmparejado";
import { PANEL_GUIAS_LAMINA } from "./laminas/guias/panelGuias";
import { PANEL_TIPO_GRAFICO, PANEL_TIPO_LAMINA } from "./laminas/selectores/panelesSelectores";
import { PANEL_REPETIR_LAMINA } from "./laminas/repetir/panelRepetir";

/**
 * Paneles retirados (G10, decisión de Gonzalo del 2026-11-14): la Biblioteca de modelos (`panel=biblioteca-slides`) se
 * retiró y se inserta con el selector de Tipo de lámina. Un enlace guardado con el id viejo abre el selector en Láminas;
 * el id viejo se lee y nunca se escribe.
 */
export const PANELES_RETIRADOS_GRAFICOS: Readonly<Record<string, PanelDeclarado>> = {
  "biblioteca-slides": PANEL_TIPO_LAMINA,
  // G15 (19-12): la Biblioteca de graficadores (solo consulta, con otras familias) sale; el catálogo único es "Tipo de
  // gráfico", ordenado por forma.
  "biblioteca-graficadores": PANEL_TIPO_GRAFICO,
  // G3 (19-12): "Armar el resumen ejecutivo" sale; las láminas se agregan con "Tipo de lámina" y los gráficos de
  // conjunto viven en la familia Síntesis del catálogo de gráficos.
  "resumen-ejecutivo": PANEL_TIPO_LAMINA,
};

/** El `search` que reemplaza a un panel retirado, o `null` si la dirección no pide ninguno. */
export function searchDePanelRetirado(search: string): string | null {
  const retirado = Object.entries(PANELES_RETIRADOS_GRAFICOS)
    .find(([id, panel]) => panelAbiertoEn(search, { ...panel, id, alias: undefined }));
  if (!retirado) return null;
  const reemplazo = retirado[1];
  // Los selectores de tipo viven en la pestaña Láminas: el enlace viejo podía venir de cualquier pestaña.
  return searchConPanel(conNivel(search, "pestana", "laminas"), reemplazo);
}

/** Estructura del informe en la pestaña Láminas: lateral izquierdo, excluyente con el inspector (F6.1). */
export const PANEL_ESTRUCTURA_LAMINAS: PanelDeclarado = {
  id: "estructura",
  label: "Estructura del informe",
  clase: "sideover",
};

/** Inspector de la pestaña Láminas: lateral derecho (sideover en el compacto), excluyente con la Estructura (F6.1). */
export const PANEL_INSPECTOR_LAMINA: PanelDeclarado = {
  id: "inspector",
  label: "Ajustes de la lámina",
  clase: "sideover",
};

/** Avisos del informe en la pestaña Láminas: lo que bloquea exportar, lo que conviene revisar y lo que dijo el motor. */
export const PANEL_AVISOS_INFORME: PanelDeclarado = {
  id: "avisos",
  label: "Avisos del informe",
  clase: "sideover",
};

/** «Armar desde…» (planes sugeridos, perfiles y sincronizar equivalencias): popover direccionable (A5 rebanada 2b). */
export const PANEL_ARMAR_DESDE: PanelDeclarado = {
  id: "armar-desde",
  label: "Armar desde un plan sugerido",
  clase: "popover",
};

/** Biblioteca de íconos de un capítulo del índice (A5 rebanada 2b). */
export const PANEL_ICONOS: PanelDeclarado = {
  id: "iconos",
  label: "Íconos del índice",
  clase: "dialogo",
};

/** Biblioteca de íconos de un actor consultado de la lámina de objetivo (Gonzalo, 2026-10-13). */
export const PANEL_ICONO_ACTOR: PanelDeclarado = {
  id: "icono-actor",
  label: "Ícono del actor",
  clase: "dialogo",
};

/** Plan portátil (C11) desde el menú ⋯ de Láminas: exportar, inspeccionar y aplicar el paquete (decisión 10). */
export const PANEL_PLAN_PORTATIL: PanelDeclarado = {
  id: "plan-portatil",
  label: "Plan portátil",
  clase: "dialogo",
};

/** Exportar o importar el plan por secciones en JSON (C12) desde el menú ⋯ de Láminas (decisión 10). */
export const PANEL_SECCIONES_JSON: PanelDeclarado = {
  id: "secciones-json",
  label: "Exportar o importar secciones",
  clase: "dialogo",
};

/** W8: el Word real, generado y convertido en páginas, desde la pestaña Word. */
export const PANEL_PREVIA_WORD: PanelDeclarado = {
  id: "previa-word",
  label: "Vista previa del Word",
  clase: "dialogo",
};

/** Atajos de teclado de Gráficos (tecla «?»): `?panel=atajos`. */
export const PANEL_ATAJOS_GRAFICOS: PanelDeclarado = {
  id: "atajos",
  label: "Atajos de teclado",
  clase: "dialogo",
};

/**
 * Diferencias entre grupos (ADR 0128). La regla del estudio, una para láminas, Word y tablas de cruces:
 * `?panel=diferencias-regla` (diálogo, desde el inspector o la revisión).
 */
export const PANEL_DIFERENCIAS_REGLA: PanelDeclarado = {
  id: "diferencias-regla",
  label: "Regla de diferencias del estudio",
  clase: "dialogo",
};

/**
 * «Por qué» de las marcas de una lámina: capa anclada con el par elegido y la tabla de pares. La lámina la dice `foco`
 * (`?foco=<slide.id>&panel=diferencias-lamina`); el par elegido es estado efímero del feature, no de la dirección.
 */
export const PANEL_DIFERENCIAS_LAMINA: PanelDeclarado = {
  id: "diferencias-lamina",
  label: "Motivo de la marca",
  clase: "popover",
};

/** Revisión en lote de las diferencias del informe: `?panel=diferencias` (sideover, desde el menú ⋯ de Láminas). */
export const PANEL_DIFERENCIAS_INFORME: PanelDeclarado = {
  id: "diferencias",
  label: "Diferencias del informe",
  clase: "sideover",
};

/**
 * Datos del informe que no son de una lámina (G8, G12 y G13): los públicos, la medición anterior escrita y las
 * ediciones por actor. `?panel=datos-informe` (diálogo, desde la pestaña Informe, en Comparaciones).
 */
export const PANEL_DATOS_INFORME: PanelDeclarado = {
  id: "datos-informe",
  label: "Datos del informe",
  clase: "dialogo",
};

/** Mediciones anteriores (ADR 0171), en la pestaña Informe: elegir preguntas, agregar una medición y pegar una tabla. */
export const PANEL_PREGUNTAS_COMPARADAS: PanelDeclarado = { id: "preguntas-comparadas", label: "Agregar preguntas que se comparan", clase: "dialogo" };
export const PANEL_AGREGAR_MEDICION: PanelDeclarado = { id: "agregar-medicion", label: "Agregar una medición", clase: "dialogo" };
export const PANEL_PEGAR_MEDICIONES: PanelDeclarado = { id: "pegar-mediciones", label: "Pegar mediciones desde Excel", clase: "dialogo" };

/** Explicación del alcance del informe ("Un informe conjunto (N bases)") en la cabecera de Gráficos: popover. */
export const PANEL_ALCANCE_INFORME: PanelDeclarado = {
  id: "alcance-informe",
  label: "Alcance del informe",
  clase: "popover",
};

export const PANELES_GRAFICOS = [
  PANEL_ESTRUCTURA_LAMINAS,
  PANEL_INSPECTOR_LAMINA,
  PANEL_AVISOS_INFORME,
  PANEL_TIPO_LAMINA,
  PANEL_TIPO_GRAFICO,
  PANEL_EMPAREJADO,
  PANEL_GUIAS_LAMINA,
  PANEL_ARMAR_DESDE,
  PANEL_ICONOS,
  PANEL_ICONO_ACTOR,
  PANEL_PLAN_PORTATIL,
  PANEL_SECCIONES_JSON,
  PANEL_PREVIA_WORD,
  PANEL_ATAJOS_GRAFICOS,
  PANEL_DIFERENCIAS_REGLA,
  PANEL_DIFERENCIAS_LAMINA,
  PANEL_DIFERENCIAS_INFORME,
  PANEL_DATOS_INFORME,
  PANEL_PREGUNTAS_COMPARADAS,
  PANEL_AGREGAR_MEDICION,
  PANEL_PEGAR_MEDICIONES,
  PANEL_REPETIR_LAMINA,
  PANEL_ALCANCE_INFORME,
] as const satisfies readonly PanelDeclarado[];

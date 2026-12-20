import type { PanelDeclarado } from "../../lib/navegacion/paneles";

/**
 * Analítica › Variables excluidas (U5, checklist entregables-hsyvbg-2026-10-13).
 *
 * Las variables que no salen en ningún entregable de Analítica ni en los
 * comparativos, para la base activa. Se abre con `?panel=excluidas` desde
 * cualquier pestaña de Analítica (`/analitica?pestana=datos&panel=excluidas`);
 * Carga lo enlaza cuando una base preparada fuera retira variables (ADR 0100).
 * Vive en el manifiesto porque el QA visual recorre esa lista.
 */
export const PANEL_VARIABLES_EXCLUIDAS: PanelDeclarado = {
  id: "excluidas",
  label: "Variables excluidas",
  clase: "sideover",
};

/**
 * Analítica › Universo de análisis: el universo de análisis de cada base (antes
 * vivía en Validación › Reglas del formulario; Gonzalo, 2026-10-16: «debería
 * ser algo de Analítica»). Se abre con `?panel=universo` desde la línea
 * «Cuentan … casos» del encabezado.
 */
export const PANEL_UNIVERSO: PanelDeclarado = {
  id: "universo",
  label: "Universo de análisis",
  clase: "sideover",
};

/**
 * Analítica › Comparativos: las variables por las que se abre el comparativo
 * de cruces (`?panel=comparativo-cruces`), las notas al pie de los dos archivos
 * (`?panel=comparativo-notas`) y el resumen del último comparativo generado
 * (`?panel=comparativo-resumen`).
 */
export const PANEL_COMPARATIVO_CRUCES: PanelDeclarado = {
  id: "comparativo-cruces",
  label: "Variables de cruce del comparativo",
  clase: "sideover",
};

export const PANEL_COMPARATIVO_NOTAS: PanelDeclarado = {
  id: "comparativo-notas",
  label: "Notas al pie del comparativo",
  clase: "sideover",
};

export const PANEL_COMPARATIVO_RESUMEN: PanelDeclarado = {
  id: "comparativo-resumen",
  label: "Resumen del comparativo",
  clase: "sideover",
};

/**
 * Analítica › Indicadores: la ficha del indicador elegido, a la derecha del
 * catálogo (ADR 0153). `?panel=ficha-indicador&foco=<id del indicador>`.
 */
export const PANEL_FICHA_INDICADOR: PanelDeclarado = {
  id: "ficha-indicador",
  label: "Ficha del indicador",
  clase: "inspector",
};

/**
 * Analítica › Indicadores: la galería de los nueve tipos con que empieza un
 * indicador nuevo (ADR 0153 §2). `?panel=nuevo-indicador`.
 */
export const PANEL_NUEVO_INDICADOR: PanelDeclarado = {
  id: "nuevo-indicador",
  label: "Nuevo indicador",
  clase: "dialogo",
};

/**
 * Analítica › Indicadores: el constructor de un indicador, en tres partes
 * (valor por caso, resumen del grupo, presentación y lectura) con su resultado.
 * `?panel=constructor-indicador&foco=<id del indicador>`.
 */
export const PANEL_CONSTRUCTOR_INDICADOR: PanelDeclarado = {
  id: "constructor-indicador",
  label: "Constructor del indicador",
  clase: "inspector",
};

/**
 * Analítica › Indicadores, vistas Matriz y Análisis (F2.3). Una vista de la
 * pestaña no es una dimensión de la gramática: se dirige como el panel que
 * ocupa la mesa, sin tocar `direccion.ts`. `?panel=matriz-indicadores` y
 * `?panel=analisis-indicadores&foco=<id del análisis>`; sin panel, Catálogo.
 */
export const PANEL_MATRIZ_INDICADORES: PanelDeclarado = {
  id: "matriz-indicadores",
  label: "Matriz de indicadores",
  clase: "inspector",
};

export const PANEL_ANALISIS_INDICADORES: PanelDeclarado = {
  id: "analisis-indicadores",
  label: "Análisis de indicadores",
  clase: "inspector",
};

/**
 * Analítica › Comparativos, vistas Tablas multibase y Base panel (D6, ADR 0142). Como en Indicadores, la vista se
 * dirige como el panel que ocupa la mesa: `?panel=tablas-multibase` y `?panel=base-panel`; sin panel de vista, la
 * serie de mediciones (o la primera vista que el estudio ofrece).
 */
export const PANEL_TABLAS_MULTIBASE: PanelDeclarado = {
  id: "tablas-multibase",
  label: "Tablas multibase",
  clase: "inspector",
};

export const PANEL_BASE_PANEL: PanelDeclarado = {
  id: "base-panel",
  label: "Base panel",
  clase: "inspector",
};

/**
 * Analítica › Lugares del estudio: las preguntas de lugar con el código del INEI
 * de cada opción, que leen los mapas de Gráficos y el Dashboard. Se marcan en el
 * editor de formularios; si el formulario no lo hizo, aquí (decisión de Gonzalo,
 * 2026-12-19). `?panel=lugares`.
 */
export const PANEL_LUGARES: PanelDeclarado = {
  id: "lugares",
  label: "Lugares del estudio",
  clase: "sideover",
};

export const PANELES_ANALITICA = [
  PANEL_VARIABLES_EXCLUIDAS,
  PANEL_UNIVERSO,
  PANEL_FICHA_INDICADOR,
  PANEL_NUEVO_INDICADOR,
  PANEL_CONSTRUCTOR_INDICADOR,
  PANEL_MATRIZ_INDICADORES,
  PANEL_ANALISIS_INDICADORES,
  PANEL_COMPARATIVO_CRUCES,
  PANEL_COMPARATIVO_NOTAS,
  PANEL_COMPARATIVO_RESUMEN,
  PANEL_TABLAS_MULTIBASE,
  PANEL_BASE_PANEL,
  PANEL_LUGARES,
] as const satisfies readonly PanelDeclarado[];

// GENERADO por scripts/generar-catalogo-tipos.mjs desde api/inst/catalogos/graficos_tipos.json (a su vez generado de api/R/graficos_metadata.R).
// No editar a mano: generados.contract.test.ts falla si se desvía del JSON y muestra el valor esperado.

export type SalidaGrafico = "nativa" | "marco" | "ruta_anterior";

/** Una ranura de un tipo de lámina: `chart` recibe un tipo de gráfico; `icon`, un ícono subido. */
export type RanuraCatalogo = { name: string; role: "chart" | "icon"; label: string };

export type TipoLaminaCatalogo = {
  name: string; titulo_humano: string; categoria: string; estandar: string | null; en_selector: boolean;
  ranuras: readonly RanuraCatalogo[];
};
/** Qué datos usa un tipo de gráfico (api/R/graficos_tipos_usa.R): los tipos de pregunta que acepta (el principal
 *  primero), cuántos públicos, si pide padrón y si abre por los grupos de otra variable. «cualquiera» = no pide un tipo
 *  de pregunta, y va solo en el arreglo. */
export type PreguntaQueUsa = "escala" | "opcion_unica" | "multiple" | "orden" | "numerica" | "abierta" | "cualquiera";
export type PublicosQueUsa = "uno" | "varios" | "uno_o_varios";
export type UsaGrafico = { pregunta: PreguntaQueUsa[]; publicos: PublicosQueUsa; padron: boolean; cruce: boolean };

/** `version_base`: el nombre de la versión base cuando el tipo tiene variantes (ADR 0139, enmienda 2026-11-09). */
export type TipoGraficoCatalogo = {
  name: string; titulo_humano: string; version_base?: string; familia_editor: string; salida: SalidaGrafico; en_selector: boolean;
  usa: UsaGrafico;
};

export type FamiliaEditorCatalogo = { id: string; label: string };

/** Variante del catálogo de gráficos (ADR 0139): un graficador con args fijos. Un `null` en `args_fijos` deja el
 *  argumento nulo; `args_quitar` son los argumentos que se borran al aplicarla. `nombre_version`: su nombre corto
 *  como versión dentro de la tarjeta de su tipo (enmienda 2026-11-09); sin él, la versión se nombra con `nombre`. */
export type VarianteGraficoCatalogo = {
  id: string; graficador: string; nombre: string; nombre_version?: string; familia: string; icono: string; descripcion: string;
  args_fijos: Readonly<Record<string, unknown>>; args_quitar: readonly string[];
};

/** Forma del catálogo de gráficos (G15): una tarjeta del selector. Sus versiones son graficadores del registro, la
 *  primera la que la tarjeta muestra elegida; las variantes de cada graficador se suman detrás de su base. */
export type FormaGraficoCatalogo = {
  id: string; familia: string; nombre: string; descripcion: string;
  versiones: readonly { graficador: string; nombre: string; en_ajustes?: boolean }[];
};

/** Disposición que el analista elige en una lámina (`arg`, guardada en su meta): los valores en orden y el de
 *  por defecto. Sólo los tipos que la tienen. */
export type DisposicionCatalogo = {
  arg: string; default: string; valores: readonly { value: string; label: string }[];
};

export const CATALOGO_LAMINAS: readonly TipoLaminaCatalogo[] = [
  { name: "p_slide_portada", titulo_humano: "Portada", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_indice", titulo_humano: "Índice", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_top_two_box", titulo_humano: "Cómo se lee el Top Two Box", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_redondeo", titulo_humano: "Nota de redondeo", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_seccion", titulo_humano: "Separador", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_objetivo_icono", titulo_humano: "Objetivo", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [
      { name: "icono", role: "icon", label: "Ícono" },
    ] },
  { name: "p_slide_texto", titulo_humano: "Texto", categoria: "estructural", estandar: "p_slide_texto", en_selector: true,
    ranuras: [] },
  { name: "p_slide_tabla_tecnica", titulo_humano: "Ficha técnica", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_1_grafico", titulo_humano: "Un gráfico", categoria: "1grafico", estandar: "p_slide_1_grafico", en_selector: true,
    ranuras: [
      { name: "grafico", role: "chart", label: "Gráfico principal" },
    ] },
  { name: "p_slide_1_grafico_narrativo", titulo_humano: "Un gráfico con texto arriba", categoria: "1grafico", estandar: "p_slide_1_grafico_narrativo", en_selector: true,
    ranuras: [
      { name: "grafico", role: "chart", label: "Gráfico principal" },
    ] },
  { name: "p_slide_grafico_texto_derecha", titulo_humano: "Un gráfico con texto a la derecha", categoria: "1grafico", estandar: "p_slide_grafico_texto_derecha", en_selector: true,
    ranuras: [
      { name: "grafico", role: "chart", label: "Gráfico principal" },
    ] },
  { name: "p_slide_grafico_texto_izquierda", titulo_humano: "Un gráfico con texto a la izquierda", categoria: "1grafico", estandar: "p_slide_grafico_texto_izquierda", en_selector: true,
    ranuras: [
      { name: "grafico", role: "chart", label: "Gráfico principal" },
    ] },
  { name: "p_slide_2_graficos", titulo_humano: "Dos gráficos lado a lado", categoria: "2graficos", estandar: "p_slide_2_graficos", en_selector: true,
    ranuras: [
      { name: "izquierda", role: "chart", label: "Izquierda" },
      { name: "derecha", role: "chart", label: "Derecha" },
    ] },
  { name: "p_slide_2_graficos_narrativo", titulo_humano: "Dos gráficos con texto arriba", categoria: "2graficos", estandar: "p_slide_2_graficos_narrativo", en_selector: true,
    ranuras: [
      { name: "izquierda", role: "chart", label: "Izquierda" },
      { name: "derecha", role: "chart", label: "Derecha" },
    ] },
  { name: "p_slide_2_graficos_texto_izquierda", titulo_humano: "Dos gráficos con texto a la izquierda", categoria: "2graficos", estandar: "p_slide_2_graficos_texto_izquierda", en_selector: true,
    ranuras: [
      { name: "grafico_1", role: "chart", label: "Izquierda" },
      { name: "grafico_2", role: "chart", label: "Derecha" },
    ] },
  { name: "p_slide_2_graficos_texto_derecha", titulo_humano: "Dos gráficos con texto a la derecha", categoria: "2graficos", estandar: "p_slide_2_graficos_texto_derecha", en_selector: true,
    ranuras: [
      { name: "grafico_1", role: "chart", label: "Izquierda" },
      { name: "grafico_2", role: "chart", label: "Derecha" },
    ] },
  { name: "p_slide_4_graficos", titulo_humano: "Cuatro gráficos", categoria: "4graficos", estandar: "p_slide_4_graficos", en_selector: true,
    ranuras: [
      { name: "superior_izquierda", role: "chart", label: "Superior izquierda" },
      { name: "superior_derecha", role: "chart", label: "Superior derecha" },
      { name: "inferior_izquierda", role: "chart", label: "Inferior izquierda" },
      { name: "inferior_derecha", role: "chart", label: "Inferior derecha" },
    ] },
  { name: "p_slide_2_graficos_poblacion", titulo_humano: "Dos gráficos + ícono (población)", categoria: "poblacion", estandar: null, en_selector: false,
    ranuras: [
      { name: "izquierda", role: "chart", label: "Izquierda" },
      { name: "derecha", role: "chart", label: "Derecha" },
      { name: "icono", role: "icon", label: "Ícono central" },
    ] },
  { name: "p_slide_3_graficos_poblacion_tira", titulo_humano: "Tres franjas", categoria: "poblacion", estandar: "p_slide_3_graficos_poblacion_tira", en_selector: true,
    ranuras: [
      { name: "superior", role: "chart", label: "Superior" },
      { name: "medio", role: "chart", label: "Medio" },
      { name: "inferior", role: "chart", label: "Inferior" },
    ] },
  { name: "p_slide_3_graficos_poblacion_corona", titulo_humano: "Tres gráficos: dos arriba y uno ancho", categoria: "poblacion", estandar: "p_slide_3_graficos_poblacion_corona", en_selector: true,
    ranuras: [
      { name: "superior_izquierda", role: "chart", label: "Superior izquierda" },
      { name: "superior_derecha", role: "chart", label: "Superior derecha" },
      { name: "inferior", role: "chart", label: "Inferior" },
    ] },
  { name: "p_slide_3_graficos_poblacion_cifras", titulo_humano: "Tres gráficos con cifras", categoria: "poblacion", estandar: "p_slide_3_graficos_poblacion_cifras", en_selector: true,
    ranuras: [
      { name: "superior_izquierda", role: "chart", label: "Superior izquierda" },
      { name: "derecha", role: "chart", label: "Derecha" },
      { name: "cifra_superior", role: "chart", label: "Cifra superior" },
      { name: "inferior_izquierda", role: "chart", label: "Inferior izquierda" },
      { name: "cifra_inferior", role: "chart", label: "Cifra inferior" },
    ] },
  { name: "p_slide_cifras_y_graficos", titulo_humano: "Cifras y dos gráficos", categoria: "2graficos", estandar: "p_slide_cifras_y_graficos", en_selector: true,
    ranuras: [
      { name: "cifra_izquierda", role: "chart", label: "Cifra izquierda" },
      { name: "cifra_centro", role: "chart", label: "Cifra centro" },
      { name: "cifra_derecha", role: "chart", label: "Cifra derecha" },
      { name: "grafico_izquierda", role: "chart", label: "Gráfico izquierda" },
      { name: "grafico_derecha", role: "chart", label: "Gráfico derecha" },
    ] },
  { name: "p_slide_3_graficos_2mas1", titulo_humano: "Tres gráficos: dos apilados y uno alto", categoria: "3graficos", estandar: "p_slide_3_graficos_2mas1", en_selector: true,
    ranuras: [
      { name: "superior_izquierda", role: "chart", label: "Superior izquierda" },
      { name: "inferior_izquierda", role: "chart", label: "Inferior izquierda" },
      { name: "derecha", role: "chart", label: "Derecha" },
    ] },
  { name: "p_slide_3_graficos_1mas2", titulo_humano: "Tres gráficos: uno alto y dos apilados", categoria: "3graficos", estandar: "p_slide_3_graficos_1mas2", en_selector: true,
    ranuras: [
      { name: "izquierda", role: "chart", label: "Izquierda" },
      { name: "superior_derecha", role: "chart", label: "Superior derecha" },
      { name: "inferior_derecha", role: "chart", label: "Inferior derecha" },
    ] },
  { name: "p_slide_3_graficos_fila", titulo_humano: "Tres gráficos en fila", categoria: "3graficos", estandar: "p_slide_3_graficos_fila", en_selector: true,
    ranuras: [
      { name: "izquierda", role: "chart", label: "Izquierda" },
      { name: "centro", role: "chart", label: "Centro" },
      { name: "derecha", role: "chart", label: "Derecha" },
    ] },
  { name: "p_slide_3_graficos_1arriba", titulo_humano: "Tres gráficos: uno ancho arriba", categoria: "3graficos", estandar: "p_slide_3_graficos_1arriba", en_selector: true,
    ranuras: [
      { name: "superior", role: "chart", label: "Superior" },
      { name: "inferior_izquierda", role: "chart", label: "Inferior izquierda" },
      { name: "inferior_derecha", role: "chart", label: "Inferior derecha" },
    ] },
  { name: "p_slide_resumen_publico", titulo_humano: "Resumen de un público", categoria: "4graficos", estandar: "p_slide_resumen_publico", en_selector: true,
    ranuras: [
      { name: "superior", role: "chart", label: "Superior" },
      { name: "inferior_izquierda", role: "chart", label: "Inferior izquierda" },
      { name: "inferior_centro", role: "chart", label: "Inferior centro" },
      { name: "inferior_derecha", role: "chart", label: "Inferior derecha" },
    ] },
  { name: "p_slide_2_graficos_vertical", titulo_humano: "Dos gráficos apilados", categoria: "2graficos", estandar: "p_slide_2_graficos_vertical", en_selector: true,
    ranuras: [
      { name: "superior", role: "chart", label: "Superior" },
      { name: "inferior", role: "chart", label: "Inferior" },
    ] },
  { name: "p_slide_2_graficos_asimetrico", titulo_humano: "Dos gráficos, uno ancho", categoria: "2graficos", estandar: "p_slide_2_graficos_asimetrico", en_selector: true,
    ranuras: [
      { name: "principal", role: "chart", label: "Principal" },
      { name: "apoyo", role: "chart", label: "Apoyo" },
    ] },
  { name: "p_slide_3_graficos_poblacion", titulo_humano: "Tres gráficos + ícono (población)", categoria: "poblacion", estandar: null, en_selector: false,
    ranuras: [
      { name: "superior_izquierda", role: "chart", label: "Izquierda arriba" },
      { name: "inferior_izquierda", role: "chart", label: "Izquierda abajo" },
      { name: "derecha", role: "chart", label: "Derecha (alto)" },
      { name: "icono", role: "icon", label: "Ícono central" },
    ] },
  { name: "p_slide_4_graficos_poblacion", titulo_humano: "Cuatro gráficos + ícono (población)", categoria: "poblacion", estandar: null, en_selector: false,
    ranuras: [
      { name: "superior_izquierda", role: "chart", label: "Superior izquierda" },
      { name: "superior_derecha", role: "chart", label: "Superior derecha" },
      { name: "inferior_izquierda", role: "chart", label: "Inferior izquierda" },
      { name: "inferior_derecha", role: "chart", label: "Inferior derecha" },
      { name: "icono", role: "icon", label: "Ícono central" },
    ] },
  { name: "p_slide_5_graficos_poblacion", titulo_humano: "Cinco gráficos", categoria: "poblacion", estandar: "p_slide_5_graficos_poblacion", en_selector: true,
    ranuras: [
      { name: "grafico_superior_1", role: "chart", label: "Superior izquierda" },
      { name: "grafico_superior_2", role: "chart", label: "Superior centro" },
      { name: "grafico_superior_3", role: "chart", label: "Superior derecha" },
      { name: "grafico_inferior_1", role: "chart", label: "Inferior izquierda" },
      { name: "grafico_inferior_2", role: "chart", label: "Inferior derecha" },
    ] },
  { name: "p_slide_6_graficos_poblacion", titulo_humano: "Seis gráficos", categoria: "poblacion", estandar: "p_slide_6_graficos_poblacion", en_selector: true,
    ranuras: [
      { name: "grafico_superior_1", role: "chart", label: "Superior izquierda" },
      { name: "grafico_superior_2", role: "chart", label: "Superior centro" },
      { name: "grafico_superior_3", role: "chart", label: "Superior derecha" },
      { name: "grafico_inferior_1", role: "chart", label: "Inferior izquierda" },
      { name: "grafico_inferior_2", role: "chart", label: "Inferior centro" },
      { name: "grafico_inferior_3", role: "chart", label: "Inferior derecha" },
    ] },
  { name: "p_slide_cierre", titulo_humano: "Contraportada", categoria: "estructural", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_estandar", titulo_humano: "Reglas de la identidad", categoria: "estructural", estandar: null, en_selector: false,
    ranuras: [] },
  { name: "p_slide_resumen_diferencias", titulo_humano: "Resumen de diferencias", categoria: "1grafico", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_hallazgos", titulo_humano: "Hallazgos clave", categoria: "1grafico", estandar: null, en_selector: true,
    ranuras: [] },
  { name: "p_slide_cierre_hallazgos", titulo_humano: "Cierre con hallazgos", categoria: "1grafico", estandar: null, en_selector: false,
    ranuras: [] },
];

export const CATALOGO_GRAFICOS: readonly TipoGraficoCatalogo[] = [
  { name: "p_barras_agrupadas", titulo_humano: "Barras agrupadas", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica","multiple"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_dicotomica", titulo_humano: "Dicotómica", familia_editor: "barras", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_barras_categoricas", titulo_humano: "Barras categóricas", familia_editor: "barras", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_barras_apiladas", titulo_humano: "Barras apiladas", familia_editor: "barras_100", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_barras_multiapiladas", titulo_humano: "Multiapiladas", familia_editor: "barras_100", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_nube_palabras", titulo_humano: "Nube de palabras", familia_editor: "abiertas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["abierta"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_citas", titulo_humano: "Citas representativas", familia_editor: "abiertas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["abierta"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_mapa_cobertura_territorial", titulo_humano: "Mapa de cobertura territorial", familia_editor: "mapa", salida: "nativa", en_selector: false,
    usa: { pregunta: ["cualquiera"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_pie", titulo_humano: "Pie", familia_editor: "barras", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_donut", titulo_humano: "Gráfico de dona", familia_editor: "barras", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_numerico", titulo_humano: "Indicador numérico", familia_editor: "distribuciones", salida: "nativa", en_selector: true,
    usa: { pregunta: ["numerica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_histograma", titulo_humano: "Histograma", familia_editor: "distribuciones", salida: "nativa", en_selector: true,
    usa: { pregunta: ["numerica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_boxplot", titulo_humano: "Box plot", familia_editor: "distribuciones", salida: "nativa", en_selector: true,
    usa: { pregunta: ["numerica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_media_rango", titulo_humano: "Media y rango", familia_editor: "distribuciones", salida: "nativa", en_selector: true,
    usa: { pregunta: ["numerica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_barras_divergentes", titulo_humano: "Multiapilada divergente", version_base: "Clásica", familia_editor: "barras_100", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_puntos_comparativos", titulo_humano: "Un porcentaje por grupo", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_mapa_distribucion", titulo_humano: "Mapa de encuestados por área", familia_editor: "mapa", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_mapa_resultado_distrital", titulo_humano: "Mapa de un resultado por área", familia_editor: "mapa", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_cifra", titulo_humano: "Cifra destacada", familia_editor: "distribuciones", salida: "nativa", en_selector: true,
    usa: { pregunta: ["cualquiera"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_barras_indicadores", titulo_humano: "Barras de indicadores", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["cualquiera"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_tabla_indicadores", titulo_humano: "Tabla de indicadores", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["cualquiera"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_cuadrantes_indicadores", titulo_humano: "Cuadrantes de indicadores", familia_editor: "especiales", salida: "nativa", en_selector: true,
    usa: { pregunta: ["cualquiera"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_dumbbell", titulo_humano: "Brecha entre grupos", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: true } },
  { name: "p_panorama", titulo_humano: "Panorama de públicos", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_fortalezas", titulo_humano: "Puntajes extremos", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_cobertura", titulo_humano: "Cobertura y participación", version_base: "Por públicos", familia_editor: "especiales", salida: "nativa", en_selector: true,
    usa: { pregunta: ["cualquiera"], publicos: "uno_o_varios", padron: true, cruce: false } },
  { name: "p_filtro_subpregunta", titulo_humano: "Pregunta filtro y subpregunta", familia_editor: "barras", salida: "nativa", en_selector: false,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_matriz_cuadrantes", titulo_humano: "Matriz de cuadrantes", familia_editor: "especiales", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_lollipop", titulo_humano: "Lista ordenada", familia_editor: "barras", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica","multiple"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_ranking", titulo_humano: "Ranking de una pregunta de ordenamiento", familia_editor: "lugar", salida: "nativa", en_selector: true,
    usa: { pregunta: ["orden"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_serie_temporal", titulo_humano: "Serie temporal", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno_o_varios", padron: false, cruce: true } },
  { name: "p_radar", titulo_humano: "Radar", familia_editor: "especiales", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala","multiple"], publicos: "uno_o_varios", padron: false, cruce: true } },
  { name: "p_tabla", titulo_humano: "Tabla", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala","multiple"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_heatmap_cruce", titulo_humano: "Mapa de calor por cruce", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala","opcion_unica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_lineas_nivel", titulo_humano: "Total y línea por nivel", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["opcion_unica"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_sintesis_premisas", titulo_humano: "Premisas ordenadas", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: true } },
  { name: "p_sintesis_calor", titulo_humano: "Mapa de calor", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: true } },
  { name: "p_sintesis_columnas", titulo_humano: "Respuestas en columnas", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: true } },
  { name: "p_sintesis_puntos", titulo_humano: "Puntos por grupo", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "varios", padron: false, cruce: false } },
  { name: "p_sintesis_pendiente", titulo_humano: "Pendiente entre mediciones", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_sintesis_anios", titulo_humano: "Resultado por medición", familia_editor: "sintesis", salida: "nativa", en_selector: true,
    usa: { pregunta: ["escala","opcion_unica","multiple"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_opciones_publico", titulo_humano: "Opciones por público", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple","opcion_unica"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_opciones_tipo", titulo_humano: "Opciones por tipo", familia_editor: "barras", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple","opcion_unica"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_tipos_respuesta", titulo_humano: "Combinación de respuestas", familia_editor: "barras_100", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_opcion_frecuencia", titulo_humano: "Opciones y su detalle", familia_editor: "barras_100", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_puestos", titulo_humano: "Puestos por público", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple","opcion_unica"], publicos: "uno_o_varios", padron: false, cruce: false } },
  { name: "p_diferencias_total", titulo_humano: "Diferencias con el total", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple","opcion_unica","escala"], publicos: "uno", padron: false, cruce: true } },
  { name: "p_opciones_juntas", titulo_humano: "Opciones que se eligen juntas", familia_editor: "comparadas", salida: "nativa", en_selector: true,
    usa: { pregunta: ["multiple"], publicos: "uno", padron: false, cruce: false } },
  { name: "p_casos_publico", titulo_humano: "Casos por público", familia_editor: "especiales", salida: "nativa", en_selector: true,
    usa: { pregunta: ["cualquiera"], publicos: "uno_o_varios", padron: false, cruce: false } },
];

export const FAMILIAS_EDITOR: readonly FamiliaEditorCatalogo[] = [
  { id: "barras", label: "Barras y pie" },
  { id: "barras_100", label: "Barras apiladas al 100 %" },
  { id: "comparadas", label: "Barras agrupadas, puntos, tablas y líneas" },
  { id: "lugar", label: "Ranking" },
  { id: "distribuciones", label: "Distribuciones y cifras" },
  { id: "mapa", label: "Mapas" },
  { id: "abiertas", label: "Respuestas abiertas" },
  { id: "sintesis", label: "Síntesis" },
  { id: "especiales", label: "Otros gráficos" },
];

export const VARIANTES_GRAFICO: readonly VarianteGraficoCatalogo[] = [
  { id: "p_dumbbell:contraste", graficador: "p_dumbbell", nombre: "Contraste de públicos", nombre_version: "Contraste de públicos", familia: "comparadas", icono: "MoveHorizontal",
    descripcion: "La misma pregunta en 2 a 6 públicos y su diferencia, ordenadas por diferencia.",
    args_fijos: { "estilo": "resumen", "cruce": null }, args_quitar: [] },
  { id: "p_dumbbell:aperturas", graficador: "p_dumbbell", nombre: "Aperturas por grupo", nombre_version: "Aperturas por grupo", familia: "comparadas", icono: "MoveHorizontal",
    descripcion: "Un público abierto por los grupos de una pregunta, con la distancia entre grupos.",
    args_fijos: { "estilo": "resumen" }, args_quitar: ["cruce","bases"] },
  { id: "p_barras_divergentes:escala_sin_informacion", graficador: "p_barras_divergentes", nombre: "Escala con columna de Sin información", nombre_version: "Con columna de Sin información", familia: "barras_100", icono: "AlignHorizontalJustifyCenter",
    descripcion: "Barras divergentes de desacuerdo y acuerdo, con Sin información en una columna gris aparte.",
    args_fijos: { "estilo": "resumen" }, args_quitar: [] },
  { id: "p_cobertura:categorias", graficador: "p_cobertura", nombre: "Cobertura por categorías de una variable", nombre_version: "Por categorías de una variable", familia: "especiales", icono: "Users",
    descripcion: "Por categoría de una variable, el % de la muestra frente al % del universo y la diferencia en puntos.",
    args_fijos: { "modo": "categorias" }, args_quitar: ["universos","metas","extras","universos_no_confiables"] },
];

export const FORMAS_GRAFICO: readonly FormaGraficoCatalogo[] = [
  { id: "barras", familia: "barras", nombre: "Barras",
    descripcion: "Una barra por opción, horizontal o vertical, ordenada de mayor a menor.",
    versiones: [{ graficador: "p_barras_categoricas", nombre: "Barras" }, { graficador: "p_lollipop", nombre: "Lista ordenada", en_ajustes: true }, { graficador: "p_dicotomica", nombre: "Dicotómica" }, { graficador: "p_opciones_tipo", nombre: "Opciones por tipo" }] },
  { id: "torta", familia: "barras", nombre: "Pie",
    descripcion: "Un círculo dividido en sectores proporcionales, con o sin hueco central.",
    versiones: [{ graficador: "p_pie", nombre: "Pie" }, { graficador: "p_donut", nombre: "Dona" }] },
  { id: "apiladas", familia: "barras_100", nombre: "Barras apiladas al 100 %",
    descripcion: "Cada barra suma 100 % y se divide en las opciones de la escala; la divergente las separa a cada lado del punto medio.",
    versiones: [{ graficador: "p_barras_apiladas", nombre: "Simple" }, { graficador: "p_barras_multiapiladas", nombre: "Múltiple" }, { graficador: "p_barras_divergentes", nombre: "Divergente" }, { graficador: "p_tipos_respuesta", nombre: "Combinación de respuestas" }, { graficador: "p_opcion_frecuencia", nombre: "Opciones y su detalle" }] },
  { id: "agrupadas", familia: "comparadas", nombre: "Barras agrupadas",
    descripcion: "Las barras de cada opción o indicador, una junto a otra por grupo.",
    versiones: [{ graficador: "p_barras_agrupadas", nombre: "Por opción" }, { graficador: "p_barras_indicadores", nombre: "Por indicador" }, { graficador: "p_opciones_publico", nombre: "Opciones por público" }] },
  { id: "puntos", familia: "comparadas", nombre: "Gráfico de puntos",
    descripcion: "Un punto por grupo en cada fila; en el dumbbell, una línea une los puntos y muestra la brecha entre ellos.",
    versiones: [{ graficador: "p_puntos_comparativos", nombre: "Un porcentaje por grupo" }, { graficador: "p_dumbbell", nombre: "Dumbbell" }] },
  { id: "tabla", familia: "comparadas", nombre: "Tabla",
    descripcion: "Filas y columnas con la cifra en cada celda; en el mapa de calor, el tono de la celda varía con la cifra.",
    versiones: [{ graficador: "p_tabla", nombre: "Top Two Box" }, { graficador: "p_heatmap_cruce", nombre: "Mapa de calor" }, { graficador: "p_tabla_indicadores", nombre: "Indicadores" }, { graficador: "p_puestos", nombre: "Puestos por público" }, { graficador: "p_diferencias_total", nombre: "Diferencias con el total" }, { graficador: "p_opciones_juntas", nombre: "Opciones que se eligen juntas" }] },
  { id: "lineas", familia: "comparadas", nombre: "Líneas",
    descripcion: "Una línea por serie, con un punto en cada medición o nivel.",
    versiones: [{ graficador: "p_serie_temporal", nombre: "Serie temporal" }, { graficador: "p_lineas_nivel", nombre: "Por nivel" }] },
  { id: "lugar", familia: "lugar", nombre: "Ranking",
    descripcion: "Las opciones de una pregunta de ordenamiento, de la primera a la última, con su posición promedio o la distribución de lugares.",
    versiones: [{ graficador: "p_ranking", nombre: "Ranking" }] },
  { id: "histograma", familia: "distribuciones", nombre: "Histograma",
    descripcion: "Una variable numérica agrupada en intervalos, con una barra por intervalo.",
    versiones: [{ graficador: "p_histograma", nombre: "Histograma" }] },
  { id: "caja", familia: "distribuciones", nombre: "Diagrama de caja",
    descripcion: "Los cuartiles con sus bigotes, o la media con su rango, por grupo.",
    versiones: [{ graficador: "p_boxplot", nombre: "Caja y bigotes" }, { graficador: "p_media_rango", nombre: "Media y rango" }] },
  { id: "cifra", familia: "distribuciones", nombre: "Cifra destacada",
    descripcion: "Una cifra grande con su rótulo, sola o desagregada por grupo.",
    versiones: [{ graficador: "p_cifra", nombre: "Cifra" }, { graficador: "p_numerico", nombre: "Por grupo" }] },
  { id: "mapa", familia: "mapa", nombre: "Mapa coroplético",
    descripcion: "Las áreas sombreadas según su cifra, con la lista de áreas al costado.",
    versiones: [{ graficador: "p_mapa_distribucion", nombre: "Encuestados por área" }, { graficador: "p_mapa_resultado_distrital", nombre: "Resultado por área" }] },
  { id: "citas", familia: "abiertas", nombre: "Citas textuales",
    descripcion: "De tres a cinco respuestas textuales, sin atribución.",
    versiones: [{ graficador: "p_citas", nombre: "Citas textuales" }] },
  { id: "nube", familia: "abiertas", nombre: "Nube de palabras",
    descripcion: "Las palabras más frecuentes de las respuestas abiertas, de mayor tamaño cuanto más se repiten.",
    versiones: [{ graficador: "p_nube_palabras", nombre: "Nube de palabras" }] },
  { id: "puntos_publico", familia: "sintesis", nombre: "Puntos por público",
    descripcion: "Una fila por público y un punto por pregunta en su Top Two Box, con la mediana del público.",
    versiones: [{ graficador: "p_panorama", nombre: "Puntos por público" }] },
  { id: "altas_bajas", familia: "sintesis", nombre: "Puntajes extremos",
    descripcion: "Las preguntas con mayor y menor puntaje de un público, en dos columnas, con su barra y su cifra.",
    versiones: [{ graficador: "p_fortalezas", nombre: "Puntajes extremos" }] },
  { id: "premisas_ordenadas", familia: "sintesis", nombre: "Premisas ordenadas",
    descripcion: "Una barra horizontal por pregunta con su porcentaje, ordenadas. Con varios públicos o grupos, un panel para cada uno con las preguntas en las mismas filas.",
    versiones: [{ graficador: "p_sintesis_premisas", nombre: "Premisas ordenadas" }] },
  { id: "mapa_calor", familia: "sintesis", nombre: "Mapa de calor",
    descripcion: "Preguntas en filas y públicos o grupos en columnas. Cada celda lleva su porcentaje y su tono.",
    versiones: [{ graficador: "p_sintesis_calor", nombre: "Mapa de calor" }] },
  { id: "columnas_publico", familia: "sintesis", nombre: "Respuestas en columnas",
    descripcion: "Una pregunta de escala con una columna por respuesta y un panel por público o por grupo.",
    versiones: [{ graficador: "p_sintesis_columnas", nombre: "Respuestas en columnas" }] },
  { id: "puntos_grupo", familia: "sintesis", nombre: "Puntos por grupo",
    descripcion: "Preguntas en filas y un punto por público en el eje de 0 a 100 %, con la leyenda de los públicos abajo.",
    versiones: [{ graficador: "p_sintesis_puntos", nombre: "Puntos por grupo" }] },
  { id: "pendiente", familia: "sintesis", nombre: "Pendiente entre mediciones",
    descripcion: "Una línea por pregunta entre dos mediciones, con la cifra de cada una a los lados y el rótulo de la pregunta a la derecha.",
    versiones: [{ graficador: "p_sintesis_pendiente", nombre: "Pendiente entre mediciones" }] },
  { id: "anios", familia: "sintesis", nombre: "Resultado por medición",
    descripcion: "Una columna por medición y un panel por público, con el resultado actual en azul y los anteriores en un tono claro.",
    versiones: [{ graficador: "p_sintesis_anios", nombre: "Resultado por medición" }] },
  { id: "radar", familia: "especiales", nombre: "Radar",
    descripcion: "Un eje por pregunta y un polígono por público, con su tabla al costado.",
    versiones: [{ graficador: "p_radar", nombre: "Radar" }] },
  { id: "cuadrantes", familia: "especiales", nombre: "Matriz de cuadrantes",
    descripcion: "Un punto por tema o por grupo con dos cifras, una por eje; dos líneas dividen el plano en cuatro cuadrantes.",
    versiones: [{ graficador: "p_matriz_cuadrantes", nombre: "Por temas" }, { graficador: "p_cuadrantes_indicadores", nombre: "Por indicadores" }] },
  { id: "cobertura", familia: "especiales", nombre: "Cobertura de la muestra",
    descripcion: "Por público o por categoría, los casos logrados frente al padrón o al universo.",
    versiones: [{ graficador: "p_cobertura", nombre: "Por públicos" }] },
  { id: "casos", familia: "especiales", nombre: "Casos por público",
    descripcion: "Una barra por público con sus casos y su porcentaje sobre el total de personas que respondieron.",
    versiones: [{ graficador: "p_casos_publico", nombre: "Casos por público" }] },
];

export const DISPOSICIONES_LAMINA: Readonly<Record<string, DisposicionCatalogo>> = {
  "p_slide_5_graficos_poblacion": { arg: "disposicion", default: "3+2", valores: [{ value: "3+2", label: "Tres arriba y dos abajo" }, { value: "2+3", label: "Dos arriba y tres abajo" }] },
};

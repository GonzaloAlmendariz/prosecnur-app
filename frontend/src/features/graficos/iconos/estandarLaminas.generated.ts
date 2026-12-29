// GENERADO desde api/inst/estandar/estandar_pulso.json (`ppt.tipos_lamina`): para qué se usa cada tipo y la familia
// tipográfica que el compositor le aplica. Las ranuras viven en ranurasEstandar.generated.ts. No editar a mano:
// generados.contract.test.ts falla si se desvía del JSON y muestra el valor esperado.

export type FamiliaEstandar = { escala: number; cifra_pt: number; rotulo_pt: number; barra_in: number };

export type LaminaEstandar = { uso: string; layout: string; familia: FamiliaEstandar | null; cifra_valor_pt: number | null };

export const ESTANDAR_LAMINAS: Readonly<Record<string, LaminaEstandar>> = {
  "p_slide_1_grafico": { uso: "Un gráfico a todo el ancho", layout: "Graficos", familia: { escala: 1, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.42 }, cifra_valor_pt: null },
  "p_slide_1_grafico_narrativo": { uso: "Un gráfico con un bloque de texto encima", layout: "1_Grafico_narrativo", familia: { escala: 1, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.42 }, cifra_valor_pt: null },
  "p_slide_grafico_texto_derecha": { uso: "El gráfico a la izquierda y el texto a la derecha", layout: "right_grafico_texto", familia: { escala: 0.6, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.36 }, cifra_valor_pt: null },
  "p_slide_grafico_texto_izquierda": { uso: "El texto a la izquierda y el gráfico a la derecha", layout: "left_grafico_texto", familia: { escala: 0.6, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.36 }, cifra_valor_pt: null },
  "p_slide_texto": { uso: "Título, párrafo y viñetas", layout: "Title and Content", familia: null, cifra_valor_pt: null },
  "p_slide_2_graficos": { uso: "Dos gráficos del mismo tamaño en dos columnas", layout: "Graficos_2columnas", familia: { escala: 0.48, cifra_pt: 13, rotulo_pt: 11.5, barra_in: 0.34 }, cifra_valor_pt: null },
  "p_slide_2_graficos_narrativo": { uso: "Dos columnas con un bloque de texto encima", layout: "1_Graficos_2columnas_narrativo", familia: { escala: 0.48, cifra_pt: 13, rotulo_pt: 11.5, barra_in: 0.34 }, cifra_valor_pt: null },
  "p_slide_2_graficos_texto_izquierda": { uso: "El texto a la izquierda y dos gráficos al lado", layout: "left_2graficos_texto", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_2_graficos_texto_derecha": { uso: "Dos gráficos y el texto a la derecha", layout: "right_2graficos_texto", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_2_graficos_vertical": { uso: "Dos gráficos apilados con una sola leyenda", layout: "graficos_2_vertical", familia: { escala: 1, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.3 }, cifra_valor_pt: null },
  "p_slide_2_graficos_asimetrico": { uso: "Un gráfico ancho y otro angosto al lado", layout: "graficos_2_asimetrico", familia: { escala: 0.65, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.36 }, cifra_valor_pt: null },
  "p_slide_3_graficos_2mas1": { uso: "Dos apilados a la izquierda y uno alto", layout: "graficos_3_2mas1", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_3_graficos_1mas2": { uso: "Uno alto a la izquierda y dos apilados", layout: "graficos_3_1mas2", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_3_graficos_1arriba": { uso: "Uno a lo ancho arriba y dos debajo", layout: "graficos_3_1arriba", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_3_graficos_fila": { uso: "Tres gráficos del mismo ancho en fila", layout: "graficos_3_fila", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_3_graficos_poblacion_tira": { uso: "Tres gráficos anchos, uno sobre otro", layout: "poblacion_3_tira", familia: { escala: 1, cifra_pt: 14, rotulo_pt: 12, barra_in: 0.3 }, cifra_valor_pt: null },
  "p_slide_3_graficos_poblacion_corona": { uso: "Dos arriba y uno a lo ancho debajo", layout: "poblacion_3_corona", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_resumen_publico": { uso: "Cuatro preguntas de un público, una a lo ancho arriba", layout: "4_paneles", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_4_graficos": { uso: "Cuatro gráficos en dos filas de dos", layout: "4_paneles", familia: { escala: 0.4, cifra_pt: 12, rotulo_pt: 11, barra_in: 0.26 }, cifra_valor_pt: null },
  "p_slide_5_graficos_poblacion": { uso: "Tres gráficos arriba y dos debajo", layout: "poblacion_5", familia: { escala: 0.3, cifra_pt: 12, rotulo_pt: 10.5, barra_in: 0.22 }, cifra_valor_pt: null },
  "p_slide_6_graficos_poblacion": { uso: "Seis gráficos en dos filas de tres", layout: "poblacion_6", familia: { escala: 0.3, cifra_pt: 12, rotulo_pt: 10.5, barra_in: 0.22 }, cifra_valor_pt: null },
  "p_slide_3_graficos_poblacion_cifras": { uso: "Una columna de cifras y tres gráficos", layout: "poblacion_3_cifras", familia: { escala: 0.3, cifra_pt: 12, rotulo_pt: 10.5, barra_in: 0.22 }, cifra_valor_pt: 34 },
  "p_slide_cifras_y_graficos": { uso: "Una banda de cifras y dos gráficos debajo", layout: "cifras_y_graficos", familia: { escala: 0.48, cifra_pt: 13, rotulo_pt: 11.5, barra_in: 0.34 }, cifra_valor_pt: 32 },
};

// Para qué sirve cada gráfico, en la ficha de "¿Qué gráfico?": la pregunta que responde, qué compara y cuándo otro lo hace
// mejor (Gonzalo, 2026-12-29: "se tiene que saber qué se compara, cómo se compara"). Vale para cualquier estudio, así que
// ninguna línea nombra un tema, un público ni una escala. Un tipo sin entrada no muestra estas filas.

export type UsoGrafico = {
  /** Lo que la lámina deja ver, como pregunta indirecta. */
  responde: string;
  compara: string;
  /** El caso en que otro gráfico lo dice mejor. */
  noRecomendado: string;
};

const LISTA: UsoGrafico = {
  responde: "Qué respuestas se eligieron más.",
  compara: "Las respuestas de una pregunta entre sí.",
  noRecomendado: "En una escala, donde importa el orden de las respuestas.",
};
const PARTES: UsoGrafico = {
  responde: "Cómo se reparte el total entre pocas respuestas.",
  compara: "Las partes de un mismo total.",
  noRecomendado: "Con más de 5 respuestas o en una pregunta de respuesta múltiple.",
};
const ESCALA: UsoGrafico = {
  responde: "Qué nivel de la escala predomina en cada pregunta.",
  compara: "Preguntas o grupos que comparten la misma escala.",
  noRecomendado: "En una pregunta de respuesta múltiple, que no suma 100 %.",
};

export const USO_GRAFICO: Readonly<Record<string, UsoGrafico>> = {
  p_barras_agrupadas: {
    responde: "Qué respuestas se eligieron más y, con un cruce, en cuáles difieren los grupos.",
    compara: "Las respuestas entre sí. Con un cruce, de 2 a 4 grupos en cada respuesta.",
    noRecomendado: "En una escala, o con más de 4 grupos.",
  },
  p_barras_categoricas: LISTA,
  p_lollipop: LISTA,
  p_dicotomica: {
    responde: "Qué parte respondió Sí en una o varias preguntas.",
    compara: "Las dos respuestas de cada pregunta.",
    noRecomendado: "Con tres respuestas o más.",
  },
  p_pie: PARTES,
  p_donut: PARTES,
  p_barras_apiladas: ESCALA,
  p_barras_multiapiladas: ESCALA,
  p_barras_divergentes: {
    responde: "Si pesan más las respuestas favorables o las desfavorables.",
    compara: "Los dos lados de la escala, en preguntas o grupos que la comparten.",
    noRecomendado: "En una escala sin un lado favorable y otro desfavorable.",
  },
  p_ranking: {
    responde: "Qué opción se prefiere primero y cuál aparece más en la lista.",
    compara: "Las opciones de una pregunta de ordenamiento.",
    noRecomendado: "En una pregunta que no pide ordenar.",
  },
  p_dumbbell: {
    responde: "En qué temas se separan los grupos y por cuántos puntos.",
    compara: "Grupos dentro de cada tema, con una misma medida.",
    noRecomendado: "En las respuestas ordenadas de una sola pregunta.",
  },
  p_heatmap_cruce: {
    responde: "Qué grupos tienen las cifras altas y bajas.",
    compara: "Las respuestas de una pregunta en 3 grupos o más.",
    noRecomendado: "Con dos grupos, que se leen mejor en barras.",
  },
  p_serie_temporal: {
    responde: "Cómo cambió un resultado entre mediciones.",
    compara: "La misma pregunta en dos mediciones o más.",
    noRecomendado: "Si la pregunta o sus respuestas cambiaron de una medición a otra.",
  },
};

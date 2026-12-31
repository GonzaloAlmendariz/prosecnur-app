// Cómo se lee cada gráfico que compara públicos por tema. Va en el "?" del rótulo "Temas" (ADR 0135 §8).

export type TipoTemas = "radar" | "brecha" | "serie";

export const LECTURA_TEMAS: Readonly<Record<TipoTemas, string>> = {
  radar: "Cada vértice es un tema y cada línea, un público. Cuanto más lejos del centro, mayor es el porcentaje que marcó las respuestas del indicador.",
  brecha: "Una fila por tema, con un punto por público y, al margen, la diferencia en puntos porcentuales.",
  serie: "Una línea por tema. Cada punto es el porcentaje del indicador en una medición. Una medición sin la pregunta queda sin punto.",
};

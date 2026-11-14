/**
 * Histórico crudo como lo serializa Plumber (`serializer_unboxed_json`,
 * `na = "null"`): dos estudios, 2025 de referencia y 2024 de comparación, y
 * dos facultades del marco. Las cifras son sintéticas.
 */
export function historicoCrudo(): Record<string, unknown> {
  return {
    schema: "calc_muestra_estudios_anteriores/v1",
    referencia_id: "estudio-a",
    efectividad_modo: "referencia",
    eleccion_por_facultad: [],
    equivalencias: [],
    estudios: [
      {
        id: "estudio-a",
        nombre: "Opinión estudiantil",
        anio: 2025,
        archivo: { file_id: "f-a", file_name: "campo_2025.xlsx", sheet_name: "Resumen" },
        filtros_corte: {},
        cargado_en: "2026-11-14T10:00:00",
        es_referencia: true,
        denominador: "elegibles",
        agregado_hash: "h-a",
        aulas_aplicadas: 30,
        sin_aulas_utilizables: false,
        total_estudio: { efectivas: 600, elegibles: 1000, tasa: 0.6, k: 30 },
      },
      {
        id: "estudio-b",
        nombre: "Opinión estudiantil 2024",
        anio: 2024,
        archivo: { file_id: "f-b", file_name: "campo_2024.xlsx", sheet_name: "" },
        filtros_corte: {},
        cargado_en: "2026-11-14T10:05:00",
        es_referencia: false,
        denominador: "elegibles",
        agregado_hash: "h-b",
        aulas_aplicadas: 20,
        sin_aulas_utilizables: false,
        total_estudio: { efectivas: 400, elegibles: 1000, tasa: 0.4, k: 20 },
      },
    ],
    efectividad_por_facultad: {
      schema: "calc_muestra_historico_efectividad/v1",
      modo: "referencia",
      referencia_id: "estudio-a",
      k_minimo: 12,
      estudios_en_uso: ["estudio-a"],
      curva: { origen: "historico", tramos: [] },
      periodo: "2025",
      firma: "firma-1",
      facultades: [
        {
          facultad: "Ciencias e Ingeniería",
          clave: "ciencias_e_ingenieria",
          por_estudio: [
            { estudio_id: "estudio-a", tasa: 0.62, k: 18, efectivas: 372, elegibles: 600, multiplicador: 1.04, insuficiente: false },
            { estudio_id: "estudio-b", tasa: 0.41, k: 12, efectivas: 246, elegibles: 600, multiplicador: 0.95, insuficiente: false },
          ],
          promedio: { tasa: 0.515, k: 30, estudios: ["estudio-a", "estudio-b"] },
          usa: { origen: "referencia", estudios: ["estudio-a"], eleccion: null, tasa: 0.62, multiplicador: 1.04, k: 18, aplicado: true, motivo: null },
          signos_opuestos: true,
        },
        {
          facultad: "Derecho",
          clave: "derecho",
          por_estudio: [
            { estudio_id: "estudio-a", tasa: 0.57, k: 12, efectivas: 228, elegibles: 400, multiplicador: 0.98, insuficiente: false },
            { estudio_id: "estudio-b", tasa: 0.385, k: 8, efectivas: 154, elegibles: 400, multiplicador: null, insuficiente: true },
          ],
          promedio: { tasa: 0.4775, k: 20, estudios: ["estudio-a", "estudio-b"] },
          usa: { origen: "referencia", estudios: ["estudio-a"], eleccion: null, tasa: 0.57, multiplicador: 0.98, k: 12, aplicado: true, motivo: null },
          signos_opuestos: false,
        },
      ],
      no_emparejadas: [],
      totales_por_estudio: [
        { estudio_id: "estudio-a", efectivas: 600, elegibles: 1000, tasa: 0.6, k: 30, denominador: "elegibles" },
        { estudio_id: "estudio-b", efectivas: 400, elegibles: 1000, tasa: 0.4, k: 20, denominador: "elegibles" },
      ],
      advertencias: [
        { tipo: "facultad_sin_aulas_en_estudio", estudio_id: "estudio-b", clave: "derecho", facultad: "Derecho", k: 0, mensaje: "Esta facultad del marco no tiene aulas aplicadas en el estudio." },
        { tipo: "k_insuficiente", clave: "derecho", facultad: "Derecho", k: 8, mensaje: "Con 8 aulas aplicadas el ajuste por facultad queda en 1 (hacen falta 12)." },
      ],
    },
    sello: { estado: "vigente", origen_marco: "historico_derivado", reconstruir_marco: false, firma_marco: "firma-1", firma_vigente: "firma-1" },
  };
}

/** Envuelve cada escalar en un arreglo de uno, como hace jsonlite sin `auto_unbox`. */
export function envolverEscalares(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(envolverEscalares);
  if (x && typeof x === "object") {
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, envolverEscalares(v)]));
  }
  return [x];
}

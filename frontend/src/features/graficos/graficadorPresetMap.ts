// Mapeo graficador R → tipo de preset: qué ajustes de estilo le
// corresponden a un gráfico según su tipo.
//
// Este mapa ya no es la autoridad para metadata del registry: `preset_key`
// manda cuando viene en el wire. El mapa queda como compatibilidad para refs
// legacy o referencias que todavía no tienen una entrada de registry.

const MAP: Record<string, string | null> = {
  // Alias legacy en planes guardados antes de separar barras agrupadas/apiladas.
  // El backend lo normaliza igual para preview/export; la UI debe mostrar
  // los mismos modos disponibles en slots antiguos.
  p_barras:                     "barras_agrupadas",
  p_barras_apiladas:           "barras_apiladas",
  p_barras_agrupadas:          "barras_agrupadas",
  p_barras_categoricas:         "barras_categoricas",
  p_dicotomica:                 "barras_categoricas",
  p_barras_multiapiladas:      "multi_apiladas",
  p_nube_palabras:              "nube_palabras",
  p_mapa_cobertura_territorial: null,
  p_pie:                        "pie",
  p_donut:                      "donut",
  p_numerico:                   "barras_numericas",
  p_histograma:                 "histograma",
  p_boxplot:                    "boxplot",
  p_media_rango:                "media_rango",
  p_barras_divergentes:         "barras_divergentes",
  p_puntos_comparativos:        "puntos_comparativos",
  p_dumbbell:                   "dumbbell",
  // ADR 0134: el registro declara preset_key "" (sin ajustes de estilo por tipo).
  p_panorama:                   null,
  p_matriz_cuadrantes:          null,
  p_lollipop:                   "lollipop",
  // El registro declara preset_key "": dibuja con los tamaños del recetario (graficador_ranking.R).
  p_ranking:                    null,
  p_serie_temporal:             "serie_temporal",
  // p_radar y p_tabla son wrappers de p_radar_tabla; comparten el mismo
  // preset tipo porque todos los args de estilo viven en el mismo lugar.
  p_radar:                      "radar_tabla",
  p_tabla:                      "radar_tabla",
  p_radar_tabla:                "radar_tabla",  // por compat con planes viejos
  // ADR 0137: el registro declara preset_key "" (dibuja con los tamaños del recetario).
  p_heatmap_cruce:              null,
  // F3.4 (ADR 0153 §5): el registro declara preset_key "" (la cifra sale de indicadores_resumen()).
  p_barras_indicadores:         null,
  p_tabla_indicadores:          null,
  p_cuadrantes_indicadores:     null,
  // Gráficos por público y por opción: el registro declara preset_key "" (tamaños de lamina_nuevos_piezas.R).
  p_opciones_publico:           null,
  p_opciones_tipo:              null,
  p_tipos_respuesta:            null,
  p_opcion_frecuencia:          null,
  p_puestos:                    null,
  p_diferencias_total:          null,
  p_opciones_juntas:            null,
  p_casos_publico:              null,
};

export function graficadorToPresetType(
  graficador: string | undefined,
  registryPresetKey?: string,
): string | null {
  if (registryPresetKey !== undefined) return registryPresetKey.trim() || null;
  if (!graficador) return null;
  return MAP[graficador] ?? null;
}

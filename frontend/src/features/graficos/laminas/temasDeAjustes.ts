// Los ajustes de un gráfico repartidos por tema, una tarjeta por cada uno (pestaña Ajustes de la mesa de edición). La
// primera es la del dibujo y lleva el nombre de lo que ese tipo dibuja (Barras, Radar, Mapa). Cada campo de Forma y de
// Detalle (gruposTarjeta.ts) tiene su tema aquí: temasDeAjustes.test.ts falla con un campo nuevo sin tema.

import { camposDeLaListaBlanca } from "./argsDatosGrafico";
import { detalleALaVista, grupoDeCampo } from "./gruposTarjeta";

export type TemaDeAjuste = "dibujo" | "publicos" | "diferencia" | "orden" | "cifras" | "ejes" | "textos";

const deTema = (tema: TemaDeAjuste, args: string) => args.split(" ").map((a) => [a, tema] as const);

export const TEMA_DE_CAMPO: Readonly<Record<string, TemaDeAjuste>> = Object.fromEntries([
  ...deTema("dibujo", "estilo forma fallback_pocos disposicion grafico_sub direccion_escala n_negativas incluir_neutro tipo_rango cortes cortes_chip paleta_calor color_calor realce realce_n centro tabla premisa_posicion ancho_tema filete_temas destacado lista referencia_barra pista_barras colorear_por_opcion residuales_gris marca_mediana encuadre ancho_mapa puntos mostrar_ranking max_palabras min_chars umbral_rojo_pct separar_tras leyenda_series max_citas dibujo forma_diferencia ejes_calor color_bajo color_alto cortes_calor medida_color escala_calor escala_min escala_max leyenda_calor titulo_leyenda filas_alternas series_en resaltar_diferencias direccion_barras combinaciones color umbral color_puestos resaltar_mayor"),
  ...deTema("publicos", "publico_resaltado colores_publicos nombres_publicos familias casos_publico pocos_casos casos_minimos"),
  ...deTema("diferencia", "mostrar_brecha etiqueta_brecha columna_diferencia titulo_diferencia marcar_diferencias umbral_diferencia color_diferencia color_barra_diferencia grosor_diferencia signo_diferencia cifras_publicos banda_diferencia limite_diferencia lados_diferencia texto_lado_izquierdo texto_lado_derecho"),
  ...deTema("orden", "orden_barras orden orden_por orden_periodos max_categorias top_k top_n primeros agrupar_resto_en_otros etiqueta_otros otros_al_final mostrar_ceros mostrar_categorias_en_cero invertir_barras mostrar_sin_ubicar sm_omit_na limite_superior maximo"),
  ...deTema("cifras", "corte corte_etiqueta metrica min_n mostrar_significancia decimales_promedio valores_decimales decimales cifra_derecha base_en mostrar_respuestas leyenda_con_n casos_leyenda mostrar_bajo_umbral mostrar_valores max_series_con_cifras mostrar_frecuencia espacios_vacios casos_medicion mostrar_cifras mostrar_corte mostrar_total valor porcentaje total_grupo ocultar_pocos minimo_casos"),
  ...deTema("ejes", "eje_pocos eje_pocos_min eje_pocos_max eje_min eje_x eje_y linea linea_x linea_y marcas_eje referencia"),
  ...deTema("textos", "tabla_titulo encabezado mostrar_leyenda normalizar_etiquetas titulo_seccion publico nombre_nivel lectura rotulo_total otra_respuesta_rotulo limites rotulo prefijo_grupos etiqueta_anterior etiqueta_actual rotulo_panel nota_mediciones texto_nota_mediciones texto_sin_dato texto_no_compara neutras_etiquetas mostrar_extremos secciones nota_grafico texto_nota rotulo_niveles mostrar_encabezado_barras encabezado_barras encabezado_primero encabezado_total rotulo_otro_lugar rotulo_sin_ubicar encabezado_filas encabezado_casos leyenda nota_opciones encabezados titulo_total titulo_suma rotulo_varios rotulo_resto"),
]);

export const TITULO_TEMA: Readonly<Record<Exclude<TemaDeAjuste, "dibujo">, string>> = {
  publicos: "Públicos", diferencia: "Diferencia", orden: "Orden", cifras: "Cifras", ejes: "Ejes", textos: "Textos",
};

const DIBUJO: Readonly<Record<string, string>> = {
  p_pie: "Porciones", p_donut: "Anillo", p_radar: "Radar", p_boxplot: "Cajas", p_media_rango: "Media y rango", p_histograma: "Intervalos",
  p_mapa_cobertura_territorial: "Mapa", p_mapa_distribucion: "Mapa", p_mapa_resultado_distrital: "Mapa",
  p_matriz_cuadrantes: "Cuadrantes", p_cuadrantes_indicadores: "Cuadrantes", p_nube_palabras: "Palabras", p_citas: "Citas",
  p_tabla: "Tabla", p_tabla_indicadores: "Tabla", p_heatmap_cruce: "Celdas", p_sintesis_calor: "Celdas", p_serie_temporal: "Líneas",
  p_lineas_nivel: "Líneas", p_sintesis_pendiente: "Líneas", p_sintesis_anios: "Barras", p_dumbbell: "Forma", p_sintesis_puntos: "Puntos", p_sintesis_columnas: "Columnas",
  p_ranking: "Lectura y realce", p_cifra: "Cifra", p_panorama: "Panorama", p_fortalezas: "Puntajes extremos", p_filtro_subpregunta: "Subpregunta",
  p_puestos: "Tabla", p_diferencias_total: "Celdas", p_opciones_juntas: "Celdas",
};

/** El título de la tarjeta del dibujo, según lo que ese tipo dibuja. */
export const tituloDelDibujo = (graficador: string): string => DIBUJO[graficador] ?? "Barras";

export const temaDeCampo = (arg: string): TemaDeAjuste => TEMA_DE_CAMPO[arg] ?? "textos";

const SIEMPRE_A_LA_VISTA: ReadonlySet<TemaDeAjuste> = new Set<TemaDeAjuste>(["dibujo", "publicos", "diferencia"]);

/** ¿Va en la tarjeta de su tema o plegado en "Más ajustes"? Lo que cambia el dibujo, lo que se cuenta y la comparación van a la vista. */
export const ajusteALaVista = (arg: string): boolean => grupoDeCampo(arg) === "forma" || detalleALaVista(arg) || SIEMPRE_A_LA_VISTA.has(temaDeCampo(arg));

/** Los campos de Forma y de Detalle sin tema (para la prueba). */
export const camposSinTema = (): string[] => camposDeLaListaBlanca().filter((a) => grupoDeCampo(a) !== "datos" && !TEMA_DE_CAMPO[a]);

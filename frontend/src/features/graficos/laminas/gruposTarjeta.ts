// Grupos del panel del gráfico (frente B del orden de la interfaz de Gráficos, decisión GI4 del 19-12; antes ADR 0135
// §8 con Datos, Cálculo y Aspecto en pestañas). El panel se abre al seleccionar un gráfico en la lámina y muestra grupos
// fijos, siempre en el mismo orden y a la vista, como el bloque del Dashboard y la escena de Recorridos:
//   Datos: qué pregunta, de qué público, partida por qué y con qué filtro.
//   Forma: la forma elegida, lo que cuenta (corte, métrica, dirección de la escala) y sus Agregados (columna de Top Two
//          Box o de media, marcas y tarjetas de diferencias).
//   Detalle de la forma: orden, máximo de categorías, rótulos cortos; lo poco usado queda plegado debajo.
// Lo que el gráfico hereda del informe (rasgos del formato y dónde se cambian) va al pie, en su propio grupo
// ("Formato del informe"), plegado, que no es una sección de campos.
//
// Cada campo de la lista blanca (argsDatosGrafico.ts) tiene su grupo en `SECCION_DE_CAMPO`, explícito: un campo nuevo
// sin grupo hace fallar gruposTarjeta.test.ts. Un grupo sin nada para ese tipo de gráfico no se muestra (CSS).

export type SeccionTarjeta = "datos" | "forma" | "detalle";

/** Antes eran grupos y secciones aparte; hoy son lo mismo. Se conserva el nombre para quien lo importa. */
export type GrupoTarjeta = SeccionTarjeta;

/** Los grupos del panel, en el orden en que salen. */
export const SECCIONES_TARJETA: readonly SeccionTarjeta[] = ["datos", "forma", "detalle"];

export const TITULO_GRUPO: Readonly<Record<SeccionTarjeta, string>> = {
  datos: "Datos",
  forma: "Forma",
  detalle: "Detalle de la forma",
};

/** Rótulo corto del grupo (índices y avisos). */
export const ROTULO_INDICE: Readonly<Record<SeccionTarjeta, string>> = { datos: "Datos", forma: "Forma", detalle: "Detalle" };

/** Título del grupo del pie, en lectura: lo que viene del informe y del formato. */
export const TITULO_HEREDADO = "Formato del informe";

/** Título del subgrupo de Forma con lo que se suma al gráfico (decisión GI6, el mismo nombre en Dashboard y Recorridos). */
export const TITULO_AGREGADOS = "Agregados";

const DATOS = "datos" as const;
const FORMA = "forma" as const;
const DETALLE = "detalle" as const;

/**
 * Qué pregunta, de qué público, partida por qué y con qué filtro: Datos. Qué muestra la forma y qué cuenta (estilo,
 * corte, métrica, dirección, significancia, cortes de clase): Forma. Cómo se ordena y se rotula (orden, recortes, cifras,
 * leyenda, ejes, decimales): Detalle de la forma.
 */
export const SECCION_DE_CAMPO: Readonly<Record<string, SeccionTarjeta>> = {
  // Datos
  var: DATOS, vars: DATOS, regla: DATOS, modo: DATOS, scope: DATOS, ubigeo: DATOS, unit: DATOS, coverage_mode: DATOS,
  area: DATOS, nivel: DATOS, recorte: DATOS, por_zonas: DATOS, juntar: DATOS, agrupar_lista: DATOS, medida: DATOS, unidad: DATOS, otra_respuesta: DATOS,
  cruces: DATOS, cruce: DATOS, grupos: DATOS, grupo: DATOS, excluir_opciones: DATOS, opciones_otra_lamina: DATOS, excluir_grupos: DATOS,
  series: DATOS, total_arriba: DATOS, segmentos_total: DATOS, tabla_encabezados: DATOS,
  frecuencias: DATOS, bases: DATOS, opcion_aparte: DATOS, suma: DATOS,
  categoria: DATOS, universos: DATOS, variable: DATOS, universo_categorias: DATOS, tolerancia_pts: DATOS,
  // Forma: la forma elegida y lo que cuenta
  estilo: FORMA, forma: FORMA, fallback_pocos: FORMA, disposicion: FORMA, grafico_sub: FORMA,
  corte: FORMA, corte_etiqueta: FORMA, metrica: FORMA, direccion_escala: FORMA, n_negativas: FORMA,
  incluir_neutro: FORMA, referencia: FORMA, tipo_rango: FORMA, mostrar_significancia: FORMA, cortes: FORMA, cortes_chip: FORMA,
  dibujo: FORMA, series_en: FORMA, min_n: FORMA, sm_omit_na: FORMA, paleta_calor: FORMA, color_calor: FORMA,
  combinaciones: FORMA, valor: FORMA, color: FORMA, umbral: FORMA, color_puestos: FORMA, porcentaje: FORMA, total_grupo: FORMA,
  resaltar_mayor: FORMA, ocultar_pocos: FORMA, minimo_casos: FORMA,
  // Detalle de la forma
  decimales_promedio: DETALLE, valores_decimales: DETALLE, decimales: DETALLE,
  primeros: DETALLE, cifra_derecha: DETALLE, realce: DETALLE, realce_n: DETALLE, mostrar_sin_ubicar: DETALLE, centro: DETALLE,
  base_en: DETALLE, eje_pocos: DETALLE, eje_pocos_min: DETALLE, eje_pocos_max: DETALLE, tabla: DETALLE, tabla_titulo: DETALLE,
  encabezado: DETALLE, eje_min: DETALLE, orden_barras: DETALLE, orden: DETALLE, separar_tras: DETALLE, orden_periodos: DETALLE,
  max_categorias: DETALLE, top_k: DETALLE, top_n: DETALLE, agrupar_resto_en_otros: DETALLE, etiqueta_otros: DETALLE,
  mostrar_ceros: DETALLE, mostrar_categorias_en_cero: DETALLE, mostrar_respuestas: DETALLE, filete_temas: DETALLE,
  mostrar_ranking: DETALLE, eje_x: DETALLE, eje_y: DETALLE, linea: DETALLE, linea_x: DETALLE, linea_y: DETALLE,
  destacado: DETALLE, lista: DETALLE, ancho_tema: DETALLE, premisa_posicion: DETALLE, umbral_rojo_pct: DETALLE,
  marcas_eje: DETALLE, mostrar_brecha: DETALLE, etiqueta_brecha: DETALLE, leyenda_con_n: DETALLE,
  limite_superior: DETALLE, invertir_barras: DETALLE, otros_al_final: DETALLE, normalizar_etiquetas: DETALLE,
  residuales_gris: DETALLE, max_palabras: DETALLE, min_chars: DETALLE, mostrar_leyenda: DETALLE, mostrar_bajo_umbral: DETALLE,
  mostrar_valores: DETALLE, max_series_con_cifras: DETALLE, pista_barras: DETALLE, referencia_barra: DETALLE, colorear_por_opcion: DETALLE,
  rotulo_niveles: DETALLE, direccion_barras: DETALLE, resaltar_diferencias: DETALLE, encabezado_barras: DETALLE, mostrar_encabezado_barras: DETALLE, encabezado_primero: DETALLE, encabezado_total: DETALLE, rotulo_otro_lugar: DETALLE, rotulo_sin_ubicar: DETALLE, mostrar_total: DETALLE,
  marca_mediana: DETALLE, mostrar_frecuencia: DETALLE, titulo_seccion: DETALLE, publico: DETALLE,
  casos_leyenda: DETALLE, nombre_nivel: DETALLE, lectura: DETALLE, rotulo_total: DETALLE, encuadre: DETALLE, puntos: DETALLE,
  otra_respuesta_rotulo: DETALLE, limites: DETALLE,
  orden_por: DETALLE, max_citas: DETALLE, leyenda_series: DETALLE, ancho_mapa: DETALLE, rotulo: DETALLE, prefijo_grupos: DETALLE,
  etiqueta_anterior: DETALLE, etiqueta_actual: DETALLE,
  espacios_vacios: DETALLE, casos_medicion: DETALLE, rotulo_panel: DETALLE, nota_mediciones: DETALLE, texto_nota_mediciones: DETALLE, texto_sin_dato: DETALLE, texto_no_compara: DETALLE,
  maximo: DETALLE, encabezado_filas: DETALLE, encabezado_casos: DETALLE, leyenda: DETALLE, nota_opciones: DETALLE,
  encabezados: DETALLE, titulo_total: DETALLE, titulo_suma: DETALLE, rotulo_varios: DETALLE, rotulo_resto: DETALLE,
  // Comparación entre grupos (comparacion/camposComparacion.ts)
  forma_diferencia: FORMA, ejes_calor: FORMA, color_bajo: FORMA, color_alto: FORMA, cortes_calor: FORMA, medida_color: FORMA, escala_calor: FORMA,
  escala_min: FORMA, escala_max: FORMA, leyenda_calor: DETALLE, titulo_leyenda: DETALLE, filas_alternas: DETALLE,
  publico_resaltado: DETALLE, colores_publicos: DETALLE, nombres_publicos: DETALLE, familias: DETALLE, casos_publico: DETALLE,
  pocos_casos: DETALLE, casos_minimos: DETALLE, columna_diferencia: DETALLE, titulo_diferencia: DETALLE, marcar_diferencias: DETALLE,
  umbral_diferencia: DETALLE, color_diferencia: DETALLE, color_barra_diferencia: DETALLE, grosor_diferencia: DETALLE,
  signo_diferencia: DETALLE, cifras_publicos: DETALLE, banda_diferencia: DETALLE, limite_diferencia: DETALLE, lados_diferencia: DETALLE,
  texto_lado_izquierdo: DETALLE, texto_lado_derecho: DETALLE, mostrar_cifras: DETALLE, mostrar_corte: DETALLE, neutras_etiquetas: DETALLE,
  mostrar_extremos: DETALLE, secciones: DETALLE, nota_grafico: DETALLE, texto_nota: DETALLE,
};

/**
 * Lo que el Detalle de la forma muestra a la vista: lo que se toca casi siempre (orden, cuántas categorías, Otros,
 * leyenda, cifras y los ejes con nombre). El resto del Detalle queda plegado en "Más ajustes" (decisión de la propuesta:
 * "lo poco usado plegado").
 */
export const DETALLE_A_LA_VISTA: ReadonlySet<string> = new Set([
  "orden_barras", "orden", "orden_periodos", "max_categorias", "top_k", "top_n", "primeros", "agrupar_resto_en_otros", "etiqueta_otros",
  "mostrar_leyenda", "casos_leyenda", "mostrar_valores", "eje_x", "eje_y", "linea", "destacado", "realce", "realce_n", "cifra_derecha", "decimales",
  "valores_decimales", "decimales_promedio", "mostrar_brecha", "invertir_barras",
  "rotulo_niveles", "direccion_barras", "resaltar_diferencias", "mostrar_encabezado_barras", "encabezado_barras", "encabezado_primero", "encabezado_total", "rotulo_otro_lugar", "rotulo_sin_ubicar", "mostrar_total",
  "orden_por", "rotulo", "etiqueta_anterior", "etiqueta_actual",
  "espacios_vacios", "casos_medicion", "rotulo_panel", "nota_mediciones", "texto_nota_mediciones", "texto_sin_dato", "texto_no_compara",
  "maximo", "encabezado_filas", "encabezado_casos", "leyenda", "titulo_leyenda", "nota_opciones", "rotulo_total", "encabezados", "titulo_total", "titulo_suma",
  "rotulo_varios", "rotulo_resto",
  "mostrar_cifras", "mostrar_corte", "neutras_etiquetas", "mostrar_extremos", "secciones", "nota_grafico", "texto_nota",
]);

/** ¿El campo del Detalle va a la vista o plegado en "Más ajustes"? */
export function detalleALaVista(arg: string): boolean {
  return DETALLE_A_LA_VISTA.has(arg);
}

export function grupoDeCampo(arg: string): SeccionTarjeta {
  return SECCION_DE_CAMPO[arg] ?? "datos";
}

/** Las claves de las secciones anteriores (direcciones y estado guardados): a qué grupo van. */
const SECCION_ANTERIOR: Readonly<Record<string, SeccionTarjeta>> = {
  calculo: "forma", aspecto: "detalle", orden: "detalle", cifras: "detalle", colores: "detalle", word: "detalle", diferencias: "forma",
};

/** La sección de una clave nueva o anterior; `null` si no es de la tarjeta. */
export function seccionDeClave(v: unknown): SeccionTarjeta | null {
  if (esSeccionTarjeta(v)) return v;
  return typeof v === "string" ? SECCION_ANTERIOR[v] ?? null : null;
}

/** Los tres grupos van abiertos y a la vista (GI4); sólo "Más ajustes" del Detalle se pliega. */
export const ABIERTA_POR_DEFECTO: Readonly<Record<SeccionTarjeta, boolean>> = {
  datos: true,
  forma: true,
  detalle: true,
};

export type SeccionesAbiertas = Partial<Record<SeccionTarjeta, boolean>>;

export function seccionAbierta(abiertas: SeccionesAbiertas, s: SeccionTarjeta): boolean {
  return abiertas[s] ?? ABIERTA_POR_DEFECTO[s];
}

export function conSeccion(abiertas: SeccionesAbiertas, s: SeccionTarjeta, abierta: boolean): SeccionesAbiertas {
  return seccionAbierta(abiertas, s) === abierta ? abiertas : { ...abiertas, [s]: abierta };
}

export function esSeccionTarjeta(v: unknown): v is SeccionTarjeta {
  return typeof v === "string" && (SECCIONES_TARJETA as readonly string[]).includes(v);
}

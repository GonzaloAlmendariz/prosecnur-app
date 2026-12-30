# =============================================================================
# graficos_nuevos_plan.R — constructores de los gráficos por público y por opción
# =============================================================================
#
# Aprobados por Gonzalo el 2026-12-29. Reglas comunes:
#   - El motor no escribe conclusiones: los encabezados son neutros y se editan en la tarjeta del gráfico.
#   - Van apagados de fábrica: resaltar la opción mayor, marcar diferencias desde un umbral y ocultar grupos con pocos
#     casos.
#   - La pregunta se guarda como `pregunta` o `preguntas` (no `var`): la base del pie la declara la especificación.
#
# El render de cada tipo se despacha por nombre (`.render_<tipo>`), así que reporte_plan_ppt.R no crece. Las cifras salen
# de graficos_nuevos_datos.R; el dibujo, nativo y de respaldo, de lamina_nuevos_piezas.R.

.GN_TIPOS <- c("puestos", "opciones_publico", "opciones_tipo", "tipos_respuesta", "opciones_juntas", "opcion_frecuencia",
               "diferencias_total", "casos_publico")
.GN_ORDENES <- c("promedio", "primero", "declarado")
# "automatico": el orden del cuestionario si las opciones son una escala, y en las demás el promedio de los públicos.
.GN_ORDENES_OPCIONES <- c("automatico", .GN_ORDENES)

#' @keywords internal
.gn_elemento <- function(tipo, titulo, overrides, base, filtros, campos) {
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  if (!is.list(base)) .plan_spec_abort("`base` debe ser lista.")
  el <- c(list(.element_type = tipo), campos,
          list(title_slide = titulo, overrides = overrides, base = base, filtros = .ppt_norm_filters(filtros)))
  class(el) <- c("ppt_element", "list")
  el
}

#' Puestos por público
#'
#' Tabla con las opciones de una pregunta en las filas y un público por columna: el puesto de la opción en ese público y su
#' porcentaje. Dos opciones con el mismo porcentaje comparten el puesto.
#'
#' @param vars La pregunta en cada base (`"base$variable"`); con una sola base, el público lo da `cruce`.
#' @param cruce Pregunta de respuesta única que divide a la base en públicos.
#' @param orden Orden de las filas: "promedio" de los públicos, "primero" (el primer público) o "declarado".
#' @param maximo Cuántas opciones se muestran. @param color_puestos Color en los tres primeros puestos.
#' @param porcentaje Escribe el porcentaje junto al puesto. @param leyenda Dibuja la leyenda de colores.
#' @param nota_opciones Dice al pie cuántas opciones se muestran, si no van todas. Apagada, va como aviso.
#' @param excluir_opciones Opciones que no se muestran.
#' @param titulo,overrides,base,filtros Como en los demás elementos del plan.
#' @return Un `ppt_element`.
#' @family reporte
#' @export
p_puestos <- function(vars, cruce = NULL, orden = "promedio", maximo = 10, color_puestos = TRUE, porcentaje = TRUE, leyenda = TRUE,
                      nota_opciones = TRUE, excluir_opciones = NULL, titulo = NULL, overrides = list(), base = list(), filtros = list()) {
  fn <- "p_puestos()"
  .gn_elemento("puestos", titulo, overrides, base, filtros, list(
    preguntas = .gn_refs(vars, fn, "vars"), cruce = .gn_codigos(cruce), orden = .sintesis_opcion(orden, .GN_ORDENES, "orden", fn),
    maximo = .gn_entero(maximo, 10L), color_puestos = !identical(color_puestos, FALSE), porcentaje = !identical(porcentaje, FALSE),
    leyenda = !identical(leyenda, FALSE), nota_opciones = !identical(nota_opciones, FALSE),
    excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Opciones por público
#'
#' Las opciones una sola vez a la izquierda y una columna de barras por público. Sirve para la recordación sin ayuda y
#' para cualquier pregunta de varias opciones.
#'
#' @inheritParams p_puestos
#' @param orden "automatico" (el del cuestionario en una escala, el promedio en el resto), "promedio", "primero" o "declarado".
#' @param opcion_aparte Opciones que van al final, bajo una línea ("Ninguna de las anteriores").
#' @param grupos Grupos de opciones: `list(list(rotulo = , codigos = ))`. Una persona cuenta una vez en cada grupo.
#' @param resaltar_mayor La barra mayor de cada público en su color y las demás en un tono claro.
#' @export
p_opciones_publico <- function(vars, cruce = NULL, opcion_aparte = NULL, grupos = NULL, orden = "automatico", maximo = 12,
                               resaltar_mayor = FALSE, nota_opciones = TRUE, excluir_opciones = NULL, titulo = NULL, overrides = list(), base = list(),
                               filtros = list()) {
  fn <- "p_opciones_publico()"
  .gn_elemento("opciones_publico", titulo, overrides, base, filtros, list(
    preguntas = .gn_refs(vars, fn, "vars"), cruce = .gn_codigos(cruce), opcion_aparte = .gn_codigos(opcion_aparte),
    grupos = grupos, orden = .sintesis_opcion(orden, .GN_ORDENES_OPCIONES, "orden", fn), maximo = .gn_entero(maximo, 12L),
    resaltar_mayor = isTRUE(resaltar_mayor), nota_opciones = !identical(nota_opciones, FALSE),
    excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Opciones por tipo
#'
#' Una barra por opción, reunidas en los grupos que define el analista. Las opciones sin grupo van al final.
#'
#' @param var La pregunta. @param grupos Grupos de opciones: `list(list(rotulo = , codigos = ))`.
#' @param orden Dentro de cada grupo: "mayor" (de mayor a menor) o "declarado".
#' @param total_grupo Escribe bajo el nombre del grupo el porcentaje que marcó al menos una de sus opciones.
#' @inheritParams p_puestos
#' @export
p_opciones_tipo <- function(var, grupos = NULL, orden = "mayor", total_grupo = FALSE, excluir_opciones = NULL, titulo = NULL,
                            overrides = list(), base = list(), filtros = list()) {
  fn <- "p_opciones_tipo()"
  .gn_elemento("opciones_tipo", titulo, overrides, base, filtros, list(
    pregunta = .gn_refs(var, fn, "var")[1], grupos = grupos, orden = .sintesis_opcion(orden, c("mayor", "declarado"), "orden", fn),
    total_grupo = isTRUE(total_grupo), excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Combinación de respuestas
#'
#' Las opciones de una pregunta múltiple se reúnen en los tipos que define el analista. En `lectura = "un_grupo"` cada
#' persona queda en un solo tramo de una barra que suma 100 %: solo marcó opciones de un tipo, o de más de uno. En
#' `lectura = "alguna"` hay una barra por tipo con quienes marcaron al menos una de sus opciones, y una persona puede
#' estar en varias.
#'
#' @inheritParams p_puestos
#' @param grupos Los tipos: `list(list(rotulo = , codigos = ))`.
#' @param lectura "un_grupo" o "alguna".
#' @param combinaciones Con `lectura = "un_grupo"`, separa cada combinación de tipos en su propio tramo.
#' @param rotulo_varios,rotulo_resto Nombre del tramo de quienes marcaron más de un tipo y de quienes solo marcaron
#'   opciones sin tipo.
#' @export
p_tipos_respuesta <- function(vars, grupos = NULL, cruce = NULL, lectura = "un_grupo", combinaciones = FALSE, rotulo_varios = NULL,
                              rotulo_resto = NULL, excluir_opciones = NULL, titulo = NULL, overrides = list(), base = list(),
                              filtros = list()) {
  fn <- "p_tipos_respuesta()"
  .gn_elemento("tipos_respuesta", titulo, overrides, base, filtros, list(
    preguntas = .gn_refs(vars, fn, "vars"), grupos = grupos, cruce = .gn_codigos(cruce),
    lectura = .sintesis_opcion(lectura, c("un_grupo", "alguna"), "lectura", fn), combinaciones = isTRUE(combinaciones),
    rotulo_varios = .gn_texto(rotulo_varios), rotulo_resto = .gn_texto(rotulo_resto),
    excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Opciones que se eligen juntas
#'
#' Tabla de una pregunta múltiple contra sí misma: entre quienes marcaron la opción de la fila, qué porcentaje marcó
#' también la de la columna. La primera fila es el total.
#'
#' @param var Pregunta de opción múltiple.
#' @param color "porcentaje" (tono según la cifra), "diferencia" (marca las celdas que se apartan del total desde
#'   `umbral` puntos) o "ninguno".
#' @param umbral Puntos de diferencia con el total desde los que cambia el color. Sin valor, los de la regla de
#'   diferencias del estudio.
#' @param ocultar_pocos Deja vacías las filas con menos de `minimo_casos` casos; sin valor, la base mínima de la misma regla.
#' @param encabezado_filas,encabezado_casos,rotulo_total,titulo_leyenda Textos de la tabla; vacíos, los de fábrica.
#' @inheritParams p_puestos
#' @export
p_opciones_juntas <- function(var, maximo = 8, color = "porcentaje", umbral = NULL, ocultar_pocos = FALSE, minimo_casos = NULL,
                              encabezado_filas = NULL, encabezado_casos = NULL, rotulo_total = NULL, leyenda = TRUE, titulo_leyenda = NULL,
                              nota_opciones = TRUE, excluir_opciones = NULL, titulo = NULL, overrides = list(), base = list(),
                              filtros = list()) {
  fn <- "p_opciones_juntas()"
  .gn_elemento("opciones_juntas", titulo, overrides, base, filtros, list(
    pregunta = .gn_refs(var, fn, "var")[1], maximo = .gn_entero(maximo, 8L),
    color = .sintesis_opcion(color, c("porcentaje", "diferencia", "ninguno"), "color", fn), umbral = .gn_entero(umbral, NULL),
    ocultar_pocos = isTRUE(ocultar_pocos), minimo_casos = .gn_entero(minimo_casos, NULL), encabezado_filas = .gn_texto(encabezado_filas),
    encabezado_casos = .gn_texto(encabezado_casos), rotulo_total = .gn_texto(rotulo_total), leyenda = !identical(leyenda, FALSE),
    titulo_leyenda = .gn_texto(titulo_leyenda), nota_opciones = !identical(nota_opciones, FALSE),
    excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Opciones y su detalle
#'
#' Una barra por opción de una pregunta múltiple, partida según lo que respondió quien la marcó en la pregunta que esa
#' opción abre: con qué frecuencia, qué tan satisfecho quedó, qué tan grave le parece. Todo va sobre el
#' público completo, así que el largo de la barra es el porcentaje que marcó la opción.
#'
#' @param var Pregunta de opción múltiple.
#' @param frecuencias Preguntas de respuesta única, una por opción. Sin declararlas se buscan en el formulario. Cada una se
#'   empareja con su opción por la condición que la abre (`selected(\${var}, 'código')`) o por el final de su nombre
#'   (`var_código`), nunca por el orden.
#' @param grupos Respuestas del detalle que se juntan en un tramo: `list(list(rotulo = , codigos = ))`.
#' @param suma Respuestas del detalle que suma la columna de la derecha.
#' @param encabezados Escribe los títulos de las columnas de la derecha.
#' @param titulo_total,titulo_suma Título de cada columna.
#' @inheritParams p_puestos
#' @export
p_opcion_frecuencia <- function(var, frecuencias = NULL, grupos = NULL, suma = NULL, encabezados = TRUE, titulo_total = NULL,
                                titulo_suma = NULL, orden = "mayor", maximo = 12, nota_opciones = TRUE, excluir_opciones = NULL, titulo = NULL,
                                overrides = list(), base = list(), filtros = list()) {
  fn <- "p_opcion_frecuencia()"
  .gn_elemento("opcion_frecuencia", titulo, overrides, base, filtros, list(
    pregunta = .gn_refs(var, fn, "var")[1], frecuencias = .gn_codigos(frecuencias), grupos = grupos, suma = .gn_codigos(suma),
    encabezados = !identical(encabezados, FALSE), titulo_total = .gn_texto(titulo_total), titulo_suma = .gn_texto(titulo_suma),
    orden = .sintesis_opcion(orden, c("mayor", "declarado"), "orden", fn), maximo = .gn_entero(maximo, 12L),
    nota_opciones = !identical(nota_opciones, FALSE),
    excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Diferencias con el total
#'
#' Una fila por grupo del cruce y una columna por opción. La fila del total lleva el porcentaje y las demás, su distancia
#' con él en puntos: azul por encima y naranja por debajo.
#'
#' @param var La pregunta. @param cruce Pregunta de respuesta única que define los grupos.
#' @param valor "diferencia" (puntos) o "porcentaje" (el del grupo, con el color de su diferencia).
#' @inheritParams p_opciones_juntas
#' @export
p_diferencias_total <- function(var, cruce, valor = "diferencia", umbral = NULL, maximo = 10, ocultar_pocos = FALSE, minimo_casos = NULL,
                                encabezado_filas = NULL, encabezado_casos = NULL, leyenda = TRUE, titulo_leyenda = NULL,
                                rotulo_total = NULL, nota_opciones = TRUE, excluir_opciones = NULL, titulo = NULL, overrides = list(), base = list(), filtros = list()) {
  fn <- "p_diferencias_total()"
  .gn_elemento("diferencias_total", titulo, overrides, base, filtros, list(
    pregunta = .gn_refs(var, fn, "var")[1], cruce = .gn_refs(cruce, fn, "cruce")[1],
    valor = .sintesis_opcion(valor, c("diferencia", "porcentaje"), "valor", fn), umbral = .gn_entero(umbral, NULL), maximo = .gn_entero(maximo, 10L),
    ocultar_pocos = isTRUE(ocultar_pocos), minimo_casos = .gn_entero(minimo_casos, NULL), encabezado_filas = .gn_texto(encabezado_filas),
    encabezado_casos = .gn_texto(encabezado_casos), leyenda = !identical(leyenda, FALSE), titulo_leyenda = .gn_texto(titulo_leyenda),
    rotulo_total = .gn_texto(rotulo_total), nota_opciones = !identical(nota_opciones, FALSE),
    excluir_opciones = .reporte_plan_excluir_opciones(excluir_opciones)))
}

#' Casos por público
#'
#' Una barra por público con sus casos y su porcentaje sobre el total de personas que respondieron. Los públicos se pueden
#' reunir en grupos, con su subtotal.
#'
#' @param bases Bases del informe; sin declararlas, todas.
#' @param cruce Preguntas de respuesta única que dividen a cada base (sexo, región, nivel).
#' @param grupos Grupos que reúnen bases: `list(list(rotulo = , codigos = <claves de base>))`.
#' @param orden "declarado" o "mayor".
#' @inheritParams p_puestos
#' @export
p_casos_publico <- function(bases = NULL, cruce = NULL, grupos = NULL, orden = "declarado", titulo = NULL, overrides = list(),
                            base = list(), filtros = list()) {
  fn <- "p_casos_publico()"
  .gn_elemento("casos_publico", titulo, overrides, base, filtros, list(
    bases = .gn_codigos(bases), cruce = .gn_codigos(cruce), grupos = grupos,
    orden = .sintesis_opcion(orden, c("declarado", "mayor"), "orden", fn)))
}

#' Resumen de un público
#'
#' Cuatro preguntas de un público en una lámina: una a lo ancho arriba y tres debajo.
#'
#' @param superior,inferior_izquierda,inferior_centro,inferior_derecha Los gráficos, en el orden en que se leen.
#' @param titulo Título de la lámina.
#' @param base Nota de base, texto o elemento. Vacía, sale de los gráficos.
#' @param meta Metadatos de la lámina.
#'
#' @family reporte
#' @export
p_slide_resumen_publico <- function(superior, inferior_izquierda, inferior_centro, inferior_derecha, titulo = NULL, base = NULL, meta = list()) {
  .ppt_chk_element(superior, "superior"); .ppt_chk_element(inferior_izquierda, "inferior_izquierda")
  .ppt_chk_element(inferior_centro, "inferior_centro"); .ppt_chk_element(inferior_derecha, "inferior_derecha")
  .ppt_chk_meta(meta)
  titulo <- .ppt_norm_text1(titulo, blank = NULL)
  if (!is.null(base)) {
    .ppt_chk_element_or_text(base, "base")
    if (is.character(base)) base <- .ppt_norm_text1(base, blank = NULL)
  }
  .ppt_as_slide(list(
    .slide_type = "resumen_publico", title = titulo,
    slots = list(title = titulo, superior = superior, inferior_izquierda = inferior_izquierda, inferior_centro = inferior_centro,
                 inferior_derecha = inferior_derecha, base = base),
    meta = meta
  ))
}

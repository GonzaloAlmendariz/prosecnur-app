# =============================================================================
# graficos_fichas_publico.R — fichas del registro de los gráficos por público y por opción
# =============================================================================
#
# Las lee graficos_metadata.R al cargar el paquete. Los constructores están en graficos_nuevos_plan.R y cada
# `default` de aquí es el de su constructor.

#' @keywords internal
.graficos_fichas_publico <- function(comunes) {
  arg <- function(name, label, tipo, descripcion = NULL, grupo = "datos", ...) {
    c(list(name = name, label = label, tipo_input = tipo, grupo = grupo), if (!is.null(descripcion)) list(descripcion = descripcion), list(...))
  }
  op <- function(...) { x <- c(...); lapply(seq_along(x), function(i) list(value = names(x)[i], label = unname(x[i]))) }
  vars <- arg("vars", "Pregunta en cada base", "variables_list", "La misma pregunta en una o más bases. Cada base es un público.")
  cruce <- arg("cruce", "Variable de grupo", "variables_list",
               "Pregunta de respuesta única que divide a una base en varios públicos (ej. Sexo: mujer y hombre). Una por base.")
  excluir <- arg("excluir_opciones", "Opciones que no se muestran", "codigos_list",
                 "En respuesta única, quienes las eligieron salen de la base. En respuesta múltiple la base no cambia.")
  orden_pub <- arg("orden", "Orden de las opciones", "choice", default = "promedio",
                   choices = op(promedio = "Promedio de los públicos", primero = "Primer público", declarado = "Orden del formulario"))
  orden_opc <- arg("orden", "Orden de las opciones", "choice", "Según la pregunta usa el orden del formulario en una escala y el promedio de los públicos en las demás.",
                   default = "automatico", choices = op(automatico = "Según la pregunta", promedio = "Promedio de los públicos", primero = "Primer público", declarado = "Orden del formulario"))
  orden_uno <- arg("orden", "Orden de las opciones", "choice", default = "mayor", choices = op(mayor = "Mayor a menor", declarado = "Orden del formulario"))
  maximo <- function(n) arg("maximo", "Máximo de opciones", "number", "Las de mayor porcentaje. El pie dice cuántas hay en total.", default = n)
  pocos <- list(
    arg("ocultar_pocos", "Ocultar grupos con pocos casos", "bool", "La fila queda con su nombre y sus casos, sin cifras.", default = FALSE),
    arg("minimo_casos", "Mínimo de casos", "number", "Vacío: la base mínima de la regla de diferencias del estudio."))
  umbral <- arg("umbral", "Puntos de diferencia", "number", "Desde cuántos puntos cambia el color. Vacío: los de la regla de diferencias del estudio.",
                min = 1, max = 100, step = 1, unidad = "pp")
  grupos <- function(label, descripcion) arg("grupos", label, "partes", descripcion)
  nota <- arg("nota_opciones", "Nota de opciones mostradas", "bool", "Dice al pie cuántas opciones se muestran cuando no van todas.", default = TRUE, grupo = "textos")
  total <- arg("rotulo_total", "Nombre de la fila del total", "string", grupo = "textos")
  leyenda <- function(label) arg("leyenda", label, "bool", default = TRUE)
  ficha <- function(titulo, descripcion, icono, blueprint, requisito, ...) list(
    titulo_humano = titulo, descripcion = descripcion, icono_ui = icono, categoria = "comparison", blueprint = blueprint, requisito = requisito,
    args = c(list(...), comunes))
  una_multiple <- "Una pregunta de respuesta múltiple."
  por_publico <- "La misma pregunta en dos o más bases, o una base dividida por otra pregunta."

  list(
    p_opciones_publico = ficha("Opciones por público",
      "Las opciones de una pregunta a la izquierda y una columna de barras por público.", "Rows3", "bars-grouped", por_publico,
      vars, cruce, grupos("Grupos de opciones", "Reúne opciones en una sola barra. Quien marcó varias del mismo grupo cuenta una vez."),
      arg("opcion_aparte", "Opciones al final", "codigos_list", "Van bajo una línea, fuera del orden y del máximo (ej. Ninguna de las anteriores)."),
      orden_opc, maximo(12), nota, arg("resaltar_mayor", "Resaltar la opción mayor", "bool", "La barra mayor de cada público en azul y las demás en gris.", default = FALSE),
      excluir),
    p_opciones_tipo = ficha("Opciones por tipo",
      "Una barra por opción, reunidas en grupos con su nombre a la izquierda.", "ListTree", "bars-categorical", "Una pregunta con varias opciones y sus grupos.",
      arg("var", "Pregunta", "variable"), grupos("Tipos", "Cada tipo reúne opciones de la pregunta. Las opciones sin tipo van al final."), orden_uno,
      arg("total_grupo", "Porcentaje de cada tipo", "bool", "Quienes marcaron al menos una opción del tipo, bajo su nombre.", default = FALSE), excluir),
    p_tipos_respuesta = ficha("Combinación de respuestas",
      "Las opciones de una pregunta múltiple reunidas en tipos, con una barra por público.", "Layers", "bars-stacked", una_multiple,
      vars, cruce, grupos("Tipos", "Cada tipo reúne opciones de la pregunta."),
      arg("lectura", "Lectura", "choice", "En la primera cada persona está en un solo tramo y la barra suma 100 %. En la segunda una persona puede estar en varias barras.",
          default = "un_grupo", choices = op(un_grupo = "Una persona, un tramo", alguna = "Al menos una opción del tipo")),
      arg("combinaciones", "Separar las combinaciones", "bool", "Un tramo por combinación de tipos, hasta cuatro, en lugar de \"Más de un tipo\".", default = FALSE),
      arg("rotulo_varios", "Nombre del tramo con más de un tipo", "string", grupo = "textos"),
      arg("rotulo_resto", "Nombre del tramo sin tipo", "string", "Quienes solo marcaron opciones que no están en ningún tipo.", grupo = "textos"), excluir),
    p_opcion_frecuencia = ficha("Opciones y su detalle",
      "Una barra por opción, dividida según lo que respondió quien la marcó: con qué frecuencia, con qué satisfacción.", "ChartBarStacked", "bars-stacked",
      "Una pregunta de respuesta múltiple con una pregunta de respuesta única por opción.",
      arg("var", "Pregunta", "variable"),
      arg("frecuencias", "Pregunta de cada opción", "variables_list", "Las que se abren al marcar cada opción. Vacío: se buscan en el formulario por la condición que las abre o por el final de su nombre."),
      grupos("Respuestas agrupadas", "Reúne respuestas del detalle en un solo tramo."),
      arg("suma", "Respuestas que suma la segunda columna", "codigos_list", "Vacío: no hay segunda columna."),
      arg("encabezados", "Títulos de las columnas", "bool", default = TRUE, grupo = "textos"),
      arg("titulo_total", "Título de la primera columna", "string", grupo = "textos"),
      arg("titulo_suma", "Título de la segunda columna", "string", grupo = "textos"), orden_uno, maximo(12), nota, excluir),
    p_puestos = ficha("Puestos por público",
      "Una tabla con el puesto y el porcentaje de cada opción en cada público.", "ListOrdered", "dimension-heatmap", por_publico,
      vars, cruce, orden_pub, maximo(10), nota, arg("color_puestos", "Color en los tres primeros puestos", "bool", default = TRUE),
      leyenda("Leyenda de colores"),
      arg("porcentaje", "Porcentaje junto al puesto", "bool", default = TRUE), excluir),
    p_diferencias_total = ficha("Diferencias con el total",
      "Una fila por grupo y una columna por opción, con la distancia al total en puntos: azul por encima y naranja por debajo.", "Diff", "dimension-heatmap",
      "Una pregunta y otra de respuesta única que define los grupos.",
      arg("var", "Pregunta", "variable"), arg("cruce", "Grupos", "variable"),
      arg("valor", "Cifra de la celda", "choice", default = "diferencia", choices = op(diferencia = "Diferencia en puntos", porcentaje = "Porcentaje del grupo")),
      umbral, maximo(10), nota, pocos[[1]], pocos[[2]],
      arg("encabezado_filas", "Título de los grupos", "string", grupo = "textos"), arg("encabezado_casos", "Título de los casos", "string", grupo = "textos"),
      total, leyenda("Leyenda de colores"), arg("titulo_leyenda", "Título de la leyenda", "string", grupo = "textos"), excluir),
    p_opciones_juntas = ficha("Opciones que se eligen juntas",
      "Una tabla de la pregunta contra sí misma: entre quienes marcaron la opción de la fila, el porcentaje que marcó también la de la columna.", "Grid3x3",
      "dimension-heatmap", una_multiple,
      arg("var", "Pregunta", "variable"), maximo(8), nota,
      arg("color", "Color de las celdas", "choice", default = "porcentaje",
          choices = op(porcentaje = "Según el porcentaje", diferencia = "Diferencia con el total", ninguno = "Sin color")),
      umbral, pocos[[1]], pocos[[2]],
      arg("encabezado_filas", "Título de las filas", "string", grupo = "textos"), arg("encabezado_casos", "Título de los casos", "string", grupo = "textos"),
      total, leyenda("Leyenda de colores"), arg("titulo_leyenda", "Título de la leyenda", "string", grupo = "textos"), excluir),
    p_casos_publico = ficha("Casos por público",
      "Una barra por público con sus casos y su porcentaje sobre el total de personas que respondieron.", "Users", "bars-categorical", "Las bases del informe.",
      arg("bases", "Públicos", "codigos_list", "Bases que entran, en su orden. Vacío: todas."), cruce,
      grupos("Grupos de públicos", "Reúne públicos y muestra su subtotal."),
      arg("orden", "Orden de los públicos", "choice", default = "declarado", choices = op(declarado = "Orden del informe", mayor = "Mayor a menor")))
  )
}

#' Familia del selector y salida de cada uno (`.GRAFICOS_SALIDA_EDITOR`)
#' @keywords internal
.graficos_fichas_publico_salida <- function() {
  fam <- c(p_opciones_publico = "comparadas", p_opciones_tipo = "barras", p_tipos_respuesta = "barras_100", p_opcion_frecuencia = "barras_100",
           p_puestos = "comparadas", p_diferencias_total = "comparadas", p_opciones_juntas = "comparadas", p_casos_publico = "especiales")
  lapply(fam, function(f) list(f, "nativa", condicion = "Si las filas no caben en una lámina, sigue en otra."))
}

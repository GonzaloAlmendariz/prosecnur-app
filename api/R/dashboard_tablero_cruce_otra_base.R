# Aviso de un cruce cuyos grupos no suman la base del total (contrato E3, sección 22; diseño de Comparar
# gráficos, docs/qa/diseno-comparar-graficos-2026-11-24.md, decisiones de Gonzalo del 2026-11-24).
#
# Un gráfico comparado dibuja cada grupo con la cifra del cruce y, a su lado, el Total: el mismo gráfico sin
# comparar, que es la frecuencia de la base analítica con el mismo corte (la cifra del total de la tarjeta de
# diferencias). Cruces puede trabajar sobre menos filas: sus exclusiones de categorías, en cualquiera de sus
# variables de cruce y no solo en la de comparación, quitan casos de toda la base. Entonces el Total y la suma de
# los grupos son de dos bases distintas y la app escribe las dos ("Total: 1,283 casos; grupos: 1,263"). El aviso
# se decide contando casos, no mirando la configuración (`columnas_excluidas` solo mira la propia variable):
#
#   base_total     base de la pregunta sin comparar, con el mismo corte: casos sin ponderar con peso > 0 que la
#                  respondieron (en una múltiple, personas con alguna marca). Es la `base` que publica su frecuencia,
#                  de `.frecuencias_base_categorica` (la base de Frecuencias, analitica_frecuencias_base.R).
#   base_grupos    suma de las bases de las columnas del cruce: el `denominador` de cada grupo (sección 19), de la
#                  misma tabla de Cruces que el cruce publica.
#   sin_respuesta  casos de esa tabla que respondieron la pregunta y no la de comparación: no forman ningún grupo y
#                  no son otra base.
#
# Va cuando base_grupos + sin_respuesta es distinto de base_total. Lo que falta son los casos que Cruces quitó y
# los que traen en la pregunta de comparación un valor que no es ninguna columna (esos ya los avisa
# `segmento_sin_columna`). El mensaje dice cada causa con su número.
#
# No lleva el aviso, por diseño:
#   - comparar por una pregunta de respuesta múltiple: una persona está en varios grupos y la suma de sus bases no
#     es un número de casos;
#   - un cruce que no cuenta en la unidad de su base (una pregunta de la madre cruzada en una base hija de un grupo
#     repetido) o cuya pregunta no está en la base analítica: no hay un Total con que compararlo;
#   - en modo estricto, un total o un cruce con menos casos que `suprimir`, que no publican su base, y un cruce
#     que la protección entre estados cerró (`dos_variables_no_se_publica`).
# El promedio por grupo tampoco lo lleva: su base cuenta solo respuestas sustantivas y su Total se cuenta con otra
# regla (pendiente declarado en la sección 22).
#
# Qué número de cada causa escribe (decisión del dueño del producto del 2026-11-25; la regla está en
# dashboard_tablero_casos_fuera.R). El número de casos sin respuesta lo decide una sola función,
# `.tablero_sin_respuesta_en_cruce` (dashboard_tablero_sin_respuesta.R), y el aviso recibe su salida:
# `sin_respuesta` es `casos` de ese campo, no otra cuenta. Ese campo es publicable siempre que el cruce publique su
# base, también en protección estricta y con 1 a 4 casos, así que el mensaje escribe cada causa con su número en
# los dos modos. Los casos que Cruces quita y los que tienen un valor que no es ningún grupo van con la misma regla
# (`.tablero_casos_de_cruces_se_publican`): sin filtro salen restando bases que se publican por diseño. Si el cruce
# no publica su base, o el total no publica la suya, el aviso no va.
#
# Lo que la decisión no cubre y queda como estaba (fila A1 del checklist del Dashboard): `base_grupos` suma también
# la base de un grupo con menos casos que `suprimir`, que el cruce no publica (sus celdas van suprimidas y con ellas
# su `denominador`). Con las bases de los demás grupos sale restando, y sale igual sin este aviso: la base del cruce
# menos los casos sin respuesta menos los valores sin columna es la misma suma. Es el número de casos de una
# respuesta concreta de la pregunta de los grupos. Ocultarlo pide supresión complementaria en la fila de bases
# (ocultar la base de otro grupo y, con ella, todas sus cifras, porque de un porcentaje y sus casos sale su base),
# y esa decisión de producto no está tomada.

TABLERO_AVISO_GRUPOS_OTRA_BASE <- "grupos_sobre_otra_base"

#' ¿La pregunta de comparación es de respuesta múltiple? Con la regla de la tabla de Cruces (`tipo_pregunta`)
#' @keywords internal
.tablero_cruce_segmento_multiple <- function(segmento, survey, data) {
  identical(tipo_pregunta(segmento, survey = survey, data = data), "sm")
}

#' Cuenta de casos de un cruce para el aviso de dos bases, con la tabla que ya armó `.tablero_medida_cruce`
#'
#' No calcula ninguna cifra nueva: lee la base de la tabla (`tb$total$casos`) y la de cada columna (`e$casos`) de
#' `.cruces_tabla_archivo(casos_sin_ponderar = TRUE)`.
#' @param tb Tabla de Cruces de la pregunta. @param segmento Pregunta de comparación.
#' @param fc Fuente de Cruces (`.tablero_fuente_cruces`). @param g Grano de la tabla (`.cruces_grano_tabla`).
#' @param tdata Base de la tabla.
#' @return `list(base_cruce, base_grupos, fuera, sin_respuesta, multiple_segmento, grano_de_la_base)`.
#' @keywords internal
.tablero_cruce_cuenta <- function(tb, segmento, fc, g, tdata) {
  e <- tb$estratos[[segmento]]
  base_cruce <- as.integer(tb$total$casos %||% 0L)
  base_grupos <- if (is.null(e)) 0L else as.integer(round(sum(as.numeric(e$casos), na.rm = TRUE)))
  fuera <- if (is.null(e)) 0L else suppressWarnings(as.integer(e$valores_sin_columna))
  if (length(fuera) != 1L || is.na(fuera)) fuera <- 0L
  list(base_cruce = base_cruce, base_grupos = base_grupos, fuera = fuera,
       sin_respuesta = base_cruce - base_grupos - fuera,
       multiple_segmento = .tablero_cruce_segmento_multiple(segmento, fc$ctx$survey, tdata),
       # Una pregunta de la madre en una base hija se cuenta en la madre: otra unidad que la frecuencia.
       grano_de_la_base = identical(is.list(fc$repeat_design), is.list(g$repeat_design)))
}

#' Aviso `grupos_sobre_otra_base` de un cruce, o ninguno
#'
#' @param fuente Fuente del resolver (la base analítica, la del gráfico sin comparar).
#' @param var Pregunta del cruce. @param corte Corte efectivo del cruce: el total se cuenta con el mismo.
#' @param cuenta `.tablero_cruce_cuenta` del cruce.
#' @param modo `.tablero_modo` de la fuente, con los umbrales del documento en estricto.
#' @param campo `sin_respuesta_en_cruce` del mismo cruce (`.tablero_sin_respuesta_en_cruce`): obligatorio, porque
#'   el número de casos sin respuesta se decide en un solo lugar.
#' @return Lista con cero o un aviso `{codigo, mensaje, base_total, base_grupos, sin_respuesta}`.
#' @keywords internal
.tablero_cruce_aviso_otra_base <- function(fuente, var, corte, cuenta, modo, campo) {
  if (is.null(cuenta) || isTRUE(cuenta$multiple_segmento) || !isTRUE(cuenta$grano_de_la_base)) return(list())
  if (!is.list(campo) || !isTRUE(campo$estado %in% TABLERO_SIN_RESPUESTA_ESTADOS)) {
    stop_internal("El aviso de dos bases de un cruce necesita su campo de casos sin respuesta ya decidido.")
  }
  # El cruce no publica su base (bajo `suprimir` o cerrado por la protección entre estados): el aviso tampoco la escribe.
  if (!identical(campo$estado, "publicable")) return(list())
  if (!.has_var_or_dummies(fuente$data, var)) return(list())
  base_total <- .frecuencias_base_categorica(.tablero_filtrar(fuente$data, corte), var, survey = fuente$survey,
                                             orders_list = fuente$orders_list, mostrar_todo = fuente$mostrar_todo,
                                             codigos_solo_si_presentes = fuente$codigos_especiales)
  if (base_total == cuenta$base_grupos + cuenta$sin_respuesta) return(list())
  # Una base que no se publica no se escribe; los casos que Cruces quita, con su regla (dashboard_tablero_casos_fuera.R).
  if (!.tablero_casos_de_cruces_se_publican(base_total, cuenta$base_cruce, corte, modo)) return(list())
  list(list(codigo = TABLERO_AVISO_GRUPOS_OTRA_BASE,
            mensaje = .tablero_cruce_mensaje_otra_base(base_total, cuenta),
            base_total = as.integer(base_total), base_grupos = as.integer(cuenta$base_grupos),
            sin_respuesta = as.integer(campo$casos)))
}

# "Los grupos suman 1,038 casos y el total, 1,283: la base de Cruces tiene 245 casos menos, porque ...". Cada
# causa con su número; los casos sin respuesta en la pregunta de comparación se nombran aparte.
.tablero_cruce_mensaje_otra_base <- function(base_total, cuenta) {
  casos <- .tablero_aviso_casos   # dashboard_tablero_avisos_texto.R
  quitados <- base_total - cuenta$base_cruce
  causas <- c(
    if (quitados > 0L) sprintf("la base de Cruces tiene %s menos, porque sus exclusiones de categorías quitan casos de toda la base",
                               casos(quitados)),
    if (quitados < 0L) sprintf("la base de Cruces tiene %s más que la del total", casos(-quitados)),
    if (cuenta$fuera > 0L) sprintf("%s %s en la pregunta de los grupos un valor que no es ninguno de ellos",
                                   casos(cuenta$fuera), if (cuenta$fuera == 1L) "tiene" else "tienen"),
    if (cuenta$sin_respuesta > 0L) sprintf("%s no %s la pregunta de los grupos", casos(cuenta$sin_respuesta),
                                           if (cuenta$sin_respuesta == 1L) "respondió" else "respondieron"))
  sprintf("Los grupos suman %s y el total, %s: %s.", casos(cuenta$base_grupos), .tablero_aviso_cifra(base_total),
          .sig_lista_y(causas))
}

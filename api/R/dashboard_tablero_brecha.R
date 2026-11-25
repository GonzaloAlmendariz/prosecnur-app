# Brecha entre grupos en el tablero (diseño en docs/qa/diseno-graficos-de-resumen-2026-11-25.md, ficha
# "Brecha entre grupos"; decisiones del dueño del 2026-11-25: Q1, Q2 y Q4).
#
# Consulta: `brecha: true` en un bloque que se parte por un grupo (`cruce`), con medida frecuencia, múltiple o
# cruce. Las cifras de cada grupo no se calculan aquí: son las celdas del cruce del resolver
# (`.tablero_medida_cruce` y, para el indicador, `.tablero_grupos_cruce`, la agrupación por código que el
# documento declara, por ejemplo los extremos de una escala). Este archivo solo resta.
#
#   cifra         Diferencia en puntos entre los grupos (las columnas del cruce, en su orden).
#                 Dos grupos: el primero menos el segundo, con signo.
#                 Tres o cuatro: el mayor menos el menor, sin signo (`.contraste_diferencia`, la misma regla
#                 de Gráficos).
#   redondeo      se resta entre las cifras que se leen: cada porcentaje redondeado a un decimal, mitad hacia
#                 arriba (`.pulso_round_half_up`), como `graficador_dumbbell.R` y `graficos_espec_contraste.R`.
#                 Las cifras redondeadas viajan en `porcentajes` para que se escriba lo mismo que se restó.
#   escala        `porcentajes` de 0 a 100 y `puntos` en puntos porcentuales, ya redondeados. No es la escala
#                 de `celdas` (proporción de 0 a 1), y `puntos` no es la `diferencia` de una celda frente al
#                 total (`comparar_total`): por eso los nombres son otros.
#   base          la de cada grupo: el `denominador` de su celda (casos del grupo que respondieron la
#                 pregunta, con la regla de Analítica). Nivel: grupo.
#   estado        el peor de las celdas de la fila: "suprimida" si alguna lo está, "base_insuficiente" si
#                 alguna lo está, "sin_casos" si algún grupo no tiene casos (modo aviso, `sin_casos` de la
#                 celda), si no "publicable". Sin todas las cifras no hay diferencia: restar cifras
#                 publicadas no abre ningún despeje, pero completar una que falta sí.
#   grupos        de 2 a 4 (`TABLERO_BRECHA_GRUPOS`, pregunta 4). Con otro número no hay diferencia y el
#                 resultado lo avisa (`brecha_no_calculada`) con su causa; las cifras de los grupos se
#                 publican igual.
#
# Forma: el resultado del cruce (o cada parte, con varias preguntas) trae `brecha`:
#   {grupos: [{codigo, etiqueta}], calculo: "primero_menos_segundo" | "mayor_menos_menor", sentido,
#    filas: [{codigo, etiqueta, tipo: "opcion" | "agrupacion", porcentajes, puntos, estado}]}
# Una fila sin código del instrumento se reconoce por su rótulo dentro de la misma tabla, como en
# `.tablero_alinear_filas`. Con varias preguntas, el resultado de arriba trae además `brecha.orden`: por cada
# fila (opción o agrupación), las claves de las partes de mayor a menor diferencia absoluta; un empate conserva
# el orden de la consulta y una parte sin diferencia va al final.

TABLERO_BRECHA_GRUPOS <- c(2L, 4L)
TABLERO_BRECHA_DECIMALES <- 1L
.TABLERO_BRECHA_MEDIDAS <- c("frecuencia", "multiple", "cruce")

#' Normaliza `brecha` de una consulta
#'
#' @param x Valor de `consulta$brecha`.
#' @param consulta La consulta ya normalizada, sin `brecha`.
#' @return `TRUE` si la pide; `NULL` si no (y la clave no se escribe).
#' @keywords internal
.tablero_norm_brecha <- function(x, consulta, bloque = NA_character_) {
  x <- .tablero_nulo(x)
  if (is.null(x)) return(NULL)
  ctx <- list(bloque = bloque)
  if (!(is.logical(x) && length(x) == 1L && !is.na(x))) {
    .tablero_falla("E_TABLERO_CONSULTA", "'brecha' de la consulta debe ser verdadero o falso.", ctx, campo = "brecha")
  }
  if (!isTRUE(x)) return(NULL)
  if (is.null(consulta$cruce) || !consulta$medida %in% .TABLERO_BRECHA_MEDIDAS) {
    .tablero_falla("E_TABLERO_CONSULTA",
      "La diferencia entre grupos necesita una pregunta que defina los grupos ('cruce') y una medida de porcentajes (frecuencia, múltiple o cruce).",
      ctx, campo = "brecha", medida = consulta$medida)
  }
  if (length(consulta$items %||% list()) || length(consulta$comparar_bases %||% list())) {
    .tablero_falla("E_TABLERO_CONSULTA",
      "La diferencia entre grupos se calcula entre los grupos de una pregunta, no en una fila de cifras ni entre bases.",
      ctx, campo = "brecha")
  }
  TRUE
}

#' Diferencia en puntos entre las cifras ya redondeadas de una fila
#'
#' @param valores Porcentajes de la fila (0 a 100) ya redondeados, uno por grupo, en el orden de los grupos.
#' @return La diferencia redondeada al mismo decimal, o NA si falta alguna cifra.
#' @keywords internal
.tablero_brecha_restar <- function(valores) {
  if (length(valores) < 2L || anyNA(valores)) return(NA_real_)
  .pulso_round_half_up(.contraste_diferencia(matrix(valores, nrow = 1L)), TABLERO_BRECHA_DECIMALES)
}

.TABLERO_BRECHA_ESTADOS <- c("suprimida", "base_insuficiente", "sin_casos", "publicable")

.tablero_brecha_estado <- function(estados) .TABLERO_BRECHA_ESTADOS[[min(match(estados, .TABLERO_BRECHA_ESTADOS))]]

# Estado de una celda para la fila: el suyo o, si su grupo no tiene casos, "sin_casos".
.tablero_brecha_estado_celda <- function(c) {
  if (is.null(c)) return("suprimida")
  if (isTRUE(c$sin_casos) && identical(c$estado, "publicable")) return("sin_casos")
  as.character(c$estado)
}

# Clave de una fila dentro de una tabla: su código o, sin código, su rótulo (`.tablero_alinear_filas`).
.tablero_brecha_clave <- function(tipo, codigo, etiqueta) {
  paste0(tipo, "\001", ifelse(is.na(codigo), paste0("\001", etiqueta), codigo))
}

# Filas de unas celdas de cruce: clave de fila (código o rótulo) y celdas por grupo.
.tablero_brecha_filas <- function(celdas, grupos, tipo) {
  if (!length(celdas)) return(list())
  cod <- vapply(celdas, function(c) as.character(c$codigo %||% NA_character_), character(1))
  eti <- vapply(celdas, function(c) as.character(c$etiqueta %||% NA_character_), character(1))
  seg <- vapply(celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  clave <- .tablero_brecha_clave(tipo, cod, eti)
  lapply(unique(clave), function(k) {
    i <- match(grupos, seg[clave == k])
    fila <- celdas[clave == k][i]
    valor <- vapply(fila, function(c) if (is.null(c)) NA_real_ else as.numeric(c$valor %||% NA_real_), numeric(1))
    estado <- vapply(fila, .tablero_brecha_estado_celda, character(1))
    valores <- .pulso_round_half_up(100 * valor, TABLERO_BRECHA_DECIMALES)
    j <- which(clave == k)[[1]]
    list(codigo = cod[[j]], etiqueta = eti[[j]], tipo = tipo, porcentajes = as.list(valores),
         puntos = .tablero_brecha_restar(valores), estado = .tablero_brecha_estado(estado))
  })
}

#' Brecha de un resultado de cruce
#'
#' @param res Resultado de `.tablero_calcular_consulta` con medida "cruce".
#' @return `list(brecha, avisos)`.
#' @keywords internal
.tablero_brecha_de_cruce <- function(fuente, res, segmento) {
  celdas <- res$celdas %||% list()
  seg <- vapply(celdas, function(c) as.character(c$segmento_codigo %||% NA_character_), character(1))
  seg_eti <- vapply(celdas, function(c) as.character(c$segmento_etiqueta %||% NA_character_), character(1))
  cols <- !duplicated(seg) & !is.na(seg)
  grupos <- lapply(which(cols), function(i) list(codigo = seg[[i]], etiqueta = seg_eti[[i]]))
  k <- length(grupos)
  calculo <- if (k == 2L) "primero_menos_segundo" else "mayor_menos_menor"
  sentido <- if (k == 2L) sprintf("%s menos %s", grupos[[1]]$etiqueta, grupos[[2]]$etiqueta) else "El grupo mayor menos el menor"
  out <- list(grupos = grupos, calculo = calculo, sentido = sentido, filas = list())
  # Sin celdas (base suprimida o sin casos) no hay grupos: el resultado ya dice por qué.
  if (!k) return(list(brecha = out, avisos = list()))
  if (k < TABLERO_BRECHA_GRUPOS[[1]] || k > TABLERO_BRECHA_GRUPOS[[2]]) {
    return(list(brecha = out, avisos = list(list(
      codigo = "brecha_no_calculada",
      mensaje = sprintf("La diferencia entre grupos se calcula con %d a %d grupos y %s tiene %d %s: no se calcula.",
                        TABLERO_BRECHA_GRUPOS[[1]], TABLERO_BRECHA_GRUPOS[[2]], .tablero_pregunta_en_aviso(fuente, segmento), k,
                        if (k == 1L) "grupo" else "grupos"),
      variable = segmento, grupos = k))))
  }
  cod <- vapply(grupos, `[[`, "", "codigo")
  out$filas <- c(.tablero_brecha_filas(celdas, cod, "opcion"),
                 .tablero_brecha_filas(res$grupos %||% list(), cod, "agrupacion"))
  list(brecha = out, avisos = list())
}

#' Orden de las partes por fila: de mayor a menor diferencia absoluta
#' @keywords internal
.tablero_brecha_orden <- function(partes) {
  claves <- vapply(partes, function(p) as.character(p$clave), character(1))
  filas <- lapply(partes, function(p) p$resultado$brecha$filas %||% list())
  id_de <- function(x) .tablero_brecha_clave(x$tipo, x$codigo %||% NA_character_, x$etiqueta %||% NA_character_)
  todas <- unlist(filas, recursive = FALSE)
  ids <- vapply(todas, id_de, character(1))
  lapply(which(!duplicated(ids)), function(j) {
    dif <- vapply(filas, function(f) {
      x <- Find(function(x) identical(id_de(x), ids[[j]]), f)
      if (is.null(x)) NA_real_ else abs(as.numeric(x$puntos))
    }, numeric(1))
    o <- order(is.na(dif), -ifelse(is.na(dif), 0, dif), seq_along(dif))
    list(tipo = todas[[j]]$tipo, codigo = todas[[j]]$codigo, etiqueta = todas[[j]]$etiqueta, claves = as.list(claves[o]))
  })
}

#' Agrega la brecha a un resultado resuelto, si la consulta la pide
#'
#' @param res Resultado de `.tablero_resolver_consulta` (con partes o sin ellas).
#' @param consulta Consulta normalizada (ya segmentada).
#' @keywords internal
.tablero_brecha_agregar <- function(fuente, consulta, res) {
  if (!isTRUE(consulta$brecha)) return(res)
  una <- function(r) {
    if (!identical(r$medida, "cruce")) return(r)
    b <- .tablero_brecha_de_cruce(fuente, r, consulta$cruce)
    r$brecha <- b$brecha
    r$avisos <- c(r$avisos, b$avisos)
    r
  }
  if (is.null(res$partes)) return(una(res))
  res$partes <- lapply(res$partes, function(p) { p$resultado <- una(p$resultado); p })
  res$brecha <- list(orden = .tablero_brecha_orden(res$partes))
  res
}

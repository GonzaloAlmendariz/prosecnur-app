# Cuadrantes de indicadores (ADR 0153 §4; F3.4 pieza 3 de la reforma de indicadores).
#
# Dos indicadores, uno por eje, y un cruce: cada grupo del cruce es un punto. Las cifras salen de `indicadores_resumen()`
# (graficos_indicadores_lamina.R) con el peso del estudio y sus mínimos de publicación; un grupo entra solo si publica su
# cifra en los dos indicadores (30 casos con valor o más) y los demás se nombran en la nota con esa causa. La lámina es
# la matriz de cuadrantes (lámina 91, graficos_matriz_cuadrantes.R): este archivo solo arma sus puntos.
#
# Las líneas cortan en el total de cada indicador (por defecto), en el promedio de los puntos o en un valor declarado.
# Esta primera versión exige que los dos ejes vayan de 0 a 100: un porcentaje, un puntaje de 0 a 100 o un índice de
# ellos. Lo demás se rechaza con la causa.
#
# Grano: personas de la base de la lámina, después de sus filtros. Denominador de cada coordenada: los casos con valor
# del indicador en ese grupo; el de cada línea "total", los casos con valor del indicador en toda la base filtrada.

.CUADRANTES_INDICADORES_LINEAS <- c("total", "promedio", "valor")

#' Cuadrantes de indicadores
#'
#' @param vars Dos indicadores ("ind:<id>" o "base$ind:<id>"): el del eje horizontal y el del vertical.
#' @param cruce Variable de cruce ("base$variable"): cada grupo es un punto.
#' @param linea "total" (el total de cada indicador), "promedio" (el de los puntos) o "valor" (`linea_x`, `linea_y`).
#' @param nombres Nombres de los cuadrantes (`arriba_izq`, `arriba_der`, `abajo_izq`, `abajo_der`).
#' @param destacado Cuadrante con fondo y lista a la derecha, o "ninguno".
#' @param eje_x,eje_y Nombre de cada eje; vacío, el nombre del indicador.
#' @param titulo,filtros,overrides,base Como en los demás elementos del plan.
#' @export
p_cuadrantes_indicadores <- function(vars, cruce = NULL, linea = "total", linea_x = NULL, linea_y = NULL, nombres = NULL,
                                     destacado = "arriba_izq", eje_x = NULL, eje_y = NULL, titulo = NULL,
                                     filtros = list(), overrides = list(), base = list()) {
  vars <- trimws(as.character(unlist(vars %||% character(0))))
  vars <- vars[!is.na(vars) & nzchar(vars)]
  if (length(vars) != 2L) {
    .plan_spec_abort("p_cuadrantes_indicadores(): elige dos indicadores, el del eje horizontal y el del vertical.")
  }
  cruce <- trimws(as.character(unlist(cruce %||% ""))[1])
  if (is.na(cruce) || !nzchar(cruce)) .plan_spec_abort("p_cuadrantes_indicadores(): elige el cruce; cada grupo es un punto de la matriz.")
  linea <- as.character(unlist(linea %||% "total"))[1]
  if (!linea %in% .CUADRANTES_INDICADORES_LINEAS) {
    .plan_spec_abort(sprintf("p_cuadrantes_indicadores(): `linea` \"%s\" no existe; los valores son \"total\", \"promedio\" y \"valor\".", linea))
  }
  num <- function(v) { v <- suppressWarnings(as.numeric(unlist(v))[1]); if (length(v) && is.finite(v)) v else NULL }
  if (identical(linea, "valor") && (is.null(num(linea_x)) || is.null(num(linea_y)))) {
    .plan_spec_abort("p_cuadrantes_indicadores(): con \"valor\", declara dónde corta cada línea.")
  }
  destacado <- as.character(unlist(destacado %||% "arriba_izq"))[1]
  if (!destacado %in% c(.CUADRANTES, "ninguno")) {
    .plan_spec_abort(sprintf("p_cuadrantes_indicadores(): el cuadrante \"%s\" no existe.", destacado))
  }
  nom <- as.list(nombres %||% list())
  nom <- nom[intersect(names(nom), .CUADRANTES)]
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  if (!is.list(base)) .plan_spec_abort("`base` debe ser lista.")
  el <- list(.element_type = "cuadrantes_indicadores", vars = vars, cruce = cruce, linea = linea,
             linea_x = num(linea_x), linea_y = num(linea_y), nombres = lapply(nom, function(x) trimws(as.character(x)[1])),
             destacado = destacado, eje_x = .ppt_norm_text1(eje_x, blank = NULL), eje_y = .ppt_norm_text1(eje_y, blank = NULL),
             titulo = .ppt_norm_text1(titulo, blank = NULL), filtros = .ppt_norm_filters(filtros), overrides = overrides, base = base)
  class(el) <- c("ppt_element", "list")
  el
}

#' ¿El indicador va de 0 a 100? Un porcentaje, un puntaje de 0 a 100 o un índice de indicadores que lo son
#' @keywords internal
.cuadrantes_indicadores_escala_100 <- function(f, id, visto = character(0)) {
  if (id %in% visto) return(FALSE)
  ind <- (f$todos %||% list())[[id]]
  if (is.null(ind)) return(FALSE)
  tipo <- .origen_externo_chr(ind$tipo)
  if (identical(tipo, "porcentaje")) return(TRUE)
  cv <- f$calculadas[[id]]
  regla <- if (is.list(cv)) .origen_externo_chr(cv$regla %||% "") else ""
  if (identical(regla, "puntaje")) {
    # Sin rango declarado, el puntaje va de 0 a 100 (indicadores_caso.R).
    rango <- suppressWarnings(as.numeric(unlist(cv$rango %||% list(0, 100))))
    return(length(rango) == 2L && isTRUE(all.equal(sort(rango), c(0, 100))))
  }
  if (identical(tipo, "compuesto")) {
    comp <- vapply(ind$componentes %||% list(), function(k) .origen_externo_chr(k$indicador %||% ""), "")
    return(length(comp) > 0L && all(nzchar(comp)) &&
             all(vapply(comp, function(k) .cuadrantes_indicadores_escala_100(f, k, c(visto, id)), logical(1))))
  }
  FALSE
}

#' Rechazos que dependen de los indicadores: una clasificación no tiene cifra y los dos ejes van de 0 a 100
#' @keywords internal
.cuadrantes_indicadores_validar <- function(f, rs) {
  for (i in seq_along(f$ids)) {
    ind <- f$indicadores[[i]]
    nombre <- .origen_externo_chr(ind$nombre %||% ind$id)
    if (identical(.origen_externo_chr(ind$tipo), "clasificacion")) {
      .plan_spec_abort(sprintf("\"%s\" es una clasificación: no tiene una cifra por grupo; va en las barras de indicadores.", nombre))
    }
    if (!.cuadrantes_indicadores_escala_100(f, f$ids[[i]]) || !rs[[i]]$resumen %in% c("porcentaje", "promedio", "mediana")) {
      .plan_spec_abort(sprintf("\"%s\" no va de 0 a 100: la matriz de indicadores lleva porcentajes, puntajes de 0 a 100 o índices de ellos.",
                               nombre))
    }
  }
  invisible(TRUE)
}

#' Los puntos: un grupo por fila con las dos coordenadas, sus cifras y si publica en los dos ejes
#' @keywords internal
.cuadrantes_indicadores_puntos <- function(f, rs) {
  codigos <- vapply(rs[[1]]$grupos, function(g) as.character(g$columna), "")
  otros <- vapply(rs[[2]]$grupos, function(g) as.character(g$columna), "")
  if (!identical(codigos, otros)) {
    .plan_spec_abort(sprintf("Los dos indicadores no traen los mismos grupos de \"%s\": %s y %s.", f$cruce,
                             paste(codigos, collapse = ", "), paste(otros, collapse = ", ")))
  }
  rot <- .indicadores_lamina_rotulos(codigos, f$cruce, f$inst)
  pos <- attr(rot, "orden")
  celda <- function(k, i) .indicadores_lamina_celda(rs[[k]]$grupos[[i]], rs[[k]], .indicadores_lamina_decimales(NULL, f$indicadores[[k]], rs[[k]]))
  filas <- lapply(seq_along(codigos), function(i) {
    cx <- celda(1L, i); cy <- celda(2L, i)
    data.frame(tema = rot[[i]], x = cx$valor, y = cy$valor, cifra_x = cx$cifra, cifra_y = cy$cifra,
               ok = identical(cx$estado, "ok") && identical(cy$estado, "ok"), stringsAsFactors = FALSE)
  })
  d <- do.call(rbind, filas)
  d[order(ifelse(is.na(pos), .Machine$integer.max, pos), seq_along(pos)), , drop = FALSE]
}

#' Los grupos que no son punto, con su causa, para la nota
#' @keywords internal
.cuadrantes_indicadores_nota <- function(fuera) {
  if (!length(fuera)) return(NULL)
  lista <- if (length(fuera) == 1L) fuera else paste(paste(utils::head(fuera, -1L), collapse = ", "), "y", utils::tail(fuera, 1L))
  sprintf("Fuera de la matriz, con menos de 30 casos con valor en algún indicador: %s.", lista)
}

#' Nombre corto de un eje: el que escribió el usuario, el nombre corto del indicador o su nombre
#' @keywords internal
.cuadrantes_indicadores_corto <- function(eje, ind, nombre) {
  corto <- .origen_externo_chr(ind$nombre_corto %||% "")
  eje %||% (if (nzchar(corto)) corto else nombre)
}

#' Nombres de los cuadrantes: con el nombre de cada eje ("Alto en Gestión financiera"); lo que escribió el usuario manda
#' @keywords internal
.cuadrantes_indicadores_nombres <- function(nombres, corto_x, corto_y) {
  nom <- list(arriba_izq = paste("Alto en", corto_y), arriba_der = "Altos en ambos", abajo_izq = "Bajos en ambos",
              abajo_der = paste("Alto en", corto_x))
  for (k in intersect(names(nombres %||% list()), .CUADRANTES)) if (nzchar(nombres[[k]] %||% "")) nom[[k]] <- nombres[[k]]
  nom
}

#' Render del elemento: la figura de respaldo y la espec "cuadrantes/1" de la lámina 91
#' @keywords internal
.render_cuadrantes_indicadores <- function(el, preset_args = list()) {
  f <- .indicadores_lamina_fuente(el$vars, el$cruce, el$filtros)
  rs <- lapply(f$ids, function(id) .indicadores_lamina_resumen(f, id, f$cruce))
  .cuadrantes_indicadores_validar(f, rs)
  d <- .cuadrantes_indicadores_puntos(f, rs)
  puntos <- d[d$ok, , drop = FALSE]
  if (!nrow(puntos)) {
    .plan_spec_abort(sprintf("Ningún grupo de \"%s\" tiene 30 casos con valor en los dos indicadores: la matriz quedaría sin puntos.",
                             f$cruce))
  }
  nombre <- function(k) .origen_externo_chr(f$indicadores[[k]]$nombre %||% f$ids[[k]])
  unidad <- function(k) if (identical(rs[[k]]$unidad, "%")) "%" else as.character(rs[[k]]$unidad %||% "")
  total <- identical(el$linea, "total")
  lx <- if (total) rs[[1]]$total$valor else if (identical(el$linea, "valor")) el$linea_x else NULL
  ly <- if (total) rs[[2]]$total$valor else if (identical(el$linea, "valor")) el$linea_y else NULL
  if (total && !(is.numeric(lx) && is.numeric(ly))) {
    .plan_spec_abort("El total de algún indicador no se publica (menos de 30 casos con valor): elige que las líneas corten en el promedio o en un valor.")
  }
  nota <- .cuadrantes_indicadores_nota(d$tema[!d$ok])
  eje_x <- el$eje_x %||% nombre(1L); eje_y <- el$eje_y %||% nombre(2L)
  p <- graficar_matriz_cuadrantes(
    puntos[, c("tema", "x", "y", "cifra_x", "cifra_y")],
    eje_x = eje_x, eje_y = eje_y, linea_x = lx, linea_y = ly,
    nombres = .cuadrantes_indicadores_nombres(el$nombres, .cuadrantes_indicadores_corto(el$eje_x, f$indicadores[[1]], nombre(1L)),
                                              .cuadrantes_indicadores_corto(el$eje_y, f$indicadores[[2]], nombre(2L))),
    destacado = el$destacado, nota_pie = nota, nombre_x = nombre(1L), nombre_y = nombre(2L),
    rotulo_linea = switch(el$linea, total = "Total", promedio = "Promedio", valor = "Corte"),
    unidad_x = unidad(1L), unidad_y = unidad(2L)
  )
  if (!is.null(nota)) attr(p, "note_outside") <- nota
  p
}

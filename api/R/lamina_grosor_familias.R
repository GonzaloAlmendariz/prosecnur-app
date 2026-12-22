# =============================================================================
# lamina_grosor_familias.R — las láminas gemelas de un mazo salen con la misma barra (B4, decisión del lead: opción A)
# =============================================================================
#
# El estándar de la casa (Contabilidad, luego Arte) es una barra del mismo grosor en láminas iguales. La escala y la
# multilista engrosan la barra hasta el grosor de Contabilidad con el alto que les sobra (`.lam_escala_engrosar_busca`,
# ítems 4–5 aprobados); el alto que sobra depende de cuánto ocupan los enunciados, así que dos láminas con el mismo número
# de barras salían a 0.44 y 0.57 in (`verificar_mazo`, B4 "gemelas desiguales": cuatro familias en Arte).
#
# Sin una pasada de medición aparte: medir antes de dibujar exigía renderizar los gráficos dos veces (+72 % del render de
# Arte, 35 s de 48 s son de datos y ggplot). En cambio, cada lámina se compone como siempre y anota su grosor y una forma
# de recomponerse (sólo el lienzo, sin volver a calcular datos). Al cierre del mazo (`.lam_avisos_cierre`), por familia
# (misma firma, dos o más láminas) se toma el grosor mínimo y las láminas más gruesas se recomponen con ese
# tope: su grupo de formas se reemplaza en su lugar. Una lámina sin gemela conserva su engrosamiento. La familia es la
# firma de la lámina: sus barras de escala y sus barras Sí/No (como en `verificar_mazo`).

.LAM_GF <- new.env(parent = emptyenv())

#' Vacía el registro (al empezar y al soltar el mazo)
#' @keywords internal
.lam_gf_vaciar <- function() { .LAM_GF$laminas <- list(); invisible(NULL) }

#' Tope de grosor vigente mientras se recompone una gemela (in), o `NULL`
#' @keywords internal
.lam_gf_tope <- function() getOption("prosecnur.lam_gf_tope")

#' Anota en el lienzo el grosor de barra que dibuja y el número de barras de su lámina (lo lee el compositor al agrupar)
#' @keywords internal
.lam_gf_anotar <- function(lz, grosor, filas, ncat = NA_integer_) {
  if (!is.environment(lz) || !is.finite(grosor) || !is.finite(filas)) return(invisible(lz))
  lz$gf_grosor <- max(lz$gf_grosor %||% 0, grosor)
  # La firma cuenta las barras de escala (más de dos categorías) y las Sí/No: dos escalas y una Sí/No es otra composición
  # que dos escalas (ronda 6), igual que en `verificar_mazo` (B4).
  if (isTRUE(ncat > 2L)) lz$gf_escala <- (lz$gf_escala %||% 0) + filas else lz$gf_dic <- (lz$gf_dic %||% 0) + filas
  invisible(lz)
}

#' Firma de familia de un lienzo: sus barras de escala y sus barras Sí/No, o la que el lienzo declare
#' @keywords internal
.lam_gf_firma <- function(lz) lz$gf_firma %||% sprintf("escala:%d-si_no:%d", as.integer(lz$gf_escala %||% 0), as.integer(lz$gf_dic %||% 0))

#' Piso de la familia de barras categóricas (in): el piso de barra del estándar (`piso_escala_cm`, 1.12 cm), o 0.2 si
#' el informe lo apagó. Una lámina con barra más delgada (muchas opciones) no entra a la familia y conserva la suya:
#' el grosor común es el de las láminas que lo sostienen, nunca el de la más apretada (Gonzalo, 2026-12-22, "barras
#' tan delgadas").
#' @keywords internal
#' Aire mínimo entre dos barras categóricas cuando una lámina apretada recorta su aire hacia el grosor común (in)
#' @keywords internal
.LAM_GF_CATEGORIAS_AIRE_MIN <- 0.12

.lam_gf_categorias_piso <- function() { p <- .std_piso_escala_in(); if (p > 0) p else 0.2 }

#' Anota una lámina de barras categóricas (una serie): todas son una sola familia, tengan las opciones que tengan
#'
#' Gonzalo (2026-12-22, DCI p22 y p24): el grosor de barra cambiaba entre láminas (anchas con 4 opciones, delgadas con 12).
#' Eligió un solo grosor en todo el informe: con pocas opciones el gráfico ocupa menos alto y queda aire.
#' @keywords internal
.lam_gf_anotar_categorias <- function(lz, grosor, n = NA_integer_) {
  if (!is.environment(lz) || !is.finite(grosor)) return(invisible(lz))   # bajo el piso no fija el común (.lam_gf_familias), pero recorta aire hacia él
  lz$gf_grosor <- grosor; lz$gf_firma <- "categorias"; lz$gf_n <- n
  invisible(lz)
}

#' Registra una lámina compuesta en el mazo en curso
#'
#' @param doc El documento: la lámina es la última agregada. @param lz El lienzo ya agrupado (con su anotación).
#' @param nombre Nombre del grupo de formas que se reemplaza. @param rehacer `function()` que devuelve el lienzo recompuesto
#'   (se llama con `prosecnur.lam_gf_tope` fijado).
#' @keywords internal
.lam_gf_registrar <- function(doc, lz, nombre, rehacer) {
  if (!inherits(doc, "rpptx") || !.lam_avisos_activo() || is.null(lz$gf_grosor)) return(invisible(NULL))
  .LAM_GF$laminas[[length(.LAM_GF$laminas) + 1L]] <- list(idx = length(doc), grosor = lz$gf_grosor, nombre = nombre, firma = .lam_gf_firma(lz),
                                                         piso = .lam_gf_categorias_piso(), n = lz$gf_n %||% NA_integer_,
                                                         rehacer = .lam_gf_con_contexto(rehacer))
  invisible(NULL)
}

#' Familias del registro: por firma (barras de escala y Sí/No), las de dos o más láminas, con su grosor mínimo
#'
#' Una lámina cuya barra no llega al piso del estándar (el que regía al componerla) no entra a su familia: conserva su
#' barra y no adelgaza a sus gemelas (Gonzalo, 2026-12-22: "¿por qué las barras salen tan delgadas?").
#' @return data.frame `firma`, `minimo`, `n`.
#' @keywords internal
.lam_gf_familias <- function(laminas = .LAM_GF$laminas) {
  vacio <- data.frame(firma = character(0), minimo = numeric(0), n = integer(0))
  if (length(laminas)) laminas <- Filter(function(L) L$grosor >= (L$piso %||% 0) - 0.003, laminas)
  if (!length(laminas)) return(vacio)
  fi <- vapply(laminas, `[[`, "", "firma"); gr <- vapply(laminas, `[[`, 0, "grosor")
  f <- stats::aggregate(gr, list(firma = fi), function(x) c(minimo = min(x), n = length(x)))
  out <- data.frame(firma = f$firma, minimo = f$x[, "minimo"], n = as.integer(f$x[, "n"]), stringsAsFactors = FALSE)
  out[out$n >= 2L, , drop = FALSE]
}

#' Al cierre del mazo: las gemelas más gruesas que el mínimo de su familia se recomponen con ese tope, en su lugar
#' @return El número de láminas recompuestas.
#' @keywords internal
.lam_gf_cerrar <- function(doc) {
  laminas <- .LAM_GF$laminas; on.exit(.lam_gf_vaciar(), add = TRUE)
  if (!inherits(doc, "rpptx") || length(laminas) < 2L) return(invisible(0L))
  fam <- .lam_gf_familias(laminas)
  hechas <- 0L
  recomponer <- function(L, tope) {
    op <- options(prosecnur.lam_gf_tope = tope)
    lz <- tryCatch(L$rehacer(), error = function(e) NULL)
    options(op)
    if (is.null(lz) || !length(lz$formas)) return(NULL)
    doc <<- officer::on_slide(doc, L$idx)
    slide <- doc$slide$get_slide(doc$cursor)$get()
    viejo <- xml2::xml_find_all(slide, sprintf("//p:grpSp[p:nvGrpSpPr/p:cNvPr[@name='%s']]", L$nombre))
    if (length(viejo) != 1L) return(NULL)   # sin el grupo a la vista no se toca la lámina
    xml2::xml_remove(viejo)
    doc <<- .lam_agrupar(doc, lz, nombre = L$nombre)
    hechas <<- hechas + 1L
    lz$gf_grosor %||% tope
  }
  for (i in seq_along(laminas)) {
    L <- laminas[[i]]
    k <- match(L$firma, fam$firma)
    # Las categóricas más delgadas que su familia también se recomponen: recortan aire hacia el grosor común.
    mas_delgada <- identical(L$firma, "categorias") && L$grosor < fam$minimo[k] - 0.003
    if (is.na(k) || (L$grosor <= fam$minimo[k] + 0.003 && !mas_delgada)) next
    g <- recomponer(L, fam$minimo[k])
    if (is.numeric(g)) laminas[[i]]$grosor <- g
  }
  # Las categóricas con el mismo número de opciones salen iguales entre sí (evaluación v6, DCI p18 y p30: 10
  # opciones a 0.70 u 0.80 cm según el alto del título). Se igualan hacia ARRIBA (medición v7): las más delgadas se
  # recomponen con la barra de la más gruesa y recortan aire; el común es lo más grueso que todas alcanzan así.
  # Vale también para las que la primera pasada dejó bajo el común de la familia (medición v8, DCI p21 y p33 con 7
  # opciones: un título de dos líneas les deja menos fila y quedaban en 1.13 cm frente a 1.25 de p45, p58 y p71).
  sub <- Filter(function(L) identical(L$firma, "categorias") && is.finite(L$n %||% NA_real_), laminas)
  for (n in unique(vapply(sub, function(L) as.integer(L$n), 0L))) {
    gem <- Filter(function(L) identical(as.integer(L$n), n), sub)
    if (length(gem) < 2L) next
    g <- vapply(gem, `[[`, 0, "grosor")
    mayor <- max(g)
    for (j in which(g < mayor - 0.003)) {
      gj <- recomponer(gem[[j]], mayor)
      if (is.numeric(gj)) g[j] <- gj
    }
    comun <- min(g)
    for (j in which(g > comun + 0.003)) recomponer(gem[[j]], comun)
  }
  if (length(doc)) doc <- officer::on_slide(doc, length(doc))
  invisible(hechas)
}

#' El `rehacer` de una lámina con las opciones `prosecnur.*` que tenía al componerse
#'
#' La lámina se recompone al cierre del mazo, fuera de `.lam_con_titulo` y de los pisos de su slot: sin esto la zona de
#' datos volvía a 1.65 in y el bloque de una multilista con título de tres líneas subía sobre el subtítulo (auditoría
#' de desbordes, 2026-12-19). `prosecnur.lam_gf_tope`, que fija quien recompone, se respeta.
#' @keywords internal
.lam_gf_con_contexto <- function(rehacer) {
  force(rehacer)   # el `dibujar` de esta parte: sin forzarlo, al cierre se leía el de la última parte del bucle
  todas <- options(); guardadas <- todas[startsWith(names(todas), "prosecnur.") & names(todas) != "prosecnur.lam_gf_tope"]
  function() {
    ahora <- options(); sobran <- setdiff(names(ahora)[startsWith(names(ahora), "prosecnur.")], c(names(guardadas), "prosecnur.lam_gf_tope"))
    cambio <- c(guardadas, stats::setNames(vector("list", length(sobran)), sobran))
    viejo <- if (length(cambio)) options(cambio) else list(); on.exit(if (length(viejo)) options(viejo), add = TRUE)
    rehacer()
  }
}

# =============================================================================
# lamina_texto_partir.R: la escala con texto al lado que no cabe ni achicada se parte por afirmaciones
# =============================================================================
#
# "Gráfico y texto a la derecha / a la izquierda" lleva un solo gráfico, así que `.lam_partir_composicion` (un gráfico por
# lámina) no la parte. Tres afirmaciones por tres públicos no entran ni en una lámina entera, la miniatura no se podía
# dibujar y el panel iba con el gráfico de respaldo: barras más delgadas que su cifra y otra letra (galería, 2026-12-23).
# Ahora sale en las láminas que hagan falta, cada una con sus afirmaciones enteras y el mismo texto al lado, como la lámina
# con el texto arriba.

#' La especificación de una escala con sólo las filas `ii`, en ese orden
#' @keywords internal
.espec_escala_filas <- function(espec, ii) {
  n <- nrow(espec$filas)
  recortar <- function(x) {
    if (length(dim(x)) == 2L && nrow(x) == n) return(x[ii, , drop = FALSE])
    if (is.atomic(x) && is.null(dim(x)) && length(x) == n) x[ii] else x
  }
  for (k in c("filas", "unidades", "cifras", "anchos", "dibujar", "proporciones")) if (!is.null(espec[[k]])) espec[[k]] <- recortar(espec[[k]])
  rownames(espec$filas) <- NULL
  for (k in c("box", "box2")) if (is.list(espec[[k]])) for (v in intersect(c("unidades", "cifras", "casos"), names(espec[[k]]))) espec[[k]][[v]] <- recortar(espec[[k]][[v]])
  espec$orden[c("origen", "aplicado")] <- list(seq_along(ii), seq_along(ii))
  espec
}

#' Parte una lámina de una escala con texto al lado, o `NULL` si no hace falta o no se puede
#'
#' @param p El gráfico, con su `pulso_espec`. @param el Su elemento. @param componer Función `(doc, p, slide)` que dibuja
#'   una lámina con ese gráfico y devuelve el documento.
#' @return El documento con las láminas dibujadas, o `NULL` (la lámina sigue su ruta).
#' @keywords internal
.lam_texto1_partir <- function(doc, tipo, p, el, slide, titulo_de_var, componer) {
  espec <- .lam_espec_de(p)
  if (!.lam_texto1_tipo(tipo) || !identical(espec$tipo, "escala") || .lam_partir_una_lamina(slide)) return(NULL)
  idx <- espec$orden$aplicado; tema <- espec$filas$grupo_id[idx]
  if (anyNA(tema) || length(unique(tema)) < 2L) return(NULL)
  panel <- .lam_mixta_geo_ranuras(tipo)$paneles[[1]]
  titulo <- slide$slots$title %||% slide$title; if (inherits(titulo, "ppt_element_text")) titulo <- titulo$text
  titulo <- as.character(titulo %||% "")[1]
  cabe <- function(q) isTRUE(.lam_mixta_caben(list(.lam_espec_de(q)), .lam_mixta_geo(tipo), list(el), titulo_de_var, titulo = titulo)) || !is.null(tryCatch(.lam_miniatura_preparar(doc, q, el, slide, titulo_de_var, panel$w, panel$h), error = function(e) NULL))
  if (cabe(p)) return(NULL)
  temas <- unique(tema)
  con_temas <- function(ii) { q <- p; attr(q, "pulso_espec") <- .espec_escala_filas(espec, idx[tema %in% temas[ii]]); q }
  for (k in 2:length(temas)) {
    partes <- lapply(.leyenda_reparto(length(temas), k), con_temas)
    if (!all(vapply(partes, cabe, TRUE))) next
    for (j in seq_len(k)) {
      s <- slide
      if (j > 1L) { s$title <- .particion_titulo_cont(titulo); s$slots$title <- s$title }
      doc <- componer(doc, partes[[j]], s)
    }
    .lam_partir_avisar(titulo, k)
    return(doc)
  }
  NULL
}

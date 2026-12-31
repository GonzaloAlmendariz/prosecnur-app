# =============================================================================
# lamina_cuantas.R: en cuántas láminas sale una escala o una multilista, sin dibujarla
# =============================================================================
#
# La maqueta avisa "Sale en 2 láminas" antes de armar el PowerPoint. La cuenta es la del compositor: el mismo reparto, con
# las mismas opciones que `.lam_laminas_escala()` y `.lam_laminas_multilista()` fijan antes de repartir
# (test-lamina-cuantas.R compara la cuenta con las láminas que salen).

#' El reparto de una escala en láminas
#' @param premisas `.lam_escala_premisas(espec)`. @param en_filas `.lam_escala_modo_filas(espec)`.
#' @keywords internal
.lam_escala_planear <- function(espec, premisas, en_filas) {
  if (en_filas) .lam_filas_planear(espec, premisas) else .lam_escala_partes(espec, premisas)
}

#' En cuántas láminas sale una escala con ese título
#' @keywords internal
.lam_escala_cuantas <- function(espec, titulo = "", sub = NULL) {
  op <- c(.grosor_piso_slot(espec$grosor_piso_cm), .lam_escala_ensanche_previa()); on.exit(options(op), add = TRUE)
  op2 <- options(prosecnur.lam_leyenda_bajar_in = espec$leyenda_bajar_in); on.exit(options(op2), add = TRUE)
  .lam_con_titulo(c(titulo, .particion_titulo_cont(titulo)), sub = sub, {
    premisas <- .lam_escala_premisas(espec, negrita = !nzchar(sub %||% "")); en_filas <- .lam_escala_modo_filas(espec)
    op3 <- .lam_escala_muchos_publicos(premisas); on.exit(options(op3), add = TRUE)
    if (!en_filas) .lam_escala_ensanche_fijar(list(.lam_escala_bloque(espec, premisas)), length(premisas) == 1L)
    length(.lam_escala_planear(espec, premisas, en_filas))
  })
}

#' En cuántas láminas sale una multilista con ese título
#' @keywords internal
.lam_multilista_cuantas <- function(ml, titulo = "", sub = NULL) {
  items <- .lam_multilista_items(ml, negrita = !nzchar(sub %||% ""))
  op <- c(.grosor_piso_slot(items[[1]]$espec$grosor_piso_cm), .lam_escala_ensanche_previa()); on.exit(options(op), add = TRUE)
  .lam_con_titulo(c(titulo, .particion_titulo_cont(titulo)), sub = sub, {
    .lam_escala_ensanche_fijar(items)
    length(.lam_escala_planear_laminas(items))
  })
}

# Una premisa comparada entre más de seis públicos (Gonzalo, 2026-12-20, prueba Acredita: "Hasta 9 en una lámina").
#
# Hasta nueve públicos de una sola premisa van en una lámina. Para que quepan sin que la cifra chica de una barra pise la
# barra de arriba, la letra de las cifras baja lo justo (con nueve, a un punto del mínimo `cifra_minimo`) y, con ocho o
# nueve, la barra baja al piso de panel (0.66 cm, el de Contabilidad). Con seis públicos o menos no cambia nada.

#' Opciones de la lámina para una premisa con más de seis públicos, o una lista vacía
#' @param premisas Premisas de la escala (`.lam_escala_premisas`).
#' @return Las opciones anteriores, para `on.exit(options(...))`.
#' @keywords internal
.lam_escala_muchos_publicos <- function(premisas) {
  if (length(premisas) != 1L) return(list())
  n <- length(premisas[[1]]$filas)
  if (n <= .MULTIAPILADAS_MAX_BARRAS || n > .MULTIAPILADAS_MAX_PUBLICOS_PREMISA) return(list())
  if (!any(vapply(premisas[[1]]$filas, function(fl) nzchar(fl$actor %||% ""), TRUE))) return(list())
  # La letra baja lo justo: dos puntos con siete públicos, tres con ocho y hasta el mínimo legible con nueve.
  paso <- c(`7` = 2, `8` = 3, `9` = Inf)[[as.character(n)]]
  previo <- getOption("prosecnur.letra_desplazo") %||% list()
  d <- previo$ppt %||% list()
  minimo <- .std_valor("ppt", "tipografia", "cifra_minimo") + 1
  bajar <- function(nombre) (d[[nombre]] %||% 0) - min(paso, max(0, .std_pt(nombre) - minimo))
  d$cifra <- bajar("cifra"); d$cifra_fuera <- bajar("cifra_fuera"); d$actor <- (d$actor %||% 0) - (n - 7)
  previo$ppt <- d
  # Con ocho o nueve la barra baja al piso de panel para dejar aire a la cifra chica sobre ella.
  if (n < 8L) return(options(prosecnur.letra_desplazo = previo))
  piso <- min(getOption("prosecnur.grosor_piso_cm", Inf), .std_valor("ppt", "grosor", "piso_panel_cm"))
  options(prosecnur.letra_desplazo = previo, prosecnur.grosor_piso_cm = piso)
}

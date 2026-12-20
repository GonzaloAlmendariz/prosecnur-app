# Una premisa comparada entre más de seis públicos (Gonzalo, 2026-12-20, prueba Acredita: "Hasta 9 en una lámina").
#
# Hasta nueve públicos de una sola premisa van en una lámina. Para que quepan sin que la cifra chica de una barra pise la
# barra de arriba, la letra de las cifras baja lo justo (con nueve, a un punto del mínimo `cifra_minimo`) y, con ocho o
# nueve, la leyenda baja, la barra adelgaza solo hasta un piso propio y la cifra chica va pegada a su barra, sin guía. Con seis públicos o menos no cambia nada.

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
  # Con ocho o nueve el piso de la leyenda baja hasta su tope sobre "Base:" (lamina_escala_llenar.R) y le deja ese alto a
  # las barras, que adelgazan solo hasta 0.95 cm (el estándar pide 1.12). La cifra chica de encima baja junto a su barra y
  # va sin guía, para no chocar con la barra de arriba. Gonzalo, 2026-12-20: con el piso de panel (0.66 cm) las barras
  # quedaban "demasiado finas", y en estos casos el porcentaje puede ir más abajo aunque no lleve guía.
  if (n < 8L) return(options(prosecnur.letra_desplazo = previo))
  piso <- min(getOption("prosecnur.grosor_piso_cm", Inf), 0.95)
  options(prosecnur.letra_desplazo = previo, prosecnur.grosor_piso_cm = piso, prosecnur.lam_cifra_chica_acercar = 0.08,
          prosecnur.lam_piso_leyenda_extra = 10)   # se recorta a su tope
}

#' Cuánto se acerca la cifra chica a su barra (pulgadas): 0 salvo una premisa con ocho o nueve públicos
#' @keywords internal
.lam_cifra_chica_acercar <- function() {
  v <- suppressWarnings(as.numeric(getOption("prosecnur.lam_cifra_chica_acercar", 0))[1])
  if (length(v) != 1L || !is.finite(v) || v <= 0) 0 else min(v, 0.1)
}

#' Dibuja `expr` con la cifra chica junto a su barra cuando el aire sobre la barra no alcanza para la guía
#'
#' Prueba con Acreditación (2026-12-20): con cinco o seis públicos y un texto en la lámina, la fila se aprieta y la cifra
#' chica con su guía quedaba encima de la barra de arriba. Con menos aire que el de la cifra chica (`.std_aire_chica()`)
#' va como con ocho o nueve públicos: sin guía y pegada a su barra.
#' @param aire Alto libre entre la barra de arriba y esta (pulgadas).
#' @keywords internal
.lam_con_cifra_chica_ajustada <- function(aire, expr) {
  if (!is.finite(aire) || aire >= .std_aire_chica() || .lam_cifra_chica_acercar() > 0) return(invisible(expr))
  viejo <- options(prosecnur.lam_cifra_chica_acercar = 0.04); on.exit(options(viejo), add = TRUE)
  invisible(expr)
}

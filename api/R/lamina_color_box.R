# =============================================================================
# lamina_color_box.R: el color de la columna Top Two Box se elige (Gonzalo, 2026-12-23)
# =============================================================================
#
# Las láminas nativas escribían la columna Top Two Box en el verde del estándar sin mirar ninguna opción: "Color de la
# barra extra" existía, pero sólo lo leía el dibujo anterior. Ahora el color sale de un solo lugar
# (`.color_top_two_box`), en este orden:
#   1. el del gráfico (`overrides$color_barra_extra`), que viaja en la especificación (`espec$tono_box`);
#   2. el del informe (`estilo_cliente.formato_informe.color_top_two_box`, opción `prosecnur.color_top_two_box`);
#   3. el verde del estándar.
# El `color_barra_extra` de los presets no cuenta: los proyectos viejos lo guardan con los valores de fábrica de su época.
# El Bottom Two Box conserva su naranja.

#' Un color en `#RRGGBB`, o `NULL` si el texto no lo es
#' @keywords internal
.color_hex_o_nada <- function(x) {
  x <- trimws(as.character(unlist(x %||% ""))[1])
  if (length(x) && !is.na(x) && grepl("^#?[0-9A-Fa-f]{6}$", x)) toupper(paste0("#", sub("^#", "", x))) else NULL
}

#' Fija el color del Top Two Box del informe para el render; devuelve lo anterior para `on.exit(options(...))`
#' @keywords internal
.color_top_two_box_fijar <- function(presets) {
  options(prosecnur.color_top_two_box = .color_hex_o_nada(.graficos_formato_base_clave(presets, "color_top_two_box")))
}

#' Color de la columna Top Two Box: el del gráfico, el del informe o el verde del estándar
#' @param espec Especificación del gráfico (lee `espec$tono_box`), o `NULL`.
#' @keywords internal
.color_top_two_box <- function(espec = NULL) {
  propio <- if (is.list(espec)) espec[["tono_box", exact = TRUE]] else NULL
  propio %||% getOption("prosecnur.color_top_two_box") %||% .std_color("verde_top_two_box")
}

#' El gráfico con el color que declara para su Top Two Box, en todas las especificaciones que lleva
#'
#' Una pregunta filtro lleva la de la subpregunta (`sub`) y una multiapilada por bloques la de cada bloque.
#' @param p Gráfico dibujado por el motor. @param overrides `overrides` del elemento del plan.
#' @keywords internal
.con_color_box <- function(p, overrides) {
  tono <- .color_hex_o_nada(if (is.list(overrides)) overrides[["color_barra_extra", exact = TRUE]])
  if (is.null(tono)) return(p)
  espec <- attr(p, "pulso_espec", exact = TRUE)
  if (is.list(espec)) {
    espec$tono_box <- tono
    if (is.list(espec$sub)) espec$sub$tono_box <- tono
    attr(p, "pulso_espec") <- espec
  }
  varios <- attr(p, "pulso_multilista", exact = TRUE)
  if (is.list(varios$bloques)) {
    varios$bloques <- lapply(varios$bloques, function(b) { if (is.list(b$espec)) b$espec$tono_box <- tono; b })
    attr(p, "pulso_multilista") <- varios
  }
  p
}

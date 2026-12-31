# =============================================================================
# lamina_barras_pista.R — la pista gris hasta el 100% de las barras horizontales de una serie
# =============================================================================
#
# Revisión del PPT v7.11 de CCSS (lámina 9, «Nivel curricular y carrera»): «creo que es mejor que estos gráficos usen eje
# x con un gris suave que muestre el 100%». Cada barra va sobre su pista, como la lista de los mapas
# (lamina_mapa_distribucion.R): la pista mide el 100% y la barra, su parte. La cifra sigue al final de la barra.
#
# Mando `pista_barras` del gráfico (graficos_metadata.R, en las agrupadas y las categóricas):
#   - "auto" (defecto): encendida en TODA barra de una serie (revisión del PPT v7.23, ítem 8: «¿por qué algunos tienen el
#     recuadro gris y otros no?»). Antes dependía de la escala (`escala_completa`) y de las láminas de población
#     (`en_poblacion`), y una agrupada con eje libre salía sin pista junto a otra que la llevaba. Una sola regla para el
#     mazo, en PPT y Word; la escala pasa a ir de 0 a 100% (una pista corta no mostraría el 100%);
#   - "siempre": igual que "auto" (se conserva para los planes que lo declaran);
#   - "nunca": como antes, la barra sola.
# Sólo cambia el dibujo: largos y cifras son los de la espec.
#
# Dónde va la cifra (Gonzalo, 2026-12-29; reemplaza la regla del 2026-12-23): dentro de la barra en todos los anchos, también
# con dos gráficos lado a lado, y al lado solo si no entra. Lo que sigue rige únicamente cuando el informe la pide afuera
# (`formato_informe.cifra_barra = "fuera"`): en media lámina o menos, en una columna a la derecha de la pista; dos gráficos de
# barras de una misma lámina la llevan en el mismo lugar, salvo el que ocupa todo el ancho.

#' Valores válidos del mando `pista_barras`
#' @keywords internal
.LAM_PISTA_MODOS <- c("auto", "siempre", "nunca")

#' ¿Las barras de esta espec van sobre su pista hasta el 100%?
#' @keywords internal
.lam_barras_pista_activa <- function(espec) {
  ref <- .lam_referencia_barra(espec)   # B8: `referencia_barra` manda sobre `pista_barras` (lamina_referencia_barra.R)
  if (!is.null(ref)) return(identical(ref, "pista"))
  modo <- espec[["pista"]]
  if (is.logical(modo) && length(modo) == 1L && !is.na(modo)) return(modo)   # un plan escrito a mano con TRUE/FALSE
  modo <- as.character(modo %||% "auto")[1]
  if (is.na(modo) || !modo %in% .LAM_PISTA_MODOS) modo <- "auto"
  !identical(modo, "nunca")   # v7.23, ítem 8: "auto" y "siempre" la encienden en toda barra de una serie
}

#' Color de la pista: gris suave que se distingue del fondo de la lámina sin competir con la barra
#' @keywords internal
.lam_barras_pista_color <- function() .std_color("banda_clara")

#' Dibuja la pista de una barra: desde el origen hasta el 100% de la escala
#' @param x0 Origen de la barra. @param w100 Ancho que mide el 100%.
#' @keywords internal
.lam_barras_pista <- function(lz, x0, yb, w100, g) {
  if (w100 > 0.004) .lam_caja(lz, x0, yb, w100, g, .lam_barras_pista_color(), nombre = "barra:pista")
  invisible(lz)
}

#' ¿Las cifras van en una columna a la derecha de la pista? Con pista y un gráfico de media lámina o menos
#' @param w Ancho del gráfico, con sus rótulos y sus cifras (in). @param junto ¿Otro gráfico de barras de la lámina ya las lleva ahí?
#' @keywords internal
.lam_barras_cifra_afuera <- function(w, pista, junto = FALSE) {
  !.lam_cifra_va_dentro() && isTRUE(pista) && w <= .std_comp("barra_pista", if (isTRUE(junto)) "cifra_fuera_junto" else "cifra_fuera_hasta") * .std_geom("ancho") + 1e-6
}

#' Marca las categóricas de una lámina cuando alguno de sus gráficos de barras lleva las cifras a la derecha de la pista
#' @param especs Especs de los paneles. @param k Paneles que se dibujan con piezas nativas. @param geo_de Función `(k)` con su geometría.
#' @return `especs`, con `cifra_junto` en las categóricas.
#' @keywords internal
.lam_barras_cifra_juntas <- function(especs, k, geo_de) {
  k <- k[vapply(especs[k], function(e) is.list(e) && identical(e$tipo, "categorica"), TRUE)]
  if (length(k) < 2L) return(especs)
  afuera <- vapply(k, function(i) { g <- geo_de(i); identical(g$tipo, "barras") && .lam_barras_cifra_afuera(g[["w"]], .lam_barras_pista_activa(especs[[i]])) }, TRUE)
  if (any(afuera)) for (i in k) especs[[i]]$cifra_junto <- TRUE
  especs
}

#' La cifra en su columna a la derecha de la pista, alineada con las demás del gráfico
#' @param x_fin Fin del gráfico: ahí termina la caja, y la tinta un margen interno antes. @param tinta Ancho de la cifra más ancha del gráfico (in).
#' @keywords internal
.lam_barras_cifra_columna <- function(lz, texto, x_fin, tinta, y, h, size, color, bold = TRUE, nombre = "cifra") {
  ins <- .LAM_CIFRA_MARGEN_CAJA / 2; w <- tinta + 0.1 + 2 * ins   # la caja suma sus márgenes internos y un respiro para no partir la cifra
  .lam_txt(lz, texto, x_fin - w, y, w, h, size, color, bold = bold, align = "right", nombre = nombre)
}

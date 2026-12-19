# =============================================================================
# graficos_resumen_diferencias_filas.R — las filas de la síntesis de diferencias (decisión G3, 2026-12-19)
# =============================================================================
#
# Decisión aprobada: "Se rescata como síntesis final y se redibuja. Entran las diferencias que las tarjetas marcaron en el
# informe, grupo frente al total. Una fila por diferencia, agrupadas por capítulo, con la barra del grupo en azul marino y
# la del total en gris, ambas con su cifra. Sin triángulos ni naranja. El pie dice la regla con la que se formó."
#
# El modelo (`.resumen_dif_modelo`) sigue evaluando cada fila con `.tarjetas_evaluar_cruce` y la regla y familia del
# informe. Aquí se eligen las filas que entran a la lámina: cada (pregunta, cruce, grupo) cuya prueba la tarjeta marca
# (veredicto "marcada", o "frágil" si la regla no las oculta). Con dos grupos la tarjeta marca uno solo, el mayor; el
# otro es su espejo y no entra. Las cifras son las de la tarjeta: la del grupo y el total de la pregunta.

#' Filas de la síntesis: una por diferencia marcada, por capítulo y en el orden de las filas, cruces y grupos
#'
#' @param capitulos Capítulos del modelo (`titulo`, `filas` con `rotulo`, `var`, `fila`, `total`, `celdas` y `marcas`).
#' @param rotulos_cruce Vector nombrado cruce → rótulo.
#' @param columnas Columnas del modelo (`cruce`, `codigo`, `etiqueta`): fijan el orden de cruces y grupos.
#' @return Lista de `list(titulo, filas)`; cada fila es `list(pregunta, cruce, cruce_rotulo, grupo, codigo, p_grupo,
#'   p_total, dir, fragil, var, fila)`. Los capítulos sin diferencias no aparecen.
#' @keywords internal
.resumen_dif_diferencias <- function(capitulos, rotulos_cruce = character(0), columnas = NULL) {
  orden_col <- if (is.data.frame(columnas) && nrow(columnas)) paste(columnas$cruce, columnas$codigo, sep = "\r") else character(0)
  out <- list()
  for (cp in capitulos %||% list()) {
    filas <- list()
    for (f in cp$filas %||% list()) {
      ce <- f$celdas; mk <- f$marcas
      if (!is.data.frame(ce) || !nrow(ce) || !is.data.frame(mk) || !nrow(mk)) next
      ce <- merge(ce[ce$estado == "dif", , drop = FALSE], mk, by = c("cruce", "codigo"), sort = FALSE)
      if (!nrow(ce)) next
      clave <- match(paste(ce$cruce, ce$codigo, sep = "\r"), orden_col)
      ce <- ce[order(ifelse(is.na(clave), Inf, clave)), , drop = FALSE]
      for (i in seq_len(nrow(ce))) {
        tot <- ce$p_total[i]
        if (!is.finite(tot)) tot <- f$total
        cr <- ce$cruce[i]
        rc <- if (cr %in% names(rotulos_cruce)) as.character(rotulos_cruce[[cr]])[1] else NA_character_
        if (is.na(rc) || !nzchar(rc)) rc <- cr
        filas[[length(filas) + 1L]] <- list(
          pregunta = f$rotulo, cruce = cr, cruce_rotulo = rc,
          grupo = ce$etiqueta[i], codigo = ce$codigo[i], p_grupo = ce$p_grupo[i], p_total = tot,
          dir = ce$dir[i], fragil = isTRUE(ce$fragil[i]), var = f$var, fila = f$fila)
      }
    }
    if (length(filas)) out[[length(out) + 1L]] <- list(titulo = cp$titulo %||% "", filas = filas)
  }
  out
}

#' Número de diferencias de la síntesis
#' @keywords internal
.resumen_dif_n <- function(diferencias) sum(vapply(diferencias %||% list(), function(c) length(c$filas), integer(1)))

#' Pie de la síntesis: qué entra, contra qué se probó y el método de la regla del informe (`.sig_texto_metodo`)
#'
#' Las barras muestran el grupo y el total, pero la prueba de las tarjetas compara cada grupo con el resto de los casos:
#' el pie lo dice, para que un umbral de 10 puntos no se lea como la distancia entre las dos barras.
#' @param recortada ¿La selección automática dejó fuera preguntas con diferencias por el tope por capítulo o total?
#' @keywords internal
.resumen_dif_nota <- function(regla, recortada = FALSE) {
  entra <- "Entran las diferencias marcadas en el informe, con la cifra del grupo y la del total de la pregunta."
  if (isTRUE(recortada)) entra <- paste(entra, "Se muestran las preguntas con más diferencia de cada capítulo.")
  umbral <- suppressWarnings(as.numeric(regla$umbral_puntos %||% 0))[1]
  # Con la regla de umbral el método ya dice los puntos (`.sig_texto_metodo`); con una prueba, se dice contra qué se mide.
  contra <- if (identical(regla$prueba, "umbral")) NULL else if (is.finite(umbral) && umbral > 0)
    sprintf("Cada grupo se compara con el resto de los casos y la diferencia es de al menos %s puntos.", .sig_num(umbral)) else
    "Cada grupo se compara con el resto de los casos."
  paste(c(entra, contra, .sig_texto_metodo(regla)), collapse = " ")
}

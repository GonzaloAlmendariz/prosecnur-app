# =============================================================================
# graficos_base_declarada.R — el texto de base que el analista declara para un gráfico
# =============================================================================
#
# CCSS Perfil 2026, revisión del coordinador de la v7.34 (19-11-2026): el Word escribía bajo los mapas de lugar de
# nacimiento de la madre y del padre "Base: 382 datos crianza", con el nombre interno de la base, y bajo el nivel
# educativo de la madre solo "Base: 381". El pie debe decir a quiénes corresponde ("Base: 382 estudiantes que señalaron a
# su madre entre las personas responsables de su crianza"). Los constructores p_* ya guardaban el argumento `base` del
# gráfico (tipo "base_config" del registro) pero nadie lo leía. Ahora, si trae `texto`, ese texto es la base del
# gráfico: manda sobre la automática (`.base_auto_from_element`, reporte_plan_ppt.R), que es la que usa el Word y el
# pie de un gráfico sin base de lámina. Sin `texto`, todo sigue como antes. La cifra la pone quien escribe el texto: se
# verifica contra la base al armar el plan.

#' Texto de base declarado en el argumento `base` del gráfico, o NULL
#'
#' Acepta `base = list(texto = "Base: ...")` (forma del plan) o un texto suelto.
#' @keywords internal
.plan_base_declarada <- function(el) {
  b <- if (is.list(el)) el[["base"]] else NULL
  t <- if (is.character(b)) b else if (is.list(b)) b[["texto"]] else NULL
  t <- as.character(unlist(t))
  if (!length(t)) return(NULL)
  t <- trimws(t[1])
  if (is.na(t) || !nzchar(t)) NULL else t
}

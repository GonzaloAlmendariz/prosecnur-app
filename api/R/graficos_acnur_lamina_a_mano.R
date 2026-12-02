# La base de una lámina armada a mano con el perfil ACNUR, igual que en el informe que arma la plantilla.
#
# Checklist graficos-acnur-lamina-a-lamina 2026-12-02, ítems 2 y 3. El informe de la plantilla ACNUR (graficos_plan_coverage.R
# con `.graficos_acnur_question_semantics`) escribe la base dentro del gráfico, a la derecha y sobre el pie
# ("617 respuestas de la muestra total (100%).") y apaga la ranura de base de la lámina. Una lámina insertada a mano en
# Gráficos no pasaba por ahí: el motor componía "Base: 617 encuestas" en la ranura de base, abajo a la izquierda, debajo
# del logo de Pulso del pie. Aquí la lámina a mano recibe la misma nota, de la misma función, y la misma ubicación.
#
# Ítem 8: la ficha técnica y el índice insertados a mano desde "Estructura del informe" salían con el título coral y la
# tabla estirada sobre el pie (ficha) y con las bombillas de Pulso (índice). Reciben el estilo ACNUR de las mismas
# funciones que usa el informe de la plantilla (`.graficos_acnur_estilo_ficha`, `.graficos_acnur_estilo_indice`). La
# portada ya salía azul y en mayúsculas: la pone el perfil.
#
# Desde E4a (formato del informe) el texto y el lugar de la base los decide el formato y no el perfil: la lógica vive en
# graficos_formato_base.R y aquí queda el estilo ACNUR de la ficha y el índice.
#
# Sólo se toca un gráfico de una pregunta sin cruce ni filtro, en una lámina sin base escrita por el analista: con cruce
# o filtro la nota del informe no describe lo dibujado (el informe tampoco la pone en sus pares), y una base escrita a
# mano manda.

.GRAFICOS_ACNUR_PERFIL <- "acnur_kobo_cruncher_plus"

#' ¿La base de la lámina la escribió el analista?
#' @keywords internal
.graficos_acnur_base_escrita <- function(payload) {
  b <- payload$base
  !is.null(b) && length(b) && any(nzchar(trimws(as.character(unlist(b)))))
}

#' Gráficos de la lámina (elementos del payload con `graficador`)
#' @keywords internal
.graficos_acnur_graficos_de <- function(payload) {
  names(payload)[vapply(payload, function(g) is.list(g) && !is.null(g$graficador), logical(1))]
}

#' Nota de base del informe ACNUR para una referencia (`base$pregunta` o `pregunta`), o "" si no se puede derivar
#' @param cache Environment por pedido: contexto y variables de cada fuente se arman una vez.
#' @keywords internal
.graficos_acnur_nota_de_ref <- function(sid, ref, base_activa = "default", cache = new.env(parent = emptyenv())) {
  sem <- .graficos_formato_base_semantica(sid, ref, base_activa, cache)   # graficos_formato_base.R
  if (is.null(sem)) return("")
  .graficos_scalar_chr(sem$note, "")
}

#' La lámina a mano con la base que pide el formato y, con el perfil ACNUR, la ficha y el índice del informe
#'
#' El texto y el lugar de la base los decide el formato (`presets$base$base_texto`, `base_lugar`; graficos_formato_base.R);
#' sin esas claves, el perfil: con ACNUR la base de la muestra dentro del gráfico, con cualquier otro la lámina vuelve
#' igual.
#' @param slide Lámina del plan (`list(id, tipo, payload)`).
#' @param profile_id Perfil de estilo vigente.
#' @param formato_base Resultado de `.graficos_formato_base()`; NULL lo resuelve sólo con el perfil.
#' @keywords internal
.graficos_acnur_base_lamina <- function(sid, slide, profile_id = "", base_activa = "default", cache = new.env(parent = emptyenv()),
                                        plan_slides = list(), formato_base = NULL) {
  if (!is.list(slide)) return(slide)
  if (identical(.graficos_scalar_chr(profile_id, ""), .GRAFICOS_ACNUR_PERFIL)) slide <- .graficos_acnur_estructura_lamina(slide, plan_slides)
  fb <- formato_base %||% .graficos_formato_base(list(), profile_id)
  .graficos_formato_base_lamina(sid, slide, fb, base_activa, cache)
}

#' Aplica `.graficos_acnur_base_lamina` a todas las láminas de un plan
#' @param formato_base Resultado de `.graficos_formato_base()`; NULL lo resuelve sólo con el perfil.
#' @keywords internal
.graficos_acnur_base_plan <- function(sid, plan, profile_id = "", base_activa = "default", formato_base = NULL) {
  if (!is.list(plan$slides)) return(plan)
  fb <- formato_base %||% .graficos_formato_base(list(), profile_id)
  # Sin perfil ACNUR ni claves del formato, nada que hacer: la base la compone el motor como siempre.
  if (!identical(.graficos_scalar_chr(profile_id, ""), .GRAFICOS_ACNUR_PERFIL) && !.graficos_formato_base_propia(fb) &&
      !isTRUE(fb$texto_declarado) && !isTRUE(fb$lugar_declarado)) return(plan)
  cache <- new.env(parent = emptyenv())
  plan$slides <- lapply(plan$slides, function(s) .graficos_acnur_base_lamina(sid, s, profile_id, base_activa, cache, plan$slides, fb))
  plan
}

#' Ficha técnica e índice a mano con el estilo ACNUR, si no traen uno propio
#' @param plan_slides Láminas del plan: el índice sin capítulos escritos toma los separadores (`.preview_con_capitulos`).
#' @keywords internal
.graficos_acnur_estructura_lamina <- function(slide, plan_slides = list()) {
  tipo <- as.character(slide$tipo %||% "")[1]
  payload <- slide$payload %||% list()
  if (length(payload$estilo %||% NULL)) return(slide)
  if (identical(tipo, "p_slide_tabla_tecnica")) {
    slide$payload$estilo <- .graficos_acnur_estilo_ficha(if (is.list(payload$filas)) payload$filas else list())
    return(slide)
  }
  if (identical(tipo, "p_slide_indice")) {
    slide <- .preview_con_capitulos(slide, plan_slides)
    secciones <- unlist(strsplit(as.character(unlist(slide$payload$secciones %||% character(0))), "\n"))
    secciones <- trimws(secciones[!is.na(secciones)])
    # Sin capítulos no hay índice ACNUR que dibujar: queda el del motor.
    if (length(secciones[nzchar(secciones)])) slide$payload$estilo <- .graficos_acnur_estilo_indice(sum(nzchar(secciones)))
  }
  slide
}

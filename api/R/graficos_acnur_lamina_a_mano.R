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
  partes <- .graficos_ref_parts(ref)
  fuente <- if (nzchar(partes$source)) partes$source else .graficos_scalar_chr(base_activa, "default")
  if (!nzchar(partes$name)) return("")
  clave <- paste0("ctx:", fuente)
  if (is.null(cache[[clave]])) {
    ctx <- .graficos_acnur_source_context(sid, fuente)
    vars <- .graficos_extract_vars_from_inst(ctx$inst, ctx$data, fuente)
    cache[[clave]] <- list(ctx = ctx, vars = stats::setNames(vars, vapply(vars, function(v) .graficos_scalar_chr(v$name, ""), "")))
  }
  v <- cache[[clave]]$vars[[partes$name]]
  if (is.null(v)) return("")
  sem <- .graficos_acnur_question_semantics(sid, fuente, v, ctx = cache[[clave]]$ctx)
  .graficos_scalar_chr(sem$note, "")
}

#' La lámina a mano con la base del informe ACNUR dentro del gráfico
#'
#' @param slide Lámina del plan (`list(id, tipo, payload)`).
#' @param profile_id Perfil de estilo vigente; con otro perfil la lámina vuelve igual.
#' @keywords internal
.graficos_acnur_base_lamina <- function(sid, slide, profile_id = "", base_activa = "default", cache = new.env(parent = emptyenv()),
                                        plan_slides = list()) {
  if (!identical(.graficos_scalar_chr(profile_id, ""), .GRAFICOS_ACNUR_PERFIL) || !is.list(slide)) return(slide)
  slide <- .graficos_acnur_estructura_lamina(slide, plan_slides)
  payload <- slide$payload
  if (!is.list(payload) || .graficos_acnur_base_escrita(payload)) return(slide)
  slots <- .graficos_acnur_graficos_de(payload)
  if (length(slots) != 1L) return(slide)
  g <- payload[[slots]]
  args <- g$args %||% list()
  refs <- unique(c(.graficos_collect_strings(args$var), .graficos_collect_strings(args$vars)))
  if (length(refs) != 1L || length(args$cruces %||% NULL) || length(args$filtros %||% NULL)) return(slide)
  ov <- args$overrides %||% list()
  if (nzchar(.graficos_scalar_chr(ov$nota_pie, ""))) return(slide)
  # La lámina se dibuja igual sin la nota: si la base no se puede derivar, queda la del motor.
  nota <- tryCatch(.graficos_acnur_nota_de_ref(sid, refs[[1]], base_activa, cache), error = function(e) "")
  if (!nzchar(nota)) return(slide)
  ov$nota_pie <- nota
  args$overrides <- ov
  g$args <- args
  payload[[slots]] <- g
  meta <- payload$meta %||% list()
  # Como `.graficos_pack_acnur_graphs`: sin ranura de base y, si el analista no escribió una nota al pie, sin ranura de
  # pie (el motor copiaba ahí la nota del gráfico y salía dos veces, la segunda abajo a la izquierda).
  meta$suppress_base_placeholder <- TRUE
  if (!nzchar(trimws(paste(as.character(unlist(payload$pie %||% "")), collapse = "")))) meta$suppress_footer_placeholder <- TRUE
  payload$meta <- meta
  slide$payload <- payload
  slide
}

#' Aplica `.graficos_acnur_base_lamina` a todas las láminas de un plan
#' @keywords internal
.graficos_acnur_base_plan <- function(sid, plan, profile_id = "", base_activa = "default") {
  if (!identical(.graficos_scalar_chr(profile_id, ""), .GRAFICOS_ACNUR_PERFIL) || !is.list(plan$slides)) return(plan)
  cache <- new.env(parent = emptyenv())
  plan$slides <- lapply(plan$slides, function(s) .graficos_acnur_base_lamina(sid, s, profile_id, base_activa, cache, plan$slides))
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

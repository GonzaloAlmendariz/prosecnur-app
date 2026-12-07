source("setup-load-all.R")

# El informe consolidado conserva su plan cuando las preguntas no tienen grupo (verificador, 2026-12-06): el estilo
# Pulso de graficos_plan_informe_pulso.R (capítulo por base, baterías por lista y tema) es del plan de un estudio. El
# plan esperado es el que daba 180616f9, antes de ese archivo, con el fixture de helper-consolidado-equivalencias.R.

# Quita la sección del formulario de cada base y, con `bateria`, suma cinco afirmaciones de la misma escala de acuerdo.
.hcs_sin_grupo <- function(bateria = FALSE) {
  sid <- .hce_setup(aprobadas = character(0))
  s <- session_get(sid)
  for (b in names(s$rp_inst_sources)) {
    inst <- s$rp_inst_sources[[b]]
    if (bateria) {
      pre <- .HCE_PREFIJO[[b]]
      lk <- paste0("likert_", b)
      extra <- data.frame(type = paste("select_one", lk), type_base = "select_one", name = paste0(pre, "_b_", 1:5),
                          label = paste("Afirmación", 1:5), list_name = lk, section = "Servicios", stringsAsFactors = FALSE)
      inst$survey <- rbind(inst$survey, extra)
      for (nm in extra$name) s$rp_data_sources[[b]][[nm]] <- s$rp_data_sources[[b]][[1]]
    }
    inst$survey$section <- NA_character_
    s$rp_inst_sources[[b]] <- inst
  }
  s$rp_data <- s$rp_data_sources$docentes
  s$rp_inst <- s$rp_inst_sources$docentes
  .session_env[[sid]] <- s
  for (entry in processing_release_get(sid)$entries) {
    if (entry$base %in% c("docentes", "estudiantes")) processing_release_approve(sid, entry$base, entry$input_fingerprint)
  }
  sid
}

# Una fila por lámina: tipo | título | preguntas | barra extra.
.hcs_filas <- function(slides) vapply(slides, function(s) {
  p <- s$payload
  gs <- Filter(Negate(is.null), list(p$grafico, p$izquierda, p$derecha))
  vars <- unique(unlist(lapply(gs, function(g) c(g$args[["var"]], unlist(g$args[["vars"]])))))
  be <- unlist(lapply(gs, function(g) g$args$overrides$barra_extra))
  sprintf("%s | %s | %s | %s", s$tipo, p$titulo %||% "", paste(vars, collapse = ","), paste(be, collapse = ","))
}, "")

test_that("consolidado sin grupos: dos láminas de pares, sin capítulo por base (plan de 180616f9)", {
  sid <- .hcs_sin_grupo()
  on.exit(session_delete(sid), add = TRUE)
  out <- .hce_sugerido(sid, config = list())
  expect_identical(out$report_scope, "consolidado")
  expect_identical(.hcs_filas(out$plan$slides), c(
    "p_slide_2_graficos_narrativo | Resultados por pregunta | docentes$p_sat,docentes$p_con | ",
    "p_slide_2_graficos_narrativo | Resultados por pregunta | estudiantes$q_sat,estudiantes$q_con | "
  ))
})

test_that("consolidado sin grupos: las baterías siguen por firma de escala y de cuatro en cuatro (plan de 180616f9)", {
  sid <- .hcs_sin_grupo(bateria = TRUE)
  on.exit(session_delete(sid), add = TRUE)
  out <- .hce_sugerido(sid, config = list())
  esperado <- unlist(lapply(c(docentes = "p", estudiantes = "q"), function(pre) {
    b <- if (pre == "p") "docentes" else "estudiantes"
    r <- function(x) paste0(b, "$", pre, x)
    c(sprintf("p_slide_1_grafico_narrativo |  | %s | top2box", paste(r(c("_sat", "_b_1", "_b_2", "_b_3")), collapse = ",")),
      sprintf("p_slide_1_grafico_narrativo |  | %s | top2box", paste(r(c("_b_4", "_b_5")), collapse = ",")),
      sprintf("p_slide_1_grafico_narrativo | Conoce el servicio | %s | ", r("_con")))
  }), use.names = FALSE)
  expect_identical(.hcs_filas(out$plan$slides), esperado)
})

test_that("consolidado con perfil ACNUR: una lámina por pregunta, sin multiapiladas (plan de 180616f9)", {
  sid <- .hcs_sin_grupo(bateria = TRUE)
  on.exit(session_delete(sid), add = TRUE)
  out <- .hce_sugerido(sid, config = list(profile_id = "acnur_kobo_cruncher_plus"))
  filas <- .hcs_filas(out$plan$slides)
  expect_false(any(grepl("top2box", filas)))
  expect_true(any(grepl("Afirmación 1", filas)))
  expect_false(any(grepl(",.*\\$p_b_2", filas)))
})

source("setup-load-all.R")

# La tabla de un grupo repetido no se nombra en la base, y el título de una pregunta sale sin marcadores ${...}
# (graficos_base_tabla_repetida.R). Fixture: una base de personas y la tabla repetida de sus servicios.

.btr_inst <- function(label) {
  list(survey = data.frame(name = "p1", type = "select_one acuerdo", label = label, stringsAsFactors = FALSE),
       choices = data.frame(list_name = "acuerdo", name = c("1", "2"), label = c("Sí", "No"), stringsAsFactors = FALSE),
       orders_list = NULL)
}
.btr_meta <- function(var, presets = NULL, label_rep = "¿Quedó satisfecho con ${current_label}?",
                      label_madre = "¿Tardó en llegar al Espacio de ${sede_ppl}?") {
  madre <- data.frame(`_index` = 1:4, p1 = c("1", "1", "2", "1"), stringsAsFactors = FALSE, check.names = FALSE)
  rep <- data.frame(`_index` = 11:16, `_parent_index` = c(1L, 1L, 2L, 3L, 4L, 4L), p1 = c("1", "2", "1", "1", "2", "1"),
                    stringsAsFactors = FALSE, check.names = FALSE)
  reporte_ppt_plan(
    data = list(default = madre, rep_servicios = rep),
    instrumento = list(default = .btr_inst(label_madre), rep_servicios = .btr_inst(label_rep)),
    plan = list(diapo_001 = p_slide_1_grafico(grafico = p_barras_apiladas(var = var))),
    presets = presets, solo_lista = TRUE, build_render_meta = TRUE, mensajes_progreso = FALSE
  )$render_meta
}
.btr_chart <- function(meta) Filter(function(e) identical(e$kind %||% "chart", "chart"), meta)[[1]]

test_that("la base de la tabla repetida no lleva su nombre técnico", {
  e <- .btr_chart(.btr_meta("rep_servicios$p1"))
  expect_false(grepl("rep servicios|rep_servicios", e$base))
  expect_match(e$base, "^Base: 6")
})

test_that("una palabra elegida para la tabla repetida manda", {
  e <- .btr_chart(.btr_meta("rep_servicios$p1", presets = list(base = list(args = list(sufijo_por_base = list(rep_servicios = "atenciones"))))))
  expect_identical(e$base, "Base: 6 atenciones")
})

test_that("una base con nombre que no es tabla repetida sigue nombrándose", {
  expect_false(.base_es_tabla_repetida(list(), data.frame(p1 = 1)))
  expect_true(.base_es_tabla_repetida(list(), data.frame(`_parent_index` = 1, check.names = FALSE)))
  expect_true(.base_es_tabla_repetida(structure(list(), repeat_grain = list(kind = "instancia")), data.frame(p1 = 1)))
  op <- options(prosecnur.bases_repetidas = "rep_servicios", prosecnur.base_sufijos = list())
  on.exit(options(op), add = TRUE)
  expect_false(.base_fuente_sin_nombre("docentes"))
  expect_true(.base_fuente_sin_nombre("rep_servicios"))
  expect_identical(.lam_base_visible(list(var = "docentes$p1")), "docentes")
  expect_identical(.lam_base_visible(list(var = "rep_servicios$p1")), "")
})

test_that("el título de la figura sale sin marcadores ${...}, en la base madre y en la repetida", {
  expect_identical(.btr_chart(.btr_meta("p1"))$title, "¿Tardó en llegar al Espacio?")
  expect_false(grepl("${", .btr_chart(.btr_meta("rep_servicios$p1"))$title, fixed = TRUE))
  expect_null(.titulo_sin_marcadores(NULL))
  expect_identical(.titulo_sin_marcadores("Sin marcador"), "Sin marcador")
})

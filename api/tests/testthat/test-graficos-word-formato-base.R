source("setup-load-all.R")

# El Word aplica el texto de la base del formato (graficos_formato_base.R) en su worker (graficos_jobs.R).

.wfb_presets_que_llegan <- function(presets) {
  capturado <- NULL
  local_mocked_bindings(
    .graficos_estilo_cliente_iniciar = function(...) list(previas = list(), logos = list()),
    .inclusivo_preparar_job = function(rp_data_path, rp_inst_path, plan, paletas) list(data = rp_data_path, inst = rp_inst_path, plan = plan, paletas = paletas),
    .sig_informe_preparar = function(...) list(),
    .graficos_job_rebuild_slides = function(...) list(),
    reporte_word_plan = function(presets_ppt, ...) { capturado <<- presets_ppt; invisible(NULL) },
    .build_presets = function(p) p
  )
  graficos_job_worker_word(
    rp_data_path = "d.rds", rp_inst_path = "i.rds", plan = list(slides = list()), presets = presets,
    w_presets = list(), paletas = list(), slide_registry = list(), graficador_registry = character(0),
    icon_registry = list(), active_base = "default", result_path = tempfile(fileext = ".docx")
  )
  capturado
}

test_that("con base_texto 'encuestas' el Word compone 'Base: N encuestas' y las claves no llegan al motor", {
  p <- .wfb_presets_que_llegan(list(base = list(formato = "Base: %s", sufijo_auto = "respuestas",
                                                base_texto = "encuestas", base_lugar = "pie_derecha")))
  expect_identical(p$base$sufijo_auto, "encuestas")
  expect_identical(p$base$formato, "Base: %s")
  expect_null(p$base$base_texto)
  expect_null(p$base$base_lugar)
})

test_that("con base_texto 'corto' el Word compone 'Base: N' sin sufijo", {
  p <- .wfb_presets_que_llegan(list(base = list(sufijo_auto = "respuestas", base_texto = "corto")))
  expect_identical(p$base$sufijo_auto, "")
})

test_that("sin claves del formato los presets del Word llegan intactos", {
  pres <- list(base = list(formato = "N = %s", sufijo_auto = "respuestas"))
  expect_identical(.wfb_presets_que_llegan(pres), pres)
})

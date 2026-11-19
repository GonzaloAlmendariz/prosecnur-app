source("setup-load-all.R")

# CCSS Perfil 2026, revisión del coordinador de la v7.34: el pie del Word de un gráfico sobre una base secundaria decía
# "Base: 382 datos crianza" (el nombre interno de la base). El argumento `base = list(texto = ...)` del gráfico, que los
# constructores guardaban sin que nadie lo leyera, ahora es la base del gráfico. Sin texto, la automática de siempre.

test_that("el texto de base declarado se lee en sus dos formas y lo vacío no cuenta", {
  expect_identical(.plan_base_declarada(list(base = list(texto = "Base: 382 estudiantes"))), "Base: 382 estudiantes")
  expect_identical(.plan_base_declarada(list(base = " Base: 9 casos ")), "Base: 9 casos")
  expect_null(.plan_base_declarada(list(base = list())))
  expect_null(.plan_base_declarada(list(base = list(texto = "  "))))
  expect_null(.plan_base_declarada(list()))
})

test_that("con proyecto multibase real: la base declarada reemplaza a la automática en el render_meta del Word", {
  pulso <- system.file("reference_projects", "acrconta_mazo", "acrconta_mazo.pulso", package = "prosecnurapp")
  if (!nzchar(pulso)) pulso <- testthat::test_path("..", "..", "inst", "reference_projects", "acrconta_mazo", "acrconta_mazo.pulso")
  skip_if_not(file.exists(pulso), "sin el proyecto de referencia acrconta_mazo")
  copia <- withr::local_tempdir(); file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso"))); withr::defer(session_delete(ld$session_id))
  src <- .graficos_processing_sources(ld$session_id); ds <- src$data_sources; is <- src$inst_sources
  fuente <- names(ds)[1]
  sv <- is[[fuente]]$survey
  v <- sv$name[grepl("^select_one(\\s|$)", sv$type %||% "") & sv$name %in% names(ds[[fuente]])][1]
  skip_if(is.na(v), "sin select_one")
  base_de <- function(g) {
    meta <- reporte_ppt_plan(data = ds, instrumento = is, plan = list(d1 = p_slide_1_grafico(grafico = g)), solo_lista = TRUE,
                             build_render_meta = TRUE, mensajes_progreso = FALSE)$render_meta
    Filter(Negate(is.null), lapply(meta, function(e) if (identical(e$kind, "chart")) e$base))[[1]]
  }
  auto <- base_de(p_barras_agrupadas(var = paste0(fuente, "$", v)))
  expect_match(auto, "^Base: ")
  expect_identical(base_de(p_barras_agrupadas(var = paste0(fuente, "$", v), base = list(texto = "Base: 12 docentes que respondieron"))),
                   "Base: 12 docentes que respondieron")
})

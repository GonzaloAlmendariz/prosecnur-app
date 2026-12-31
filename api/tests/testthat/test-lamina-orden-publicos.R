# Los públicos conservan su lugar en las láminas de un capítulo (lamina_orden_publicos.R; Gonzalo, 2026-12-29): opción del
# separador, apagada de fábrica.

op_datos <- function() {
  lk <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo")
  resp <- function(favor) rep(lk, c(5L, 95L - favor, favor - 40L, 40L))   # `favor` de 100 en las dos favorables
  inst <- list(survey = data.frame(type = "select_one lk", name = c("p1", "p2"), label = c("Agilidad de los trámites", "Claridad de los requisitos"),
                                   list_name = "lk", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "lk", name = lk, label = lk, stringsAsFactors = FALSE), orders_list = NULL)
  list(data = list(docentes = data.frame(p1 = resp(80), p2 = resp(50), stringsAsFactors = FALSE),
                   egresados = data.frame(p1 = resp(60), p2 = resp(90), stringsAsFactors = FALSE)),
       inst = list(docentes = inst, egresados = inst))
}
op_filas <- function(meta) {
  d <- op_datos(); ruta <- withr::local_tempfile(fileext = ".pptx")
  g <- function(v) p_slide_1_grafico(titulo = v, grafico = p_barras_multiapiladas(modo = "var", vars = paste0(c("docentes$", "egresados$"), v),
    top2box = TRUE, top2box_labels = c("De acuerdo", "Totalmente de acuerdo")))
  suppressWarnings(reporte_ppt_plan(data = d$data, instrumento = d$inst, path_ppt = ruta, mensajes_progreso = FALSE,
    plan = p_plan(p_slide_seccion(titulo = "Servicios", meta = meta), g("p1"), g("p2"))))
  doc <- officer::read_pptx(ruta)
  lapply(2:3, function(i) {
    t <- paste(officer::slide_summary(doc, i)$text, collapse = " "); nom <- c("Docentes", "Egresados")
    nom[order(vapply(nom, function(x) regexpr(x, t, fixed = TRUE)[1], 1L))]
  })
}

test_that("de fábrica cada lámina ordena a los públicos por su resultado", {
  expect_identical(op_filas(list()), list(c("Docentes", "Egresados"), c("Egresados", "Docentes")))
})

test_that("con el orden fijo del capítulo los públicos no cambian de lugar", {
  expect_identical(op_filas(list(orden_publicos = "fijo")), list(c("Docentes", "Egresados"), c("Docentes", "Egresados")))
})

test_that("una batería de afirmaciones de un solo público se sigue ordenando por su resultado", {
  withr::local_options(prosecnur.lam_orden_publicos_previa = TRUE)
  local_mocked_bindings(.espec_ordenar_por_box = function(espec) { espec$orden$aplicado <- 2:1; espec })
  e <- list(filas = data.frame(grupo_id = NA_character_, rotulo = c("A", "B"), es_total = FALSE), orden = list(origen = 1:2, aplicado = 1:2))
  expect_identical(.espec_ordenar_filas(e, list(vars = c("docentes$p1", "docentes$p2")))$orden$aplicado, 2:1)
  expect_identical(.espec_ordenar_filas(e, list(vars = c("docentes$p1", "egresados$p1")))$orden$aplicado, 1:2)
})

test_that("la vista previa lee la opción del separador de su capítulo", {
  s <- function(id, tipo, meta = NULL) list(id = id, tipo = tipo, payload = list(meta = meta))
  plan <- list(s("a", "p_slide_seccion", list(orden_publicos = "fijo")), s("b", "p_slide_1_grafico"),
               s("c", "p_slide_seccion", list(nivel = "subcapitulo")), s("d", "p_slide_1_grafico"), s("e", "p_slide_seccion"), s("f", "p_slide_1_grafico"))
  expect_true(.preview_orden_publicos(plan, "b")); expect_true(.preview_orden_publicos(plan, "d")); expect_false(.preview_orden_publicos(plan, "f"))
})

# Catálogo de gráficos por forma (G15 del revamp de Gráficos, 19-12; graficos_formas.R).

test_that("cada graficador que el selector ofrece está en una sola forma, con la familia de su forma", {
  formas <- prosecnurapp:::.graficos_formas()
  meta <- prosecnurapp:::.GRAFICADORES_META
  familias <- names(prosecnurapp:::.GRAFICOS_FAMILIAS_FORMA)

  en_formas <- unlist(lapply(formas, function(f) vapply(f$versiones, `[[`, "", "graficador")))
  expect_false(any(duplicated(en_formas)), info = paste(en_formas[duplicated(en_formas)], collapse = ", "))
  expect_true(all(en_formas %in% names(meta)), info = paste(setdiff(en_formas, names(meta)), collapse = ", "))

  ofrecidos <- names(Filter(function(m) isTRUE(m$en_selector), meta))
  expect_setequal(intersect(ofrecidos, en_formas), ofrecidos)

  for (f in formas) {
    expect_true(f$familia %in% familias, info = f$id)
    expect_true(nzchar(f$nombre) && nzchar(f$descripcion), info = f$id)
    for (v in f$versiones) expect_identical(meta[[v$graficador]]$familia_editor, f$familia, info = v$graficador)
  }
  expect_false(any(duplicated(vapply(formas, `[[`, "", "id"))))
})

test_that("las familias del registro son las del catálogo por forma", {
  meta <- prosecnurapp:::.GRAFICADORES_META
  usadas <- unique(vapply(meta, function(m) m$familia_editor, ""))
  expect_true(all(usadas %in% names(prosecnurapp:::.GRAFICOS_FAMILIAS_FORMA)), info = paste(usadas, collapse = ", "))
  expect_identical(prosecnurapp:::.GRAFICOS_FAMILIAS_EDITOR, prosecnurapp:::.GRAFICOS_FAMILIAS_FORMA)
})

test_that("la cobertura del operativo sale del selector y se sigue dibujando en los planes que la usan", {
  meta <- prosecnurapp:::.GRAFICADORES_META
  expect_false(isTRUE(meta$p_mapa_cobertura_territorial$en_selector))
  en_formas <- unlist(lapply(prosecnurapp:::.graficos_formas(), function(f) vapply(f$versiones, `[[`, "", "graficador")))
  expect_false("p_mapa_cobertura_territorial" %in% en_formas)
})

test_that("las descripciones de las formas no aconsejan para qué sirve el gráfico (H10)", {
  vetadas <- "(?i)\\b(útil|ideal|sirve para|para comparar|para mostrar|cuando quieres)\\b"
  for (f in prosecnurapp:::.graficos_formas()) expect_false(grepl(vetadas, f$descripcion, perl = TRUE), info = f$id)
})

test_that("un plan guardado con el catálogo anterior se lee igual: sus tipos y graficadores siguen registrados (G10)", {
  meta <- prosecnurapp:::.GRAFICADORES_META
  # Los ids del plan no cambian con el catálogo: ni familias ni intenciones se guardan en el plan.
  for (g in c("p_lollipop", "p_mapa_cobertura_territorial", "p_lineas_nivel", "p_dicotomica", "p_panorama")) {
    expect_true(g %in% names(meta), info = g)
  }
  plan <- list(slides = list(
    list(id = "s1", tipo = "p_slide_cierre_hallazgos", payload = list()),
    list(id = "s2", tipo = "p_slide_1_grafico", payload = list(grafico = list(graficador = "p_lollipop", args = list(var = "p1"))))
  ))
  normal <- prosecnurapp:::.normalize_plan(plan, avisar = TRUE)
  expect_identical(vapply(normal$slides, `[[`, "", "tipo"), c("p_slide_cierre_hallazgos", "p_slide_1_grafico"))
  expect_identical(normal$slides[[2]]$payload$grafico$graficador, "p_lollipop")
  expect_length(attr(normal, "avisos_migracion", exact = TRUE), 0)
})

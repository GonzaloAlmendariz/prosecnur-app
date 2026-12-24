# Entrega del sorteo de Muestra general (ADR 0090, E6): la memoria de cálculo
# sustituida cuadra con lo que publicó el motor, y el libro lleva π completas.

.ge_comp <- function(N = 5000L, tecnica = "prob_estratificado", rr = 0.75, e = 0.04) {
  calc_muestra_normalize_componente(list(
    id = "cmp-e", actor = "Hogares", actor_id = "hogares", tecnica = tecnica, origen_tamano = "formula",
    marco = list(universo_bruto = N, marco_validado = N, marco_contactable = N, estado = "validado",
                 estratos = list(list(label = "A", N = as.integer(N * .6)), list(label = "B", N = N - as.integer(N * .6)))),
    parametros = list(z = 1.96, p = 0.5, e = e, deff = 1, tasa_respuesta = rr, oversample_pct = 0.05,
                      n_minimo_estrato = 0L)
  ))
}

test_that("la memoria de cálculo sustituye la fórmula y termina en los n del motor", {
  comp <- .ge_comp()
  res <- calc_muestra_calcular_componente(comp)
  m <- calc_muestra_general_memoria(comp, res)
  expect_identical(nrow(m), 6L)
  # n0 = 1.96² · .25 / .04² = 600.25; con N = 5000 → 536.01 → 537.
  expect_identical(m$resultado[[1]], "600.25")
  expect_match(m$resultado[[2]], "→ 537$")
  expect_identical(as.integer(res$n_teorico), 537L)
  # Desde L2 (2026-09-27) el n a campo se infla por estrato: 537 → 322 y 215;
  # ⌈322/.75⌉ + ⌈215/.75⌉ = 430 + 287 = 717; + ⌈430·.05⌉ + ⌈287·.05⌉ = 22 + 15
  # → 754 (antes 716 y 752, inflando el total).
  expect_identical(m$resultado[[4]], "717")
  expect_identical(m$resultado[[5]], as.character(as.integer(res$n_operativo)))
  expect_identical(as.integer(res$n_operativo), 754L)
  expect_match(m$sustitucion[[1]], "1.96² · 0.5 · 0.5 · 1 / 0.04²", fixed = TRUE)
})

test_that("el libro trae las cuatro hojas, el listado completo y π sin redondear", {
  testthat::skip_if_not_installed("openxlsx")
  set.seed(3)
  marco <- data.frame(codigo = sprintf("H%05d", 1:800), zona = sample(c("A", "B"), 800, TRUE),
                      stringsAsFactors = FALSE)
  comp <- .ge_comp(N = 800L, e = 0.07)
  res <- calc_muestra_calcular_componente(comp)
  s <- calc_muestra_general_sortear(marco, list(id = "codigo", estrato = "zona"), "mas",
                                    n = res$n_operativo, semilla = 11L, reservas_por_estrato = 4L)
  corrida <- c(s, list(n_fuente = res$n_operativo, sorteado_at = "2026-09-24T00:00:00Z"))
  path <- tempfile(fileext = ".xlsx")
  withr::defer(unlink(path))
  calc_muestra_general_exportar_workbook(corrida, list(file_id = "f1", hoja = "padron",
                                         columnas = list(id = "codigo", estrato = "zona", tamano = "")),
                                         comp, res, path)
  expect_identical(openxlsx::getSheetNames(path), c("Selección", "Memoria de cálculo", "Estratos", "Listado"))
  listado <- openxlsx::read.xlsx(path, sheet = "Listado", check.names = FALSE)
  expect_identical(nrow(listado), nrow(s$unidades))
  expect_identical(sum(listado$Estado == "Titular"), s$corrida$n_titulares)
  tit <- listado[listado$Estado == "Titular", ]
  esperado <- s$unidades$pi[match(tit$Id, s$unidades$id)]
  expect_equal(tit[["π"]], esperado, tolerance = 1e-12)
  ficha <- openxlsx::read.xlsx(path, sheet = "Selección", colNames = FALSE, skipEmptyRows = TRUE)
  expect_true(s$corrida$run_id %in% ficha[[2]])
  expect_true(s$corrida$marco_hash %in% ficha[[2]])
})

test_that("fuera de los diseños de elementos la memoria no inventa la fórmula", {
  comp <- calc_muestra_normalize_componente(list(tecnica = "prob_conglomerado_multietapico"))
  m <- calc_muestra_general_memoria(comp, list())
  expect_identical(m$paso, "Memoria no disponible")
})

test_that("el resultado de un diseño de elementos trae su memoria de cálculo; el censal no", {
  r <- calc_muestra_calcular_componente(.ge_comp())
  expect_s3_class(r$memoria_calculo, "data.frame")
  expect_identical(nrow(r$memoria_calculo), 6L)
  expect_identical(r$memoria_calculo$resultado[[5]], as.character(as.integer(r$n_operativo)))
  censal <- calc_muestra_calcular_componente(calc_muestra_normalize_componente(list(
    tecnica = "intencion_censal", marco = list(marco_validado = 300L, marco_contactable = 300L, estado = "validado"))))
  expect_null(censal$memoria_calculo)
})

test_that("cuando el tope en N muerde, la memoria escribe el mín(·, N)", {
  comp <- calc_muestra_normalize_componente(list(tecnica = "prob_aleatorio_simple",
    marco = list(marco_validado = 300L, universo_bruto = 300L, marco_contactable = 300L, estado = "validado"),
    parametros = list(e = .05, tasa_respuesta = .5, oversample_pct = .2)))
  r <- calc_muestra_calcular_componente(comp)
  expect_identical(as.integer(r$n_operativo), 300L)
  fila <- r$memoria_calculo[5, ]
  expect_match(fila$sustitucion, "mín(", fixed = TRUE)
  expect_match(fila$sustitucion, "censo del marco", fixed = TRUE)
  expect_identical(fila$resultado, "300")
})

test_that("la memoria del estratificado por estrato cuenta su propia fórmula (no la global)", {
  mk <- function(a) calc_muestra_normalize_componente(list(tecnica = "prob_estratificado",
    marco = list(marco_validado = 5000L, universo_bruto = 5000L, marco_contactable = 5000L, estado = "validado",
                 estratos = list(list(label = "A", N = 3000L, p_facultad = .1), list(label = "B", N = 2000L, p_facultad = .5))),
    parametros = list(e = .05, deff = 1, tasa_respuesta = .8, oversample_pct = 0, n_minimo_estrato = 0L, asignacion = a)))
  prop <- calc_muestra_calcular_componente(mk("proporcional"))$memoria_calculo
  expect_identical(prop$resultado[[2]], "225.949 → 226")
  expect_match(prop$paso[[2]], "Cochran 5.25", fixed = TRUE)
  ney <- calc_muestra_calcular_componente(mk("neyman"))$memoria_calculo
  expect_identical(ney$resultado[[2]], "211.864 → 212")
  expect_match(ney$sustitucion[[1]], "√(", fixed = TRUE)
  expect_identical(ney$sustitucion[[4]], "⌈100 / 0.8⌉ + ⌈112 / 0.8⌉")
  expect_false(any(grepl("356", ney$resultado)))
})

test_that("H28: la entrega dice cómo estimar la varianza según el método", {
  expect_match(.cm_general_nota_varianza("sistematico"), "aleatorio simple")
  expect_match(.cm_general_nota_varianza("pps"), "Hansen–Hurwitz")
  expect_match(.cm_general_nota_varianza("mas", "censo"), "no hay error de muestreo")
  res <- calc_muestra_general_resumen(list(corridas = list(c1 = list(corrida = list(metodo = "pps"), unidades = data.frame(id = 1)))))
  expect_null(res$corridas$c1$unidades)
  expect_match(res$corridas$c1$nota_varianza, "Hansen")
  for (nombre in c("diseno_validado.qmd", "propuesta_preliminar.qmd")) {
    qmd <- paste(readLines(.cm_locate_template(nombre), warn = FALSE), collapse = "\n")
    expect_true(grepl("nota_varianza", qmd, fixed = TRUE), info = nombre)
    expect_false(grepl("prosecnurapp:::", qmd, fixed = TRUE), info = nombre)
  }
})

test_that("L10: con estratos, el método de selección dice que se sortea dentro de cada estrato", {
  testthat::skip_if_not_installed("openxlsx")
  set.seed(4)
  marco <- data.frame(codigo = sprintf("H%05d", 1:800), zona = sample(c("A", "B"), 800, TRUE),
                      stringsAsFactors = FALSE)
  comp <- .ge_comp(N = 800L, e = 0.07)
  res <- calc_muestra_calcular_componente(comp)
  metodo_de <- function(estrato) {
    s <- calc_muestra_general_sortear(marco, list(id = "codigo", estrato = estrato), "mas",
                                      n = res$n_operativo, semilla = 11L)
    path <- tempfile(fileext = ".xlsx")
    withr::defer(unlink(path), envir = parent.frame())
    calc_muestra_general_exportar_workbook(c(s, list(n_fuente = res$n_operativo)),
      list(columnas = list(id = "codigo", estrato = estrato, tamano = "")), comp, res, path)
    ficha <- openxlsx::read.xlsx(path, sheet = "Selección", colNames = FALSE, skipEmptyRows = TRUE)
    ficha[[2]][ficha[[1]] == "Método de selección"]
  }
  expect_identical(metodo_de("zona"), "Muestreo aleatorio simple sin reemplazo dentro de cada estrato (2 estratos)")
  expect_identical(metodo_de(""), "Muestreo aleatorio simple sin reemplazo")
})

test_that("un corte que coincide con una cuota con metas se lee contra la meta", {
  tabla <- monitoreo_segmentos_tabla(
    c(rep("Tiempo completo", 10), rep("Tiempo parcial", 30), rep("Sin dato", 6)),
    c(rep("completa", 6), rep("sin_respuesta", 4), rep("completa", 20), rep("sin_respuesta", 10), rep("completa", 2), rep("sin_respuesta", 4))
  )
  corte <- c(list(id = "seg-1", actor = "Docentes", variable = "Dedicación docente", rotulo = "Dedicación docente"), tabla)
  cuotas <- list(list(actor = "Docentes", variable = "Dedicación docente", caracter = "meta",
                      metas = list(`Tiempo completo` = 5L, `Tiempo parcial` = 25L)))
  out <- monitoreo_segmentos_con_metas(list(corte), cuotas)[[1]]
  f <- out$filas
  expect_equal(f$meta[f$segmento == "Tiempo completo"], 5L)
  expect_equal(f$meta[f$segmento == "Tiempo parcial"], 25L)
  expect_equal(f$meta[f$segmento == "Sin dato"], 0L)
  expect_equal(f$faltan[f$segmento == "Tiempo parcial"], 5L)
  expect_true(is.na(f$faltan[f$segmento == "Sin dato"]))
  expect_equal(out$total$meta, 30L)
  expect_equal(out$total$faltan, 5L)
  # Las completas de Sin dato no cuentan para el avance de la cuota.
  expect_equal(out$total$pct_meta, (6 + 20) / 30)
})

test_that("la fila que agrupa categorías chicas suma las metas de las que no se publican solas", {
  valores <- c(rep("A", 20), rep("B", 3), rep("C", 3))
  tabla <- monitoreo_segmentos_tabla(valores, rep("completa", length(valores)), min_celda = 5L)
  corte <- c(list(actor = "Docentes", variable = "X"), tabla)
  cuotas <- list(list(actor = "Docentes", variable = "X", metas = list(A = 10L, B = 2L, C = 1L)))
  f <- monitoreo_segmentos_con_metas(list(corte), cuotas)[[1]]$filas
  expect_equal(f$meta[f$agrupa > 1L], 3L)
  expect_equal(sum(f$meta), 13L)
})

test_that("sin cuota, o con cuota referencial, el corte vuelve tal cual", {
  tabla <- monitoreo_segmentos_tabla(c("A", "A", "B"), c("completa", "sin_respuesta", "completa"), min_celda = 0L)
  corte <- c(list(actor = "Docentes", variable = "X"), tabla)
  expect_identical(monitoreo_segmentos_con_metas(list(corte), list())[[1]], corte)
  ref <- list(list(actor = "Docentes", variable = "X", caracter = "referencial", metas = list(A = 1L, B = 1L)))
  expect_identical(monitoreo_segmentos_con_metas(list(corte), ref)[[1]], corte)
  otra <- list(list(actor = "Administrativos", variable = "X", metas = list(A = 1L)))
  expect_identical(monitoreo_segmentos_con_metas(list(corte), otra)[[1]], corte)
})

test_that("la tabla de metas muestra personas por cobertura redondeado hacia arriba", {
  cuota <- list(actor = "Docentes", variable = "Dedicación docente", cobertura = 350 / 2599,
                categorias = list(list(categoria = "Tiempo parcial", universo = 1968L, meta = 266L),
                                  list(categoria = "Tiempo completo", universo = 631L, meta = 85L)))
  t <- monitoreo_cuotas_tabla_metas(cuota, meta_publico = 350L)
  expect_equal(t$titulo, "Docentes por dedicación docente")
  expect_equal(t$filas$Meta, ceiling(t$filas$`Meta sin redondear`))
  expect_equal(round(t$filas$`% del universo`, 4), round(c(1968, 631) / 2599, 4))
  expect_equal(t$pie$Categoría, c("Total", "Meta del público"))
  expect_equal(t$pie$Meta, c(351L, 350L))
  expect_equal(t$pie$`Personas en el universo`[[1]], 2599L)
  expect_equal(t$pie$`Meta sin redondear`[[1]], 350)
})

test_that("el Excel suma la hoja Metas por cuota y el corte con cuota lleva Meta, Faltan y % de la meta", {
  tabla <- monitoreo_segmentos_tabla(c(rep("A", 8), rep("B", 12)), c(rep("completa", 4), rep("sin_respuesta", 4), rep("completa", 12)), min_celda = 0L)
  corte <- c(list(id = "s1", actor = "Docentes", variable = "X", rotulo = "X"), tabla)
  corte <- monitoreo_segmentos_con_metas(list(corte), list(list(actor = "Docentes", variable = "X", metas = list(A = 5L, B = 10L))))[[1]]
  informe <- list(cortes = list(corte), publicos = list(list(actor = "Docentes", marco = 20L, completas = 16L, parciales = 0L, sin_respuesta = 4L, pct_completas = 0.8)))
  metas <- list(monitoreo_cuotas_tabla_metas(list(actor = "Docentes", variable = "X", cobertura = 0.6,
                                                  categorias = list(list(categoria = "B", universo = 12L, meta = 8L),
                                                                    list(categoria = "A", universo = 8L, meta = 5L))), 12L))
  path <- tempfile(fileext = ".xlsx")
  monitoreo_segmentos_xlsx(informe, path, metas = metas)
  hojas <- openxlsx::getSheetNames(path)
  expect_true("Metas por cuota" %in% hojas)
  corte_hoja <- openxlsx::read.xlsx(path, sheet = setdiff(hojas, c("Avance por público", "Metas por cuota"))[[1]], startRow = 4, check.names = FALSE, sep.names = " ")
  expect_equal(names(corte_hoja), c("X", "Marco", "Completas", "Meta", "Faltan", "% de la meta"))
  expect_equal(corte_hoja$Faltan[corte_hoja$X == "A"], 1)
  metas_hoja <- openxlsx::read.xlsx(path, sheet = "Metas por cuota", startRow = 5, check.names = FALSE, sep.names = " ")
  expect_equal(names(metas_hoja), c("Categoría", "Personas en el universo", "% del universo", "Cobertura", "Meta sin redondear", "Meta"))
  expect_true(all(c("Total", "Meta del público") %in% metas_hoja$Categoría))
})

# Historial de lecturas del campo (monitoreo_lecturas.R).

test_that("anota la lectura al principio y no repite una igual a la anterior", {
  uno <- monitoreo_lecturas_anotar(list(), list(modo = "telefonico", corte = "2026-11-16T18:10:00Z", cuentan = 226, meta = 400, por_revisar = 12),
                                   ahora = "2026-12-09T10:00:00Z")
  expect_true(uno$anotada)
  expect_length(uno$lecturas, 1L)
  expect_identical(uno$lecturas[[1]]$cuentan, 226L)
  expect_identical(uno$lecturas[[1]]$meta, 400L)

  igual <- monitoreo_lecturas_anotar(uno$lecturas, list(modo = "telefonico", corte = "2026-11-16T18:10:00Z", cuentan = 226, meta = 400, por_revisar = 12),
                                     ahora = "2026-12-09T10:05:00Z")
  expect_false(igual$anotada)
  expect_length(igual$lecturas, 1L)

  otra <- monitoreo_lecturas_anotar(igual$lecturas, list(modo = "telefonico", corte = "2026-11-17T09:00:00Z", cuentan = "238", meta = 400),
                                    ahora = "2026-12-09T11:00:00Z")
  expect_true(otra$anotada)
  expect_identical(vapply(otra$lecturas, function(l) l$cuentan, integer(1)), c(238L, 226L))
  expect_null(otra$lecturas[[1]]$por_revisar)
})

test_that("una lectura sin cifra de Avance es un 400 con su código", {
  err <- tryCatch(monitoreo_lecturas_anotar(list(), list(modo = "aulas", corte = "x")), error = function(e) e)
  expect_s3_class(err, "error")
  expect_match(conditionMessage(err), "cifra de Avance")
})

test_that("el tope deja las 200 más recientes y descarta entradas dañadas", {
  viejas <- lapply(seq_len(200), function(i) list(leida_en = sprintf("2026-11-%02dT00:00:00Z", (i %% 28) + 1), cuentan = i, corte = as.character(i)))
  hecho <- monitoreo_lecturas_anotar(c(viejas, list(list(cuentan = 3)), list("dañada")), list(cuentan = 999, corte = "nuevo"))
  expect_length(hecho$lecturas, 200L)
  expect_identical(hecho$lecturas[[1]]$cuentan, 999L)
})

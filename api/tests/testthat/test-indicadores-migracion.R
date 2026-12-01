# Migración de Dimensiones y variables calculadas a indicadores (ADR 0153 §5 y §9), etapa F1.4.
#
# Lo que fija este archivo:
#   1. En el recetario (config de Dimensiones) y en la referencia de auditoría
#      (solo la estructura guardada en rp_dim), cada indicador migrado da, sin
#      peso, exactamente la cifra del cálculo anterior.
#   2. Un bloque armado con los nombres sin prefijo (lo que dejaba "Sugerir
#      bloques") se resuelve: 69.44 y no 4.75.
#   3. Con peso la cifra cambia y el indicador guarda la anterior.
#   4. Las variables calculadas de Carga pasan a indicadores que reutilizan su
#      columna; alias, dimensión, lectura y cobertura de la migración.
#   5. Idempotencia: migrar dos veces no duplica nada.

source("setup-load-all.R")

.mig_abrir <- function(ruta, envir = parent.frame()) {
  skip_if_not(file.exists(ruta), paste("sin el proyecto", basename(ruta)))
  tmp <- withr::local_tempfile(fileext = ".pulso", .local_envir = envir)
  file.copy(ruta, tmp)
  ld <- suppressMessages(load_pulso(tmp))
  withr::defer(session_delete(ld$session_id), envir = envir)
  ld$session_id
}

.mig_recetario <- function(envir = parent.frame()) {
  .mig_abrir(file.path(catalogo_recetario_dir(), "recetario_catalogo.pulso"), envir)
}

.mig_sin_peso <- function(d) d[, setdiff(names(d), "peso"), drop = FALSE]

.mig_cifras <- function(sid, base) {
  data <- .mig_sin_peso(.load_rp_sources(sid)$data_sources[[base]])
  inds <- .indicadores_leer(session_get(sid))$bases[[base]]$indicadores
  stats::setNames(lapply(inds, function(i) list(
    anterior = i$cifra_anterior$valor, nueva = indicadores_resumen(i, data)$total$valor)),
    vapply(inds, `[[`, character(1), "id"))
}

test_that("recetario: cada bloque y el índice dan, sin peso, la cifra exacta del cálculo anterior", {
  sid <- .mig_recetario()
  r <- indicadores_migrar(sid)
  expect_true(r$migrado)
  expect_identical(r$avisos, character(0))
  cifras <- .mig_cifras(sid, "estudiantes")
  expect_identical(names(cifras), c("tec", "fin", "neg", "comp"))
  for (id in names(cifras)) expect_equal(cifras[[id]]$nueva, cifras[[id]]$anterior, tolerance = 1e-9, info = id)
  expect_equal(cifras$tec$nueva, 69.4444444, tolerance = 1e-6)
  # Las cifras anteriores son las columnas sub_ e idx_ que dejaba el cálculo de Dimensiones.
  rp <- session_get(sid)$rp_dim
  expect_equal(cifras$comp$anterior, mean(rp$idx_comp, na.rm = TRUE), tolerance = 1e-9)
})

test_that("recetario: estructura, alias, lectura, cobertura y columna de un solo dueño", {
  sid <- .mig_recetario()
  indicadores_migrar(sid)
  b <- .indicadores_leer(session_get(sid))$bases$estudiantes
  expect_identical(b$alias, list(sub_tec = "tec", sub_fin = "fin", sub_neg = "neg", idx_comp = "comp"))
  expect_identical(b$dimensiones, list(list(id = "dim_comp", nombre = "Índice de competencias", sintesis = "comp")))
  por_id <- stats::setNames(b$indicadores, vapply(b$indicadores, `[[`, character(1), "id"))
  expect_identical(vapply(por_id, `[[`, character(1), "dimension"), c(tec = "dim_comp", fin = "dim_comp", neg = "dim_comp", comp = "dim_comp"))
  expect_identical(por_id$comp$tipo, "compuesto")
  expect_identical(vapply(por_id$comp$componentes, `[[`, character(1), "indicador"), c("tec", "fin", "neg"))
  # La cobertura reproduce el promedio anterior (basta una respuesta) y lo anota.
  expect_equal(por_id$tec$cobertura, 1 / 3)
  expect_equal(por_id$comp$cobertura, 1 / 3)
  expect_identical(por_id$tec$migracion$cobertura, "una_respuesta")
  expect_identical(por_id$tec$migracion$cobertura_defecto, 0.5)
  expect_identical(por_id$tec$lectura, list(tipo = "semaforo", modo = "bandas", cortes = list(60, 80), sentido = "mayor_mejor"))
  # El bloque es un puntaje de las preguntas originales, con su orden y el 99 como sin respuesta.
  cv <- Filter(function(c) identical(c$indicador, "tec"), session_get(sid)$estudio$bases$estudiantes$variables_calculadas)[[1]]
  expect_identical(cv$regla, "puntaje")
  expect_identical(vapply(cv$preguntas, `[[`, character(1), "variable"), c("comp_1", "comp_2", "comp_3"))
  expect_identical(unlist(cv$preguntas[[1]]$opciones), c("1", "2", "3", "4"))
  expect_identical(unlist(cv$preguntas[[1]]$sin_respuesta), "99")
  expect_identical(cv$nombre, por_id$tec$columna)
  # Una columna, un dueño: ninguna otra calculada se llama igual.
  nombres <- vapply(session_get(sid)$estudio$bases$estudiantes$variables_calculadas, `[[`, character(1), "nombre")
  expect_false(anyDuplicated(nombres) > 0)
})

test_that("un bloque con los nombres sin prefijo se resuelve a sus preguntas: 69.44 y no 4.75", {
  sid <- .mig_recetario()
  s <- session_get(sid)
  s$analitica_config$dimensiones$subindices[[1]]$vars <- list("comp_1", "comp_2", "comp_3")
  .session_env[[sid]] <- s
  indicadores_migrar(sid)
  cifras <- .mig_cifras(sid, "estudiantes")
  expect_equal(cifras$tec$anterior, 4.753876, tolerance = 1e-6)
  expect_equal(cifras$tec$nueva, 69.4444444, tolerance = 1e-6)
})

test_that("con un peso de prueba la cifra cambia, se pondera y la anterior queda guardada", {
  sid <- .mig_recetario()
  indicadores_migrar(sid)
  data <- .load_rp_sources(sid)$data_sources$estudiantes
  # Peso calibrado por ciclo a 30, 25, 15, 12, 10 y 8 % (el de la medición del checklist, F0.3).
  meta <- c("1" = .30, "2" = .25, "3" = .15, "4" = .12, "5" = .10, "6" = .08)
  ciclo <- as.character(data$ciclo)
  prop <- table(ciclo) / length(ciclo)
  data$peso <- unname(meta[ciclo] / prop[ciclo])
  inds <- .indicadores_leer(session_get(sid))$bases$estudiantes$indicadores
  con <- vapply(inds, function(i) indicadores_resumen(i, data)$total$valor, numeric(1))
  sin <- vapply(inds, function(i) indicadores_resumen(i, .mig_sin_peso(data))$total$valor, numeric(1))
  expect_true(indicadores_resumen(inds[[1]], data)$ponderado)
  expect_true(any(abs(con - sin) > 1e-6))
  expect_equal(sin, vapply(inds, function(i) i$cifra_anterior$valor, numeric(1)), tolerance = 1e-9)
})

test_that("referencia de auditoría: sin config, la estructura de rp_dim migra con la cifra exacta", {
  sid <- .mig_abrir(testthat::test_path("..", "..", "inst", "audit_reference", "prosecnur_audit_reference.pulso"))
  r <- indicadores_migrar(sid)
  expect_true(r$migrado)
  cifras <- .mig_cifras(sid, "auditoria")
  expect_identical(names(cifras), c("experiencia", "propuesta", "auditoria"))
  for (id in names(cifras)) expect_equal(cifras[[id]]$nueva, cifras[[id]]$anterior, tolerance = 1e-9, info = id)
})

test_that("migrar dos veces no duplica; un proyecto ya con indicadores no se re-migra", {
  sid <- .mig_recetario()
  indicadores_migrar(sid)
  n_calc <- length(session_get(sid)$estudio$bases$estudiantes$variables_calculadas)
  doc <- .indicadores_leer(session_get(sid))
  expect_identical(doc$revision, 1L)
  r2 <- indicadores_migrar(sid)
  expect_false(r2$migrado)
  expect_identical(r2$motivo, "ya_migrado")
  expect_identical(.indicadores_leer(session_get(sid)), doc)
  expect_length(session_get(sid)$estudio$bases$estudiantes$variables_calculadas, n_calc)
})

test_that("una variable que no se puede resolver se avisa y el resto migra", {
  sid <- .mig_recetario()
  s <- session_get(sid)
  s$analitica_config$dimensiones$subindices[[2]]$vars <- list("r100_comp_4", "r100_comp_6", "edad_fantasma")
  .session_env[[sid]] <- s
  expect_message(r <- indicadores_migrar(sid), "edad_fantasma")
  expect_true(any(grepl("edad_fantasma", r$avisos)))
  expect_identical(length(.indicadores_leer(session_get(sid))$bases$estudiantes$indicadores), 4L)
})

test_that("las variables calculadas de Carga pasan a indicadores que reutilizan su columna", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio()
  on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  # La misma calculada de test-base-variables.R: alguna de q1 y q2 con "sí" = 1.
  base_variables_guardar_calculada(sid, "2026", list(nombre = "recurrio", etiqueta = "Recurrió a alguna instancia",
                                                     regla = "alguna", variables = list("q1", "q2"), codigos = list("1")))
  antes <- names(.load_rp_sources(sid)$data_sources[["2026"]])
  r <- indicadores_migrar(sid)
  expect_true(r$migrado)
  ind <- .indicadores_leer(session_get(sid))$bases[["2026"]]$indicadores[[1]]
  expect_identical(ind[c("id", "tipo", "columna")], list(id = "recurrio", tipo = "porcentaje", columna = "recurrio"))
  calcs <- session_get(sid)$estudio$bases[["2026"]]$variables_calculadas
  expect_length(calcs, 1L)
  expect_identical(calcs[[1]]$indicador, "recurrio")
  # Ninguna columna nueva: el indicador lee la misma.
  expect_setequal(names(.load_rp_sources(sid)$data_sources[["2026"]]), antes)
  # 16 "sí" y 8 "no" sobre 24 casos con valor (test-base-variables.R): con 24 casos se publican n y numerador.
  res <- indicadores_resumen(ind, .load_rp_sources(sid)$data_sources[["2026"]])
  expect_identical(res$total[c("estado", "n", "numerador")], list(estado = "insuf", n = 24L, numerador = 16L))
  expect_null(.indicadores_leer(session_get(sid))$bases[["2024"]])
})

test_that("un proyecto sin Dimensiones ni calculadas no escribe nada", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid); s$project_dirty <- FALSE; .session_env[[sid]] <- s
  r <- indicadores_migrar(sid)
  expect_false(r$migrado)
  expect_identical(r$motivo, "sin_definiciones")
  expect_identical(.indicadores_leer(session_get(sid))$revision, 0L)
  expect_false(isTRUE(session_get(sid)$project_dirty))
})

test_that("lo migrado viaja en el .pulso y reabrir da las mismas cifras", {
  sid <- .mig_recetario()
  indicadores_migrar(sid)
  antes <- .mig_cifras(sid, "estudiantes")
  ruta <- file.path(withr::local_tempdir(), "migrado.pulso")
  build_pulso(sid, ruta, project_name = "migrado")
  sid2 <- .mig_abrir(ruta)
  expect_identical(.indicadores_leer(session_get(sid2))$revision, 1L)
  expect_false(indicadores_migrar(sid2)$migrado)
  despues <- .mig_cifras(sid2, "estudiantes")
  for (id in names(antes)) expect_equal(despues[[id]]$nueva, antes[[id]]$nueva, tolerance = 1e-9, info = id)
})

test_that("si el guardado del documento falla, la migración no deja calculadas escritas", {
  sid <- .mig_recetario()
  antes <- session_get(sid)$estudio$bases$estudiantes$variables_calculadas
  # Otra escritura se adelantó: la revisión que la migración leyó ya no es la vigente.
  local_mocked_bindings(.indicadores_guardar = function(sid, documento, expected_revision) {
    stop_api(409, "E_INDICADORES_REVISION", "Los indicadores cambiaron desde que los abriste.")
  })
  e <- tryCatch(indicadores_migrar(sid), api_error = function(e) e)
  expect_identical(e$code, "E_INDICADORES_REVISION")
  expect_identical(session_get(sid)$estudio$bases$estudiantes$variables_calculadas, antes)
  expect_identical(.indicadores_leer(session_get(sid))$revision, 0L)
})

test_that("si escribir las calculadas falla, el documento ya guardado vuelve atrás", {
  sid <- .mig_recetario()
  antes <- session_get(sid)
  local_mocked_bindings(.base_variables_tras_mutar = function(sid, nombre) stop("fallo al reconstruir"))
  expect_error(indicadores_migrar(sid), "fallo al reconstruir")
  expect_identical(.indicadores_leer(session_get(sid))$revision, 0L)
  expect_identical(session_get(sid)$estudio$bases$estudiantes$variables_calculadas,
                   antes$estudio$bases$estudiantes$variables_calculadas)
})

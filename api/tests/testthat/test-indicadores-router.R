# Rutas de indicadores, en proceso (ADR 0153), etapa F1.5.
#
# Lo que fija este archivo (el contrato HTTP real vive en test-http-contract-indicadores.R):
#   1. GET por base explícita: 400 sin base, 404 con una base que no existe;
#      la primera lectura migra una vez y lo dice.
#   2. PUT por el escritor único: crea un indicador con su valor por caso (la
#      calculada queda con un solo dueño), 409 con revisión vieja, 422 con un
#      campo mal formado, no toca la base hermana.
#   3. Quitar un indicador se lleva su calculada, salvo que otra la use (409).
#   4. POST /resumen y GET /usos.

source("setup-load-all.R")

.ir_call <- function(verbo, ruta, sid, body = NULL, ...) .bv_call(mount_indicadores, verbo, ruta, sid, body = body, ...)
.ir_code <- function(r) r$error$code %||% r$code

.ir_puntaje <- function(id = "atencion") {
  list(id = id, nombre = "Atención recibida", tipo = "puntaje",
       caso = list(regla = "puntaje", opciones = list("1", "2"),
                   preguntas = list(list(variable = "q1", sin_respuesta = list("99")),
                                    list(variable = "q2", sin_respuesta = list("99")))))
}

test_that("la ruta está montada en la app, fuera del modo público", {
  expect_true(grepl("mount_indicadores(pr)", paste(deparse(body(build_plumber_app)), collapse = " "), fixed = TRUE))
})

test_that("GET pide la base: 400 sin ella, 404 si no existe, y la vacía en revisión 0", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  expect_identical(.ir_code(.ir_call("GET", "/api/indicadores", sid)), "E_BASE_REQUIRED")
  expect_identical(.ir_code(.ir_call("GET", "/api/indicadores", sid, base = "1999")), "E_BASE_NOT_FOUND")
  r <- .ir_call("GET", "/api/indicadores", sid, base = "2026")
  expect_true(isTRUE(r$ok))
  expect_identical(r$revision, 0L)
  expect_identical(r$documento$indicadores, list())
  expect_null(r$migracion)
})

test_that("la primera lectura migra las calculadas de Carga una sola vez y lo dice", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  base_variables_guardar_calculada(sid, "2026", list(nombre = "recurrio", etiqueta = "Recurrió", regla = "alguna",
                                                      variables = list("q1", "q2"), codigos = list("1")))
  r <- .ir_call("GET", "/api/indicadores", sid, base = "2026")
  expect_true(isTRUE(r$migracion$migrado))
  expect_identical(r$revision, 1L)
  ind <- r$documento$indicadores[[1]]
  expect_identical(ind$columna, "recurrio")
  expect_identical(ind$caso$indicador, "recurrio")
  r2 <- .ir_call("GET", "/api/indicadores", sid, base = "2026")
  expect_null(r2$migracion)
  expect_identical(r2$revision, 1L)
})

test_that("PUT crea un indicador con su calculada, sube la revisión y no toca la base hermana", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  r <- .ir_call("PUT", "/api/indicadores", sid,
                body = list(base = "2026", documento = list(indicadores = list(.ir_puntaje())), expected_revision = 0L))
  expect_true(isTRUE(r$ok))
  expect_identical(r$revision, 1L)
  ind <- r$documento$indicadores[[1]]
  expect_identical(ind$columna, "ind_atencion")
  calcs <- session_get(sid)$estudio$bases[["2026"]]$variables_calculadas
  expect_identical(vapply(calcs, `[[`, character(1), "nombre"), "ind_atencion")
  expect_identical(calcs[[1]]$indicador, "atencion")
  expect_length(session_get(sid)$estudio$bases[["2024"]]$variables_calculadas %||% list(), 0L)
  # La columna se materializa en la lectura de Analítica.
  expect_true("ind_atencion" %in% names(.load_rp_sources(sid)$data_sources[["2026"]]))
  # Revisión vieja: 409 y nada cambia.
  viejo <- .ir_call("PUT", "/api/indicadores", sid,
                    body = list(base = "2026", documento = list(indicadores = list()), expected_revision = 0L))
  expect_identical(.ir_code(viejo), "E_INDICADORES_REVISION")
  expect_length(session_get(sid)$estudio$bases[["2026"]]$variables_calculadas, 1L)
  # Un campo mal formado: 422 y nada cambia.
  malo <- .ir_puntaje(); malo$decimales <- 9
  r422 <- .ir_call("PUT", "/api/indicadores", sid,
                   body = list(base = "2026", documento = list(indicadores = list(malo)), expected_revision = 1L))
  expect_identical(.ir_code(r422), "E_INDICADORES_INVALIDO")
  expect_identical(.indicadores_leer(session_get(sid))$revision, 1L)
  # Un campo ajeno al pedido: 400.
  expect_identical(.ir_code(.ir_call("PUT", "/api/indicadores", sid, body = list(base = "2026", otro = 1))), "E_BAD_REQUEST")
})

test_that("quitar un indicador se lleva su calculada, salvo que otra calculada use su columna", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  nivel <- list(id = "atencion_nivel", nombre = "Nivel de atención", tipo = "clasificacion",
                caso = list(regla = "nivel", fuente = "ind_atencion",
                            tramos = list(list(codigo = "1", desde = 0, hasta = 50), list(codigo = "2", desde = 50, hasta = 100))))
  r <- .ir_call("PUT", "/api/indicadores", sid,
                body = list(base = "2026", documento = list(indicadores = list(.ir_puntaje(), nivel)), expected_revision = 0L))
  expect_identical(r$revision, 1L)
  en_uso <- .ir_call("PUT", "/api/indicadores", sid,
                     body = list(base = "2026", documento = list(indicadores = list(nivel)), expected_revision = 1L))
  expect_identical(.ir_code(en_uso), "E_INDICADORES_EN_USO")
  expect_length(session_get(sid)$estudio$bases[["2026"]]$variables_calculadas, 2L)
  sin_nivel <- .ir_call("PUT", "/api/indicadores", sid,
                        body = list(base = "2026", documento = list(indicadores = list(.ir_puntaje())), expected_revision = 1L))
  expect_identical(sin_nivel$revision, 2L)
  expect_identical(vapply(session_get(sid)$estudio$bases[["2026"]]$variables_calculadas, `[[`, character(1), "nombre"),
                   "ind_atencion")
})

test_that("POST /resumen da la cifra con su estado; GET /usos dice quién lo cita", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  # `facultad` es una columna propia de la base: se declara para que Analítica la lea.
  base_variables_declarar(sid, "2026", list(list(name = "facultad", label = "Facultad", tipo = "text")))
  edad <- list(id = "edad", nombre = "Edad", tipo = "promedio", columna = "q3")
  idx <- list(id = "indice", nombre = "Índice", tipo = "compuesto", componentes = list(list(indicador = "atencion")),
              caso = list(regla = "indice", componentes = list("ind_atencion")))
  .ir_call("PUT", "/api/indicadores", sid,
           body = list(base = "2026", documento = list(indicadores = list(.ir_puntaje(), edad, idx),
                                                       dimensiones = list(list(id = "d1", nombre = "Servicio", sintesis = "indice"))),
                       expected_revision = 0L))
  # q3 = 18 + (fila %% 10) en 40 filas: promedio 22.5 con 40 casos.
  r <- .ir_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "ind:edad"))
  expect_identical(r$total$estado, "ok")
  expect_equal(r$total$valor, 22.5)
  # Puntaje de q1 y q2 (1 = 0, 2 = 100): 24 casos con valor, se publica n y no la cifra.
  p <- .ir_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "atencion"))
  expect_identical(p$total$estado, "insuf")
  expect_identical(p$total$n, 24L)
  expect_null(p$total$valor)
  # Grupo y cruce.
  g <- .ir_call("POST", "/api/indicadores/resumen", sid,
                body = list(base = "2026", indicador = "edad", grupo = list(variable = "facultad", codigos = list("Letras"))))
  expect_identical(g$total$n, 13L)
  cr <- .ir_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "edad", cruce = "facultad"))
  expect_length(cr$grupos, 3L)
  expect_identical(.ir_code(.ir_call("POST", "/api/indicadores/resumen", sid,
                                     body = list(base = "2026", indicador = "nada"))), "E_INDICADORES_NO_ENCONTRADO")
  u <- .ir_call("GET", "/api/indicadores/usos", sid, base = "2026", id = "atencion")
  expect_identical(u$indicadores, list("indice"))
  expect_identical(.ir_call("GET", "/api/indicadores/usos", sid, base = "2026", id = "indice")$dimensiones, list("d1"))
  expect_false(u$tablero$admite)
  expect_true(u$graficos$admite)   # F3: la cifra destacada cita indicadores
})

test_that("un valor por caso no puede ocupar una columna que ya trae la base", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  pisa <- .ir_puntaje(); pisa$columna <- "q3"
  r <- .ir_call("PUT", "/api/indicadores", sid,
                body = list(base = "2026", documento = list(indicadores = list(pisa)), expected_revision = 0L))
  expect_identical(.ir_code(r), "E_INDICADORES_INVALIDO")
  expect_match(r$error$message %||% r$message, "ya existe en la base")
})

test_that("el resumen usa la ponderación que la base declara en Analítica", {
  skip_if_not_installed("haven")
  sid <- .bv_estudio(); on.exit(session_delete(sid), add = TRUE)
  estudio_active_base_set(sid, "2026")
  .ir_call("PUT", "/api/indicadores", sid, body = list(base = "2026", expected_revision = 0L,
           documento = list(indicadores = list(list(id = "edad", nombre = "Edad", tipo = "promedio", columna = "q3")))))
  # Peso de prueba: la propia edad como columna de peso.
  s <- session_get(sid)
  cfg <- .analitica_cfg_para_base(sid, "2026", s) %||% .analitica_default_config()
  cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "q3")
  s$analitica_config_por_base[["2026"]] <- cfg
  .session_env[[sid]] <- s
  r <- .ir_call("POST", "/api/indicadores/resumen", sid, body = list(base = "2026", indicador = "edad"))
  q3 <- 18 + (seq_len(40) %% 10)
  expect_true(isTRUE(r$ponderado))
  expect_equal(r$total$valor, sum(q3 * q3) / sum(q3))
})

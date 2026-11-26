# Base preparada del tablero entre pedidos (dashboard_tablero_memo_base.R, ADR 0151 §5).
#
# Lo que fija este archivo:
#   - dos pedidos seguidos preparan la base una sola vez;
#   - la base se vuelve a preparar si cambian los datos o la configuración de Analítica;
#   - lo memorizado da las mismas cifras que una preparación nueva;
#   - nada de esto entra al estado de la sesión ni marca el proyecto;
#   - el resumen de la fuente (GET /fuente) se arma una vez por base y por lo que
#     el documento le aporta, y una fuente con la data cambiada no recibe el guardado;
#   - la preparación de Cruces de un segmento se hace una vez y se rehace si cambia
#     la configuración de Cruces.

source("setup-load-all.R")

.tm_ruta <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) ruta <- testthat::test_path("..", "..", "inst", ...)
  ruta
}

.tm_abrir <- function(slug = "acnur_acg", envir = parent.frame()) {
  pulso <- .tm_ruta("reference_projects", slug, paste0(slug, ".pulso"))
  testthat::skip_if_not(file.exists(pulso), paste("sin el proyecto", slug))
  copia <- withr::local_tempdir(.local_envir = envir)
  file.copy(pulso, file.path(copia, "ref.pulso"))
  ld <- suppressMessages(load_pulso(file.path(copia, "ref.pulso")))
  withr::defer({ .tablero_cache_invalidar(ld$session_id); session_delete(ld$session_id) }, envir = envir)
  ld$session_id
}

# Cuenta las llamadas a una función del paquete sin cambiar lo que devuelve.
.tm_contador <- function(nombre, envir = parent.frame()) {
  cuenta <- new.env()
  cuenta$n <- 0L
  original <- get(nombre, envir = environment(.tablero_fuente))
  espia <- function(...) {
    cuenta$n <- cuenta$n + 1L
    original(...)
  }
  do.call(testthat::local_mocked_bindings, c(stats::setNames(list(espia), nombre), list(.env = envir)))
  cuenta
}

.tm_consulta <- list(x = list(medida = "frecuencia", variables = list("M3_edu")))

test_that("dos pedidos seguidos preparan la base una sola vez", {
  sid <- .tm_abrir()
  revisiones <- .tm_contador(".analitica_apply_data_review")
  cargas <- .tm_contador(".load_rp_sources")
  a <- .tablero_resolver_consultas(sid, .tm_consulta)
  expect_identical(revisiones$n, 1L)
  cargas_primer_pedido <- cargas$n
  b <- .tablero_resolver_consultas(sid, .tm_consulta)
  expect_identical(revisiones$n, 1L)
  expect_identical(cargas$n, cargas_primer_pedido)
  expect_identical(b, a)
})

test_that("la base memorizada da las mismas cifras que una preparación nueva", {
  sid <- .tm_abrir()
  consultas <- list(
    edu = list(medida = "frecuencia", variables = list("M3_edu")),
    cruce = list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"),
    casos = list(medida = "conteo", variables = list()))
  nueva <- .tablero_resolver_consultas(sid, consultas)
  memorizada <- .tablero_resolver_consultas(sid, consultas)
  .tablero_cache_invalidar(sid)
  otra_vez <- .tablero_resolver_consultas(sid, consultas)
  expect_identical(memorizada, nueva)
  expect_identical(otra_vez, nueva)
})

test_that("cambiar la configuración de Analítica vuelve a preparar la base", {
  sid <- .tm_abrir()
  revisiones <- .tm_contador(".analitica_apply_data_review")
  a <- .tablero_resolver_consultas(sid, .tm_consulta)
  expect_false(a$x$ponderado)
  cfg <- .analitica_config_get(sid)
  cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = "E1_age")
  .analitica_config_set(sid, cfg)
  b <- .tablero_resolver_consultas(sid, .tm_consulta)
  expect_identical(revisiones$n, 2L)
  expect_true(b$x$ponderado)
  .tablero_resolver_consultas(sid, .tm_consulta)
  expect_identical(revisiones$n, 2L)
})

test_that("cambiar los datos de la base vuelve a prepararla y cambia la cifra", {
  sid <- .tm_abrir()
  revisiones <- .tm_contador(".analitica_apply_data_review")
  a <- .tablero_resolver_consultas(sid, .tm_consulta)
  # Desde aquí Analítica da por buena la base que tiene preparada, así que el cambio de abajo llega al cálculo.
  testthat::local_mocked_bindings(.analitica_sources_usable = function(...) TRUE)
  # La base que Analítica tiene preparada pierde diez casos (lo que deja una limpieza aplicada).
  s <- session_get(sid)
  base <- names(s$analitica_rp_data_sources)[[1]]
  s$analitica_rp_data_sources[[base]] <- s$analitica_rp_data_sources[[base]][-(1:10), , drop = FALSE]
  .session_env[[sid]] <- s
  b <- .tablero_resolver_consultas(sid, .tm_consulta)
  expect_identical(revisiones$n, 2L)
  expect_identical(b$x$base, a$x$base - 10L)
})

test_that("descartar la base preparada de Analítica vuelve a preparar la del tablero", {
  sid <- .tm_abrir()
  revisiones <- .tm_contador(".analitica_apply_data_review")
  .tablero_resolver_consultas(sid, .tm_consulta)
  s <- session_get(sid)
  .session_env[[sid]] <- .invalidate_processing_state(s, conservar_validacion = TRUE)
  .tablero_resolver_consultas(sid, .tm_consulta)
  expect_identical(revisiones$n, 2L)
})

test_that("la base memorizada no entra al estado de la sesión ni marca el proyecto", {
  sid <- .tm_abrir()
  .tablero_resolver_consultas(sid, .tm_consulta)   # deja preparada la base de Analítica
  s <- session_get(sid)
  s$project_dirty <- FALSE
  .session_env[[sid]] <- s
  antes <- names(session_get(sid))
  .tablero_cache_invalidar(sid)
  .tablero_resolver_consultas(sid, .tm_consulta)
  .tablero_fuente_respuesta(sid)
  expect_identical(sort(names(session_get(sid))), sort(antes))
  expect_false(isTRUE(session_get(sid)$project_dirty))
  expect_true(exists(sid, envir = .tablero_memo_estado, inherits = FALSE))
  # Al cerrar la sesión, lo memorizado se descarta en el pedido siguiente de cualquier otra.
  otra <- .tm_abrir()
  session_delete(sid)
  .tablero_resolver_consultas(otra, .tm_consulta)
  expect_false(exists(sid, envir = .tablero_memo_estado, inherits = FALSE))
})

test_that("el resumen de la fuente se arma una vez y se rehace si cambia lo que el documento le aporta", {
  sid <- .tm_abrir()
  marcas <- .tm_contador(".tablero_opciones_no_sustantivas")
  a <- .tablero_fuente_respuesta(sid)
  primera <- marcas$n
  expect_gt(primera, 0L)
  b <- .tablero_fuente_respuesta(sid)
  expect_identical(marcas$n, primera)
  expect_identical(b, a)
  # Con filtro es otro resumen: los casos de cada categoría son los del filtro.
  f <- .tablero_fuente_respuesta(sid, filtro = list(list(variable = "E2_sex", codigo = "1")))
  expect_gt(marcas$n, primera)
  expect_false(identical(f$variables, a$variables))
  # Confirmar una escala en el documento cambia `escala_confirmada`: se rehace.
  lista <- Filter(function(v) !is.na(v$lista) && identical(v$tipo, "unica"), a$variables)[[1]]$lista
  doc <- .tablero_leer(session_get(sid))
  doc$escalas <- list(confirmadas = list(lista), descartadas = list())
  .tablero_guardar(sid, doc, doc$revision)
  antes <- marcas$n
  c2 <- .tablero_fuente_respuesta(sid)
  expect_gt(marcas$n, antes)
  de_lista <- Filter(function(v) identical(v$lista, lista), c2$variables)
  expect_true(all(vapply(de_lista, function(v) isTRUE(v$escala_confirmada), logical(1))))
})

test_that("una fuente con la data cambiada no recibe el resumen guardado de la base", {
  sid <- .tm_abrir()
  fuente <- .tablero_fuente(sid)
  entero <- .tablero_fuente_resumen(fuente)
  expect_identical(.tablero_fuente_resumen(.tablero_fuente(sid)), entero)
  recortada <- fuente
  recortada$data <- fuente$data[seq_len(100L), , drop = FALSE]
  expect_identical(.tablero_fuente_resumen(recortada)$casos$cuentan, 100L)
  expect_identical(.tablero_fuente_resumen(.tablero_fuente(sid))$casos$cuentan, entero$casos$cuentan)
  # Lo mismo con el instrumento o las listas de respuestas cambiados.
  sin_lista <- fuente
  sin_lista$orders_list <- list()
  expect_true(all(vapply(.tablero_fuente_resumen(sin_lista)$variables, function(v) !length(v$opciones), logical(1))))
  sin_preguntas <- fuente
  sin_preguntas$survey <- fuente$survey[0, , drop = FALSE]
  expect_length(.tablero_fuente_resumen(sin_preguntas)$variables, 0L)
  expect_identical(.tablero_fuente_resumen(.tablero_fuente(sid)), entero)
  # Una fuente armada a mano (sin `preparada`) tampoco pasa por lo guardado.
  suelta <- fuente
  suelta$preparada <- NULL
  suelta$data <- fuente$data[seq_len(50L), , drop = FALSE]
  expect_identical(.tablero_fuente_resumen(suelta)$casos$cuentan, 50L)
})

test_that("la preparación de Cruces de un segmento se hace una vez entre pedidos y se rehace si cambia Cruces", {
  sid <- .tm_abrir()
  cruces <- .tm_contador(".analitica_cruces_preparar")
  q <- list(x = list(medida = "cruce", variables = list("M3_edu"), cruce = "E2_sex"))
  a <- .tablero_resolver_consultas(sid, q)
  primera <- cruces$n
  expect_gt(primera, 0L)
  b <- .tablero_resolver_consultas(sid, q)
  expect_identical(cruces$n, primera)
  expect_identical(b, a)
  # Otro segmento es otra preparación.
  .tablero_resolver_consultas(sid, list(x = list(medida = "cruce", variables = list("M3_edu"), cruce = "M5_district")))
  expect_gt(cruces$n, primera)
  # Excluir una categoría del segmento en Cruces quita casos de toda la base: se prepara de nuevo.
  antes <- cruces$n
  cfg <- .analitica_config_get(sid)
  cfg$cruces$cruces_vars <- list(list(name = "E2_sex", excluidas = list("1")))
  .analitica_config_set(sid, cfg)
  c2 <- .tablero_resolver_consultas(sid, q)
  expect_gt(cruces$n, antes)
  expect_lt(c2$x$base, a$x$base)
  # Y es lo mismo que calcula el motor sin nada guardado.
  .tablero_cache_invalidar(sid)
  expect_identical(.tablero_resolver_consultas(sid, q), c2)
})

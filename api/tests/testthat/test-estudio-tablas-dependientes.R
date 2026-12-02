source("setup-load-all.R")

# ADR 0157: un repeat es una tabla dependiente de su encuesta, no una base.

.etd_bases_fixture <- function() {
  list(
    default = list(nombre = "default", xlsform_file_id = "x1", data_file_id = "d1", n_filas = 617L),
    rep_servicios = list(
      nombre = "rep_servicios", xlsform_file_id = "x2", data_file_id = "d2", n_filas = 868L,
      source_kind = "xlsx_repeat", parent_base = "default", repeat_group = "rep_servicios",
      link_key = "_parent_index", parent_index_key = "_index"
    )
  )
}

.etd_sesion <- function(bases, mode = "multibase") {
  sid <- session_create()
  s <- session_get(sid)
  s$estudio <- list(nombre = NULL, bases = bases, processing_mode = mode, active_base = names(bases)[1])
  .session_env[[sid]] <- s
  sid
}

test_that("la pertenencia es estructural y no depende del proveedor ni de la clave", {
  bases <- .etd_bases_fixture()
  expect_false(estudio_es_tabla_dependiente(bases$default))
  expect_true(estudio_es_tabla_dependiente(bases$rep_servicios))

  # Kobo, archivo u otra fuente: lo que cuenta es parent_base + repeat_group.
  otra <- bases$rep_servicios
  otra$source_kind <- NULL
  expect_true(estudio_es_tabla_dependiente(otra))

  # Una hermana independiente con source_kind de plataforma no es tabla.
  hermana <- list(nombre = "docentes", source_kind = "kobo", n_filas = 40L)
  expect_false(estudio_es_tabla_dependiente(hermana))

  # Sin grupo declarado no hay tabla, aunque haya parent_base.
  expect_false(estudio_es_tabla_dependiente(list(parent_base = "default", repeat_group = "")))
  expect_false(estudio_es_tabla_dependiente(list(parent_base = NA_character_, repeat_group = "rep")))
})

test_that("una encuesta con repeat cuenta una base principal y una tabla", {
  bases <- .etd_bases_fixture()
  expect_identical(names(estudio_bases_principales(bases)), "default")
  expect_identical(names(estudio_tablas_dependientes(bases)), "rep_servicios")
  expect_identical(names(estudio_tablas_dependientes(bases, madre = "default")), "rep_servicios")
  expect_length(estudio_tablas_dependientes(bases, madre = "otra"), 0L)
  expect_identical(estudio_encuesta_de(bases, "rep_servicios"), "default")
  expect_identical(estudio_encuesta_de(bases, "default"), "default")
  expect_null(estudio_encuesta_de(bases, "no_existe"))
})

test_that("dos públicos con un repeat cada uno siguen siendo dos bases", {
  bases <- .etd_bases_fixture()
  bases$docentes <- list(nombre = "docentes", n_filas = 40L)
  bases$rep_cursos <- list(nombre = "rep_cursos", parent_base = "docentes", repeat_group = "rep_cursos", n_filas = 90L)
  expect_identical(names(estudio_bases_principales(bases)), c("default", "docentes"))
  expect_identical(names(estudio_tablas_dependientes(bases, madre = "docentes")), "rep_cursos")
})

test_that("/api/estudio separa el conteo de entradas guardadas del conteo de encuestas", {
  sid <- .etd_sesion(.etd_bases_fixture())
  on.exit(session_delete(sid), add = TRUE)
  p <- .estudio_payload(sid)

  # n_bases sigue contando entradas guardadas: decide configuración por base,
  # nombres de entregables y límites (ADR 0157, punto 4).
  expect_identical(p$n_bases, 2L)
  expect_identical(p$n_bases_principales, 1L)
  expect_length(p$tablas_dependientes, 1L)
  expect_identical(p$tablas_dependientes[[1]]$clave, "rep_servicios")
  expect_identical(p$tablas_dependientes[[1]]$encuesta, "default")
  expect_identical(p$tablas_dependientes[[1]]$n_filas, 868L)
  expect_identical(p$bases$default$rol, "principal")
  expect_identical(p$bases$rep_servicios$rol, "tabla_dependiente")
})

test_that("un estudio sin repeats no cambia: todas sus bases son principales", {
  bases <- list(
    estudiantes = list(nombre = "estudiantes", n_filas = 300L),
    docentes = list(nombre = "docentes", n_filas = 40L)
  )
  sid <- .etd_sesion(bases)
  on.exit(session_delete(sid), add = TRUE)
  p <- .estudio_payload(sid)
  expect_identical(p$n_bases, 2L)
  expect_identical(p$n_bases_principales, 2L)
  expect_length(p$tablas_dependientes, 0L)
})

test_that("una base llamada estudio no se confunde con una sesión", {
  # `$` completa nombres parciales: con una base `estudio_2026` la lista de
  # bases parecía una sesión y `n_bases_principales` salía 0.
  for (nombre in c("estudio", "estudio_2026")) {
    bases <- list(list(nombre = nombre, n_filas = 10L), list(nombre = "docentes", n_filas = 40L))
    names(bases) <- c(nombre, "docentes")
    expect_identical(names(estudio_bases_principales(bases)), c(nombre, "docentes"))
    sid <- .etd_sesion(bases)
    p <- .estudio_payload(sid)
    session_delete(sid)
    expect_identical(p$n_bases_principales, 2L)
  }
})

test_that("la ficha cuenta encuestas y encuestados, no la tabla del grupo que se repite", {
  bases <- .etd_bases_fixture()
  s <- list(
    estudio = list(bases = bases),
    rp_data_sources = list(default = data.frame(a = 1:617, b = 1), rep_servicios = data.frame(c = 1:868))
  )
  expect_identical(.diseno_bases_count(s), 1L)
  expect_identical(.diseno_data_rows(s), 617L)
  expect_identical(.diseno_data_cols(s), 2L)
  # Sin tablas, como siempre: se suman las bases.
  s2 <- list(
    estudio = list(bases = bases["default"]),
    rp_data_sources = list(a = data.frame(x = 1:3), b = data.frame(y = 1:2))
  )
  expect_identical(.diseno_data_rows(s2), 5L)
})

test_that("el avance de Analítica en el Home se cuenta por encuesta", {
  s <- list(
    estudio = list(bases = .etd_bases_fixture()),
    analitica_status_por_base = list(default = list(analitica_prep_ok = TRUE), rep_servicios = list(analitica_prep_ok = TRUE))
  )
  f <- .overview_procesamiento_facts(s, list(processing_mode = "multibase", bases_count = 1L))
  expect_identical(f$bases_con_analitica, 1L)
})

test_that("un tablero de una encuesta con su tabla no exige fijar base (D8)", {
  info <- list(nombres = c("default", "rep_servicios"), madre = c(default = NA_character_, rep_servicios = "default"))
  expect_false(.tablero_base_sin_fijar(list(bases = list()), info))
  info2 <- list(nombres = c("est", "doc"), madre = c(est = NA_character_, doc = NA_character_))
  expect_true(.tablero_base_sin_fijar(list(bases = list()), info2))
})

test_that("la ficha técnica no toma la tabla como una segunda medición", {
  sid <- .etd_sesion(.etd_bases_fixture())
  on.exit(session_delete(sid), add = TRUE)
  h <- .analitica_ficha_panel_hint(sid, list())
  expect_false(h$available)
  expect_false(grepl("mediciones", h$detail))
})

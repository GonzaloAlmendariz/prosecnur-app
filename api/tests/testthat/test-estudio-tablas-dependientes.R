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

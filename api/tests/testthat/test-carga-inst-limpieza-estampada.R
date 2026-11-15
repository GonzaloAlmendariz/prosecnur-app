# X12: todo sitio que escribe `s$inst_limpieza` lo estampa con la versión del
# caché de estructura (`.carga_inst_estampar_version`, carga_estructura_base.R).
# Sin el sello, `.carga_inst_limpieza_vigente()` devuelve NULL y la primera
# lectura de Carga o Validación relee el XLSForm aunque el instrumento esté recién
# leído. Los tres sitios: semilla común de los proyectos de auditoría, semilla
# del proyecto de referencia y carga de un demo (`POST /api/system/demo`).

.cile_vigente <- function(sid) {
  vig <- .carga_inst_limpieza_vigente(session_get(sid))
  !is.null(vig) && identical(vig$meta$carga_estructura_version, .CARGA_ESTRUCTURA_VERSION)
}

test_that("sin estampar, el instrumento de limpieza no se sirve como vigente (control del rojo)", {
  paths <- audit_reference_write_inputs(withr::local_tempdir())
  inst <- leer_xlsform_limpieza(paths$xlsform, verbose = FALSE)
  expect_null(.carga_inst_limpieza_vigente(list(inst_limpieza = inst)))
  expect_false(is.null(.carga_inst_limpieza_vigente(list(inst_limpieza = .carga_inst_estampar_version(inst)))))
})

test_that("la semilla del proyecto de referencia deja inst_limpieza vigente", {
  paths <- audit_reference_write_inputs(withr::local_tempdir())
  sid <- .audit_reference_seed_session(paths)
  on.exit(session_delete(sid), add = TRUE)
  expect_true(.cile_vigente(sid))
})

test_that("la semilla común de los proyectos de auditoría deja inst_limpieza vigente", {
  paths <- audit_reference_write_inputs(withr::local_tempdir())
  sid <- .audit_project_seed_common(
    list(title = "Proyecto de prueba", family = "prueba"),
    list(xlsform = paths$xlsform, data = list(Principal = paths$data))
  )
  on.exit(session_delete(sid), add = TRUE)
  expect_true(.cile_vigente(sid))
})

test_that("POST /api/system/demo deja inst_limpieza vigente", {
  testthat::skip_if_not_installed("plumber")
  meta <- .demo_meta("giz")
  if (is.null(meta) || !isTRUE(meta$available)) skip("El demo giz no está en disco.")
  pr <- mount_sistema(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  body <- '{"name":"giz"}'
  raw_body <- charToRaw(body)
  req <- as.environment(list(
    REQUEST_METHOD = "POST", PATH_INFO = "/api/system/demo", QUERY_STRING = "",
    CONTENT_TYPE = "application/json",
    rook.input = list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  ))
  r <- pr$call(req)
  expect_identical(as.integer(r$status), 200L, info = substr(as.character(r$body), 1, 400))
  sid <- jsonlite::fromJSON(as.character(r$body))$session_id
  on.exit(session_delete(sid), add = TRUE)
  expect_true(.cile_vigente(sid))
})

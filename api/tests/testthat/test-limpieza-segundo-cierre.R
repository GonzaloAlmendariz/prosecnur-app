# Cerrar la limpieza por segunda vez parte de la base recibida (limpieza_base_recibida.R): con casos identificados por
# número de fila, el segundo cierre excluía a otras personas y lo excluido por error no volvía.

.sc_vigente <- function(sid) {
  f <- .resolve_base_files(sid, "Personas")
  as.data.frame(readxl::read_excel(f$data$path, col_types = "text"))
}
.sc_cerrar <- function(sid) limpieza_finalize(sid, "Personas", validacion_scope_get(sid, "Personas"))

# Excluye C01, C04 y C08 (la regla de edad) y cierra la base.
.sc_cerrada <- function(dir) {
  ctx <- .fo_segundo_sesion(dir)
  scope <- validacion_scope_get(ctx$sid, "Personas")
  d <- .limpieza_upsert_decision(list(), list(source_id = "RC_001", action_type = "exclude_cases",
                                              status = "ready", rationale = "x"), scope = scope)$decisions
  validacion_scope_set(ctx$sid, "Personas", "limpieza_draft", d)
  .sc_cerrar(ctx$sid)
  ctx$decisiones <- d
  ctx
}
.fo_segundo_sesion <- function(dir) {
  d <- .m1_datos(); d$respondent_id <- NULL
  sid <- .m1_sesion(dir, datos_personas = d)
  validacion_scope_set(sid, "Personas", "reglas_custom", list(.m1_regla_edad()))
  .m2_auditar(sid, "Personas")
  list(sid = sid, datos = d)
}

test_that("un segundo cierre deja fuera a las mismas personas que el primero", {
  ctx <- .sc_cerrada(withr::local_tempdir()); withr::defer(session_delete(ctx$sid))
  esperados <- setdiff(ctx$datos$caso, c("C01", "C04", "C08"))
  expect_identical(.sc_vigente(ctx$sid)$caso, esperados)
  fid <- .resolve_base_files(ctx$sid, "Personas")$data$file_id
  .sc_cerrar(ctx$sid)
  expect_identical(.sc_vigente(ctx$sid)$caso, esperados)
  # Sin cambios, la base vigente no se reemplaza: lo que se apoya en ella sigue siendo válido.
  expect_identical(.resolve_base_files(ctx$sid, "Personas")$data$file_id, fid)
})

test_that("un caso excluido por error vuelve al cambiar la decisión y cerrar de nuevo", {
  ctx <- .sc_cerrada(withr::local_tempdir()); withr::defer(session_delete(ctx$sid))
  d <- ctx$decisiones
  d[[1]]$action_type <- "ignore_rule"
  validacion_scope_set(ctx$sid, "Personas", "limpieza_draft", d)
  .sc_cerrar(ctx$sid)
  expect_identical(.sc_vigente(ctx$sid)$caso, ctx$datos$caso)
  expect_identical(session_get(ctx$sid)$estudio$bases$Personas$limpieza$n_casos_antes, length(ctx$datos$caso))
})

test_that("auditar la base limpia conserva el número de fila del archivo recibido", {
  ctx <- .sc_cerrada(withr::local_tempdir()); withr::defer(session_delete(ctx$sid))
  filas <- .limpieza_filas_recibidas(ctx$sid, "Personas")
  expect_identical(filas, setdiff(seq_along(ctx$datos$caso), c(1L, 4L, 8L)))
  f <- .resolve_base_files(ctx$sid, "Personas")
  leida <- .validacion_auditoria_leer_datos(f$data$path, f$data_ext, leer_xlsform_limpieza(f$xlsform$path, verbose = FALSE))
  p <- .limpieza_renumerar_lectura(leida, filas)$principal
  expect_identical(ctx$datos$caso[.limpieza_filas_origen(p)], as.character(p$caso))
  ids <- .limpieza_make_case_ids(p)
  expect_identical(as.integer(sub(".*::", "", ids)), filas)
})

test_that("sin el archivo recibido no se cierra y la base vigente no cambia", {
  ctx <- .sc_cerrada(withr::local_tempdir()); withr::defer(session_delete(ctx$sid))
  s <- session_get(ctx$sid)
  antes <- s$estudio$bases$Personas$data_file_id
  s$files[[s$estudio$bases$Personas$limpieza$source_data_file_id]] <- NULL
  .session_env[[ctx$sid]] <- s
  err <- tryCatch(.sc_cerrar(ctx$sid), api_error = function(e) e)
  expect_identical(err$code, "E_LIMPIEZA_SIN_RECIBIDA")
  expect_identical(session_get(ctx$sid)$estudio$bases$Personas$data_file_id, antes)
})

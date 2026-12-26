# Cambiar archivos o definir el universo conserva reglas propias y decisiones de limpieza (carga_conservar_trabajo.R).
# Base única con respuestas identificadas por número de fila (casos C01 a C10; la edad marca C01, C04 y C08).

.cct_xlsx <- function(df) { p <- tempfile(fileext = ".xlsx"); openxlsx::write.xlsx(list(datos = df), p); p }
.cct_subir <- function(sid, tipo, path, nombre) {
  save_upload(sid, tipo, nombre, readBin(path, "raw", n = file.info(path)$size))
}
.cct_datos <- function() { d <- .m1_datos(); d$respondent_id <- NULL; d$tipo <- c("real", "prueba")[c(1, 2, 1, 1, 1, 1, 1, 1, 2, 1)]; d }

.cct_base_unica <- function(dir, datos = .cct_datos()) {
  sid <- session_create()
  xls <- .cct_subir(sid, "xlsform", .m1_archivos(dir)[[1]], "formulario.xlsx")
  .carga_procesar_instrumento(sid, xls)
  .carga_procesar_data(sid, .cct_subir(sid, "data", .cct_xlsx(datos), "respuestas.xlsx"))
  validacion_scope_set(sid, "default", "reglas_custom", list(.m1_regla_edad()))
  .m2_auditar(sid, "default")
  sid
}
.cct_decidir <- function(sid, ids = NULL) {
  up <- .limpieza_upsert_decision(list(), list(source_id = "RC_001", action_type = "exclude_cases", status = "ready",
    rationale = "x", target_case_ids = as.list(ids)), scope = validacion_scope_get(sid, "default"))
  validacion_scope_set(sid, "default", "limpieza_draft", up$decisions)
}
.cct_scope <- function(sid) validacion_scope_get(sid, "default")
.cct_ids <- function(sid) unlist(.cct_scope(sid)$limpieza_draft[[1]]$target_case_ids)
.cct_universo <- function(valores = "real") {
  list(version = 1L, enabled = TRUE, variable = "tipo", real_values = as.list(valores),
       test_values = as.list(setdiff("prueba", valores)), missing_policy = "exclude", unassigned_policy = "unclassified")
}
.cct_vigente <- function(sid) {
  as.data.frame(readxl::read_excel(.resolve_base_files(sid, "default")$data$path, col_types = "text"))$caso
}

test_that("definir el universo conserva la regla propia y la decisión sigue a su caso", {
  sid <- .cct_base_unica(withr::local_tempdir()); withr::defer(session_delete(sid))
  .cct_decidir(sid, c("principal::idx::2", "principal::idx::4", "principal::idx::8"))   # C02 es una prueba
  previa <- carga_universe_filter_preview(sid, "default", .cct_universo())
  expect_identical(previa$trabajo$reglas_propias, 1L)
  expect_identical(previa$trabajo$decisiones_retiradas, 0L)

  carga_universe_filter_apply(sid, "default", .cct_universo())
  expect_length(.cct_scope(sid)$reglas_custom, 1L)
  # C02 y C09 salen: C04 pasa a la fila 3 y C08 a la 7.
  expect_identical(.cct_ids(sid), c("principal::idx::3", "principal::idx::7"))
  expect_identical(.cct_vigente(sid)[c(3, 7)], c("C04", "C08"))

  # Al volver a la base completa, la decisión recupera sus casos.
  carga_universe_filter_apply(sid, "default", modifyList(.cct_universo(), list(enabled = FALSE)))
  expect_setequal(.cct_ids(sid), c("principal::idx::2", "principal::idx::4", "principal::idx::8"))
})

test_that("una decisión cuyos casos quedan fuera se retira, se anuncia y vuelve con ellos", {
  sid <- .cct_base_unica(withr::local_tempdir()); withr::defer(session_delete(sid))
  .cct_decidir(sid, "principal::idx::2")
  expect_identical(carga_universe_filter_preview(sid, "default", .cct_universo())$trabajo$decisiones_retiradas, 1L)
  carga_universe_filter_apply(sid, "default", .cct_universo())
  expect_length(.cct_scope(sid)$limpieza_draft, 0L)
  carga_universe_filter_apply(sid, "default", .cct_universo(c("real", "prueba")))
  expect_identical(.cct_ids(sid), "principal::idx::2")
})

test_that("el universo de una base ya limpia parte de lo recibido", {
  sid <- .cct_base_unica(withr::local_tempdir()); withr::defer(session_delete(sid))
  .cct_decidir(sid, paste0("principal::idx::", c(1, 4, 8)))
  limpieza_finalize(sid, "default", .cct_scope(sid))
  expect_length(.cct_vigente(sid), 7L)
  r <- carga_universe_filter_apply(sid, "default", .cct_universo())
  expect_identical(r$summary$total, 10L)
  expect_length(.cct_vigente(sid), 8L)
  expect_false(isTRUE(session_get(sid)$estudio$bases$default$limpieza$enabled))
  expect_identical(.cct_ids(sid), paste0("principal::idx::", c(1, 3, 7)))
})

test_that("un formulario nuevo se aplica a la base aunque el último archivo subido sea de contactos", {
  dir <- withr::local_tempdir()
  sid <- .cct_base_unica(dir); withr::defer(session_delete(sid))
  .cct_decidir(sid, "principal::idx::4")
  respuestas <- session_get(sid)$estudio$bases$default$data_file_id
  .cct_subir(sid, "data", .cct_xlsx(data.frame(nombre = "A", correo = "a@b.pe")), "contactos.xlsx")
  nuevo <- .cct_subir(sid, "xlsform", .m1_archivos(dir)[[1]], "formulario_v2.xlsx")
  out <- .carga_procesar_instrumento(sid, nuevo)
  expect_null(out$pendiente)
  base <- session_get(sid)$estudio$bases$default
  expect_identical(base$xlsform_file_id, nuevo$file_id)
  expect_identical(base$data_file_id, respuestas)
  # La regla propia no depende del formulario: su decisión sigue en la lista.
  expect_length(.cct_scope(sid)$reglas_custom, 1L)
  expect_identical(.cct_ids(sid), "principal::idx::4")
})

test_that("un formulario que no calza queda pendiente con su causa y la base no cambia", {
  dir <- withr::local_tempdir()
  sid <- .cct_base_unica(dir); withr::defer(session_delete(sid))
  antes <- session_get(sid)$estudio$bases$default$xlsform_file_id
  p <- tempfile(fileext = ".xlsx")
  openxlsx::write.xlsx(list(survey = data.frame(type = "integer", name = paste0("z", 1:6), label = paste("Z", 1:6)),
                            choices = data.frame(list_name = "a", name = "1", label = "x")), p)
  otro <- .cct_subir(sid, "xlsform", p, "otro.xlsx")
  out <- .carga_procesar_instrumento(sid, otro)
  expect_true(nzchar(out$pendiente$causa))
  expect_identical(session_get(sid)$estudio$bases$default$xlsform_file_id, antes)
  # Con sus respuestas, el formulario pendiente rige.
  z <- stats::setNames(as.data.frame(matrix(1:12, 2)), paste0("z", 1:6))
  .carga_procesar_data(sid, .cct_subir(sid, "data", .cct_xlsx(z), "otras.xlsx"))
  expect_identical(session_get(sid)$estudio$bases$default$xlsform_file_id, otro$file_id)
  expect_null(session_get(sid)$carga_formulario_pendiente)
})

test_that("respuestas nuevas conservan la regla propia y dicen qué decisiones se retiran", {
  sid <- .cct_base_unica(withr::local_tempdir()); withr::defer(session_delete(sid))
  .cct_decidir(sid, "principal::idx::4")
  mas <- rbind(.cct_datos(), within(.cct_datos()[1, ], caso <- "C11"))
  out <- .carga_procesar_data(sid, .cct_subir(sid, "data", .cct_xlsx(mas), "v2.xlsx"))
  expect_length(.cct_scope(sid)$reglas_custom, 1L)
  expect_identical(out$trabajo$decisiones_retiradas, 1L)
})

test_that("la vista previa y la vuelta atrás sirven con una sola base", {
  sid <- .cct_base_unica(withr::local_tempdir()); withr::defer(session_delete(sid))
  .cct_decidir(sid, "principal::idx::4")
  previa_fid <- session_get(sid)$data_raw_meta$file_id
  v2 <- .cct_subir(sid, "data", .cct_xlsx(.cct_datos()[1:9, ]), "v2.xlsx")
  expect_identical(carga_actualizar_vista_previa(sid, "default", v2$file_id)$casos$despues, 9L)
  carga_actualizar_aplicar(sid, "default", v2$file_id)
  expect_identical(session_get(sid)$data_raw_meta$file_id, v2$file_id)
  expect_length(.cct_scope(sid)$limpieza_draft, 0L)
  carga_actualizar_revertir(sid, "default")
  expect_identical(session_get(sid)$data_raw_meta$file_id, previa_fid)
  expect_identical(.cct_ids(sid), "principal::idx::4")
})

test_that("lo que no aplica no viaja en la respuesta: la interfaz leería `{}` como un valor", {
  en_json <- function(x) {
    res <- .api_serializer()(x, list(), plumber:::PlumberResponse$new(), function(req, res, err) stop(err))
    jsonlite::fromJSON(res$body, simplifyVector = FALSE)
  }
  sid <- session_create(); withr::defer(session_delete(sid))
  dir <- withr::local_tempdir()
  # Primer formulario de un proyecto vacío: nada pendiente ni trabajo que conservar.
  formulario <- .cct_subir(sid, "xlsform", .m1_archivos(dir)[[1]], "formulario.xlsx")
  r <- en_json(.carga_procesar_instrumento(sid, formulario))
  expect_true(r$ok)
  expect_false(any(c("pendiente", "trabajo") %in% names(r)))
  # Primeras respuestas: no hay archivo anterior ni trabajo.
  r <- en_json(.carga_procesar_data(sid, .cct_subir(sid, "data", .cct_xlsx(.cct_datos()), "respuestas.xlsx")))
  expect_true(length(r$preview) > 0L)
  expect_false(any(c("cambios", "trabajo") %in% names(r)))
  # Universo sin trabajo en Validación: no se anuncia qué hay que rehacer.
  expect_false("trabajo" %in% names(en_json(carga_universe_filter_preview(sid, "default", .cct_universo()))))
})

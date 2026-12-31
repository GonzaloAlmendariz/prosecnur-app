# Carga › Bases frente al corte vigente de Monitoreo: totales, casos nuevos, los que dejaron de contar y los que ya no
# están. Sin red, con archivos sintéticos.

.cmdt_sesion <- function(recibida, limpia = recibida, status, env = parent.frame()) {
  sid <- session_create(); withr::defer(session_delete(sid), env)
  archivo <- function(df) { p <- tempfile(fileext = ".xlsx"); openxlsx::write.xlsx(df, p); p }
  s <- session_get(sid)
  n <- length(status)
  s$monitoreo_snapshot <- list(synced_at = "2026-12-10T23:00:00Z", data = data.frame(
    `_uuid` = paste0("u", seq_len(n)), collectorID = "A1", `_validation_status` = status, .source_id = "k", .source_kind = "kobo",
    .source_role = "respuestas", check.names = FALSE, stringsAsFactors = FALSE))
  s$monitoreo_config <- list(monitoreo_profile = list(family = "aulas_universitarias"), aulas_universitarias = list(
    plan = list(list(classroom_id = "A1", operational_code = "A1", faculty = "Letras"))))
  s$monitoreo_sources <- list(list(id = "k", kind = "kobo", label = "Aplicación", enabled = TRUE, asset_uid = "ASSET9"))
  s$files <- list(o = list(path = archivo(recibida), ext = "xlsx"), d = list(path = archivo(limpia), ext = "xlsx"))
  s$estudio <- list(bases = list(default = list(nombre = "default", data_file_id = "d", original_data_file_id = "o", n_filas = nrow(limpia))))
  .session_env[[sid]] <- s
  sid
}
.cmdt_ok <- "validation_status_approved"
.cmdt_no <- "validation_status_not_approved"

test_that("con identificador común dice qué casos son nuevos, cuáles dejaron de contar y cuáles ya no están", {
  recibida <- data.frame(`_uuid` = c("u1", "u2", "u9"), p1 = 1:3, check.names = FALSE)
  # u1 se excluyó en Validación: está en la base recibida, así que no es una diferencia.
  sid <- .cmdt_sesion(recibida, recibida[2:3, ], c(.cmdt_ok, .cmdt_no, .cmdt_ok, .cmdt_ok))
  r <- carga_monitoreo_diferencias(sid)
  b <- r$bases[[1]]
  expect_false(r$pendiente)
  expect_identical(c(b$respuestas, b$corte_respuestas), c(3L, 3L))
  # Los totales son iguales y aun así la base no es la del corte.
  expect_false(b$coincide)
  expect_identical(b$identificador, "_uuid")
  expect_identical(c(b$nuevas, b$no_cuentan, b$retiradas), c(2L, 1L, 1L))
  expect_identical(vapply(b$casos, `[[`, "", "caso"), c("u3", "u4", "u2", "u9"))
  expect_identical(b$casos[[3]]$motivo, "No aprobadas en Kobo")
})

test_that("sin identificador común compara totales, y mantener la base vale para ese corte", {
  sid <- .cmdt_sesion(data.frame(id = 1:2, p1 = 1:2), status = rep(.cmdt_ok, 3))
  b <- carga_monitoreo_diferencias(sid)$bases[[1]]
  expect_identical(b$identificador, "")
  expect_true(is.na(b$nuevas))
  expect_false(b$coincide)
  expect_false(b$mantenida)
  carga_monitoreo_mantener_base(sid, "default")
  expect_true(carga_monitoreo_diferencias(sid)$bases[[1]]$mantenida)
  s <- session_get(sid); s$monitoreo_snapshot$synced_at <- "2026-12-11T23:00:00Z"; .session_env[[sid]] <- s
  expect_false(carga_monitoreo_diferencias(sid)$bases[[1]]$mantenida)
  expect_error(carga_monitoreo_mantener_base(sid, "otra"), class = "api_error")
})

test_that("un cambio en Monitoreo vuelve a comparar, y lo que tarda espera a que se pida", {
  sid <- .cmdt_sesion(data.frame(`_uuid` = c("u1", "u2"), check.names = FALSE), status = rep(.cmdt_ok, 2))
  expect_true(carga_monitoreo_diferencias(sid)$bases[[1]]$coincide)
  s <- session_get(sid); s$monitoreo_config$aulas_universitarias$plan[[1]]$classroom_id <- "B1"
  s$monitoreo_config$aulas_universitarias$plan[[1]]$operational_code <- "B1"; .session_env[[sid]] <- s
  expect_identical(carga_monitoreo_diferencias(sid)$bases[[1]]$no_cuentan, 2L)
  s$monitoreo_config <- list(monitoreo_profile = list(family = "telefonico")); .session_env[[sid]] <- s
  expect_true(carga_monitoreo_diferencias(sid)$pendiente)
  s$monitoreo_snapshot <- NULL; .session_env[[sid]] <- s
  expect_length(carga_monitoreo_diferencias(sid)$bases, 0L)
})

test_that("con varias bases, cada una se compara con el grupo del corte con el que comparte casos", {
  corte <- list(data = data.frame(`_uuid` = c("a", "b", "c", "d"), check.names = FALSE), grupo = c("x", "x", "y", "y"), motivo = rep("", 4))
  expect_identical(.cmd_filas_de_base(list(), data.frame(`_uuid` = c("c", "z"), check.names = FALSE), corte, FALSE), c(FALSE, FALSE, TRUE, TRUE))
  expect_null(.cmd_filas_de_base(list(), data.frame(`_uuid` = "z", check.names = FALSE), corte, FALSE))
  expect_identical(.cmd_filas_de_base(list(monitoreo_source_id = "x"), NULL, corte, FALSE), c(TRUE, TRUE, FALSE, FALSE))
})

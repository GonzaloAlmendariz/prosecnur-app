# Carga › anexar columnas del padrón de Monitoreo (carga_columnas_padron.R). Datos sintéticos: un padrón con dos públicos
# y respuestas por correo que sólo traen el enlace personal.

.pdr_perfil <- function() {
  monitoreo_normalize_profile(list(
    family = "acreditacion",
    variant = "multi_actor",
    units = list(list(id = "Docentes", label = "Docentes"), list(id = "Administrativos", label = "Administrativos")),
    key_rules = list(universe_fields = c("CodPulso"), response_fields = c("cv_id"), automatic_detection = FALSE)
  ))
}

.pdr_datos <- function() {
  padron <- data.frame(
    CodPulso = c("1001", "1002", "1003", "2001", "2002"),
    `Dedicación docente` = c("Tiempo completo", "Tiempo parcial", "Tiempo completo", "", ""),
    Dependencia = c("", "", "", "Biblioteca", "Tesorería"),
    cv_id = "", response_id = "", response_status = "", date_modified = "",
    .source_role = "universo", .source_label = "Universo",
    dim_actor = c("Docentes", "Docentes", "Docentes", "Administrativos", "Administrativos"),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  respuestas <- data.frame(
    CodPulso = "", `Dedicación docente` = "", Dependencia = "",
    cv_id = c("1001", "1003", "2002", "9999"),
    response_id = c("r1", "r3", "r5", "r-sin-padron"),
    response_status = "completed",
    date_modified = "2026-12-01T10:00:00+00:00",
    .source_role = "respuestas", .source_label = "Formulario",
    dim_actor = c("Docentes", "Docentes", "Administrativos", "Docentes"),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  rbind(padron, respuestas)
}

test_that("cada respuesta cruzada trae el público y las columnas de su fila en el padrón", {
  data <- .pdr_datos(); perfil <- .pdr_perfil()
  rollup <- .monitoreo_acreditacion_case_rollup_df(data, perfil)
  out <- monitoreo_respuestas_con_padron(data, perfil, rollup)
  t <- out$tabla
  fila <- function(id) t[t$response_id == id, , drop = FALSE]
  expect_identical(fila("r1")$publico_padron, "Docentes")
  expect_identical(fila("r1")$dedicacion_docente, "Tiempo completo")
  expect_identical(fila("r5")$publico_padron, "Administrativos")
  expect_identical(fila("r5")$dependencia, "Tesorería")
  # Una celda vacía del padrón queda sin dato, no como texto vacío.
  expect_true(is.na(fila("r5")$dedicacion_docente))
  # Lo que no cruzó con nadie no se infiere.
  if (nrow(fila("r-sin-padron"))) expect_true(is.na(fila("r-sin-padron")$publico_padron))
  # El origen dice de qué columna del padrón salió cada variable.
  expect_identical(out$origen$dedicacion_docente, "Dedicación docente")
  expect_false("cod_pulso" %in% names(t))
})

test_that("una respuesta repetida en el cruce no decide: queda sin dato", {
  data <- .pdr_datos(); perfil <- .pdr_perfil()
  rollup <- .monitoreo_workbook_df(.monitoreo_acreditacion_case_rollup_df(data, perfil))
  doble <- rollup[rollup$response_id == "r1", , drop = FALSE]
  rollup <- rbind(rollup, doble)
  t <- monitoreo_respuestas_con_padron(data, perfil, rollup)$tabla
  expect_equal(sum(t$response_id == "r1"), 1)
  expect_true(is.na(t$publico_padron[t$response_id == "r1"]))
})

test_that("sin cruce ni datos devuelve una tabla vacía", {
  expect_equal(nrow(monitoreo_respuestas_con_padron(data.frame(), .pdr_perfil(), data.frame())$tabla), 0)
})

test_that("la clave de la base es la columna con más ids en común", {
  datos <- data.frame(`_id` = c("r1", "r3", "x"), `_uuid` = c("u1", "r5", "u3"), check.names = FALSE)
  expect_identical(.padron_clave_de_base(datos, c("r1", "r3", "r5"))$clave, "_id")
  expect_identical(.padron_clave_de_base(datos, c("zz"))$n, 0L)
})

test_that("el nombre de la variable no lleva tildes, espacios ni un dígito al inicio", {
  expect_identical(.padron_nombre_variable("Año de egreso"), "ano_de_egreso")
  expect_identical(.padron_nombre_variable("Unidad académica"), "unidad_academica")
  expect_match(.padron_nombre_variable("2026 ciclo"), "^v_")
})

test_that("sin corte de Monitoreo el error lo dice", {
  err <- tryCatch(.padron_corte(list()), error = function(e) e)
  expect_match(paste(unlist(err), collapse = " "), "E_PADRON_SIN_MONITOREO")
})

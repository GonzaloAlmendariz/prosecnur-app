# Hallazgos por caso (validacion_matriz_casos.R).
#
# GET /api/validacion/v2/hallazgos/por-caso devuelve, por caso de la última
# auditoría, cuántas reglas de cada familia lo marcan y cuáles son. Los ids de
# caso son los de la cola y las decisiones (`.limpieza_rule_case_map()`).

.m1_router_matriz <- function() {
  mount_validacion_matriz_casos(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
}

.vmc_scope <- function(df, flags, tabla = "principal") {
  res <- data.frame(id_regla = names(flags), tabla = tabla, flag = unname(flags),
                    nombre_regla = names(flags), stringsAsFactors = FALSE)
  list(evaluacion = list(datos = df, datos_tablas = list(principal = df), resumen = res))
}

.vmc_narrativa <- function() {
  e <- function(familia, nombre, origen) list(familia = familia, familia_nombre = nombre, origen = origen,
                                               nombre = NULL)
  list(por_id = list(
    OB_1 = e("obligatoria", "Obligatorias", "formulario"),
    OB_2 = e("obligatoria", "Obligatorias", "formulario"),
    SA_1 = e("salto", "Saltos", "formulario"),
    RC_1 = e("bateria", "Patrón en una batería", "propia")
  ), por_id_tabla = list())
}

test_that("cada caso cuenta sus reglas por familia y se ordena por total", {
  # Base con forma de exportación de Kobo y los metadatos vacíos (Ser
  # Adolescente): `_uuid` existe sin valores, así que los casos se identifican
  # por su fila. Cada caso debe quedar en su fila, no todos en la primera.
  df <- data.frame(`_uuid` = NA_character_, `_index` = NA_integer_, p0 = c(101, 102, 103, 104),
                   check.names = FALSE)
  df$f_ob1 <- c(TRUE, FALSE, TRUE, FALSE)
  df$f_ob2 <- c(FALSE, FALSE, TRUE, NA)
  df$f_sa1 <- c(FALSE, FALSE, TRUE, TRUE)
  df$f_rc1 <- c(FALSE, FALSE, FALSE, TRUE)
  df$f_otra <- c(FALSE, FALSE, FALSE, TRUE)
  scope <- .vmc_scope(df, c(OB_1 = "f_ob1", OB_2 = "f_ob2", SA_1 = "f_sa1", RC_1 = "f_rc1", XX_9 = "f_otra"))
  m <- .validacion_matriz_casos_de_scope(scope, .vmc_narrativa(), "p0")

  ids_esperados <- .limpieza_make_case_ids(df, "principal")
  expect_false(anyDuplicated(ids_esperados) > 0)
  expect_identical(m$n_casos_evaluados, 4L)
  expect_identical(m$n_casos_con_hallazgos, 3L)

  ids <- vapply(m$casos, `[[`, "", "id_caso")
  # Fila 3: tres reglas; fila 4: tres (SA_1, RC_1, XX_9); fila 1: una. A igual
  # total, el orden de la base. La fila 2 no tiene hallazgos y no aparece.
  expect_identical(ids, ids_esperados[c(3L, 4L, 1L)])
  expect_identical(vapply(m$casos, `[[`, 1L, "total"), c(3L, 3L, 1L))
  # El número de encuesta declarado nombra la fila.
  expect_identical(vapply(m$casos, `[[`, "", "numero"), c("103", "104", "101"))

  c3 <- m$casos[[1]]$celdas
  expect_setequal(names(c3), c("obligatoria", "salto"))
  expect_setequal(unlist(c3$obligatoria), c("OB_1", "OB_2"))
  # Una regla que el catálogo no conoce va a "Otro tipo de regla", no se pierde.
  c4 <- m$casos[[2]]$celdas
  expect_setequal(names(c4), c("salto", "bateria", "otro"))
  expect_identical(unlist(c4$otro), "XX_9")

  # Familias en el orden de Reglas: formulario (obligatoria, salto), propia, otras.
  fams <- vapply(m$familias, `[[`, "", "familia")
  expect_identical(fams, c("obligatoria", "salto", "bateria", "otro"))
  ob <- m$familias[[1]]
  expect_identical(ob$nombre, "Obligatorias")
  expect_identical(ob$n_casos, 2L)
  expect_identical(ob$n_reglas, 2L)
})

test_that("sin número de encuesta declarado el caso va sin número", {
  df <- data.frame(p0 = 1:2, f = c(TRUE, FALSE))
  m <- .validacion_matriz_casos_de_scope(.vmc_scope(df, c(OB_1 = "f")), .vmc_narrativa(), NA_character_)
  expect_length(m$casos, 1L)
  expect_true(is.na(m$casos[[1]]$numero))
})

test_that("la matriz por HTTP usa los mismos ids de caso que la cola", {
  dir <- withr::local_tempdir()
  sid <- .m1_sesion(dir)
  withr::defer(session_delete(sid))
  validacion_scope_set(sid, "Personas", "reglas_custom",
                       list(.m1_regla_edad(), .m1_regla_p4_p21(), .m1_regla_hermanos()))
  .m2_auditar(sid, "Personas")
  r <- .m1_http(.m1_router_matriz(), sid, "GET", "/api/validacion/v2/hallazgos/por-caso",
                query = "base_nombre=Personas")
  expect_identical(r$status, 200L)
  b <- r$body
  expect_identical(b$base_nombre, "Personas")
  ids <- vapply(b$casos, `[[`, "", "id_caso")
  expect_true("u01" %in% ids)
  scope <- validacion_scope_get(sid, "Personas")
  for (rid in c("RC_001", "RC_002")) {
    en_cola <- .m2_ids_marcados(sid, "Personas", rid)
    en_matriz <- ids[vapply(b$casos, function(c) rid %in% unlist(c$celdas), logical(1))]
    expect_setequal(en_matriz, en_cola)
  }
  # Los totales bajan.
  totales <- vapply(b$casos, function(c) as.integer(c$total), integer(1))
  expect_identical(totales, sort(totales, decreasing = TRUE))
  # Cada celda es una lista de ids aunque tenga uno solo.
  u01 <- b$casos[[which(ids == "u01")]]
  expect_true(all(vapply(u01$celdas, is.list, logical(1))))
})

test_that("sin auditoría responde 409", {
  dir <- withr::local_tempdir()
  sid <- .m1_sesion(dir)
  withr::defer(session_delete(sid))
  r <- .m1_http(.m1_router_matriz(), sid, "GET", "/api/validacion/v2/hallazgos/por-caso",
                query = "base_nombre=Personas")
  expect_identical(r$status, 409L)
})

test_that("el Excel de los hallazgos por caso trae las tres hojas con los mismos conteos", {
  df <- data.frame(`_uuid` = NA_character_, p0 = c(101, 102, 103), check.names = FALSE)
  df$f_ob1 <- c(TRUE, FALSE, TRUE)
  df$f_ob2 <- c(FALSE, FALSE, TRUE)
  df$f_sa1 <- c(FALSE, TRUE, TRUE)
  m <- .validacion_matriz_casos_de_scope(.vmc_scope(df, c(OB_1 = "f_ob1", OB_2 = "f_ob2", SA_1 = "f_sa1")),
                                         .vmc_narrativa(), NA_character_)
  m$base_nombre <- "default"
  m$auditada_en <- "2026-11-17T10:00:00"
  path <- withr::local_tempfile(fileext = ".xlsx")
  validacion_matriz_casos_xlsx(m, path)
  expect_identical(openxlsx::getSheetNames(path), c("Por familia", "Por regla", "Reglas"))

  fam <- openxlsx::read.xlsx(path, "Por familia", colNames = FALSE, skipEmptyRows = FALSE)
  expect_identical(fam[1, 1], "Hallazgos por caso")
  # "default" es la única base: no se nombra. La fecha va como se lee en Perú.
  expect_identical(fam[2, 1], "Auditoría del 17/11/2026, 3 de 3 casos con algún hallazgo.")
  expect_identical(unname(unlist(fam[4, ])), c("Caso", "Obligatorias", "Saltos", "Total"))
  # Fila 3 (tres reglas) primero; el caso se nombra como en la pantalla.
  expect_identical(fam[5, 1], "Fila 3")
  expect_identical(as.numeric(fam[5, 2:4]), c(2, 1, 3))

  reg <- openxlsx::read.xlsx(path, "Por regla", colNames = FALSE, skipEmptyRows = FALSE)
  # La familia sobre sus reglas y la marca vale 1, para que Excel la sume.
  expect_identical(reg[4, 2], "Obligatorias")
  expect_identical(unname(unlist(reg[5, ])), c("Caso", "OB_1", "OB_2", "SA_1", "Total"))
  expect_identical(as.numeric(reg[6, 2:5]), c(1, 1, 1, 3))

  dic <- openxlsx::read.xlsx(path, "Reglas", startRow = 4)
  expect_identical(names(dic), c("Familia", "Regla", "Casos.que.marca"))
  expect_identical(nrow(dic), 3L)
})

test_that("exportar por HTTP registra el Excel como entregable de Procesamiento", {
  dir <- withr::local_tempdir()
  sid <- .m1_sesion(dir)
  withr::defer(session_delete(sid))
  validacion_scope_set(sid, "Personas", "reglas_custom", list(.m1_regla_edad(), .m1_regla_p4_p21()))
  .m2_auditar(sid, "Personas")
  r <- .m1_http(.m1_router_matriz(), sid, "POST", "/api/validacion/v2/hallazgos/por-caso/xlsx",
                query = "base_nombre=Personas")
  expect_identical(r$status, 200L)
  expect_true(nzchar(r$body$file_id))
  expect_match(r$body$filename, "Hallazgos_por_caso.*\\.xlsx$")
  meta <- get_file(sid, r$body$file_id)
  expect_true(file.exists(meta$path))
  expect_identical(openxlsx::getSheetNames(meta$path), c("Por familia", "Por regla", "Reglas"))
})

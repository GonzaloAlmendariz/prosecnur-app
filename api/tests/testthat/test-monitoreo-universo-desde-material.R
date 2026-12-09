# Monitoreo telefónico toma el universo de la base del cliente de Material (decisión de Gonzalo 2026-12-09,
# monitoreo_universo_desde_material.R). Bases sintéticas.

.mum_base <- function(n = 8L) {
  data.frame(
    `Código de usuario` = sprintf("C-%03d", seq_len(n)),
    Origen = rep(c("Muestra", "Muestra", "Muestra", "Respaldo"), length.out = n),
    Nombre = paste("Sintético", LETTERS[seq_len(n)]),
    `Teléfono 1` = sprintf("987%06d", seq_len(n)),
    Región = rep(c("Norte", "Sur"), length.out = n),
    `Dato extra` = sprintf("extra %d", seq_len(n)),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

.mum_sesion <- function(con_base = TRUE) {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, llave = "Código de usuario", estratos = list("Región"), telefonos = 1L,
                                   reemplazo = TRUE, responsables = list("Operador 1"), expected_revision = 0L)
  if (con_base) {
    path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
    openxlsx::write.xlsx(list(`Base del cliente` = .mum_base()), path)
    fid <- save_upload(sid, "telefonica_base_cliente", "Base.xlsx", readBin(path, "raw", file.size(path)))$file_id
    collection_telefonica_base_cliente_subir(sid, file_id = fid)
  }
  s <- session_get(sid)
  s$monitoreo_config <- list(monitoreo_profile = list(family = "telefonico"))
  .session_env[[sid]] <- s
  sid
}

test_that("sin universo conectado, Monitoreo telefónico lista la base del cliente como fuente de universo", {
  sid <- .mum_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  f <- monitoreo_universo_material_fuente(s)
  expect_identical(f$kind, "material")
  expect_identical(f$origen, "material")
  expect_identical(f$role, "universo")
  expect_identical(f$casos, 8L)
  ids <- vapply(monitoreo_fuentes_con_material(s), function(x) x$id, "")
  expect_true("material_base_cliente" %in% ids)
  # El sincronizador de plataformas no la intenta leer.
  expect_length(monitoreo_normalize_sources(list(f)), 0L)
})

test_that("las filas del universo traen llave, Origen y estratos, sin nombre, teléfono ni columnas extra", {
  sid <- .mum_sesion(); on.exit(session_delete(sid), add = TRUE)
  filas <- monitoreo_universo_material_filas(session_get(sid))
  expect_identical(nrow(filas), 8L)
  expect_setequal(setdiff(names(filas), c(".source_id", ".source_kind", ".source_label", ".source_role")),
                  c("Código de usuario", "Origen", "Región", "Código"))
  expect_identical(filas$Código, filas$`Código de usuario`)
  expect_true(all(filas$.source_role == "universo"))
})

test_that("al unir una sincronización, el universo de Material reemplaza al de la lectura anterior", {
  sid <- .mum_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  kobo <- data.frame(`_uuid` = c("a", "b"), Código = c("C-001", "C-002"), .source_id = "kobo_x",
                     .source_role = "respuestas", check.names = FALSE, stringsAsFactors = FALSE)
  una <- monitoreo_datos_con_universo_material(s, kobo)
  dos <- monitoreo_datos_con_universo_material(s, una)
  expect_identical(nrow(una), 10L)
  expect_identical(nrow(dos), 10L)
  expect_identical(sum(dos$.source_id == "kobo_x"), 2L)
})

test_that("un universo conectado a mano gana y no se suman los dos", {
  sid <- .mum_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$monitoreo_sources <- list(list(kind = "google_sheets", role = "universo", enabled = TRUE,
                                   sheet_binding = list(spreadsheet_id = "abc", sheet_name = "Universo")))
  expect_null(monitoreo_universo_material_fuente(s))
  previo <- data.frame(Código = "C-001", .source_id = "material_base_cliente", stringsAsFactors = FALSE)
  expect_identical(nrow(monitoreo_datos_con_universo_material(s, previo)), 0L)
})

test_that("fuera de un estudio telefónico o sin base del cliente no hay universo de Material", {
  sid <- .mum_sesion(con_base = FALSE); on.exit(session_delete(sid), add = TRUE)
  expect_null(monitoreo_universo_material_fuente(session_get(sid)))
  sid2 <- .mum_sesion(); on.exit(session_delete(sid2), add = TRUE)
  s2 <- session_get(sid2)
  s2$monitoreo_config <- list(monitoreo_profile = list(family = "territorial"))
  expect_null(monitoreo_universo_material_fuente(s2))
})

test_that("sin perfil de Monitoreo guardado, el tipo telefónico de la Ficha basta", {
  sid <- .mum_sesion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid); s$monitoreo_config <- NULL; .session_env[[sid]] <- s
  expect_null(monitoreo_universo_material_fuente(session_get(sid)))
  .planner_declarar(sid, "perfiles", list(list(tipo = "telefonico")), 0L)
  expect_identical(monitoreo_universo_material_fuente(session_get(sid))$casos, 8L)
})

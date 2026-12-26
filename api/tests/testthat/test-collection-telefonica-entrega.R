# Lo entregado al equipo telefónico (collection_telefonica_entrega.R): "Cod pulso" no cambia de caso, el Excel lleva el
# reparto en uso y los cambios de una base corregida salen aparte.

.ten_base <- function(ids = sprintf("C-%03d", 1:12), telefono = NULL) {
  df <- data.frame(Código = ids, Nombre = paste("Persona", ids), `Teléfono 1` = sprintf("987000%s", substr(ids, 3L, 5L)),
                   Región = "Lima", check.names = FALSE, stringsAsFactors = FALSE)
  for (k in names(telefono)) df$`Teléfono 1`[df$Código == k] <- telefono[[k]]
  df
}
.ten_subir <- function(sid, df) {
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(df, path)
  f <- save_upload(sid, "telefonica_base_cliente", "b.xlsx", readBin(path, "raw", file.size(path)))
  collection_telefonica_base_cliente_subir(sid, file_id = f$file_id)
}
.ten_sesion <- function(ops = c("Ana", "Bruno", "Carla")) {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, llave = "Código", estratos = list("Región"), telefonos = 1L,
                                   responsables = as.list(ops), expected_revision = 0L)
  .ten_subir(sid, .ten_base())
  sid
}
.ten_leer <- function(sid, r, hoja = "Barrido") {
  force(r)
  openxlsx::read.xlsx(session_get(sid)$files[[r$file_id]]$path, sheet = hoja, check.names = FALSE, sep.names = " ")
}
.ten_codigo <- function(e) tryCatch({ force(e); NA_character_ }, api_error = function(x) x$code)

test_that("la base descargada lleva el reparto en uso, no uno nuevo", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_base_barrido(sid)
  collection_telefonica_config_put(sid, responsables = list("Ana", "Bruno"))
  uso <- session_get(sid)$material_telefonica_reparto[["telefonica.principal"]]
  b <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(b$Responsable, uso$responsable[match(b$Código, uso$ids)])
})

test_that("con una base corregida cada caso conserva su Cod pulso y el de un retirado no se reutiliza", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  a <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(a$`Cod pulso`, as.numeric(1:12))
  # Sale el tercero, entran dos al comienzo del Excel.
  .ten_subir(sid, .ten_base(c("C-101", "C-102", sprintf("C-%03d", c(1:2, 4:12)))))
  b <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  cod <- stats::setNames(b$`Cod pulso`, b$Código)
  siguen <- setdiff(a$Código, "C-003")
  expect_identical(unname(cod[siguen]), a$`Cod pulso`[match(siguen, a$Código)])
  expect_identical(unname(cod[c("C-101", "C-102")]), c(13, 14))
  # Sale también el último: su número tampoco vuelve.
  .ten_subir(sid, .ten_base(c(sprintf("C-%03d", c(1:2, 4:12)), "C-103")))
  d <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(d$`Cod pulso`[d$Código == "C-103"], 15)
  # Una base sin ningún caso en común empieza de nuevo.
  .ten_subir(sid, .ten_base(sprintf("C-%03d", 201:203)))
  expect_identical(.ten_leer(sid, collection_telefonica_base_barrido(sid))$`Cod pulso`, as.numeric(1:3))
})

test_that("sin entrega anotada, el Cod pulso sale de la hoja que lee Monitoreo", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  hoja <- data.frame(id = sprintf("C-%03d", 1:11), responsable = "Ana", llamado = FALSE, intentos = 0L, status = "",
                     cod = 41:51, stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.mtca_hoja = function(...) hoja)
  b <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(b$`Cod pulso`[order(b$Código)], as.numeric(41:52))
})

test_that("los cambios salen en un Excel aparte y al entregarlos quedan al día", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  expect_null(collection_telefonica_casos_revision(sid)$sin_entregar)
  expect_identical(.ten_codigo(collection_telefonica_entrega_cambios(sid)), "E_COLLECTION_TELEFONICA_SIN_ENTREGA")
  a <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(collection_telefonica_casos_revision(sid)$sin_entregar$total, 0L)
  expect_identical(.ten_codigo(collection_telefonica_entrega_cambios(sid)), "E_COLLECTION_TELEFONICA_SIN_CAMBIOS")

  hoja <- data.frame(id = a$Código, responsable = a$Responsable, llamado = a$Código %in% c("C-003", "C-005"),
                     intentos = ifelse(a$Código %in% c("C-003", "C-005"), 2L, 0L), status = "No contesta", stringsAsFactors = FALSE)
  testthat::local_mocked_bindings(.mtca_hoja = function(...) hoja)
  # C-003 sale con dos llamadas, C-005 corrige su teléfono, C-006 solo cambia los separadores y entra C-101.
  .ten_subir(sid, .ten_base(c(sprintf("C-%03d", c(1:2, 4:12)), "C-101"), list("C-005" = "999888777", "C-006" = "987 000 006")))
  p <- collection_telefonica_casos_revision(sid)$sin_entregar
  expect_identical(p[c("total", "nuevos", "retirados", "retirados_con_llamadas", "otro_operador", "corregidos")],
                   list(total = 3L, nuevos = 1L, retirados = 1L, retirados_con_llamadas = 1L, otro_operador = 0L, corregidos = 1L))
  r <- collection_telefonica_entrega_cambios(sid)
  x <- .ten_leer(sid, r, "Cambios")
  expect_identical(x$Cambio, c("Retirado", "Nuevo", "Datos corregidos"))
  expect_identical(x$Código, c("C-003", "C-101", "C-005"))
  expect_identical(x$`Cod pulso`, c(3, 13, 5))
  expect_identical(x$`Datos nuevos`[[3]], "Teléfono 1: 999888777")
  expect_identical(x$`Operador anterior`[[1]], a$Responsable[a$Código == "C-003"])
  n <- .ten_leer(sid, r, "Filas nuevas")
  expect_identical(c(n$Código, n$`Teléfono 1`), c("C-101", "987000101"))
  expect_identical(collection_telefonica_casos_revision(sid)$sin_entregar$total, 0L)
})

test_that("al salir un operador, los cambios dicen a quién pasa cada uno de sus casos", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  a <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  collection_telefonica_config_put(sid, responsables = list("Ana", "Bruno"))
  x <- .ten_leer(sid, collection_telefonica_entrega_cambios(sid), "Cambios")
  expect_setequal(x$Código, a$Código[a$Responsable == "Carla"])
  expect_true(all(x$Cambio == "Otro operador" & x$`Operador anterior` == "Carla" & x$Operador %in% c("Ana", "Bruno")))
})

test_that("lo anotado no guarda ningún dato y el anonimizador lo quita", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_base_barrido(sid)
  x <- session_get(sid)$material_telefonica_entrega
  expect_false(any(grepl("Persona|987000", unlist(x))))
  expect_null(.mtbc_anon_estado(list(material_telefonica_entrega = x))$material_telefonica_entrega)
})

test_that("una ronda abierta por error se quita y la anterior vuelve con su base; la que tiene base no se quita", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  a <- .ten_leer(sid, collection_telefonica_base_barrido(sid))
  expect_identical(.ten_codigo(collection_telefonica_rondas_quitar(sid)), "E_COLLECTION_TELEFONICA_RONDA_EN_USO")
  n <- collection_telefonica_rondas_nueva(sid)
  expect_identical(n$ronda_actual, 2L)
  # La ronda nueva no dice tener los casos de la anterior.
  expect_identical(n$muestra, 0L)
  g <- collection_telefonica_rondas_quitar(sid)
  expect_identical(g$ronda_actual, 1L)
  expect_identical(g$muestra, 12L)
  expect_identical(g$rondas[[1]]$estado, "en_curso")
  expect_identical(.ten_leer(sid, collection_telefonica_base_barrido(sid))$Código, a$Código)
  # En la ronda 2 no hay cambios que entregar y la numeración sigue: los cortes no confunden dos casos.
  collection_telefonica_rondas_nueva(sid)
  .ten_subir(sid, .ten_base(sprintf("C-%03d", 301:303)))
  expect_identical(.ten_codigo(collection_telefonica_rondas_quitar(sid)), "E_COLLECTION_TELEFONICA_RONDA_EN_USO")
  expect_null(collection_telefonica_casos_revision(sid)$sin_entregar)
  expect_identical(.ten_leer(sid, collection_telefonica_base_barrido(sid))$`Cod pulso`, c(13, 14, 15))
})

test_that("el Sheets de la ronda anterior avisa de qué ronda es", {
  sid <- .ten_sesion(); on.exit(session_delete(sid), add = TRUE)
  id <- "telefonica.principal"
  columnas <- .mbp_columnas(.mtel_parametros(.mtel_config(session_get(sid), id), "", 1L))$todas
  session_set(sid, "material_telefonica_sheets", list(spreadsheet_id = "DOC", forma = stats::setNames(list(
    list(spreadsheet_id = "DOC", columnas = as.list(columnas), filas = 12L, ronda = 1L)), id)))
  expect_null(.mtel_barrido_diferencia(session_get(sid), id))
  collection_telefonica_rondas_nueva(sid)
  expect_identical(.mtel_barrido_diferencia(session_get(sid), id)$ronda, 1L)
})

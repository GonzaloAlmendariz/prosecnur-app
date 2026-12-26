# La lista de contactos tal como la mandan los clientes. Datos SINTÉTICOS.

.lec_fila <- function(...) as.data.frame(rbind(...), stringsAsFactors = FALSE)
.lec_xlsx <- function(hojas) {
  f <- tempfile(fileext = ".xlsx"); on.exit(unlink(f))
  openxlsx::write.xlsx(hojas, f, colNames = FALSE)
  readBin(f, "raw", file.info(f)$size)
}
.lec_leer <- function(hojas, hoja = NULL) .cmail_read_table(.lec_xlsx(hojas), "lista.xlsx", hoja)
.lec_csv <- function(...) .cmail_read_table(charToRaw(enc2utf8(paste(c(...), collapse = "\n"))), "lista.csv")
.lec_sesion <- function() {
  sid <- .cmail_fx_session(logos = FALSE)
  collection_mail_campaign_create(sid, 0L, name = "Egresados")
  sid
}
.lec_importar <- function(sid, ..., mapping = NULL) {
  collection_mail_recipients_import(sid, file_raw = charToRaw(enc2utf8(paste(c(...), collapse = "\n"))),
                                    file_name = "lista.csv", campaign_id = "egresados", mapping = mapping)
}

.LEC_H <- c("Código", "Nombres", "Correo", "Carrera")
.LEC_A <- c("001", "Ana", "ana@ejemplo.org", "Derecho")
.LEC_B <- c("002", "Luis", "luis@ejemplo.org", "Economía")

test_that("un título y filas vacías encima no se toman por encabezado, y la fila es la del archivo", {
  t <- .lec_leer(list(H = .lec_fila(c("LISTA DE ESTUDIANTES", NA, NA, NA), rep(NA, 4), .LEC_H, .LEC_A, .LEC_B)))
  expect_identical(names(t$df), .LEC_H)
  expect_identical(t$source_row, c(4L, 5L))
  expect_identical(t$lectura$fila_encabezado, 3L)
  # En un CSV, una coma del título no decide el separador ni el encabezado.
  csv <- .lec_csv("Lista, actualizada, a, diciembre", "Nombres;Correo", "Ana;ana@ejemplo.org", "Luis;luis@ejemplo.org")
  expect_identical(names(csv$df), c("Nombres", "Correo"))
  expect_identical(nrow(csv$df), 2L)
})

test_that("un CSV con filas más largas que las primeras no parte a nadie en dos", {
  t <- .lec_csv("Correo", paste0("p", 1:6, "@ejemplo.org"), "p7@ejemplo.org,Lima")
  expect_identical(nrow(t$df), 7L)
  expect_identical(names(t$df), c("Correo", "Columna B"))
})

test_that("se lee la primera hoja con correos, otra si se pide, o todas unidas con su hoja y su fila", {
  hojas <- list(Leeme = .lec_fila("Instrucciones", "Llenar la hoja siguiente"),
                Pregrado = .lec_fila(.LEC_H, .LEC_A), Posgrado = .lec_fila(c("Correo", "Sede"), c("eva@ejemplo.org", "Lima")))
  t <- .lec_leer(hojas)
  expect_identical(t$lectura$hoja, "Pregrado")
  expect_identical(vapply(t$lectura$hojas, `[[`, "", "nombre"), c("Pregrado", "Posgrado"))
  expect_identical(.lec_leer(hojas, "Posgrado")$df$Correo, "eva@ejemplo.org")
  todas <- .lec_leer(hojas, "*")
  expect_identical(todas$df$Correo, c("ana@ejemplo.org", "eva@ejemplo.org"))
  expect_identical(todas$df$Hoja, c("Pregrado", "Posgrado"))
  expect_identical(todas$df[["Fila de la hoja"]], c("2", "2"))
  expect_identical(todas$df$Sede, c("", "Lima"))
  expect_error(.lec_leer(hojas, "Otra"), class = "api_error")
})

test_that("una columna sin encabezado o repetida se conserva con un nombre", {
  t <- .lec_leer(list(H = .lec_fila(c("Nombres", NA, "Sede", "Sede"), c("Ana", "ana@ejemplo.org", "Lima", "Cusco"))))
  expect_identical(names(t$df), c("Nombres", "Columna B", "Sede", "Sede (2)"))
})

test_that("la columna del correo es la que trae correos, y con dos llenas manda la primera", {
  elegir <- function(...) { t <- .lec_csv(...); .cmail_guess_mapping(t$df, list(fields = list()))$email_column }
  expect_identical(elegir("Tiene correo,E-mail", "Sí,ana@ejemplo.org"), "E-mail")
  expect_identical(elegir("Correo institucional,Correo personal", ",a@e.org", "b@e.org,b2@e.org", ",c@e.org"),
                   "Correo personal")
  expect_identical(elegir("Correo institucional,Correo personal", "a@e.org,a2@e.org", ",b2@e.org"), "Correo institucional")
  expect_identical(elegir("Dato,Sede", "ana@ejemplo.org,Lima"), "Dato")
})

test_that("una celda con signos, nombre o dos correos da su primer correo válido y no inventa los demás", {
  entra <- c("Ana <ana@e.org>", "ana@e.org; otra@e.org", "ana@e.org / otra@e.org", "ana @e.org.", "ana@e.org")
  expect_identical(.cmail_correo_de_celda(entra), rep("ana@e.org", length(entra)))
  malos <- c("no-es-correo", "a@b", "a@@b.com", "sin dato")
  expect_identical(.cmail_correo_de_celda(malos), malos)
  # "ana maria@e.org" no se junta: no se sabe si el correo lleva el nombre.
  expect_identical(.cmail_correo_de_celda("ana.@e.org"), "ana.@e.org")
})

test_that("la vista cuenta lo arreglado y señala por fila los dominios mal escritos, sin la dirección", {
  sid <- .lec_sesion(); on.exit(session_delete(sid), add = TRUE)
  r <- .lec_importar(sid, "Nombres,Correo", "Ana,ana@e.org; otra@e.org", "Luis,<luis@e.org>", "Eva,eva@gmail.con")
  expect_identical(r$archivo[c("corregidos", "varios")], list(corregidos = 1L, varios = 1L))
  expect_identical(r$dudosos, list(list(fila = 4L, dominio = "gmail.con", sugerido = "gmail.com")))
  expect_false(grepl("eva@", jsonlite::toJSON(r, auto_unbox = TRUE, null = "null"), fixed = TRUE))
  # Con las hojas unidas, dice en qué hoja y fila está.
  xl <- .lec_xlsx(list(Uno = .lec_fila(.LEC_H, .LEC_A), Dos = .lec_fila(.LEC_H, .LEC_B, c("3", "Eva", "eva@hotmial.com", "X"))))
  j <- collection_mail_recipients_import(sid, file_raw = xl, file_name = "l.xlsx", campaign_id = "egresados", hoja = "*")
  expect_identical(j$dudosos, list(list(hoja = "Dos", fila = 3L, dominio = "hotmial.com", sugerido = "hotmail.com")))
  # Sin lectura de respuestas, nada de esto se confunde con ella.
  expect_true(is.na(collection_mail_contacts_list(sid, "egresados")$resumen$respondieron))
})

test_that("cambiar u olvidar la lista se deshace con sus enlaces, y la elección de columnas se conserva", {
  sid <- .lec_sesion(); on.exit(session_delete(sid), add = TRUE)
  primera <- .lec_importar(sid, "Nombres,Correo,Correo 2", "Ana,ana@e.org,a2@e.org", "Luis,luis@e.org,l2@e.org")
  expect_null(primera$archivo$cambios)
  m <- primera$mapping; m$email_column <- "Correo 2"
  collection_mail_recipients_mapping_put(sid, m, "egresados")
  store <- .cmail_recipients_load(session_get(sid), "egresados")
  store$tokens <- c("a2@e.org" = "AAAAAAAAAA")
  .cmail_recipients_save(session_get(sid), "egresados", store)

  r <- .lec_importar(sid, "Nombres,Correo,Correo 2", "Ana,ana@e.org,a2@e.org", "Eva,eva@e.org,e2@e.org", "Paz,,p2@e.org")
  expect_identical(r$mapping$email_column, "Correo 2")
  expect_identical(r$archivo$cambios, list(entran = 2L, salen = 1L, cambian = 0L))
  expect_identical(collection_mail_recipients_restaurar(sid, "egresados")$counts$total, 2L)

  collection_mail_recipients_delete(sid, "egresados")
  expect_false(collection_mail_recipients_get(sid, "egresados")$loaded)
  collection_mail_recipients_restaurar(sid, "egresados")
  expect_identical(.cmail_recipients_load(session_get(sid), "egresados")$tokens, c("a2@e.org" = "AAAAAAAAAA"))
  expect_error(collection_mail_recipients_restaurar(sid, "egresados"), class = "api_error")
})

test_that("una lista nueva no hereda la lectura de respuestas de la anterior", {
  sid <- .lec_sesion(); on.exit(session_delete(sid), add = TRUE)
  .lec_importar(sid, "Nombres,Correo", "Ana,ana@e.org", "Luis,luis@e.org")
  collection_mail_enlace_put(sid, "egresados", url = "https://es.surveymonkey.com/r/abc")
  tokens <- .cmail_recipients_load(session_get(sid), "egresados")$tokens
  .cmail_respuestas_apply(sid, "egresados", unname(tokens["ana@e.org"]))
  resumen <- function() collection_mail_contacts_list(sid, "egresados")$resumen[c("respondieron", "sin_leer")]
  expect_identical(resumen(), list(respondieron = 1L, sin_leer = 0L))
  .lec_importar(sid, "Nombres,Correo", "Ana,ana@e.org", "Eva,eva@e.org")
  expect_identical(resumen(), list(respondieron = 1L, sin_leer = 1L))
  .lec_importar(sid, "Nombres,Correo", "Paz,paz@e.org", "Eva,eva@e.org")
  expect_identical(resumen(), list(respondieron = NA_integer_, sin_leer = 2L))
})

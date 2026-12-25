# La tabla de contactos dentro del archivo del cliente (collection_telefonica_base_cliente_lectura.R): título encima,
# portada, una hoja por público, total al pie, columnas sin nombre o repetidas, dos números en una celda, sin código
# y CSV. Bases sintéticas.

.tbl_base <- function(n = 30L) {
  data.frame(Expediente = sprintf("A%03d", seq_len(n)), Nombres = paste("Persona", seq_len(n)),
             Celular = sprintf("987%06d", seq_len(n)), Sede = rep(c("Norte", "Sur"), length.out = n),
             stringsAsFactors = FALSE)
}
.tbl_xlsx <- function(hojas) {
  wb <- openxlsx::createWorkbook()
  for (k in names(hojas)) {
    openxlsx::addWorksheet(wb, k)
    h <- hojas[[k]]
    if (is.function(h)) h(function(x, fila = 1L, col = 1L, ...) openxlsx::writeData(wb, k, x, startRow = fila, startCol = col, ...))
    else openxlsx::writeData(wb, k, h)
  }
  path <- tempfile(fileext = ".xlsx"); openxlsx::saveWorkbook(wb, path); path
}
.tbl_leer <- function(path, hoja = NULL) .mtbc_leer_tabla(path, tools::file_ext(path), file.size(path), hoja)
.tbl_sesion <- function(env = parent.frame()) {
  sid <- session_create(); withr::defer(session_delete(sid), envir = env)
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  sid
}
.tbl_subido <- function(sid, path) {
  save_upload(sid, "telefonica_base_cliente", basename(path), readBin(path, "raw", file.size(path)))$file_id
}
# Lo que hace la pantalla: mira las columnas, acepta la propuesta y lee.
.tbl_aceptar <- function(sid, path, hoja = NULL) {
  c <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbl_subido(sid, path), hoja = hoja)
  usos <- stats::setNames(lapply(c$propuesta, `[[`, "uso"), vapply(c$propuesta, `[[`, "", "columna"))
  collection_telefonica_base_cliente_subir(sid, file_id = .tbl_subido(sid, path), usos = usos, hoja = hoja)
}
.tbl_filas_de <- function(r, tipo) Find(function(p) identical(p$tipo, tipo), r$problemas)$filas

test_that("con la tabla en A1 no hay nada que avisar", {
  t <- .tbl_leer(.tbl_xlsx(list(Hoja1 = .tbl_base())))
  expect_equal(t$df, .tbl_base())
  expect_identical(t$filas_excel, 2:31)
  expect_length(t$avisos, 0L)
  expect_identical(t$hojas, "Hoja1")
})

test_that("un título, una fila de grupos o filas en blanco encima no impiden hallar el encabezado", {
  titulo <- .tbl_leer(.tbl_xlsx(list(H = function(poner) { poner("PADRÓN 2026"); poner("Actualizado a noviembre", 2L); poner(.tbl_base(), 4L) })))
  expect_equal(titulo$df, .tbl_base())
  expect_identical(titulo$avisos, "El encabezado está en la fila 4.")
  expect_identical(titulo$filas_excel[[1]], 5L)
  grupos <- .tbl_leer(.tbl_xlsx(list(H = function(poner) {
    poner("DATOS PERSONALES"); poner("CONTACTO", col = 3L); poner("UBICACIÓN", col = 4L); poner(.tbl_base(), 2L)
  })))
  expect_identical(names(grupos$df), names(.tbl_base()))
  blanco <- .tbl_leer(.tbl_xlsx(list(H = function(poner) poner(.tbl_base(), 3L, 2L))))
  expect_equal(blanco$df, .tbl_base())
  expect_identical(blanco$filas_excel[[1]], 4L)
})

test_that("las filas en blanco y las del pie no son personas, y cada problema dice su fila en la hoja", {
  df <- .tbl_base(); df$Celular[20] <- ""
  path <- .tbl_xlsx(list(H = function(poner) {
    poner("PADRÓN 2026"); poner(df[1:15, ], 3L); poner(df[16:30, ], 20L, colNames = FALSE)
    poner("Total", 36L, 2L); poner(30, 36L, 3L); poner("Fuente: registro administrativo de la entidad", 38L)
  }))
  t <- .tbl_leer(path)
  expect_identical(nrow(t$df), 30L)
  expect_identical(t$avisos[[2]], "No se leen las filas 36 y 38, que no son personas.")
  sid <- .tbl_sesion()
  r <- .tbl_aceptar(sid, path)
  # La persona 20 está en la fila 24: título, blanco, encabezado y dos filas en blanco.
  expect_identical(unlist(.tbl_filas_de(r, "sin_telefono")), 24L)
  expect_match(r$avisos[[1]], "fila 3", fixed = TRUE)
  # Corregir las columnas de la base ya leída conserva los números de fila.
  c <- collection_telefonica_base_cliente_columnas(sid)
  usos <- stats::setNames(lapply(c$propuesta, `[[`, "uso"), vapply(c$propuesta, `[[`, "", "columna"))
  expect_identical(unlist(.tbl_filas_de(collection_telefonica_base_cliente_subir(sid, usos = usos), "sin_telefono")), 24L)
})

test_that("una persona incompleta al final de la lista no se confunde con el pie", {
  df <- .tbl_base(); df[30L, c("Nombres", "Celular", "Sede")] <- NA
  t <- .tbl_leer(.tbl_xlsx(list(H = df)))
  expect_identical(nrow(t$df), 30L)
  expect_length(t$avisos, 0L)
})

test_that("se lee la hoja que trae contactos y, si hay varias, se puede elegir", {
  portada <- data.frame(Paso = 1:2, Detalle = c("Llenar", "Enviar"))
  path <- .tbl_xlsx(list(Instrucciones = portada, Docentes = .tbl_base(10L), Estudiantes = .tbl_base(30L)))
  t <- .tbl_leer(path)
  expect_identical(t$hoja, "Docentes")
  expect_identical(t$hojas, c("Docentes", "Estudiantes"))
  sid <- .tbl_sesion()
  c <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbl_subido(sid, path), hoja = "Estudiantes")
  expect_identical(c(c$hoja, c$filas), c("Estudiantes", "30"))
  expect_true(c$preguntar)
  r <- .tbl_aceptar(sid, path, "Estudiantes")
  expect_identical(c(r$hoja, r$filas), c("Estudiantes", "30"))
  # Con la campaña ya configurada, dos hojas con contactos siguen pidiendo elegir.
  expect_true(collection_telefonica_base_cliente_columnas(sid, file_id = .tbl_subido(sid, path))$preguntar)
  canonica <- stats::setNames(.tbl_base(), c("Expediente", "Nombre", "Teléfono 1", "Sede"))
  expect_false(collection_telefonica_base_cliente_columnas(sid, file_id = .tbl_subido(sid, .tbl_xlsx(list(H = canonica))))$preguntar)
  expect_error(.tbl_leer(path, "Egresados"), "no tiene la hoja", class = "api_error")
  # La hoja del formato manda sobre las demás.
  expect_identical(.tbl_leer(.tbl_xlsx(list(Otra = .tbl_base(), `Base del cliente` = .tbl_base())))$hoja, "Base del cliente")
})

test_that("una columna sin encabezado o repetida se lee con un nombre propio", {
  t <- .tbl_leer(.tbl_xlsx(list(H = function(poner) { poner(.tbl_base()); poner("Celular", col = 4L); poner(rep("x", 30L), 2L, 5L) })))
  expect_identical(names(t$df), c("Expediente", "Nombres", "Celular", "Celular (2)", "Columna E"))
  expect_identical(t$avisos, c("La columna E no tiene encabezado.", "\"Celular\" es el nombre de 2 columnas: se distinguen con un número."))
  expect_identical(.mtbc_letra_de_columna(28L), "AB")
})

test_that("dos números en una celda ocupan dos teléfonos, sin pasar los que admite el libro", {
  expect_identical(.mtbc_telefonos_de_celda(c("987654321 / 955 111 222", "01-4567890", "987654321 anexo 12", NA)),
                   list(c("987654321", "955 111 222"), "01-4567890", "987654321 anexo 12", NA_character_))
  df <- .tbl_base(); df$Celular[1:3] <- c("987000001 / 955000001", "987000002; 955000002; 944000002", "987000003 - 955000003")
  df$Fijo <- "014567890"; df$Fijo[4] <- "014567890 y 014567891"
  sid <- .tbl_sesion()
  r <- .tbl_aceptar(sid, .tbl_xlsx(list(H = df)))
  expect_identical(unlist(r$telefonos), paste("Teléfono", 1:4))
  expect_identical(collection_telefonica_config_get(sid)$telefonos, 4L)
  expect_identical(unlist(r$vista_previa[[2]][paste("Teléfono", 1:4)], use.names = FALSE), c("987000002", "014567890", "955000002", "944000002"))
  por <- stats::setNames(vapply(r$columnas_emparejadas, `[[`, "", "del_excel"), vapply(r$columnas_emparejadas, `[[`, "", "columna"))
  expect_identical(unname(por[c("Teléfono 1", "Teléfono 3", "Teléfono 4")]), rep("Celular", 3L))
  expect_true("1 teléfono queda fuera del libro, que admite 4 por caso." %in% unlist(r$avisos))
  expect_null(.tbl_filas_de(r, "telefono_no_numerico"))
})

test_that("un teléfono con prefijo, puntos o paréntesis es el mismo número; uno corto se avisa", {
  expect_identical(.mtbc_telefono_limpio(c("+51 987-654-321", "51987654321", "0051 987654321", "(01) 456.7890", "987654321.0")),
                   c("987654321", "987654321", "987654321", "014567890", "987654321"))
  df <- .tbl_base(); df$Celular[2] <- "51987000001"; df$Celular[5] <- "987"
  sid <- .tbl_sesion()
  r <- .tbl_aceptar(sid, .tbl_xlsx(list(H = df)))
  expect_identical(unlist(.tbl_filas_de(r, "telefono_repetido")), 2:3)
  expect_identical(unlist(.tbl_filas_de(r, "telefono_incompleto")), 6L)
})

test_that("sin una columna que sirva de código se numeran las filas, y el código no cambia al corregir columnas", {
  sid <- .tbl_sesion()
  df <- cbind(.tbl_base()[-1L], DNI = sprintf("4%07d", 1:30))
  path <- .tbl_xlsx(list(H = df))
  r <- .tbl_aceptar(sid, path)
  expect_identical(r$llave, "Código numerado")
  expect_identical(r$vista_previa[[1]][["Código numerado"]], "R1-0001")
  expect_true("DNI" %in% unlist(r$otras_columnas))
  c <- collection_telefonica_base_cliente_columnas(sid)
  usos <- stats::setNames(lapply(c$propuesta, `[[`, "uso"), vapply(c$propuesta, `[[`, "", "columna"))
  expect_identical(collection_telefonica_base_cliente_subir(sid, usos = usos)$vista_previa[[2]][["Código numerado"]], "R1-0002")
  # Si se elige otra columna de código, el numerado no queda en la base.
  usos <- list(`Código numerado` = "ninguno", DNI = "llave", Celular = "telefono")
  r <- collection_telefonica_base_cliente_subir(sid, file_id = .tbl_subido(sid, path), usos = usos)
  expect_identical(r$llave, "DNI")
  expect_false("Código numerado" %in% unlist(r$otras_columnas))
  # La ronda siguiente no repite los códigos de la anterior.
  collection_telefonica_config_put(sid, llave = "Código numerado")
  collection_telefonica_rondas_nueva(sid)
  expect_identical(.tbl_aceptar(sid, path)$vista_previa[[1]][["Código numerado"]], "R2-0001")
})

test_that("un CSV se lee igual, con punto y coma, tildes de Windows y un título encima", {
  path <- tempfile(fileext = ".csv")
  df <- .tbl_base(); df$Sede <- rep(c("Áncash", "Cañete"), 15L)
  lineas <- c("Padrón 2026", "", paste(names(df), collapse = ";"), do.call(paste, c(df, sep = ";")))
  writeBin(iconv(paste0(paste(lineas, collapse = "\r\n"), "\r\n"), "UTF-8", "CP1252", toRaw = TRUE)[[1]], path)
  t <- .tbl_leer(path)
  expect_equal(t$df, df)
  expect_identical(t$filas_excel[[1]], 4L)
  sid <- .tbl_sesion()
  expect_identical(.tbl_aceptar(sid, path)$filas, 30L)
})

test_that("una base que no es la que espera la campaña propone sus propios estratos y cuenta los números por celda", {
  sid <- .tbl_sesion()
  collection_telefonica_config_put(sid, llave = "Código de usuario", estratos = list("Región"), telefonos = 1L)
  df <- .tbl_base(); df$Celular[3] <- "987000003 / 955000003"
  propuesta <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbl_subido(sid, .tbl_xlsx(list(H = df))))$propuesta
  por <- stats::setNames(propuesta, vapply(propuesta, `[[`, "", "columna"))
  expect_identical(por$Sede$uso, "estrato")
  expect_identical(c(por$Celular$uso, por$Celular$motivo), c("telefono", "Hasta 2 números por celda"))
  expect_identical(por$Celular$numeros, 2L)
  # Si trae el código de la campaña, los estratos ya decididos no se amplían solos.
  names(df)[1] <- "Código de usuario"
  propuesta <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbl_subido(sid, .tbl_xlsx(list(H = df))))$propuesta
  expect_identical(propuesta[[4]]$uso, "ninguno")
})

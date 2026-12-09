# Archivos reales que llegaban mal a Carga (medido 2026-12-09). Todo sintético.

.cal_tmp <- function(ext, contenido = NULL, bytes = NULL) {
  ruta <- withr::local_tempfile(fileext = paste0(".", ext), .local_envir = parent.frame())
  if (!is.null(bytes)) writeBin(bytes, ruta) else writeBin(charToRaw(contenido), ruta)
  ruta
}

.cal_error <- function(expr) tryCatch({ expr; NULL }, error = function(e) e)

test_that("un CSV de Excel en español (Windows-1252 y punto y coma) se lee entero", {
  # "mañana" y "Perú" en Windows-1252: antes el texto se cortaba en la primera tilde.
  texto <- iconv("sexo;edad;comentario\n1;20;mañana\n2;31;Perú, Lima\n", from = "UTF-8", to = "CP1252", toRaw = TRUE)[[1]]
  ruta <- .cal_tmp("csv", bytes = texto)
  df <- .read_csv_data(ruta)
  expect_identical(names(df), c("sexo", "edad", "comentario"))
  expect_identical(df$comentario, c("mañana", "Perú, Lima"))
  expect_identical(df$edad, c(20L, 31L))
})

test_that("el BOM de 'CSV UTF-8' no ensucia el primer encabezado", {
  ruta <- .cal_tmp("csv", bytes = c(as.raw(c(0xef, 0xbb, 0xbf)), charToRaw("sexo,edad\n1,20\n")))
  expect_identical(names(.read_csv_data(ruta)), c("sexo", "edad"))
})

test_that("el separador se detecta fuera de comillas y se respeta si se pasa", {
  expect_identical(.csv_separador("a;b;\"c, d\"\n1;2;3"), ";")
  expect_identical(.csv_separador("a,b,\"c; d\"\n1,2,3"), ",")
  expect_identical(.csv_separador("a\tb\tc\n"), "\t")
  expect_identical(.csv_separador("solo"), ",")
  ruta <- .cal_tmp("csv", "a;b\n1;2\n")
  expect_identical(ncol(.csv_leer_crudo(ruta, sep = ",")), 1L)
})

test_that("los ceros iniciales se conservan con el lector nuevo", {
  ruta <- .cal_tmp("csv", "ubigeo;n\n080105;1\n150101;2\n")
  expect_identical(.read_csv_data(ruta)$ubigeo, c("080105", "150101"))
})

test_that("un CSV vacío dice que está vacío, con 400", {
  e <- .cal_error(.read_csv_data(.cal_tmp("csv", bytes = raw(0))))
  expect_s3_class(e, "api_error")
  expect_identical(e$status, 400)
  expect_identical(e$code, "E_DATA_ILEGIBLE")
  expect_match(conditionMessage(e), "vacío")
  e2 <- .cal_error(.carga_leer_respuestas_sin_memoria(.cal_tmp("csv", "\n\n"), "csv", "vista_previa"))
  expect_match(conditionMessage(e2), "vacío")
})

test_that("unas comillas sin cerrar no se tragan el resto del archivo en silencio", {
  ruta <- .cal_tmp("csv", "a,b\n1,\"abierta\n2,x\n3,y\n")
  e <- .cal_error(.read_csv_data(ruta))
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_DATA_ILEGIBLE")
})

test_that("un Excel o un .sav dañados son un problema del archivo (400), no un error interno", {
  for (ext in c("xlsx", "xls", "sav")) {
    ruta <- .cal_tmp(ext, "esto no es un archivo de datos")
    for (lector in c("vista_previa", "alta")) {
      e <- .cal_error(suppressMessages(.carga_leer_respuestas_sin_memoria(ruta, ext, lector)))
      expect_s3_class(e, "api_error")
      expect_identical(e$status, 400)
      expect_identical(e$code, "E_DATA_ILEGIBLE")
      expect_false(grepl(ruta, conditionMessage(e), fixed = TRUE))
    }
  }
})

test_that("una extensión no soportada conserva su propio código", {
  e <- .cal_error(.carga_leer_respuestas_sin_memoria(.cal_tmp("txt", "x"), "txt", "vista_previa"))
  expect_identical(e$code, "E_UNSUPPORTED_EXT")
})

# --- Formularios ------------------------------------------------------------

.cal_form <- function(survey, choices = NULL) {
  ruta <- withr::local_tempfile(fileext = ".xlsx", .local_envir = parent.frame())
  hojas <- list(survey = survey)
  if (!is.null(choices)) hojas$choices <- choices
  openxlsx::write.xlsx(hojas, ruta)
  ruta
}
.cal_choices <- data.frame(list_name = c("sexo", "sexo"), name = c("1", "2"), label = c("Hombre", "Mujer"))

.cal_cargar <- function(ruta) .carga_instrumento_utilizable(leer_instrumento_xlsform(ruta))

test_that("un formulario sin columna name dice qué falta (400, no error interno)", {
  ruta <- .cal_form(data.frame(type = "integer", label = "Edad"), .cal_choices)
  e <- .cal_error(.cal_cargar(ruta))
  expect_identical(e$status, 400)
  expect_identical(e$code, "E_XLSFORM_SURVEY_INVALIDO")
  expect_match(conditionMessage(e), "\"name\"")
})

test_that("un formulario sin hoja choices sirve si no tiene preguntas de opciones", {
  ruta <- .cal_form(data.frame(type = c("integer", "text"), name = c("edad", "obs"), label = c("Edad", "Obs")))
  inst <- .cal_cargar(ruta)
  expect_identical(nrow(inst$choices), 0L)
})

test_that("un formulario sin preguntas se rechaza con la causa", {
  sin_filas <- .cal_form(data.frame(type = character(0), name = character(0), label = character(0)), .cal_choices)
  expect_match(conditionMessage(.cal_error(.cal_cargar(sin_filas))), "no tiene preguntas")
  solo_notas <- .cal_form(data.frame(type = c("note", "calculate"), name = c("n1", "c1"), label = c("Hola", "")), .cal_choices)
  expect_match(conditionMessage(.cal_error(.cal_cargar(solo_notas))), "no tiene preguntas")
})

test_that("una pregunta con una lista que no existe se nombra", {
  ruta <- .cal_form(data.frame(type = c("select_one sexo", "select_multiple colores"), name = c("p1", "p2"), label = c("a", "b")),
                    .cal_choices)
  e <- .cal_error(.cal_cargar(ruta))
  expect_identical(e$code, "E_XLSFORM_SURVEY_INVALIDO")
  expect_match(conditionMessage(e), "\"p2\" \\(lista \"colores\"\\)")
  expect_false(grepl("\"p1\"", conditionMessage(e)))
})

test_that("or_other y select_one_from_file no cuentan como lista faltante", {
  ruta <- .cal_form(data.frame(type = c("select_one sexo or_other", "select_one_from_file distritos.csv"),
                               name = c("p1", "p2"), label = c("a", "b")), .cal_choices)
  expect_no_error(.cal_cargar(ruta))
})

test_that("nombres repetidos en el mismo grupo se rechazan; en grupos distintos no", {
  mismo <- .cal_form(data.frame(type = c("integer", "text", "integer"), name = c("edad", "obs", "Edad"),
                                label = c("a", "b", "c")), .cal_choices)
  e <- .cal_error(.cal_cargar(mismo))
  expect_match(conditionMessage(e), "repite un nombre")
  distintos <- .cal_form(data.frame(
    type = c("begin_group", "integer", "end_group", "begin repeat", "integer", "end repeat"),
    name = c("g1", "edad", "", "r1", "edad", ""), label = c("G1", "a", "", "R1", "b", "")
  ), .cal_choices)
  expect_no_error(.cal_cargar(distintos))
})

test_that("enumerar corta a cinco y dice cuántos más", {
  expect_identical(.carga_enumerar("a"), "a")
  expect_identical(.carga_enumerar(c("a", "b")), "a y b")
  expect_identical(.carga_enumerar(letters[1:7]), "a, b, c, d y e (y 2 más)")
})

test_that("un encabezado entre comillas con salto de línea no confunde el separador", {
  f <- tempfile(fileext = ".csv")
  on.exit(unlink(f), add = TRUE)
  writeLines(c("\"Pregunta de\nvarias líneas\";edad;sexo", "a;30;1", "b;41;2"), f, useBytes = TRUE)
  texto <- .csv_texto_utf8(f)
  expect_identical(.csv_separador(texto), ";")
  df <- .read_csv_data(f, check.names = FALSE)
  expect_identical(ncol(df), 3L)
  expect_identical(df$edad, c(30L, 41L))
})

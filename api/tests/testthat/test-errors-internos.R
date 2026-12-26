# Lo que la persona puede corregir lleva causa y salida. Lo interno comparte un mensaje y su texto va en `tecnico`.

.res_falsa <- function() new.env(parent = emptyenv())

test_that("un pedido mal armado llega con el mensaje común y el texto original aparte", {
  err <- tryCatch(stop_api(400, "E_MISSING_FILE_ID", "Falta 'file_id' en el body."), error = identity)
  res <- .res_falsa()
  expect_message(payload <- handle_api_error(NULL, res, err), "E_MISSING_FILE_ID [0-9A-F]{8}: Falta 'file_id'")
  expect_equal(res$status, 400)
  expect_identical(payload$error$code, "E_MISSING_FILE_ID")
  expect_match(payload$error$message, "^La app no pudo completar esta acción \\(ref\\. [0-9A-F]{8}\\)\\.")
  expect_false(grepl("file_id", payload$error$message, fixed = TRUE))
  expect_identical(payload$error$tecnico, "Falta 'file_id' en el body.")
})

test_that("un mensaje para la persona pasa igual, también si nombra su variable", {
  mensajes <- c(
    "Elige el archivo del cronograma.",
    "La variable edad_rango no existe en la base.",
    "La variable 'grupo_edad' no tiene datos.",
    "La columna \"file_id\" de tu archivo está vacía.",
    "El reporte necesita Quarto y no está instalado en esta computadora."
  )
  for (mensaje in mensajes) {
    payload <- handle_api_error(NULL, .res_falsa(), tryCatch(stop_api(400, "E_X", mensaje), error = identity))
    expect_identical(payload$error$message, mensaje)
    expect_null(payload$error$tecnico)
  }
})

# Los textos fijos que acompañan a un código E_*, unidos como los arma sprintf o paste0.
.mensajes_del_motor <- function(dir_r) {
  salida <- list()
  vacio <- function(e) is.symbol(e) && !nzchar(as.character(e))
  texto <- function(e) {
    if (is.character(e)) return(paste(e, collapse = " "))
    # La condición de un if no es parte del mensaje.
    if (is.call(e) && identical(e[[1]], quote(`if`))) e <- e[-2]
    if (is.call(e)) return(paste(unlist(lapply(as.list(e)[-1], texto)), collapse = " "))
    ""
  }
  caminar <- function(e, archivo) {
    if (!is.call(e) && !is.pairlist(e)) return(invisible())
    partes <- Filter(function(x) !is.null(x) && !vacio(x), as.list(e))
    if (is.call(e) && identical(partes[[1]], quote(stop_api)) && length(partes) >= 4L) {
      salida[[length(salida) + 1L]] <<- c(archivo, trimws(gsub("\\s+", " ", texto(partes[[4]]))))
    }
    for (x in partes) caminar(x, archivo)
  }
  for (ruta in .fuentes_r_con(dir_r, "stop_api")) {
    for (e in as.list(parse(ruta, keep.source = FALSE, encoding = "UTF-8"))) caminar(e, basename(ruta))
  }
  do.call(rbind, salida)
}

test_that("ningún mensaje del motor nombra un campo interno sin tratarse como interno", {
  dir_r <- testthat::test_path("..", "..", "R")
  skip_if_not(dir.exists(dir_r))
  mensajes <- .mensajes_del_motor(dir_r)
  expect_gt(nrow(mensajes), 1500L)
  propio <- gsub("\"[^\"]*\"|«[^»]*»", " ", mensajes[, 2])
  nombra <- grepl("[a-z]+_[a-z]|`|'[a-z_]+'|/api/|\\b(must|field)\\b|\\b(GET|POST) ", propio, perl = TRUE)
  interno <- vapply(mensajes[, 2], mensaje_es_interno, logical(1))
  # Nombres de columnas y códigos que la persona ve en su propio archivo.
  suyos <- grepl("se probaron _uuid|CAPACITACION, prueba_interna", mensajes[, 2])
  pendientes <- unique(paste(mensajes[, 1], mensajes[, 2], sep = ": ")[nombra & !interno & !suyos])
  expect_identical(pendientes, character())
})

test_that("un Excel elegido en el lugar equivocado se reconoce", {
  skip_if_not_installed("openxlsx")
  escribir <- function(x) {
    ruta <- withr::local_tempfile(fileext = ".xlsx", .local_envir = parent.frame())
    openxlsx::write.xlsx(x, ruta)
    ruta
  }
  base <- escribir(list(Docentes = data.frame(nombre = c("a", "b"), curso = 1:2, turno = "x")))
  err <- tryCatch(.xlsform_editor_assert_xlsform_shape(base), error = identity)
  expect_identical(err$code, "E_NOT_AN_XLSFORM")
  expect_match(conditionMessage(err), "es una base de datos, no un cuestionario. La hoja \"Docentes\" tiene 2 filas y 3 columnas.", fixed = TRUE)
  expect_identical(err$details$archivo$tipo, "base")
  # Como respuestas, esa misma base se lee.
  expect_equal(nrow(.read_data_any_path(base, "xlsx")), 2L)

  formulario <- escribir(list(survey = data.frame(type = "text", name = "p1", label = "P1"),
                              choices = data.frame(list_name = "l", name = 1, label = "Sí")))
  expect_silent(.xlsform_editor_assert_xlsform_shape(formulario))
  err <- tryCatch(.read_data_any_path(formulario, "xlsx"), error = identity)
  expect_identical(err$code, "E_DATA_ES_CUESTIONARIO")

  roto <- withr::local_tempfile(fileext = ".xlsx")
  writeLines("no es un excel", roto)
  err <- tryCatch(.xlsform_editor_assert_xlsform_shape(roto), error = identity)
  expect_identical(err$details$archivo$tipo, "ilegible")
})

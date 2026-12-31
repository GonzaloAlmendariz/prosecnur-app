# Preguntas cuyo nombre pasa de 31 caracteres, el máximo de una hoja de Excel.
#
# La plantilla recorta el nombre de la hoja y el puente buscaba el nombre
# completo: la pregunta quedaba en `omitidas` y su codificación no llegaba a la
# base. Los datos de este archivo son inventados.

source("setup-load-all.R")

# Los nombres comparten sus primeros 31 caracteres, también con su texto "Otro".
.nl_raiz <- "satisfaccion_servicio_transporte_"
.nl <- list(
  padre = paste0(.nl_raiz, "medio"), padre_txt = paste0(.nl_raiz, "medio_otro"),
  hijo = paste0(.nl_raiz, "turno"), hijo_txt = paste0(.nl_raiz, "turno_otro"),
  sm = paste0(.nl_raiz, "motivos"), sm_txt = paste0(.nl_raiz, "motivos_otro"),
  texto = paste0(.nl_raiz, "opinion"), entero = paste0(.nl_raiz, "minutos")
)

.nl_sesion <- function() {
  survey <- data.frame(
    type = c("select_one l1", "text", "select_one l2", "text", "select_multiple l3", "text", "text", "integer"),
    name = unlist(.nl, use.names = FALSE),
    label = c("Medio", "Otro medio", "Turno", "Otro turno", "Motivos", "Otro motivo", "Opinión", "Minutos"),
    stringsAsFactors = FALSE
  )
  choices <- data.frame(
    list_name = rep(c("l1", "l2", "l3"), each = 3), name = rep(c("1", "2", "77"), 3),
    label = c("Bus", "Tren", "Otro", "Mañana", "Tarde", "Otro", "Costo", "Tiempo", "Otro"),
    stringsAsFactors = FALSE
  )
  data <- data.frame(
    `_uuid` = sprintf("u%d", 1:4),
    a = c("1", "77", "2", "77"), b = c(NA, "mototaxi", NA, "Mototaxi"),
    c = c("77", "1", "77", "2"), d = c("noche", NA, "madrugada", NA),
    e = c("1 77", "2", "77", "1 2"), f = c("comodidad", NA, "Comodidad", NA),
    g = c("todo bien", NA, "falta limpieza", "Todo bien"), h = c(10, 20, 40, 50),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  names(data)[-1] <- unlist(.nl, use.names = FALSE)
  data[paste0(.nl$sm, "/", c("1", "2", "77"))] <- list(c(1, 0, 0, 1), c(0, 1, 0, 1), c(1, 0, 1, 0))

  td <- tempfile("codif-nombre-largo-")
  dir.create(td)
  inst_path <- file.path(td, "inst.xlsx")
  data_path <- file.path(td, "data.xlsx")
  openxlsx::write.xlsx(list(survey = survey, choices = choices), inst_path)
  openxlsx::write.xlsx(data, data_path)
  sid <- session_create()
  save_upload(sid, "xlsform", "inst.xlsx", readBin(inst_path, "raw", n = file.info(inst_path)$size))
  save_upload(sid, "data", "data.xlsx", readBin(data_path, "raw", n = file.info(data_path)$size))

  rows <- .familias_rows_from_df(.familias_suggest_tibble(sid))
  for (i in seq_along(rows)) {
    p <- rows[[i]]$parent
    if (identical(p, .nl$padre)) { rows[[i]]$modo_so <- "padre"; rows[[i]]$text_col <- .nl$padre_txt }
    if (identical(p, .nl$hijo)) { rows[[i]]$modo_so <- "hijo"; rows[[i]]$text_col <- .nl$hijo_txt }
    if (identical(p, .nl$sm)) {
      rows[[i]]$text_col <- .nl$sm_txt
      rows[[i]]$other_dummy_col <- paste0(.nl$sm, "/77")
    }
    if (p %in% c(.nl$padre_txt, .nl$hijo_txt, .nl$sm_txt)) rows[[i]]$use <- FALSE
  }
  codif_set(sid, "familias_draft", list(rows = rows, source = "test"))
  grupo <- function(codigo, etiqueta, respuestas = character(0), regla = NULL) {
    list(list(codigo = codigo, etiqueta = etiqueta, origen = "nuevo",
              respuestas = as.list(respuestas), regla = regla))
  }
  codif_set(sid, "grupos_recod", stats::setNames(list(
    grupo("3", "Mototaxi", c("mototaxi", "Mototaxi")),
    grupo("8", "Noche", "noche"),
    grupo("3", "Comodidad", c("comodidad", "Comodidad")),
    grupo("1", "Conforme", c("todo bien", "Todo bien")),
    grupo("1", "Hasta 30", regla = list(tipo = "lte", value = 30))
  ), c(.nl$padre, .nl$hijo, .nl$sm, .nl$texto, .nl$entero)))
  sid
}

test_that("las preguntas de nombre largo se codifican, cada una con su propia hoja", {
  sid <- .nl_sesion()
  on.exit(session_delete(sid), add = TRUE)
  cap <- new.env()
  testthat::local_mocked_bindings(
    job_submit = function(sid, kind, func, args, on_complete, ...) {
      cap$func <- func
      cap$args <- args
      "job-falso"
    }
  )
  respuesta <- .bv_call(mount_codificacion, "POST", "/api/codificacion/aplicar", sid)
  expect_true(isTRUE(respuesta$ok), info = paste(unlist(respuesta$error), collapse = " "))
  expect_length(respuesta$omitidas, 0L)

  salida <- suppressMessages(do.call(cap$func, cap$args))
  base <- as.data.frame(readxl::read_excel(salida$data_out, col_types = "text"),
                        stringsAsFactors = FALSE, check.names = FALSE)
  recod <- function(v) base[[paste0(v, "_recod")]]
  expect_identical(recod(.nl$padre), c("1", "3", "2", "3"))
  expect_identical(recod(.nl$hijo_txt)[1], "8")
  expect_identical(recod(.nl$sm), c("1 3", "2", "3", "1 2"))
  expect_identical(recod(.nl$texto)[c(1, 4)], c("1", "1"))
  expect_identical(recod(.nl$entero)[1:2], c("1", "1"))

  # Las etiquetas nuevas llegan al instrumento desde la hoja de cada pregunta.
  opciones <- readxl::read_excel(salida$inst_out, sheet = "choices", col_types = "text")
  rotulos <- unlist(opciones[grepl("^label", names(opciones))], use.names = FALSE)
  expect_true(all(c("Mototaxi", "Noche", "Comodidad", "Conforme", "Hasta 30") %in% rotulos))

  # Los enlaces de NAVEGACION apuntan a hojas que existen.
  wb <- openxlsx::loadWorkbook(cap$args$codes_path)
  formulas <- wb$worksheets[[which(names(wb) == "NAVEGACION")]]$sheet_data$f
  destinos <- regmatches(formulas, regexpr("(?<=#&apos;).+?(?=&apos;)", formulas, perl = TRUE))
  expect_length(unique(destinos), 5L)
  expect_true(all(destinos %in% names(wb)))
})

test_that("la hoja se elige por su encabezado cuando el nombre recortado se repite", {
  larga <- paste0(strrep("a", 31), c("_uno", "_dos", "_tres"))
  hojas <- .codif_hojas_asignar(larga[1:2])
  expect_identical(hojas, c(strrep("a", 31), paste0(strrep("a", 27), " (1)")))
  filas <- stats::setNames(list(c("_uuid", larga[1], "otra"), c("_uuid", larga[2])), hojas)
  buscar <- function(v) .codif_hoja_de_variable(hojas, v, function(h) filas[[h]])
  expect_identical(buscar(larga[1]), hojas[1])
  expect_identical(buscar(larga[2]), hojas[2])
  # Una pregunta sin hoja no toma la de otra.
  expect_identical(buscar(larga[3]), NA_character_)
  # Un nombre corto se resuelve sin leer encabezados.
  expect_identical(.codif_hoja_de_variable(c("P1", "P10"), "p1", function(h) stop("no")), "P1")
  # Excel no distingue mayúsculas.
  expect_identical(.codif_hojas_asignar(c("p1", "P1")), c("p1", "P1 (1)"))
})

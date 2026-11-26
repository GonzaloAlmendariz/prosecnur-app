# Los pares columna -> nombre en el archivo llegan al cliente con sus nombres.

.cvj_enviado <- function(payload) {
  jsonlite::fromJSON(jsonlite::toJSON(payload, auto_unbox = TRUE, null = "null", na = "null"),
                     simplifyVector = FALSE)
}

.cvj_preview <- function(inst, datos, ext) {
  ruta <- function(x) system.file("samples", x, package = "prosecnurapp")
  read_data_preview(ruta(datos), ext, instrumento = reporte_instrumento(path = ruta(inst)))
}

.cvj_atomicos_con_nombre <- function(o) {
  if (is.atomic(o)) return(!is.null(names(o)))
  any(vapply(o, .cvj_atomicos_con_nombre, logical(1)))
}

test_that("un solo alias llega como objeto y no como texto", {
  n <- .cvj_enviado(.cvj_preview("demo_instrumento.xlsx", "demo_data.xlsx", "xlsx"))$normalizacion
  expect_identical(n$alias_columns, list(incidencias = "incidencias_001"))
})

test_that("varios alias llegan cada uno con su columna y lo vacío es un objeto", {
  p <- .cvj_preview("acreditacion/docentes_inst.xlsx", "acreditacion/docentes_data.sav", "sav")
  n <- .cvj_enviado(p)$normalizacion
  expect_length(n$alias_columns, 90L)
  expect_identical(n$alias_columns$sexo, "Sexo")
  expect_match(as.character(jsonlite::toJSON(p$normalizacion["single_child_collapse_columns"], auto_unbox = TRUE)),
               '{"single_child_collapse_columns":{}}', fixed = TRUE)
})

test_that("una matriz de una fila colapsada llega con su columna", {
  carpeta <- tempfile("cvj"); dir.create(carpeta)
  p <- file.path(carpeta, "d.csv")
  utils::write.csv(data.frame(p17_1 = c(1, 2)), p, row.names = FALSE)
  inst <- list(survey = data.frame(type = "select_one e", name = "p17", label = "P17", list_name = "e"),
               choices = data.frame(list_name = "e", name = c("1", "2"), label = c("a", "b")))
  n <- .cvj_enviado(read_data_preview(p, "csv", instrumento = inst))$normalizacion
  expect_identical(n$single_child_collapse_columns, list(p17 = "p17_1"))
})

test_that("la vista previa no lleva otro vector atómico con nombres", {
  for (caso in list(c("demo_instrumento.xlsx", "demo_data.xlsx", "xlsx"),
                    c("acreditacion/docentes_inst.xlsx", "acreditacion/docentes_data.sav", "sav"))) {
    p <- .cvj_preview(caso[1], caso[2], caso[3])
    expect_gt(length(p$columnas), 5L)
    expect_false(.cvj_atomicos_con_nombre(p))
  }
  expect_true(.cvj_atomicos_con_nombre(list(a = list(b = c(x = "1")))))
})

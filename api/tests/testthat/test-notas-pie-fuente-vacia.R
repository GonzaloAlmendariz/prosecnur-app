# Fuente sin declarar (checklist Procesamiento segunda pasada, X7).
#
# Decisión de Gonzalo (2026-11-14): si el estudio no declara su fuente, los
# entregables salen sin la línea "Fuente:". El motor no pone una por su cuenta.
# Una fuente declarada sale igual que antes.

.fv_fixture <- function() {
  data <- data.frame(
    p1 = rep(c("a", "b"), length.out = 40),
    edad = rep(c(20, 30, 40, 50), length.out = 40),
    sexo = rep(c("m", "h"), each = 20),
    stringsAsFactors = FALSE
  )
  instrumento <- list(
    survey = data.frame(
      name = c("p1", "edad", "sexo"),
      type = c("select_one si_no", "integer", "select_one sexo"),
      label = c("Pregunta uno", "Edad", "Sexo"),
      stringsAsFactors = FALSE
    ),
    choices = data.frame(
      list_name = c("si_no", "si_no", "sexo", "sexo"),
      name = c("a", "b", "m", "h"),
      label = c("Sí", "No", "Mujer", "Hombre"),
      stringsAsFactors = FALSE
    )
  )
  list(data = data, instrumento = instrumento)
}

.fv_celdas <- function(path, sheet) {
  raw <- openxlsx::read.xlsx(path, sheet = sheet, colNames = FALSE,
                             skipEmptyRows = FALSE, skipEmptyCols = FALSE)
  v <- unlist(lapply(raw, as.character), use.names = FALSE)
  v[!is.na(v)]
}

.fv_col1 <- function(path, sheet) {
  raw <- openxlsx::read.xlsx(path, sheet = sheet, colNames = FALSE,
                             skipEmptyRows = FALSE, skipEmptyCols = FALSE)
  v <- as.character(raw[[1]])
  v[is.na(v)] <- ""
  v
}

test_that("normalizar no inventa una fuente", {
  expect_identical(.notas_pie_normalizar(NULL)$fuente, "")
  expect_identical(.notas_pie_normalizar(list(fuente = "   "))$fuente, "")
  expect_identical(.notas_pie_normalizar(list(base_defecto = "Todos"))$fuente, "")
  # Una fuente declarada se conserva, también la que guardó el autosave.
  expect_identical(.notas_pie_normalizar(list(fuente = "Pulso PUCP"))$fuente, "Pulso PUCP")
  expect_identical(.notas_pie_normalizar(list(fuente = "Encuesta 2026"))$fuente, "Encuesta 2026")
  # El argumento explícito de los motores sigue sirviendo de respaldo.
  expect_identical(.notas_pie_normalizar(NULL, fuente_defecto = "Otra")$fuente, "Otra")
})

test_that("las líneas de pie omiten Fuente cuando no está declarada", {
  expect_identical(.notas_pie_linea_fuente(""), character(0))
  expect_identical(.notas_pie_linea_fuente(NULL), character(0))
  expect_identical(.notas_pie_linea_fuente("Encuesta 2026"), "Fuente: Encuesta 2026.")
  expect_identical(.notas_pie_linea_fuente("Encuesta 2026", cerrar = FALSE), "Fuente: Encuesta 2026")

  expect_identical(.freq_notas_archivo("", ""), character(0))
  expect_identical(.freq_notas_archivo("", "Todos"), "Base: Todos.")
  expect_identical(.freq_notas_archivo("Encuesta", "Todos"), c("Fuente: Encuesta.", "Base: Todos."))

  expect_identical(.notas_pie_lineas_frecuencias(list(), "p1"), character(0))
  expect_identical(.notas_pie_lineas_frecuencias(list(base_defecto = "Todos"), "p1"), "Base: Todos")

  expect_identical(.notas_pie_linea_cruces(""), character(0))
  expect_identical(.notas_pie_linea_cruces("", "total de encuestados"),
                   "Base: total de encuestados. Porcentajes por columna.")
  expect_identical(.notas_pie_linea_cruces("Encuesta", "total de encuestados"),
                   "Fuente: Encuesta. Base: total de encuestados. Porcentajes por columna.")

  pie <- .cruces_lineas_pie(list(), "p1", character(0))
  expect_length(pie, 0L)
  pie <- .cruces_lineas_pie(list(por_cruce = list(sexo = "Nota de sexo.")), "p1", "sexo",
                            list(sexo = list(labels = c("Mujer", "Hombre"), s_lbl = "Sexo", n_sin_peso = c(20, 20))))
  expect_identical(as.character(pie), "Nota de sexo.")
})

test_that("frecuencias sin fuente no escribe la línea y con fuente escribe la declarada", {
  skip_if_not_installed("openxlsx")
  fx <- .fv_fixture()
  out0 <- tempfile(fileext = ".xlsx")
  out1 <- tempfile(fileext = ".xlsx")
  on.exit(unlink(c(out0, out1)), add = TRUE)
  args <- list(
    data = fx$data, instrumento = fx$instrumento,
    secciones = list(General = c("p1", "edad")), numericas = "edad",
    orden = "original", incluir_secciones = FALSE, ficha_tecnica = FALSE
  )
  do.call(reporte_frecuencias, c(args, list(path_xlsx = out0)))
  do.call(reporte_frecuencias, c(args, list(path_xlsx = out1, notas = list(fuente = "Encuesta 2026"))))

  c0 <- .fv_celdas(out0, "Frecuencias")
  expect_false(any(grepl("Fuente", c0, fixed = TRUE)))
  expect_false(any(grepl("Pulso PUCP", c0, fixed = TRUE)))
  expect_true(any(c0 == "Pregunta uno"))

  c1 <- .fv_col1(out1, "Frecuencias")
  expect_identical(sum(c1 == "Fuente: Encuesta 2026."), 2L)
  # Debajo del total va la base de la tabla. Sin la fuente, la tabla siguiente sube una fila y deja una en blanco.
  q0 <- .fv_col1(out0, "Frecuencias")
  t0 <- which(q0 == "Total")
  e0 <- which(q0 == "Edad")
  expect_identical(q0[t0[1] + 1L], "Respondieron 40 de 40 casos (100.0 %).")
  expect_identical(e0, t0[1] + 3L)
})

test_that("cruces sin fuente no escribe la línea y con fuente escribe la declarada", {
  skip_if_not_installed("openxlsx")
  fx <- .fv_fixture()
  out0 <- tempfile(fileext = ".xlsx")
  out1 <- tempfile(fileext = ".xlsx")
  on.exit(unlink(c(out0, out1)), add = TRUE)
  args <- list(
    data = fx$data, instrumento = fx$instrumento,
    SECCIONES = list(General = c("p1", "edad")), cruces = "sexo", numericas = "edad",
    show_sig = FALSE, incluir_secciones = FALSE, ficha_tecnica = FALSE
  )
  suppressWarnings(do.call(reporte_cruces, c(args, list(path_xlsx = out0))))
  suppressWarnings(do.call(reporte_cruces, c(args, list(path_xlsx = out1, notas = list(fuente = "Encuesta 2026")))))

  c0 <- .fv_celdas(out0, "Cruces")
  expect_false(any(grepl("Fuente", c0, fixed = TRUE)))
  expect_false(any(grepl("Pulso PUCP", c0, fixed = TRUE)))

  c1 <- .fv_col1(out1, "Cruces")
  expect_identical(sum(c1 == "Fuente: Encuesta 2026"), 2L)
})

test_that("tablas multibase usan la fuente declarada y sin ella no escriben la línea", {
  skip_if_not_installed("openxlsx")
  data <- data.frame(pais = c("Mexico", "Peru", "Mexico", "Peru"),
                     p1 = c("a", "b", "b", "a"), stringsAsFactors = FALSE)
  inst <- list(
    survey = data.frame(type = c("select_one pais_op", "select_one si_no"), name = c("pais", "p1"),
                        label = c("País", "Pregunta uno"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = c("pais_op", "pais_op", "si_no", "si_no"),
                         name = c("Mexico", "Peru", "a", "b"), label = c("Mexico", "Peru", "Sí", "No"),
                         stringsAsFactors = FALSE)
  )
  meta <- list(multi_integrated = list(origin_key_name = "pais", origins = list(
    list(id = "mx", key_value = "Mexico", label = "Mexico"),
    list(id = "pe", key_value = "Peru", label = "Peru"))))
  cfg <- .analitica_default_config()
  cfg$frecuencias$orden <- "original"
  generar <- function(fuente) {
    cfg$notas$fuente <- fuente
    out <- tempfile(fileext = ".xlsx")
    .analitica_multibase_export_data(data = data, inst = inst, cfg = cfg, meta = meta, path_xlsx = out)
    out
  }
  hojas <- c("Global", "Mexico", "Peru")

  sin <- generar("")
  on.exit(unlink(sin), add = TRUE)
  for (h in hojas) {
    cel <- .fv_celdas(sin, h)
    expect_false(any(grepl("Fuente", cel, fixed = TRUE)), info = h)
  }

  con <- generar("Encuesta 2026")
  on.exit(unlink(con), add = TRUE)
  for (h in hojas) {
    cel <- .fv_celdas(con, h)
    expect_true(any(startsWith(cel, "Fuente: Encuesta 2026")), info = h)
    expect_false(any(grepl("Pulso PUCP", cel, fixed = TRUE)), info = h)
  }
})

test_that("dimensiones sin fuente omiten la fila Fuente de la metodología", {
  df0 <- .dim_metodologia_df(data = data.frame(x = 1), fuente = "")
  expect_false("source" %in% df0[[1]])
  df1 <- .dim_metodologia_df(data = data.frame(x = 1), fuente = "Encuesta 2026")
  expect_true(any(df1[[1]] == "source"))
})

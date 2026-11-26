# Exportación de la base cuando trae códigos que no están en las opciones del
# formulario (Polarización 2026, entregas del 8 y 10 de julio).
#
# El cuestionario traía NS/NR = 0; el procesamiento lo llevó al estándar de la
# casa (94) y las opciones del formulario siguieron con el 0. La base SPSS salió
# con 142 de 305 variables como Cadena, 139 sin etiquetas, ninguna con perdidos
# declarados y 291 con medida nominal, mientras el libro de códigos de la misma
# entrega sí rotulaba el 94.
#
# Un caso por contrato:
#   (a) una pregunta cerrada nunca sale como Cadena en silencio;
#   (b) SAV, Excel, CSV y libro de códigos rotulan con la misma fuente;
#   (c) NS/NR, no aplica y valor perdido se declaran perdidos de usuario;
#   (d) el nivel de medida sale de la lista, no de `measure_sugerida`, y la
#       sintaxis .sps dice lo mismo que el .sav.

.fl_inst <- function() {
  survey <- data.frame(
    type = c("integer", "select_one esc10", "select_one acuerdo", "select_one sexo", "integer"),
    name = c("num_encuesta", "p3", "p5", "sexo", "edad"),
    label = c("Número de encuesta", "Frecuencia con que conversa de política",
              "Acuerdo con la frase", "Sexo", "Edad"),
    stringsAsFactors = FALSE
  )
  choices <- data.frame(
    list_name = c(rep("esc10", 11), rep("acuerdo", 6), rep("sexo", 2)),
    name = c(as.character(1:10), "0", "1", "2", "3", "4", "88", "99", "1", "2"),
    label = c("Nada frecuente", as.character(2:9), "Muy frecuente", "NS/NR",
              "Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo",
              "No aplica", "NS/NR", "Hombre", "Mujer"),
    stringsAsFactors = FALSE
  )
  list(survey = survey, choices = choices)
}

# La base ya procesada: el NS/NR del cuestionario (0 en p3, 99 en p5) pasó a 94.
# Llega como texto y sin etiquetas, que es como la entrega el armado del panel.
.fl_datos <- function() {
  data.frame(
    num_encuesta = c("1", "2", "3", "4", "5"),
    p3 = c("1", "10", "94", "5", "7"),
    p5 = c("1", "4", "94", "88", "3"),
    sexo = c("1", "2", "2", "1", "1"),
    edad = c("25", "40", "33", "61", "19"),
    stringsAsFactors = FALSE
  )
}

# La misma base como la deja `reporte_data()`: etiquetas de la lista pegadas a
# la columna (código -> etiqueta) y la medida que sugiere el formulario.
.fl_datos_con_attrs <- function() {
  df <- .fl_datos()
  ch <- .fl_inst()$choices
  for (par in list(c("p3", "esc10"), c("p5", "acuerdo"), c("sexo", "sexo"))) {
    sel <- ch[ch$list_name == par[2], , drop = FALSE]
    attr(df[[par[1]]], "labels") <- stats::setNames(sel$label, sel$name)
    attr(df[[par[1]]], "measure") <- "nominal"
  }
  df
}

.fl_writers <- function() {
  w <- "haven"
  if (isTRUE(tryCatch(.bases_pyreadstat_available(), error = function(e) FALSE))) w <- c(w, "pyreadstat")
  w
}

.fl_exportar <- function(df, inst, writer = "haven", sps = FALSE) {
  p <- tempfile(fileext = ".sav")
  path_sps <- if (sps) tempfile(fileext = ".sps") else NULL
  withr::local_envvar(PROSECNUR_SAV_WRITER = writer)
  out <- suppressMessages(.bases_export_sav(df, inst, p, path_sps))
  list(path = p, sps = path_sps, out = out, leida = haven::read_sav(p, user_na = TRUE))
}

.fl_etiqueta <- function(x, codigo) {
  labs <- attr(x, "labels", exact = TRUE)
  names(labs)[unname(labs) == codigo]
}

test_that("(a) una pregunta cerrada con un código fuera de la lista sale numérica y con etiquetas", {
  skip_if_not_installed("haven")
  for (writer in .fl_writers()) {
    for (variante in c("sin etiquetas en la columna", "con etiquetas en la columna")) {
      df <- if (startsWith(variante, "sin")) .fl_datos() else .fl_datos_con_attrs()
      r <- .fl_exportar(df, .fl_inst(), writer)
      for (v in c("p3", "p5", "sexo")) {
        expect_false(is.character(r$leida[[v]]), info = paste(writer, variante, v))
        expect_s3_class(r$leida[[v]], "haven_labelled")
      }
      expect_identical(as.numeric(r$leida$p3), c(1, 10, 94, 5, 7), info = paste(writer, variante))
      expect_identical(.fl_etiqueta(r$leida$p3, 10), "Muy frecuente", info = paste(writer, variante))
      expect_identical(.fl_etiqueta(r$leida$sexo, 2), "Mujer", info = paste(writer, variante))
      unlink(r$path)
    }
  }
})

test_that("(a) un código sin etiqueta deja la variable numérica y el export dice qué variable y qué código", {
  skip_if_not_installed("haven")
  df <- .fl_datos()
  df$sexo[2] <- "7"
  p <- tempfile(fileext = ".sav"); on.exit(unlink(p), add = TRUE)
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  expect_message(out <- .bases_export_sav(df, .fl_inst(), p, NULL), "sexo")
  leida <- haven::read_sav(p, user_na = TRUE)
  expect_true(is.numeric(leida$sexo))
  expect_identical(as.numeric(leida$sexo), c(1, 7, 2, 1, 1))

  sin <- attr(out, "sav_codigos_sin_etiqueta")
  expect_identical(sin$variable, "sexo")
  expect_identical(sin$codigo, "7")
  avisos <- attr(out, "sav_avisos")
  expect_true(any(grepl("sexo", avisos) & grepl("7", avisos)))
})

test_that("(a) el código rotulado con el estándar también se avisa, con su etiqueta", {
  skip_if_not_installed("haven")
  r <- .fl_exportar(.fl_datos(), .fl_inst())
  on.exit(unlink(r$path), add = TRUE)
  est <- attr(r$out, "sav_codigos_del_estandar")
  expect_setequal(est$variable, c("p3", "p5"))
  expect_true(all(est$codigo == "94"))
  expect_true(all(est$etiqueta == "NS/NR"))
  expect_true(any(grepl("94", attr(r$out, "sav_avisos")) & grepl("p3", attr(r$out, "sav_avisos"))))
})

test_that("(a) una cerrada con un valor que no es número queda como texto, pero se avisa", {
  skip_if_not_installed("haven")
  df <- .fl_datos()
  df$sexo[3] <- "ns"
  r <- .fl_exportar(df, .fl_inst())
  on.exit(unlink(r$path), add = TRUE)
  expect_true(is.character(r$leida$sexo))
  txt <- attr(r$out, "sav_cerradas_como_texto")
  expect_identical(txt$variable, "sexo")
  expect_identical(txt$valor, "ns")
  expect_true(any(grepl("sexo", attr(r$out, "sav_avisos")) & grepl("ns", attr(r$out, "sav_avisos"))))
  # El valor se avisa una vez, como texto: no se repite como código sin etiqueta.
  expect_false("sexo" %in% attr(r$out, "sav_codigos_sin_etiqueta")$variable)
  # Las demás cerradas no se contagian.
  expect_true(is.numeric(r$leida$p3))
})

test_that("(a) una cerrada lógica (indicador de presencia del panel) sale 0/1 con sus datos y sin aviso", {
  skip_if_not_installed("haven")
  inst <- list(
    survey = data.frame(type = "select_one panel_si_no", name = "presente_med1",
                        label = "Presente en la primera medición", stringsAsFactors = FALSE),
    choices = data.frame(list_name = "panel_si_no", name = c("0", "1"), label = c("No", "Si"),
                         stringsAsFactors = FALSE)
  )
  df <- data.frame(id = 1:3)
  df$presente_med1 <- c(TRUE, FALSE, TRUE)
  attr(df$presente_med1, "labels") <- c(No = 0L, Si = 1L)
  p <- tempfile(fileext = ".sav"); on.exit(unlink(p), add = TRUE)
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  expect_no_message(out <- .bases_export_sav(df, inst, p, NULL))
  leida <- haven::read_sav(p)
  expect_identical(as.numeric(leida$presente_med1), c(1, 0, 1))
  expect_identical(.fl_etiqueta(leida$presente_med1, 1), "Si")
  expect_length(.bases_sav_avisos(out), 0L)
})

test_that("(b) SAV, Excel, CSV y libro de códigos rotulan el 94 con la misma etiqueta", {
  skip_if_not_installed("haven")
  skip_if_not_installed("openxlsx")
  inst <- .fl_inst()
  df <- .fl_datos_con_attrs()

  # SAV
  r <- .fl_exportar(df, inst)
  on.exit(unlink(r$path), add = TRUE)
  expect_identical(.fl_etiqueta(r$leida$p3, 94), "NS/NR")
  expect_identical(.fl_etiqueta(r$leida$p5, 94), "NS/NR")

  # Excel (hoja de etiquetas) y CSV salen de `.aplicar_etiquetas`.
  lab <- .aplicar_etiquetas(df, inst, valores = "etiquetas")
  expect_identical(as.character(lab$p3), c("Nada frecuente", "Muy frecuente", "NS/NR", "5", "7"))
  expect_identical(as.character(lab$p5)[3:4], c("NS/NR", "No aplica"))
  csv <- tempfile(fileext = ".csv"); on.exit(unlink(csv), add = TRUE)
  .bases_write_csv(lab, csv)
  leido <- utils::read.csv(csv, fileEncoding = "UTF-8-BOM", stringsAsFactors = FALSE, colClasses = "character")
  expect_identical(leido$p3[3], "NS/NR")
  xlsx <- tempfile(fileext = ".xlsx"); on.exit(unlink(xlsx), add = TRUE)
  .bases_write_xlsx(.aplicar_etiquetas(df, inst, valores = "codigos"), lab, xlsx, valores = "ambos")
  hoja_lab <- openxlsx::read.xlsx(xlsx, sheet = 2, colNames = FALSE)
  expect_true("NS/NR" %in% unlist(hoja_lab))
  hoja_cod <- openxlsx::read.xlsx(xlsx, sheet = 1, colNames = FALSE)
  expect_true("94" %in% as.character(unlist(hoja_cod)))

  # Libro de códigos: se arma con la función que usa el endpoint.
  cb <- tempfile(fileext = ".xlsx"); on.exit(unlink(cb), add = TRUE)
  render <- .analitica_codebook_render_fn(list(), "xlsx", character(0), NULL, character(0))
  suppressWarnings(suppressMessages(render(df, inst, cb)))
  celdas <- openxlsx::read.xlsx(cb, colNames = FALSE)
  filas_94 <- which(apply(celdas, 1, function(f) any(trimws(as.character(f)) == "94", na.rm = TRUE)))
  expect_gte(length(filas_94), 2L)  # p3 y p5
  expect_true(all(apply(celdas[filas_94, , drop = FALSE], 1, function(f) any(f == "NS/NR", na.rm = TRUE))))
})

test_that("(b) la fuente única devuelve la lista del formulario más los códigos observados del estándar", {
  res <- .bases_pares_de_valor(.fl_datos(), .fl_inst(), "p3")
  expect_identical(res$pares$code, c(as.character(1:10), "0", "94"))
  expect_identical(res$pares$label[res$pares$code == "94"], "NS/NR")
  expect_identical(res$pares$origen[res$pares$code == "94"], "estandar")
  expect_length(res$sin_etiqueta, 0L)
  # Un código del estándar que la base no trae no se agrega.
  expect_false("99" %in% res$pares$code)
  # Un código que ya está en la lista conserva la etiqueta del formulario.
  res5 <- .bases_pares_de_valor(.fl_datos(), .fl_inst(), "p5")
  expect_identical(res5$pares$label[res5$pares$code == "99"], "NS/NR")
  expect_identical(res5$pares$origen[res5$pares$code == "99"], "instrumento")
})

test_that("(c) NS/NR, no aplica y valor perdido se declaran perdidos de usuario", {
  skip_if_not_installed("haven")
  for (writer in .fl_writers()) {
    r <- .fl_exportar(.fl_datos(), .fl_inst(), writer)
    # p3: el 0 del cuestionario y el 94 del estándar, los dos NS/NR.
    expect_setequal(attr(r$leida$p3, "na_values"), c(0, 94))
    # p5: no aplica (88), NS/NR del estándar (94) y NS/NR del cuestionario (99).
    expect_setequal(attr(r$leida$p5, "na_values"), c(88, 94, 99))
    # sexo no tiene valores especiales: nada declarado.
    expect_null(attr(r$leida$sexo, "na_values"), info = writer)
    expect_null(attr(r$leida$sexo, "na_range"), info = writer)
    # El dato sigue en el archivo: declararlo perdido no lo borra.
    expect_identical(as.numeric(r$leida$p3)[3], 94)
    unlink(r$path)
  }
})

test_that("(c) con más de tres perdidos y un válido en medio, se declaran primero los que la base trae", {
  skip_if_not_installed("haven")
  etiquetas <- c("Sí" = 1, "No" = 2, "No aplica" = 90, "NS/NR" = 94, "Otro" = 95,
                 "Valor perdido" = 98, "No responde" = 99)
  # La base sólo trae 94 y 99: son los que se declaran, y no hay nada que avisar.
  df <- data.frame(id = 1:4); df$p <- haven::labelled_spss(c(1, 2, 99, 94), labels = etiquetas)
  expect_no_message(out <- .bases_sav_declarar_perdidos(df))
  expect_true(all(c(94, 99) %in% attr(out$p, "na_values")))
  expect_length(attr(out$p, "na_values"), 3L)
  expect_identical(nrow(attr(out, "sav_perdidos_no_declarados")), 0L)

  # La base trae los cuatro: uno queda como válido y se avisa cuál.
  df <- data.frame(id = 1:5); df$p <- haven::labelled_spss(c(1, 90, 94, 98, 99), labels = etiquetas)
  expect_message(out <- .bases_sav_declarar_perdidos(df), "p \\(")
  fuera <- attr(out, "sav_perdidos_no_declarados")
  expect_identical(fuera$variable, "p")
  expect_length(fuera$codigo, 1L)
  expect_setequal(c(attr(out$p, "na_values"), as.numeric(fuera$codigo)), c(90, 94, 98, 99))
  # El rango 90 a 99 atraparía el 95, que es una respuesta: no se usa.
  expect_null(attr(out$p, "na_range"))
})

test_that("(d) la medida sale de la lista y no de measure_sugerida; el .sps dice lo mismo", {
  skip_if_not_installed("haven")
  # Las columnas llegan marcadas "nominal", como las deja measure_sugerida.
  r <- .fl_exportar(.fl_datos_con_attrs(), .fl_inst(), sps = TRUE)
  on.exit(unlink(c(r$path, r$sps)), add = TRUE)
  medida <- vapply(r$out, function(x) attr(x, "measure", exact = TRUE) %||% "", character(1))
  # Escala de 1 a 10 con los extremos rotulados: escala.
  expect_identical(medida[["p3"]], "scale")
  # Lista ordenada (desacuerdo a acuerdo), aunque el 94 quede después del 99: ordinal.
  expect_identical(medida[["p5"]], "ordinal")
  expect_identical(medida[["sexo"]], "nominal")
  expect_identical(medida[["edad"]], "scale")

  sps <- readLines(r$sps, encoding = "UTF-8")
  nivel <- function(m) paste(grep(sprintf("^VARIABLE LEVEL .*\\(%s\\)\\.$", m), sps, value = TRUE), collapse = " ")
  expect_match(nivel("SCALE"), "\\bp3\\b")
  expect_match(nivel("SCALE"), "\\bedad\\b")
  expect_match(nivel("ORDINAL"), "\\bp5\\b")
  expect_match(nivel("NOMINAL"), "\\bsexo\\b")
  expect_false(grepl("\\bp3\\b", nivel("NOMINAL")))
  # Los perdidos también van en la sintaxis de respaldo.
  perdidos <- grep("^MISSING VALUES", sps, value = TRUE)
  expect_true(any(grepl("\\bp3\\b", perdidos) & grepl("\\b0\\b", perdidos) & grepl("\\b94\\b", perdidos)))
  expect_false(any(grepl("\\bsexo\\b", perdidos)))

  # La vista previa de metadatos de la pestaña Bases infiere lo mismo que se escribe.
  previa <- .bases_metadata_preview(.fl_datos_con_attrs(), .fl_inst())
  inferida <- stats::setNames(vapply(previa, function(p) p$inferred_measure, character(1)),
                              vapply(previa, function(p) p$name, character(1)))
  expect_identical(inferida[["p3"]], "scale")
  expect_identical(inferida[["p5"]], "ordinal")
})

test_that("(d) una lista con sólo números por etiqueta es escala; con texto en cada punto no", {
  esc <- stats::setNames(as.character(1:5), as.character(1:5))
  col <- c(1, 3, 5); attr(col, "labels") <- stats::setNames(as.numeric(names(esc)), esc)
  sv <- data.frame(name = "p", type = "select_one l", stringsAsFactors = FALSE)
  expect_identical(.bases_sav_medida("p", col, sv), "scale")
  attr(col, "labels") <- c("Lima" = 1, "Cusco" = 2, "Piura" = 3, "Puno" = 4, "Ica" = 5)
  expect_identical(.bases_sav_medida("p", col, sv), "nominal")
})

test_that("una base sin códigos fuera de la lista no produce avisos", {
  skip_if_not_installed("haven")
  df <- .fl_datos()
  df$p3[3] <- "0"   # el NS/NR del cuestionario, tal como está en la lista
  df$p5[3] <- "99"
  p <- tempfile(fileext = ".sav"); on.exit(unlink(p), add = TRUE)
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  expect_no_message(out <- .bases_export_sav(df, .fl_inst(), p, NULL))
  expect_length(.bases_sav_avisos(out), 0L)
  expect_identical(attr(out, "sav_avisos"), .bases_sav_avisos(out))
  expect_true(is.numeric(haven::read_sav(p)$p3))
})

# "Es ordinal" de Analítica, Categorías: lo que el analista enciende o apaga a
# mano decide entre ordinal y nominal en el SAV. Sin tocar, decide la lista.
test_that("(d) 'Es ordinal' apagado o encendido a mano en Categorías manda sobre la detección de la lista", {
  skip_if_not_installed("haven")
  inst <- .fl_inst()
  # Sin declarar nada: p5 (desacuerdo a acuerdo) es ordinal y sexo nominal.
  base <- .fl_exportar(.fl_datos(), inst)
  on.exit(unlink(base$path), add = TRUE)
  expect_identical(attr(base$out$p5, "measure"), "ordinal")
  expect_identical(attr(base$out$sexo, "measure"), "nominal")

  inst$listas_nominales <- c("acuerdo", "esc10")
  inst$listas_ordinales_declaradas <- "sexo"
  r <- .fl_exportar(.fl_datos(), inst, sps = TRUE)
  on.exit(unlink(c(r$path, r$sps)), add = TRUE)
  expect_identical(attr(r$out$p5, "measure"), "nominal")
  expect_identical(attr(r$out$sexo, "measure"), "ordinal")
  # El flag decide entre ordinal y nominal: una escala numérica sigue siendo escala.
  expect_identical(attr(r$out$p3, "measure"), "scale")
  sps <- readLines(r$sps, encoding = "UTF-8")
  expect_match(paste(grep("\\(NOMINAL\\)", sps, value = TRUE), collapse = " "), "\\bp5\\b")
  expect_match(paste(grep("\\(ORDINAL\\)", sps, value = TRUE), collapse = " "), "\\bsexo\\b")

  # La vista previa de Bases dice lo mismo que se escribe.
  previa <- .bases_metadata_preview(.fl_datos(), inst)
  inferida <- stats::setNames(vapply(previa, function(p) p$inferred_measure, character(1)),
                              vapply(previa, function(p) p$name, character(1)))
  expect_identical(inferida[["p5"]], "nominal")
  expect_identical(inferida[["sexo"]], "ordinal")

  # El override por variable de la pestaña Bases sigue teniendo la última palabra.
  p <- tempfile(fileext = ".sav"); on.exit(unlink(p), add = TRUE)
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  out <- suppressMessages(.bases_export_sav(.fl_datos(), inst, p, NULL,
                                            overrides = list(p5 = list(measure = "ordinal"))))
  expect_identical(attr(out$p5, "measure"), "ordinal")
})

test_that("(d) la revisión de Analítica lleva al formulario lo declarado en 'Es ordinal'", {
  cfg <- list(listas_ordinales = list(acuerdo = FALSE, sexo = TRUE))
  rev <- suppressWarnings(suppressMessages(.analitica_apply_data_review(.fl_datos_con_attrs(), .fl_inst(), cfg)))
  expect_identical(as.character(rev$inst$listas_nominales), "acuerdo")
  expect_identical(as.character(rev$inst$listas_ordinales_declaradas), "sexo")
  # Sin nada declarado no se estampa ninguna lista: decide la detección.
  rev0 <- suppressWarnings(suppressMessages(.analitica_apply_data_review(.fl_datos_con_attrs(), .fl_inst(), list())))
  expect_length(rev0$inst$listas_nominales, 0L)
  expect_length(rev0$inst$listas_ordinales_declaradas, 0L)
  expect_identical(.bases_sav_medida_prevista(rev$data, rev$inst, "p5"), "nominal")
  expect_identical(.bases_sav_medida_prevista(rev0$data, rev0$inst, "p5"), "ordinal")
})

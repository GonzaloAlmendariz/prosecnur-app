# Exportación a SPSS: tipo numérico con etiquetas del instrumento aunque la base
# traiga códigos estándar, nivel de medida, valores perdidos y etiquetas de
# variable de más de 256 bytes (Polarización 2026, revisión del 2026-11-20).

.sav_inst_polarizacion <- function() {
  survey <- data.frame(
    type = c("integer", "select_one esc10", "select_one educ", "integer", "calculate", "select_one si_no"),
    name = c("num_encuesta", "p3_a", "educacion", "edad", "duracion", "vive"),
    label = c("Número de encuesta", "Frecuencia", "Nivel educativo", "Edad", "Duración", "Vive en la vivienda"),
    stringsAsFactors = FALSE
  )
  choices <- data.frame(
    list_name = c(rep("esc10", 11), rep("educ", 4), "si_no", "si_no"),
    name = c(as.character(1:10), "0", "1", "2", "3", "99", "1", "2"),
    label = c("Nada frecuente", as.character(2:9), "Muy frecuente", "NS/NR",
              "Ninguno", "Primaria", "Secundaria", "NS/NR", "Sí", "No"),
    stringsAsFactors = FALSE
  )
  list(survey = survey, choices = choices)
}

.sav_df_polarizacion <- function() {
  df <- data.frame(
    num_encuesta = c("1", "2", "3", "4"),
    # Base con los códigos estándar aplicados: el NS/NR pasó de 0 a 94 y la
    # columna llegó como texto, sin etiquetas.
    p3_a = c("1", "10", "94", "5"),
    educacion = c("1", "3", "94", "2"),
    edad = c("25", "40", "33", "61"),
    duracion = c("12", "15", "9", "20"),
    vive = c("1", "1", "2", "1"),
    stringsAsFactors = FALSE
  )
  df
}

.sav_escribir <- function(df, inst, writer) {
  p <- tempfile(fileext = ".sav")
  withr::local_envvar(PROSECNUR_SAV_WRITER = writer)
  out <- suppressMessages(.bases_export_sav(df, inst, p, NULL))
  list(path = p, out = out)
}

.sav_writers <- function() {
  w <- "haven"
  if (isTRUE(tryCatch(.bases_pyreadstat_available(), error = function(e) FALSE))) w <- c(w, "pyreadstat")
  w
}

# Lee la medida embebida con pyreadstat (haven no la expone al leer).
.sav_medida_pyreadstat <- function(path) {
  py <- .bases_pyreadstat_python()
  if (!nzchar(py)) return(NULL)
  code <- sprintf(paste(
    "import json, pyreadstat",
    "_, m = pyreadstat.read_sav(%s, metadataonly=True)",
    "print(json.dumps({'measure': m.variable_measure}))", sep = "\n"), shQuote(path, type = "sh"))
  f <- tempfile(fileext = ".py"); writeLines(code, f); on.exit(unlink(f))
  res <- system2(py, f, stdout = TRUE, stderr = FALSE)
  jsonlite::fromJSON(paste(res, collapse = ""))
}

test_that("D1: select_one con códigos estándar sale numérica con las etiquetas del instrumento", {
  skip_if_not_installed("haven")
  for (writer in .sav_writers()) {
    r <- .sav_escribir(.sav_df_polarizacion(), .sav_inst_polarizacion(), writer)
    leida <- haven::read_sav(r$path, user_na = TRUE)
    for (v in c("p3_a", "educacion", "vive")) {
      expect_false(is.character(leida[[v]]), info = paste(writer, v))
      expect_s3_class(leida[[v]], "haven_labelled")
    }
    labs <- attr(leida$p3_a, "labels")
    expect_identical(names(labs)[match(c(1, 10, 0), labs)], c("Nada frecuente", "Muy frecuente", "NS/NR"))
    # El 94 que no está en la lista del instrumento lleva la etiqueta del estándar.
    expect_identical(names(labs)[labs == 94], "NS/NR")
    expect_identical(as.numeric(leida$p3_a), c(1, 10, 94, 5))
    unlink(r$path)
  }
})

test_that("D1: un código fuera de la lista y fuera del estándar se avisa", {
  skip_if_not_installed("haven")
  df <- .sav_df_polarizacion()
  df$vive[2] <- "7"
  p <- tempfile(fileext = ".sav"); on.exit(unlink(p), add = TRUE)
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  expect_message(out <- .bases_export_sav(df, .sav_inst_polarizacion(), p, NULL), "vive")
  sin <- attr(out, "sav_codigos_sin_etiqueta")
  expect_identical(sin$variable, "vive")
  expect_identical(sin$codigo, "7")
})

test_that("D2: nivel de medida y valores perdidos en la Vista de variables", {
  skip_if_not_installed("haven")
  for (writer in .sav_writers()) {
    r <- .sav_escribir(.sav_df_polarizacion(), .sav_inst_polarizacion(), writer)
    out <- r$out
    medida <- vapply(out, function(x) attr(x, "measure", exact = TRUE) %||% "", character(1))
    expect_identical(unname(medida[c("p3_a", "edad", "duracion", "vive", "num_encuesta")]),
                     c("scale", "scale", "scale", "nominal", "nominal"), info = writer)
    leida <- haven::read_sav(r$path, user_na = TRUE)
    expect_setequal(attr(leida$p3_a, "na_values"), c(0, 94))
    expect_setequal(attr(leida$educacion, "na_values"), c(94, 99))
    expect_null(attr(leida$vive, "na_values"))
    if (identical(writer, "pyreadstat")) {
      meta <- .sav_medida_pyreadstat(r$path)
      if (!is.null(meta)) {
        expect_identical(meta$measure[["p3_a"]], "scale")
        expect_identical(meta$measure[["vive"]], "nominal")
      }
    }
    unlink(r$path)
  }
})

test_that("D4: etiquetas de más de 256 bytes se abrevian en el enunciado común y quedan únicas", {
  skip_if_not_installed("haven")
  enunciado <- paste(
    "En una escala donde 1 es nada frecuente y 10 es muy frecuente, considerando las elecciones",
    "presidenciales de la segunda vuelta, qué priorizan los medios de comunicación digitales y no",
    "digitales en sus noticias o programas políticos… Los medios priorizan"
  )
  items <- c(a = "la pelea y confrontación entre los candidatos o sus seguidores",
             b = "los problemas y necesidades de la población")
  df <- data.frame(id = 1:2)
  etq <- character(0)
  for (k in names(items)) for (m in c("Primera medición", "Segunda medición")) {
    v <- sprintf("p4_%s_med%d", k, if (startsWith(m, "Primera")) 1L else 2L)
    df[[v]] <- c(1, 2)
    etq[[v]] <- sprintf("[P4.%s] %s %s (%s)", k, enunciado, items[[k]], m)
    attr(df[[v]], "label") <- etq[[v]]
  }
  expect_true(all(nchar(etq, type = "bytes") > 256))
  for (writer in .sav_writers()) {
    r <- .sav_escribir(df, NULL, writer)
    leida <- haven::read_sav(r$path)
    lb <- vapply(names(etq), function(v) attr(leida[[v]], "label"), character(1))
    expect_true(all(nchar(lb, type = "bytes") <= 256), info = writer)
    expect_false(anyDuplicated(lb) > 0, info = writer)
    for (v in names(etq)) {
      k <- sub("^p4_(.)_.*$", "\\1", v)
      expect_true(grepl(items[[k]], lb[[v]], fixed = TRUE), info = paste(writer, v))
      expect_true(grepl("medición)$", lb[[v]]), info = paste(writer, v))
      expect_true(grepl("(...)", lb[[v]], fixed = TRUE), info = paste(writer, v))
      expect_true(startsWith(lb[[v]], sprintf("[P4.%s] En una escala", k)), info = paste(writer, v))
    }
    expect_setequal(attr(r$out, "sav_etiquetas_abreviadas"), names(etq))
    unlink(r$path)
  }
})

test_that("D4: una etiqueta que cabe no se toca", {
  res <- .bases_sav_etiquetas_que_caben(c(a = "Edad (Primera medición)", b = ""))
  expect_identical(unname(res$etiquetas), c("Edad (Primera medición)", ""))
  expect_length(res$abreviadas, 0L)
})

test_that("perdidos: con más de tres y una respuesta válida en medio, se declaran los que la base trae", {
  skip_if_not_installed("haven")
  x <- haven::labelled_spss(c(1, 2, 99, 94), labels = c("Sí" = 1, "No" = 2, "NS/NR" = 94, "Otro" = 95,
                                                         "Rechaza" = 97, "Valor perdido" = 98, "No responde" = 99))
  df <- data.frame(id = 1:4); df$p <- x
  out <- suppressMessages(.bases_sav_declarar_perdidos(df))
  # 94 y 99 están en la base: se declaran antes que 97 y 98, que nadie marcó.
  expect_identical(attr(out$p, "na_values"), c(94, 97, 99))
  expect_identical(nrow(attr(out, "sav_perdidos_no_declarados")), 0L)
})

test_that("perdidos que la columna ya traía se conservan en el .sav", {
  skip_if_not_installed("haven")
  inst <- list(survey = data.frame(type = "select_one l", name = "p", label = "P", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "l", name = c("1", "2", "99"), label = c("Sí", "No", "Otro"),
                                    stringsAsFactors = FALSE))
  df <- data.frame(id = 1:4)
  df$p <- haven::labelled_spss(c(1, 2, 99, 1), labels = c("Sí" = 1, "No" = 2, "Otro" = 99), na_values = 99)
  p <- tempfile(fileext = ".sav"); on.exit(unlink(p), add = TRUE)
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  suppressMessages(.bases_export_sav(df, inst, p, NULL))
  expect_identical(attr(haven::read_sav(p, user_na = TRUE)$p, "na_values"), 99)
})

test_that("las etiquetas de perdido no atrapan textos que solo empiezan igual", {
  expect_true(all(.sav_etiqueta_es_perdido(c("NS/NR", "No sabe / No responde", "Rechaza", "Valor perdido", "Perdido",
                                            "No aplica", "No aplica (no tiene hijos)"))))
  expect_false(any(.sav_etiqueta_es_perdido(c("Rechazado por el sistema", "Perdido de vista", "No sabe", "No aplicaron"))))
})

test_that("un código con cero a la izquierda no se avisa como sin etiqueta", {
  inst <- .sav_inst_polarizacion()
  df <- .sav_df_polarizacion(); df$vive[1] <- "01"
  out <- suppressMessages(.bases_sav_etiquetas_del_instrumento(df, inst))
  expect_false("vive" %in% attr(out, "sav_codigos_sin_etiqueta")$variable)
  expect_identical(as.numeric(out$vive[1]), 1)
})

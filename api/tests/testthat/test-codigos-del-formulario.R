source("setup-load-all.R")

# Códigos y nombres del formulario que el motor no reconocía: opción con mayúscula, tilde o guion, pregunta con W en el
# nombre y opción con un espacio. Datos inventados.

.cdf <- function(var = "AYUDA", cods = c("LEGAL", "Salud", "otro")) {
  inst <- list(
    survey = data.frame(type = "select_multiple l", name = var, label = "¿Qué ayuda recibió?", list_name = "l", stringsAsFactors = FALSE),
    choices = data.frame(list_name = "l", name = cods, label = paste("Opción", seq_along(cods)), stringsAsFactors = FALSE))
  inst$orders_list <- stats::setNames(list(list(names = cods, labels = inst$choices$label)), var)
  df <- data.frame(id = 1:4)
  for (k in seq_along(cods)) df[[paste0(var, "/", cods[k])]] <- as.integer(1:4 <= k)
  list(inst = inst, df = suppressWarnings(as.data.frame(reporte_data(df, inst))))
}
.cdf_tab <- function(x, var, limpio = FALSE) {
  d <- .analitica_restore_survey_case(x$df, x$inst, codigo_limpio = limpio)
  t <- freq_table_spss(d, var, survey = x$inst$survey, orders_list = x$inst$orders_list, mostrar_todo = TRUE)
  t[t$Opciones != "Total", ]
}

test_that("una opción con mayúscula en el código sale una vez, con su rótulo y sus casos", {
  x <- .cdf()
  expect_true("ayuda.legal" %in% names(x$df))   # así la deja reporte_data()
  t <- .cdf_tab(x, "AYUDA")
  expect_setequal(t$Opciones, c("Opción 1", "Opción 2", "Opción 3"))
  expect_equal(t$n[match(paste("Opción", 1:3), t$Opciones)], c(1, 2, 3))
})

test_that("en Gráficos también se reconoce un código con tilde o guion; en la base exportada el nombre no cambia", {
  x <- .cdf(cods = c("no-sabe", "atención", "otro"))
  expect_setequal(.cdf_tab(x, "AYUDA", limpio = TRUE)$Opciones, paste("Opción", 1:3))
  expect_true("AYUDA.no_sabe" %in% names(.analitica_restore_survey_case(x$df, x$inst)))
})

test_that("dos códigos que sólo se distinguen por la mayúscula no se adivinan", {
  expect_identical(.analitica_codigo_del_formulario("a", c("A", "a")), "a")
  expect_identical(.analitica_codigo_del_formulario("ab", c("AB", "Ab")), "ab")
  expect_identical(.analitica_codigo_del_formulario("zz", c("AB")), "zz")
})

test_that("una pregunta múltiple con W en el nombre encuentra sus columnas", {
  t <- .cdf_tab(.cdf(var = "SHOW01"), "SHOW01")
  expect_equal(sum(t$n), 6)
  expect_true(.has_var_or_dummies(data.frame(`W1/a` = 1, check.names = FALSE), "W1"))
})

test_that("ningún patrón del paquete usa la clase \\W sin perl", {
  r <- list.files(testthat::test_path("..", "..", "R"), "[.]R$", full.names = TRUE)
  expect_gt(length(r), 100L)
  malas <- unlist(lapply(r, function(f) {
    l <- readLines(f, warn = FALSE, encoding = "UTF-8")
    basename(f)[any(grepl('gsub("([\\\\W])"', l, fixed = TRUE) & !grepl("perl = TRUE", l, fixed = TRUE))]
  }))
  expect_length(malas, 0L)
})

test_that("un código con espacio en una pregunta de una respuesta es una sola opción", {
  cods <- c("Ate", "Lince", "Comas", "Surco", "Callao", "Barranco", "Los Olivos", "Rimac", "Ancon")
  df <- data.frame(DIST = c(cods, "Los Olivos"), stringsAsFactors = FALSE)
  ol <- list(DIST = list(names = cods, labels = cods))
  sv <- data.frame(type = "select_one l", name = "DIST", stringsAsFactors = FALSE)
  for (s in list(sv, NULL)) {   # con el tipo declarado y sin él
    t <- freq_table_spss(df, "DIST", survey = s, orders_list = ol, mostrar_todo = TRUE)
    expect_equal(t$n[t$Opciones == "Los Olivos"], 2)
    expect_false(any(c("Los", "Olivos") %in% t$Opciones))
    expect_equal(t$n[t$Opciones == "Total"], 10)
  }
  # Una múltiple sin tipo declarado se sigue infiriendo.
  expect_true(.looks_like_select_multiple_main(data.frame(q = c("1 2", "3")), "q", list(q = list(names = c("1", "2", "3"), labels = c("Uno", "Dos", "Tres")))))
})

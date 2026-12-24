# Varias preguntas con la misma lista de opciones que agregan códigos al
# codificar: cada una conserva los suyos en el formulario adaptado. Datos inventados.

source("setup-load-all.R")

.lc_hoja <- function(var, codigo = NA_character_, etiqueta = NA_character_) {
  x <- data.frame(a = c("Indice", "1", "2"), b = c("Código final", NA, NA),
                  nuevo_codigo = c("Nuevo código", codigo, NA),
                  nueva_etiqueta = c("Nueva etiqueta", etiqueta, NA), stringsAsFactors = FALSE)
  names(x)[1:2] <- c("_index", paste0(var, "_recod"))
  x
}

# `nuevos`: por pregunta, el código y la etiqueta que agrega (o NULL).
.lc_adaptar <- function(td, tipos, nuevos, entrada = NULL) {
  preguntas <- names(tipos)
  inst <- entrada %||% file.path(td, "inst.xlsx")
  if (is.null(entrada)) {
    openxlsx::write.xlsx(list(
      survey = data.frame(type = paste(tipos, "lst_fruta"), name = preguntas, label = preguntas),
      choices = data.frame(list_name = "lst_fruta", name = c("1", "2"), label = c("Pera", "Otra"))
    ), inst)
  }
  datos <- data.frame(`_index` = 1:2, check.names = FALSE)
  for (p in preguntas) datos[[paste0(p, "_recod")]] <- c("1", nuevos[[p]][1] %||% "2")
  openxlsx::write.xlsx(datos, file.path(td, "data.xlsx"))
  hojas <- lapply(preguntas, function(p) .lc_hoja(p, nuevos[[p]][1] %||% NA, nuevos[[p]][2] %||% NA))
  openxlsx::write.xlsx(stats::setNames(hojas, preguntas), file.path(td, "tpl.xlsx"))
  salida <- tempfile(tmpdir = td, fileext = ".xlsx")
  suppressMessages(ppra_adaptar_instrumento(
    path_instrumento_in = inst, path_data_adaptada = file.path(td, "data.xlsx"),
    path_instrumento_out = salida, path_plantilla = file.path(td, "tpl.xlsx"),
    sm_vars = preguntas[tipos == "select_multiple"], so_parent_vars = preguntas[tipos == "select_one"]
  ))
  salida
}

.lc_lista <- function(path, pregunta) {
  s <- readxl::read_excel(path, sheet = "survey")
  sub("^\\S+\\s+", "", s$type[s$name == paste0(pregunta, "_recod")])
}

# Etiquetas por código que el formulario adaptado da a `<pregunta>_recod`.
.lc_opciones <- function(path, pregunta) {
  ch <- readxl::read_excel(path, sheet = "choices")
  ch <- ch[ch$list_name == .lc_lista(path, pregunta), ]
  stats::setNames(as.character(ch$label), as.character(ch$name))
}

multiples <- c(desayuno = "select_multiple", cena = "select_multiple")

test_that("el mismo código nuevo con distinta etiqueta conserva las dos", {
  for (tipos in list(multiples, c(desayuno = "select_one", cena = "select_one"),
                     c(desayuno = "select_multiple", cena = "select_one"))) {
    f <- .lc_adaptar(withr::local_tempdir(), tipos, list(desayuno = c("3", "Mango"), cena = c("3", "Uva")))
    expect_identical(.lc_opciones(f, "desayuno"), c(`1` = "Pera", `2` = "Otra", `3` = "Mango"))
    expect_identical(.lc_opciones(f, "cena"), c(`1` = "Pera", `2` = "Otra", `3` = "Uva"))
  }
})

test_that("el código nuevo de una pregunta no se pierde si la siguiente no agrega ninguno", {
  f <- .lc_adaptar(withr::local_tempdir(), multiples, list(desayuno = c("3", "Mango")))
  expect_identical(.lc_opciones(f, "desayuno"), c(`1` = "Pera", `2` = "Otra", `3` = "Mango"))
  expect_identical(.lc_opciones(f, "cena"), c(`1` = "Pera", `2` = "Otra"))
})

test_that("si las preguntas agregan lo mismo, o nada, la lista sigue siendo común", {
  for (nuevos in list(list(), list(desayuno = c("3", "Mango"), cena = c("3", "Mango")))) {
    f <- .lc_adaptar(withr::local_tempdir(), multiples, nuevos)
    expect_identical(c(.lc_lista(f, "desayuno"), .lc_lista(f, "cena")), rep("lst_fruta_recod", 2))
    expect_identical(.lc_opciones(f, "desayuno"), .lc_opciones(f, "cena"))
  }
})

test_that("volver a aplicar no deja listas de la ronda anterior", {
  td <- withr::local_tempdir()
  listas <- function(f) sort(unique(readxl::read_excel(f, sheet = "choices")$list_name))
  iguales <- list(desayuno = c("3", "Mango"), cena = c("3", "Mango"))
  distintas <- list(desayuno = c("3", "Mango"), cena = c("3", "Uva"))
  propias <- c("lst_cena_recod", "lst_desayuno_recod", "lst_fruta")
  f1 <- .lc_adaptar(td, multiples, iguales)
  f2 <- .lc_adaptar(td, multiples, distintas, entrada = f1)
  expect_identical(listas(f2), propias)
  expect_identical(unname(.lc_opciones(f2, "cena")["3"]), "Uva")
  f3 <- .lc_adaptar(td, multiples, iguales, entrada = f2)
  expect_identical(listas(f3), c("lst_fruta", "lst_fruta_recod"))
})

test_that("la lista propia lleva el nombre que da la reparación del proyecto y no choca con otra", {
  p <- c("a", "b"); l <- c("lst_x", "lst_x")
  expect_identical(.codif_nombres_lista_recod(p, l, c("3=Mango", "3=Uva")), unname(.pulso_recod_list_names(p, l)))
  # `c` usa sola una lista llamada `lst_a`.
  expect_identical(.codif_nombres_lista_recod(c("a", "b", "c"), c("lst_x", "lst_x", "lst_a"), c("3=Mango", "3=Uva", "")),
                   c("lst_a_recod_2", "lst_b_recod", "lst_a_recod"))
})

test_that("la lista que ya usa otra pregunta del formulario conserva sus opciones", {
  td <- withr::local_tempdir()
  inst <- file.path(td, "inst.xlsx")
  openxlsx::write.xlsx(list(
    survey = data.frame(type = c(paste("select_multiple", c("lst_fruta", "lst_fruta")), "select_one lst_desayuno_recod"),
                        name = c("desayuno", "cena", "lugar"), label = c("desayuno", "cena", "lugar")),
    choices = data.frame(list_name = c("lst_fruta", "lst_fruta", "lst_desayuno_recod"),
                         name = c("1", "2", "1"), label = c("Pera", "Otra", "Casa"))
  ), inst)
  nuevos <- list(desayuno = c("3", "Mango"), cena = c("3", "Uva"))
  f <- .lc_adaptar(td, multiples, nuevos, entrada = inst)
  f <- .lc_adaptar(td, multiples, nuevos, entrada = f)
  ch <- readxl::read_excel(f, sheet = "choices")
  expect_identical(ch$label[ch$list_name == "lst_desayuno_recod"], "Casa")
  expect_identical(.lc_lista(f, "desayuno"), "lst_desayuno_recod_2")
  expect_identical(unname(.lc_opciones(f, "desayuno")["3"]), "Mango")
})

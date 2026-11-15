# Z19: los textos que Hojas de ruta muestra a una persona (avisos, mensajes de
# `stop_api`, resúmenes y frases de la memoria de cálculo) dicen "selección
# aleatoria" o "seleccionar", nunca "sorteo" ni "sortear" (CLAUDE.md, Redacción).
#
# Se recorre el AST de cada `hojas_ruta_*.R`, `router_hojas_ruta*.R` y
# `reporte_muestra_territorial*.R` (la memoria de cálculo territorial) y se miran
# solo las constantes de texto: los comentarios y el roxygen no son tokens
# STR_CONST, y los nombres de función o de archivo son SYMBOL. Un identificador
# guardado como texto (`"sorteo"`, `"no_sorteada"`, `"algoritmo_sorteo"`) no
# lleva espacios; una frase que llega a la UI sí, y es lo que se vigila.

.hr_textos_con_sorteo <- function(archivos) {
  hallazgos <- character(0)
  for (f in archivos) {
    pd <- utils::getParseData(parse(f, keep.source = TRUE), includeText = TRUE)
    txt <- pd[pd$token == "STR_CONST", c("line1", "text")]
    visibles <- txt[grepl("\\s", txt$text) & grepl("sorte", txt$text, ignore.case = TRUE), , drop = FALSE]
    if (nrow(visibles)) {
      hallazgos <- c(hallazgos, sprintf("%s:%d %s", basename(f), visibles$line1, visibles$text))
    }
  }
  hallazgos
}

.hr_archivos_hojas_ruta <- function() {
  dir_r <- testthat::test_path("..", "..", "R")
  sort(c(
    list.files(dir_r, pattern = "^hojas_ruta_.*\\.R$", full.names = TRUE),
    list.files(dir_r, pattern = "^router_hojas_ruta.*\\.R$", full.names = TRUE),
    list.files(dir_r, pattern = "^reporte_muestra_territorial.*\\.R$", full.names = TRUE)
  ))
}

test_that("ningún texto visible de Hojas de ruta dice sorteo ni sortear (Z19)", {
  archivos <- .hr_archivos_hojas_ruta()
  expect_gt(length(archivos), 20L)
  hallazgos <- .hr_textos_con_sorteo(archivos)
  expect_identical(hallazgos, character(0), info = paste(hallazgos, collapse = "\n"))
})

test_that("el centinela recorre también la memoria de cálculo territorial (Z19)", {
  nombres <- basename(.hr_archivos_hojas_ruta())
  expect_true(all(c("reporte_muestra_territorial.R", "reporte_muestra_territorial_marco.R",
                    "reporte_muestra_territorial_estrato.R") %in% nombres))
})

test_that("el centinela detecta una frase con sorteo y deja pasar identificadores y comentarios", {
  tmp <- withr::local_tempfile(fileext = ".R")
  writeLines(c(
    "# un comentario que habla del sorteo no cuenta",
    "f_sorteo <- function(x) x[[\"algoritmo_sorteo\"]]",
    "g <- function() ifelse(TRUE, \"sorteada\", \"no_sorteada\")",
    "h <- function() stop_api(409, \"E_NO_SAMPLE\", \"Primero sortea las manzanas.\")"
  ), tmp)
  hallazgos <- .hr_textos_con_sorteo(tmp)
  expect_length(hallazgos, 1L)
  expect_match(hallazgos, ":4 \"Primero sortea las manzanas.\"", fixed = TRUE)
})

# La plantilla Quarto de la memoria no se puede parsear como R: se miran la prosa
# fuera de los bloques de código y las constantes de texto dentro de ellos. Las
# etiquetas de bloque (`{r aviso-sorteo-v1}`) y los nombres de campo no llevan
# espacios ni van entre comillas, así que no cuentan.
.hr_qmd_textos_con_sorteo <- function(archivo) {
  lineas <- readLines(archivo, encoding = "UTF-8", warn = FALSE)
  en_bloque <- FALSE
  hallazgos <- character(0)
  for (i in seq_along(lineas)) {
    l <- lineas[[i]]
    if (grepl("^\\s*```", l)) { en_bloque <- !en_bloque; next }
    textos <- if (en_bloque) regmatches(l, gregexpr("\"[^\"]*\"", l))[[1]] else l
    visibles <- textos[grepl("\\s", textos) & grepl("sorte", textos, ignore.case = TRUE)]
    if (length(visibles)) hallazgos <- c(hallazgos, sprintf("%s:%d %s", basename(archivo), i, visibles))
  }
  hallazgos
}

test_that("la plantilla de la memoria de cálculo territorial no dice sorteo (Z19)", {
  qmd <- testthat::test_path("..", "..", "inst", "plantillas", "muestra_territorial.qmd")
  expect_true(file.exists(qmd))
  hallazgos <- .hr_qmd_textos_con_sorteo(qmd)
  expect_identical(hallazgos, character(0), info = paste(hallazgos, collapse = "\n"))
})

test_that("el centinela de la plantilla deja pasar etiquetas de bloque y nombres de campo", {
  tmp <- withr::local_tempfile(fileext = ".qmd")
  writeLines(c(
    "```{r aviso-sorteo-v1, results='asis'}",
    "parrafos(sec_diseno$aviso_sorteo_v1)",
    "tabla(x, caption = \"Supuestos de las rutas sorteadas\")",
    "```",
    "Las manzanas se sortean en cada zona."
  ), tmp)
  hallazgos <- .hr_qmd_textos_con_sorteo(tmp)
  expect_length(hallazgos, 2L)
  expect_match(hallazgos[1], ":3 \"Supuestos de las rutas sorteadas\"", fixed = TRUE)
  expect_match(hallazgos[2], ":5 Las manzanas se sortean", fixed = TRUE)
})

source("setup-load-all.R")

# Práctica de Procesamiento (2026-12-06), Word del informe de gráficos:
#   - la figura de una batería salía solo con "Gráfico N° 7"; la lámina del PPT se titula "Gestión de la Unidad";
#   - el párrafo de cada imagen llevaba `w:spacing w:line="240"` sin `w:lineRule` y LibreOffice lo trataba como
#     interlineado fijo: el gráfico quedaba recortado a una línea.

.wtl_inst <- function() {
  list(
    survey = data.frame(name = c("p1", "p2", "p3"), type = "select_one likert5", list_name = "likert5",
                        label = c("Atención recibida", "Tiempo de espera", "Trato del personal"), stringsAsFactors = FALSE),
    choices = data.frame(list_name = "likert5", name = as.character(1:5),
                         label = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo",
                                   "Totalmente de acuerdo"), stringsAsFactors = FALSE),
    orders_list = NULL)
}
.wtl_data <- function() {
  set.seed(4)
  as.data.frame(lapply(c(p1 = 1, p2 = 2, p3 = 3), function(i) as.character(sample(1:5, 60, replace = TRUE))), stringsAsFactors = FALSE)
}
.wtl_docx <- function(slides) {
  out <- tempfile(fileext = ".docx")
  suppressMessages(suppressWarnings(reporte_word_plan(data = .wtl_data(), instrumento = .wtl_inst(), path_docx = out,
                                                      presets_ppt = do.call(p_presets, .PRESETS_DEFAULT_PULSO),
                                                      plan = p_plan(slides = slides), mensajes_progreso = FALSE)))
  tmp <- tempfile(); utils::unzip(out, files = "word/document.xml", exdir = tmp)
  paste(readLines(file.path(tmp, "word", "document.xml"), warn = FALSE, encoding = "UTF-8"), collapse = "\n")
}
.wtl_rotulos <- function(x) {
  pars <- regmatches(x, gregexpr("<w:p[ >].*?</w:p>", x, perl = TRUE))[[1]]
  txt <- vapply(pars, function(p) paste(gsub("<[^>]+>", "", regmatches(p, gregexpr("<w:t[^>]*>[^<]*</w:t>", p))[[1]]), collapse = ""), "")
  unname(gsub(" ", " ", txt[grepl("^Gráfico N", txt)]))
}

# W2 (2026-12-19): de fábrica el Word da un gráfico por pregunta; la batería en una figura es el modo "juntar".
test_that("la figura única de una batería lleva el título de su lámina; con dos gráficos en la lámina, no", {
  skip_if_not_installed("officer")
  bat <- function() p_barras_multiapiladas(modo = "var", vars = c("p1", "p2", "p3"), titulo = "Atención recibida",
                                           word_multiapiladas = "juntar")
  x <- .wtl_docx(list(
    p_slide_1_grafico_narrativo(titulo = "Gestión de la Unidad", grafico = bat()),
    p_slide_1_grafico(grafico = bat(), titulo = "Servicios"),
    p_slide_1_grafico(grafico = p_barras_multiapiladas(modo = "var", vars = c("p1", "p2", "p3"), word_titulo_figura = "Declarado",
                                                               word_multiapiladas = "juntar"),
                      titulo = "Lámina con título declarado")
  ))
  expect_identical(.wtl_rotulos(x), c("Gráfico N° 1: Gestión de la Unidad", "Gráfico N° 2: Servicios", "Gráfico N° 3: Declarado"))
})

test_that("el marcador solo toca láminas de un gráfico que no es multilista", {
  bat <- p_barras_multiapiladas(modo = "var", vars = c("p1", "p2"))
  plan <- p_plan(slides = list(p_slide_1_grafico(grafico = bat, titulo = "Uno"),
                               p_slide_2_graficos(izquierda = bat, derecha = bat, titulo = "Dos")))
  m <- .word_plan_titulo_lamina(plan)
  expect_identical(m[[1]]$slots$plot$.word_titulo_lamina, "Uno")
  els <- Filter(function(z) inherits(z, "ppt_element"), m[[2]]$slots)
  expect_length(els, 2L)
  expect_true(all(vapply(els, function(z) is.null(z$.word_titulo_lamina), TRUE)))
  # Ítem 30 (Gonzalo, 2026-12-08): una batería partida repite el mismo título en cada parte, sin "(1 de 2)".
  dos <- list(list(sub = list(), titulo = .WORD_TITULO_VACIO), list(sub = list(), titulo = .WORD_TITULO_VACIO))
  r <- .word_piezas_titulo_lamina(dos, list(.word_titulo_lamina = "Uno"))
  expect_identical(vapply(r, function(p) .word_rotulo_titulo(p$titulo), ""), c("Uno", "Uno"))
  # Una parte que ya trae título lo conserva.
  dos[[2]]$titulo <- "Propio"
  r <- .word_piezas_titulo_lamina(dos, list(.word_titulo_lamina = "Uno"))
  expect_identical(vapply(r, function(p) .word_rotulo_titulo(p$titulo), ""), c("Uno", "Propio"))
})

test_that("ningún párrafo del Word lleva interlineado sin regla: la imagen no se recorta a una línea", {
  skip_if_not_installed("officer")
  x <- .wtl_docx(list(p_slide_1_grafico(grafico = p_barras_multiapiladas(modo = "var", vars = c("p1", "p2")), titulo = "Uno")))
  tags <- regmatches(x, gregexpr("<w:spacing\\b[^>]*>", x, perl = TRUE))[[1]]
  con_line <- tags[grepl("w:line=", tags, fixed = TRUE)]
  expect_gt(length(con_line), 0L)
  expect_true(all(grepl('w:lineRule="auto"', con_line, fixed = TRUE)))
  # El párrafo de la imagen, en particular.
  img <- regmatches(x, gregexpr("<w:p[ >](?:(?!</w:p>).)*<w:drawing", x, perl = TRUE))[[1]]
  expect_gt(length(img), 0L)
  expect_true(all(grepl('w:line="240" w:lineRule="auto"', img, fixed = TRUE)))
  expect_identical(.docx_interlineado_auto_txt('<w:spacing w:line="276" w:lineRule="exact"/>'), '<w:spacing w:line="276" w:lineRule="exact"/>')
})

source("setup-load-all.R")

# Pase final del impreso (2026-12-08): pie con espacios, escalas en fila,
# bandas de seccion vacias, instrucciones sin punto medio y avisos en el
# lenguaje del usuario. Cada test cae si vuelve el defecto que cierra.

.if_escala <- function(labels, list_name = "acuerdo") {
  data.frame(list_name = list_name, name = as.character(seq_along(labels)), label = labels,
             stringsAsFactors = FALSE)
}

.if_fixture <- function() {
  survey <- data.frame(
    type = c("begin_group", "select_one acuerdo", "select_one sn", "end_group",
             "begin_group", "calculate", "end_group", "text"),
    name = c("g1", "p_conf", "p_sn", "g1e", "resumen", "total", "resumene", "obs"),
    label = c("Opinion", "Confia en la municipalidad", "Vive aqui", "",
              "Resumen del hogar", "", "", "Observaciones"),
    calculation = c("", "", "", "", "", "1 + 1", "", ""),
    stringsAsFactors = FALSE)
  choices <- rbind(
    .if_escala(c("Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo")),
    data.frame(list_name = "sn", name = c("1", "2"), label = c("Si", "No"), stringsAsFactors = FALSE))
  list(survey = survey, choices = choices, settings = data.frame(form_title = "Encuesta de hogares", form_id = "eh"))
}

.if_bloque <- function(model, nombre) Filter(function(b) identical(b$name %||% "", nombre), model$blocks)[[1]]

test_that("una lista de acuerdo es escala y una de si/no no", {
  esc <- lapply(c("Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo", "No sabe"), function(l) list(label = l))
  expect_true(.form_pdf_es_escala(esc))
  expect_false(.form_pdf_es_escala(list(list(label = "Si"), list(label = "No"))))
  expect_false(.form_pdf_es_escala(lapply(c("Lima", "Cusco", "Arequipa"), function(l) list(label = l))))
})

test_that("la escala va en fila por defecto y vuelve a lista si se apaga o si la fila pide vertical", {
  f <- .if_fixture()
  m <- formulario_pdf_build_model(f$survey, f$choices, f$settings)
  expect_true(isTRUE(.if_bloque(m, "p_conf")$escala))
  expect_false(isTRUE(.if_bloque(m, "p_sn")$escala))
  m_off <- formulario_pdf_build_model(f$survey, f$choices, f$settings, options = list(likert_horizontal = FALSE))
  expect_false(isTRUE(.if_bloque(m_off, "p_conf")$escala))
  f$survey$paper_layout <- c("", "vertical", "horizontal", "", "", "", "", "")
  m_fila <- formulario_pdf_build_model(f$survey, f$choices, f$settings)
  expect_false(isTRUE(.if_bloque(m_fila, "p_conf")$escala))
  expect_true(isTRUE(.if_bloque(m_fila, "p_sn")$escala))
})

test_that("la geometria de la escala es la misma celda a una y a dos columnas, y cede si la palabra no cabe", {
  # Se mide dentro del dispositivo del formulario, como el motor. Fuera de el,
  # grid mide con el dispositivo que otro test dejara abierto (un png cambia el
  # corte y la escala angosta salia NULL segun el orden de los archivos en CI).
  skip_if_not(isTRUE(capabilities("cairo")), "sin cairo")
  pdf_tmp <- tempfile(fileext = ".pdf")
  .form_fuente_dispositivo(pdf_tmp)
  dev_form <- grDevices::dev.cur()
  withr::defer({
    grDevices::dev.off(dev_form)
    .form_glifos_apagar()
    unlink(pdf_tmp)
  })
  ops <- lapply(c("Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo"),
                function(l) list(label = l, code = "1"))
  ancha <- .form_pdf_escala_geom(ops, 0.86)
  angosta <- .form_pdf_escala_geom(ops, 0.40)
  expect_false(is.null(ancha))
  expect_false(is.null(angosta))
  expect_gte(angosta$h, ancha$h)
  larga <- lapply(c("Extraordinariamentesatisfactorioyexcelente", "Bueno", "Malo"), function(l) list(label = l, code = "1"))
  expect_null(.form_pdf_escala_geom(larga, 0.20))
})

test_that("una seccion que solo tiene calculos no imprime su banda", {
  f <- .if_fixture()
  m <- formulario_pdf_build_model(f$survey, f$choices, f$settings)
  titulos <- vapply(Filter(function(b) identical(b$kind, "section"), m$blocks), function(b) b$title %||% "", character(1))
  expect_false(any(grepl("Resumen del hogar", titulos, fixed = TRUE)))
  expect_true(any(grepl("Opinion", titulos, fixed = TRUE)))
})

test_that("una seccion que solo abre subsecciones conserva su banda; una con instruccion tambien", {
  b <- list(
    list(kind = "section", title = "A", profundidad = 1L),
    list(kind = "section", title = "A1", profundidad = 2L),
    list(kind = "question", name = "q"),
    list(kind = "section", title = "B", profundidad = 1L, hint = "Lea en voz alta"),
    list(kind = "section", title = "C", profundidad = 1L))
  out <- .form_pdf_quitar_secciones_vacias(b)
  expect_equal(vapply(out, function(x) x$title %||% x$name, ""), c("A", "A1", "q", "B"))
})

test_that("las instrucciones se unen con punto, sin punto medio", {
  expect_equal(.form_pdf_unir_instrucciones(c("Lea las opciones.", "", "Marque una")), "Lea las opciones. Marque una")
  expect_equal(.form_pdf_unir_instrucciones(character(0)), "")
})

test_that("los avisos del modelo hablan como la app: sin nombres de columna ni codigo", {
  f <- .if_fixture()
  muchas <- data.frame(list_name = "dist", name = as.character(1:40), label = paste("Distrito", 1:40), stringsAsFactors = FALSE)
  f$choices <- rbind(f$choices, muchas)
  f$survey <- rbind(f$survey, data.frame(type = "select_one dist", name = "dist", label = "Distrito de residencia",
                                         calculation = "", stringsAsFactors = FALSE))
  m <- formulario_pdf_build_model(f$survey, f$choices, f$settings, options = list(columns = "auto"))
  avisos <- paste(m$warnings, collapse = "\n")
  expect_false(grepl("paper_layout|all_choices|`|·|—", avisos, perl = TRUE))
  expect_false(grepl("solo 0 de", avisos, fixed = TRUE))
  expect_match(avisos, "Todas las opciones", fixed = TRUE)
})

test_that("el pie del PDF separa las palabras del titulo", {
  bin <- Sys.which("pdftotext")
  skip_if_not(nzchar(bin), "pdftotext no disponible")
  f <- .if_fixture()
  m <- formulario_pdf_build_model(f$survey, f$choices, f$settings)
  out <- tempfile(fileext = ".pdf")
  formulario_pdf_render(m, out)
  txt <- paste(system2(bin, c("-layout", shQuote(out), "-"), stdout = TRUE), collapse = "\n")
  expect_match(toupper(txt), "ENCUESTA DE HOGARES", fixed = TRUE)
  expect_false(grepl("ENCUESTADEHOGARES", toupper(txt), fixed = TRUE))
  # Los glifos quedan apagados al terminar: no contaminan el siguiente dispositivo.
  expect_false(.form_glifos_activos())
})

test_that("con filas del survey, una banda se mide por su grupo y no por lo que sigue al cierre", {
  b <- list(
    list(kind = "section", title = "Datos", profundidad = 0L, fila_survey = 1L, fila_fin = 4L),
    list(kind = "question", name = "q1", fila_survey = 2L),
    list(kind = "section", title = "Resumen", profundidad = 0L, fila_survey = 5L, fila_fin = 7L),
    list(kind = "question", name = "obs", fila_survey = 8L))
  out <- .form_pdf_quitar_secciones_vacias(b)
  expect_equal(vapply(out, function(x) x$title %||% x$name, ""), c("Datos", "q1", "obs"))
})

test_that("el Word imprime la escala en fila: una fila de categorias y otra de codigos", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  ops <- lapply(seq_len(5), function(k) list(code = as.character(k),
    label = c("Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo")[k]))
  ft <- .form_word_escala_flextable(ops, usable = 6.5, enunciado = "1. Confia")
  expect_false(is.null(ft))
  expect_equal(nrow(ft$body$dataset), 2L)
  expect_equal(unname(unlist(ft$body$dataset[2, ])), as.character(1:5))
  # Si la palabra mas larga no cabe en su celda, no hay fila: vuelve a lista.
  larga <- lapply(1:3, function(k) list(code = as.character(k), label = "Extraordinariamentesatisfactorio"))
  expect_null(.form_word_escala_flextable(larga, usable = 1.2))
})

test_that("el Word del cuestionario usa la escala en fila cuando el modelo la marca", {
  skip_if_not_installed("officer")
  f <- .if_fixture()
  out <- tempfile(fileext = ".docx")
  m <- formulario_pdf_build_model(f$survey, f$choices, f$settings)
  formulario_word_render(m, out)
  xml <- paste(readLines(unz(out, "word/document.xml"), warn = FALSE), collapse = "")
  # Las cinco categorias quedan en celdas de una misma fila de tabla.
  filas <- regmatches(xml, gregexpr("<w:tr[ >].*?</w:tr>", xml, perl = TRUE))[[1]]
  expect_true(any(vapply(filas, function(r) all(vapply(c("Muy en desacuerdo", "De acuerdo", "Muy de acuerdo"),
    function(t) grepl(t, r, fixed = TRUE), logical(1))), logical(1))))
})

test_that("appearance likert (la Escala Likert del editor) va en fila aunque sus rotulos no sean de acuerdo", {
  sv <- data.frame(type = "select_one niv", name = "p1", label = "Nivel", appearance = "likert", stringsAsFactors = FALSE)
  ch <- data.frame(list_name = "niv", name = as.character(1:4), label = c("Uno", "Dos", "Tres", "Cuatro"), stringsAsFactors = FALSE)
  m <- formulario_pdf_build_model(sv, ch, list(form_title = "Likert"))
  expect_true(isTRUE(.if_bloque(m, "p1")$escala))
  m_off <- formulario_pdf_build_model(sv, ch, list(form_title = "Likert"), options = list(likert_horizontal = FALSE))
  expect_false(isTRUE(.if_bloque(m_off, "p1")$escala))
  sv$paper_layout <- "vertical"
  expect_false(isTRUE(.if_bloque(formulario_pdf_build_model(sv, ch, list(form_title = "Likert")), "p1")$escala))
})

test_that("en el Word la escala de un range reparte el ancho en celdas iguales y no se sale de su columna", {
  skip_if_not_installed("flextable")
  ops <- lapply(0:10, function(k) list(code = as.character(k), label = ""))
  ft <- .form_word_options_flextable(ops, usable = 3.2, enunciado = "1. Nota")
  anchos <- ft$body$colwidths
  expect_equal(length(anchos), 11L)
  expect_equal(unname(anchos), rep(3.2 / 11, 11), tolerance = 1e-6)
})

source("setup-load-all.R")

.wp_xml <- function(doc) { f <- tempfile(fileext = ".docx"); print(doc, target = f); d <- tempfile(); utils::unzip(f, exdir = d)
  paste(readLines(file.path(d, "word", "document.xml"), warn = FALSE, encoding = "UTF-8"), collapse = "") }
.wp_meta <- list(ante = "INFORME FINAL", titulo = "Estudio de opinión", sub = "Docentes y estudiantes", para = "Facultad", por = "PULSO PUCP",
                 fecha = "Octubre de 2026", version = "Versión final")

test_that("la portada A es la de los informes de referencia: título centrado en Arial 22 azul sin negrita con filete, fecha en mes y año", {
  # Gonzalo, 2026-11-25: "la portada de Word sí debe por defecto parecerse más a la de otros Word de referencia".
  a <- .wp_xml(.word_portada(.word_documento_nuevo(), modifyList(.wp_meta, list(fecha = "Semestre 2026-II, 30 de noviembre de 2026")), "A"))
  expect_match(a, "Estudio de opinión", fixed = TRUE); expect_match(a, 'w:sz w:val="44"', fixed = TRUE)          # título de 22 pt
  expect_match(a, '<w:jc w:val="center"/>', fixed = TRUE)
  expect_match(a, '<w:bottom w:val="single"[^>]*w:color="002060"')                                             # filete azul bajo el título
  expect_false(grepl('w:color="CA5651"', a, fixed = TRUE))                                                     # sin el filete coral de antes
  expect_false(grepl("<w:b/>|<w:b w:val=\"true\"/>|<w:b w:val=\"1\"/>", a))                                 # sin negrita
  expect_match(a, ">Noviembre de 2026<", fixed = TRUE); expect_false(grepl("30 de noviembre", a, fixed = TRUE))
  expect_match(a, '<w:jc w:val="right"/>', fixed = TRUE); expect_match(a, "<w:i/>|<w:i w:val=\"(true|1)\"/>")
  expect_false(grepl("Elaborado para", a, fixed = TRUE))
  b <- .wp_xml(.word_portada(.word_documento_nuevo(), .wp_meta, "B"))
  expect_match(b, 'w:fill="002060"', fixed = TRUE)                                                              # banda navy
  c <- .wp_xml(.word_portada(.word_documento_nuevo(), .wp_meta, "C"))
  expect_true(all(vapply(c("Elaborado para", "Facultad", "Versión final"), function(t) grepl(t, c, fixed = TRUE), TRUE)))
  sin_para <- .wp_xml(.word_portada(.word_documento_nuevo(), modifyList(.wp_meta, list(para = "")), "C"))
  expect_false(grepl("Elaborado para", sin_para, fixed = TRUE))                                               # lo que falta se omite
})

test_that("la fecha de la portada queda en mes y año", {
  expect_identical(.word_fecha_mes_anio("30 de noviembre de 2026"), "Noviembre de 2026")
  expect_identical(.word_fecha_mes_anio("Semestre 2026-II, 5 de septiembre del 2026"), "Setiembre de 2026")
  expect_identical(.word_fecha_mes_anio("Octubre de 2026"), "Octubre de 2026")
  expect_identical(.word_fecha_mes_anio("", hoy = as.Date("2026-11-25")), "Noviembre de 2026")
  expect_identical(.word_fecha_mes_anio("Semestre 2026-II"), "Semestre 2026-II")                              # otro texto se respeta
})

test_that("los índices son campos TOC de Word: contenido de títulos 1-2, gráficos y tablas por su SEQ", {
  x <- .wp_xml(.word_indices(.word_documento_nuevo()))
  expect_match(x, 'TOC \\o "1-2"', fixed = TRUE)
  expect_match(x, 'TOC \\h \\z \\c "Gráfico"', fixed = TRUE)
  expect_match(x, '\\c "Tabla"', fixed = TRUE)
  expect_false(grepl('\\c "Tabla"', .wp_xml(.word_indices(.word_documento_nuevo(), con_tablas = FALSE)), fixed = TRUE))
})

test_that("la primera página lleva los dos logos del estándar en su encabezado, con su proporción", {
  expect_true(file.exists(.word_logo("pucp"))); expect_true(file.exists(.word_logo("pulso")))
  expect_equal(.word_png_aspecto(.word_logo("pucp")), 562 / 186, tolerance = 1e-6)
  doc <- .word_portada(.word_documento_nuevo(), .wp_meta, "A")
  doc <- .word_cerrar_capitulo(doc, "", "Informe", primera = .word_logos())
  f <- tempfile(fileext = ".docx"); print(doc, target = f); d <- tempfile(); utils::unzip(f, exdir = d)
  cab <- list.files(file.path(d, "word"), pattern = "^header.*\\.xml$", full.names = TRUE)
  con_imagen <- vapply(cab, function(x) sum(gregexpr("<pic:pic", paste(readLines(x, warn = FALSE), collapse = ""), fixed = TRUE)[[1]] > 0), 0)
  expect_true(any(con_imagen == 2))                                                        # un encabezado con los dos logos
})

test_that("la contraportada lleva el logo y el contacto del cierre del PPT, con los datos que el plan reemplace", {
  x <- .wp_xml(.word_contraportada(.word_documento_nuevo()))
  expect_match(x, "pulsopucp@pucp.edu.pe", fixed = TRUE); expect_match(x, "pulso.pucp.edu.pe", fixed = TRUE)
  expect_match(x, "<w:drawing>", fixed = TRUE)
  y <- .wp_xml(.word_contraportada(.word_documento_nuevo(), list(correo = "otro@pucp.edu.pe", direccion = "")))
  expect_match(y, "otro@pucp.edu.pe", fixed = TRUE); expect_false(grepl("Universitaria", y, fixed = TRUE))
})

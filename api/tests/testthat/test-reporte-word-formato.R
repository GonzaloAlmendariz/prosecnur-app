source("setup-load-all.R")

# Formato del informe Word (Gonzalo, 2026-11-26): por defecto el "original" de los informes de Pulso PUCP y, como opción,
# el "moderno" del recetario. Se arma el documento completo y se lee su XML: encabezados, títulos, índices y el lugar de
# las pautas de lectura.

.wf_ns <- c(w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
            r = "http://schemas.openxmlformats.org/officeDocument/2006/relationships")

.wf_meta <- function(con_metodologia = TRUE) {
  d <- data.frame(categoria = c("A", "B"), N = c(45, 30), pct = c(.45, .30), stringsAsFactors = FALSE)
  p <- suppressWarnings(graficar_barras_agrupadas(data = d, var_categoria = "categoria", var_n = "N", cols_porcentaje = "pct", etiquetas_series = c(pct = "Total")))
  c(list(list(kind = "title_doc", title = "Estudio de prueba sobre el servicio educativo"),
         list(kind = "text", title = "OBJETIVO", text = "Conocer la opinión de los públicos.")),
    if (con_metodologia) list(
      list(kind = "section", title = "DISEÑO METODOLÓGICO", meta = list(word_heading_level = 1L)),
      list(kind = "section", title = "Tipo y técnica", meta = list(nivel = "subcapitulo")),
      list(kind = "text", title = "INSTRUMENTO", text = "Se empleó un cuestionario estructurado.")),
    list(list(kind = "section", title = "PERFIL DEL ENCUESTADO", meta = list(word_heading_level = 1L)),
         list(kind = "chart", title = "Sexo", plot_word = p)))
}

# Arma el documento y devuelve lo que los tests leen: los párrafos con su estilo, document.xml, styles.xml y, por sección,
# el texto y el número de imágenes de su encabezado.
.wf_doc <- function(meta = .wf_meta(), opciones = list(como_leer = TRUE)) {
  f <- tempfile(fileext = ".docx"); on.exit(unlink(f), add = TRUE)
  res <- suppressMessages(.word_documento(meta, f, opciones = opciones))
  parr <- officer::docx_summary(officer::read_docx(f))
  doc <- xml2::read_xml(unz(f, "word/document.xml")); est <- xml2::read_xml(unz(f, "word/styles.xml"))
  rels <- xml2::read_xml(unz(f, "word/_rels/document.xml.rels")); xml2::xml_ns_strip(rels)
  cab_de <- function(tipo) lapply(xml2::xml_find_all(doc, "//w:sectPr", .wf_ns), function(sp) {
    ref <- xml2::xml_find_first(sp, sprintf("w:headerReference[@w:type='%s']", tipo), .wf_ns)
    if (inherits(ref, "xml_missing")) return(list(texto = "", imagenes = 0L))
    destino <- xml2::xml_attr(xml2::xml_find_first(rels, sprintf("//Relationship[@Id='%s']", xml2::xml_attr(ref, "r:id", ns = .wf_ns))), "Target")
    h <- xml2::read_xml(unz(f, file.path("word", destino)))
    list(texto = trimws(paste(xml2::xml_text(xml2::xml_find_all(h, "//w:t", .wf_ns)), collapse = " ")),
         imagenes = length(xml2::xml_find_all(h, "//*[local-name()='blip']")))
  })
  cab <- cab_de("default"); primera <- cab_de("first")
  list(res = res, parr = parr, doc = doc, est = est, cab = cab, primera = primera,
       xml = paste(readLines(unz(f, "word/document.xml"), warn = FALSE, encoding = "UTF-8"), collapse = ""))
}

.wf_titulos <- function(o, estilo) o$parr$text[!is.na(o$parr$style_name) & o$parr$style_name == estilo]
.wf_estilo <- function(o, nombre) xml2::xml_find_first(o$est, sprintf("//w:style[w:name[@w:val='%s']]", nombre), .wf_ns)
.wf_pt <- function(o, nombre) as.numeric(xml2::xml_attr(xml2::xml_find_first(.wf_estilo(o, nombre), ".//w:rPr/w:sz", .wf_ns), "w:val", ns = .wf_ns)) / 2
# officer escribe siempre <w:b> y <w:pBdr>: negrita es w:b distinto de "false" y filete es un borde inferior distinto de "none".
.wf_negrita <- function(o, nombre) {
  b <- xml2::xml_find_first(.wf_estilo(o, nombre), ".//w:rPr/w:b", .wf_ns)
  !inherits(b, "xml_missing") && !identical(xml2::xml_attr(b, "w:val", ns = .wf_ns), "false")
}
.wf_filete <- function(o, nombre) {
  b <- xml2::xml_find_first(.wf_estilo(o, nombre), ".//w:pBdr/w:bottom", .wf_ns)
  !inherits(b, "xml_missing") && !identical(xml2::xml_attr(b, "w:val", ns = .wf_ns), "none")
}

test_that("por defecto el Word sale en el formato original: capítulos numerados sin número grande, en página nueva", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  o <- .wf_doc()
  expect_false(grepl('w:sz w:val="120"', o$xml, fixed = TRUE))                    # sin el número de capítulo de 60 pt
  expect_identical(.wf_titulos(o, "heading 1"), c("1. Introducción", "2. Diseño metodológico", "3. Perfil del encuestado"))
  expect_equal(.wf_pt(o, "heading 1"), 12); expect_false(.wf_filete(o, "heading 1"))   # 12 pt y sin filete
  expect_true(.wf_negrita(o, "heading 1"))
  expect_identical(toupper(xml2::xml_attr(xml2::xml_find_first(.wf_estilo(o, "heading 1"), ".//w:rPr/w:color", .wf_ns), "w:val", ns = .wf_ns)), "002060")
  expect_equal(.wf_pt(o, "heading 2"), 11); expect_equal(.wf_pt(o, "heading 3"), 11)
  # Cada capítulo empieza su sección: lo que lo precede cierra la anterior, sin párrafos vacíos delante del título.
  h1 <- xml2::xml_find_all(o$doc, sprintf("//w:body/w:p[w:pPr/w:pStyle[@w:val='%s']]", xml2::xml_attr(.wf_estilo(o, "heading 1"), "w:styleId", ns = .wf_ns)), .wf_ns)
  expect_length(h1, 3L)
  for (h in h1) expect_false(inherits(xml2::xml_find_first(h, "preceding-sibling::*[1]//w:sectPr", .wf_ns), "xml_missing"))
  tipos <- xml2::xml_attr(xml2::xml_find_all(o$doc, "//w:sectPr/w:type", .wf_ns), "w:val", ns = .wf_ns)
  expect_true(all(tipos == "nextPage"))
})

# Ronda 2 de revisión del informe CCSS 2026 (27-11): los dos logos solo van en la carátula; desde la página 2, solo el de
# Pulso PUCP, a la derecha.
test_that("en el formato original la carátula lleva los dos logos y las demás páginas solo el de Pulso PUCP, sin texto", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  o <- .wf_doc()
  con_cab <- o$cab[-length(o$cab)]                                               # la última sección es la contraportada
  expect_gte(length(con_cab), 5L)                                                # portada, índices y tres capítulos
  expect_identical(vapply(con_cab, `[[`, 1L, "imagenes"), rep(1L, length(con_cab)))
  expect_identical(o$primera[[1]]$imagenes, 2L)                                  # la carátula: primera página de la portada
  expect_identical(vapply(con_cab, `[[`, "", "texto"), rep("", length(con_cab)))
  expect_identical(o$cab[[length(o$cab)]]$imagenes, 0L)
})

test_that("en el formato original los índices van en 11 pt, con el primer nivel en negrita y tres niveles", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  o <- .wf_doc()
  for (n in c("toc 1", "toc 2", "toc 3", "table of figures")) expect_equal(.wf_pt(o, n), 11, label = n)
  expect_true(.wf_negrita(o, "toc 1")); expect_false(.wf_negrita(o, "toc 2"))
  esp <- xml2::xml_find_first(.wf_estilo(o, "toc 1"), ".//w:pPr/w:spacing", .wf_ns)
  expect_equal(as.numeric(xml2::xml_attr(esp, "w:line", ns = .wf_ns)) / 240, 1.2)   # interlineado 1.2
  expect_equal(as.numeric(xml2::xml_attr(esp, "w:after", ns = .wf_ns)) / 20, 4)     # 4 pt después
  ind <- xml2::xml_find_first(.wf_estilo(o, "table of figures"), ".//w:pPr/w:ind", .wf_ns)
  # Sangría francesa corta: Word la usa de parada de tabulación, y una del ancho de "Gráfico N° 10:" dejaría ahí la
  # página de un título corto ("Gráfico N° 1: Sexo").
  expect_identical(xml2::xml_attr(ind, "w:hanging", ns = .wf_ns), xml2::xml_attr(ind, "w:left", ns = .wf_ns))
  expect_lt(as.numeric(xml2::xml_attr(ind, "w:left", ns = .wf_ns)), 720)
  expect_length(xml2::xml_find_all(.wf_estilo(o, "table of figures"), ".//w:tabs/w:tab[@w:val='left']", .wf_ns), 0L)
  expect_match(o$xml, 'TOC \\o "1-3"', fixed = TRUE)
  expect_false(grepl('w:sz w:val="36"', o$xml, fixed = TRUE))                    # "Contenido" ya no va en 18 pt
})

test_that("en el formato original las pautas de lectura son el último apartado de la metodología", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  o <- .wf_doc()
  expect_identical(.wf_titulos(o, "heading 2")[-1], c("2.1. Tipo y técnica", "2.2. Instrumento", "2.3. Pautas para la lectura del informe"))
  expect_false("Cómo leer este informe" %in% .wf_titulos(o, "heading 1"))
  sub <- .wf_titulos(o, "heading 3")
  expect_true(length(sub) >= 3L && all(grepl("^2\\.3\\.[0-9]+\\. ", sub)))
  expect_identical(sub[1], "2.3.1. Top Two Box")
  txt <- paste(o$parr$text, collapse = "\n"); pos <- function(t) regexpr(t, txt, fixed = TRUE)[1]
  expect_lt(pos("2.2. Instrumento"), pos("2.3. Pautas para la lectura del informe"))
  expect_lt(pos("2.3. Pautas para la lectura del informe"), pos("3. Perfil del encuestado"))
  expect_match(txt, "Este apartado explica cómo leer las cifras del informe", fixed = TRUE)
  expect_equal(o$res$figuras, 1L)                                                # los ejemplos de las pautas no se numeran
})

test_that("si el plan no trae capítulo de metodología, el formato original lo abre para las pautas antes de los resultados", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  o <- .wf_doc(.wf_meta(con_metodologia = FALSE))
  expect_identical(.wf_titulos(o, "heading 1"), c("1. Introducción", "2. Metodología", "3. Perfil del encuestado"))
  expect_true("2.1. Pautas para la lectura del informe" %in% .wf_titulos(o, "heading 2"))
  # Sin pautas (como_leer apagado) no se abre un capítulo de metodología vacío.
  sin <- .wf_doc(.wf_meta(con_metodologia = FALSE), opciones = list(como_leer = FALSE))
  expect_identical(.wf_titulos(sin, "heading 1"), c("1. Introducción", "2. Perfil del encuestado"))
  expect_false(grepl("Pautas para la lectura", paste(sin$parr$text, collapse = " "), fixed = TRUE))
})

test_that("con formato moderno el Word sale como antes: número grande, encabezado escrito y Cómo leer como capítulo", {
  skip_if_not_installed("officer"); skip_if_not_installed("flextable")
  o <- .wf_doc(opciones = list(como_leer = TRUE, formato = "moderno"))
  expect_match(o$xml, 'w:sz w:val="120"', fixed = TRUE)
  expect_identical(.wf_titulos(o, "heading 1"), c("Introducción", "Cómo leer este informe", "Diseño metodológico", "Perfil del encuestado"))
  expect_equal(.wf_pt(o, "heading 1"), 18); expect_true(.wf_filete(o, "heading 1"))
  expect_equal(.wf_pt(o, "toc 1"), 10.5); expect_equal(.wf_pt(o, "toc 2"), 10)
  expect_true(inherits(.wf_estilo(o, "table of figures"), "xml_missing"))
  expect_match(o$xml, 'TOC \\o "1-2"', fixed = TRUE)
  cab <- vapply(o$cab, `[[`, "", "texto")
  expect_true(any(grepl("Estudio de prueba sobre el servicio educativo.*Cómo leer este informe", cab)))
  expect_true(any(grepl("Perfil del encuestado", cab, fixed = TRUE)))
  expect_identical(vapply(o$cab, `[[`, 1L, "imagenes"), rep(0L, length(o$cab)))    # los logos sólo en la primera página de la portada
  expect_false(grepl("Pautas para la lectura del informe", paste(o$parr$text, collapse = " "), fixed = TRUE))
})

test_that("el formato es una opción validada del documento: original de fábrica, moderno elegible, otro valor es un 400", {
  expect_identical(.word_formato(NULL), "original"); expect_identical(.word_formato(""), "original")
  expect_identical(.word_formato("Moderno"), "moderno")
  e <- tryCatch(.word_formato("clasico"), error = function(e) e)
  expect_s3_class(e, "api_error"); expect_identical(e$code, "E_BAD_DOCUMENTO_WORD")
  expect_identical(.DOCUMENTO_WORD_DEFAULTS$formato, "original")
  expect_identical(.graficos_opciones_documento(list(formato = "moderno"))$formato, "moderno")
  e2 <- tryCatch(.graficos_opciones_documento(list(formato = "antiguo")), error = function(e) e)
  expect_identical(e2$code, "E_BAD_DOCUMENTO_WORD")
  # ADR 0094: el de fábrica no se guarda en el proyecto; el elegido sí. El GET lo publica entre los defaults.
  expect_identical(.graficos_documento_word_solo_decisiones(list(formato = "original")), list())
  expect_identical(.graficos_documento_word_solo_decisiones(list(formato = "moderno")), list(formato = "moderno"))
  expect_identical(.graficos_documento_word_defaults_publicos()$formato, "original")
  # Lo guardado manda y el body lo puede cambiar para un export.
  expect_identical(.graficos_documento_word_mezclar(list(formato = "moderno"), NULL)$formato, "moderno")
  expect_identical(.graficos_documento_word_mezclar(list(formato = "moderno"), list(formato = "original"))$formato, "original")
})

test_that("el capítulo de metodología del plan se reconoce por su título", {
  expect_true(all(vapply(c("METODOLOGÍA", "Diseño metodológico", "2. Aspectos metodológicos"), .word_es_metodologia, TRUE)))
  expect_false(any(vapply(c("Resultados", "Perfil del encuestado", ""), .word_es_metodologia, TRUE)))
  rm <- list(list(kind = "title_doc", title = "x"), list(kind = "section", title = "Metodología", meta = list(nivel = "subcapitulo")),
             list(kind = "section", title = "Metodología", meta = list(word_heading_level = 1L)))
  expect_identical(.word_capitulo_metodologia(rm), 3L)                           # un subcapítulo no cuenta
  expect_true(is.na(.word_capitulo_metodologia(rm[1:2])))
})

test_that("el visor arma el mapa de capítulos de un Word en formato original, sin encabezado escrito", {
  paginas <- c("Estudio de opinión\nInforme consolidado",
               "Contenido\n1. Introducción ........ 3\nÍndice de gráficos",
               "1. Introducción\n1.1. Objetivo\nConocer la percepción\n3",
               "2. Diseño metodológico\n2.1. Tipo y técnica\n4",
               "2.2. Pautas para la lectura del informe\n2.2.1. Top Two Box\n5",
               "3. Estructura organizacional, administrativa y\nfinanciera\nGráfico N° 1: Sexo\n6",
               "1. Primer elemento de una lista que abre la página\n7",
               "pulso@pucp.edu.pe")
  m <- .word_visor_mapa(paginas)
  expect_identical(vapply(m$capitulos, `[[`, "", "titulo"),
                   c("Introducción", "Diseño metodológico", "Estructura organizacional, administrativa y financiera"))
  expect_identical(vapply(m$capitulos, `[[`, "", "numero"), c("1", "2", "3"))
  expect_identical(vapply(m$capitulos, `[[`, integer(1), "desde"), c(3L, 4L, 6L))
  expect_identical(m$paginas[[5]]$capitulo, "2")                                 # las pautas siguen en la metodología
  expect_true(is.na(m$paginas[[2]]$capitulo))                                    # el contenido no es un capítulo
  expect_identical(vapply(m$secciones, `[[`, "", "numero")[1:3], c("1.1", "2.1", "2.2"))
})

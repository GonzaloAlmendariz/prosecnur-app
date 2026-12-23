# La tabla de datos del radar entre públicos y de sus variantes es la misma en sus tres formas (radar, líneas y puntos y
# barras). Desde el 2026-12-23 (Gonzalo: "Aquí debemos usar la misma lógica que en el radar, la tabla tiene la leyenda")
# también junto a las barras y a las líneas y puntos cada columna lleva la franja de color de su público y el nombre va una
# vez, en la leyenda bajo la tabla (lamina_tabla_publicos.R).

.ltf_fuente <- function(prefijo, valores) {
  data <- data.frame(id = seq_along(valores[[1]]), stringsAsFactors = FALSE)
  for (k in 1:4) data[[paste0(prefijo, k)]] <- as.character(valores[[(k - 1L) %% 2L + 1L]])
  lst <- paste0("lst_", prefijo); vars <- paste0(prefijo, 1:4)
  list(data = data, inst = list(
    survey = data.frame(type = c("integer", rep("select_one", 4)), list_name = c(NA, rep(lst, 4)),
                        name = c("id", vars), label = c("id", vars), stringsAsFactors = FALSE),
    choices = data.frame(list_name = lst, name = as.character(1:4), label = c("Muy mal", "Mal", "Bien", "Muy bien"),
                         stringsAsFactors = FALSE)))
}
.ltf_render <- function(forma) {
  v <- list(c("3", "4", "3", "1", "4", "3", "3", "2"), c("3", "3", "4", "4", "1", "3", "3", "3"))
  a <- .ltf_fuente("a", v); b <- .ltf_fuente("b", rev(v))
  vars <- setNames(lapply(1:4, function(k) c(paste0("docentes$a", k), paste0("estudiantes$b", k))), paste("Tema", 1:4))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(
    data = list(docentes = a$data, estudiantes = b$data), instrumento = list(docentes = a$inst, estudiantes = b$inst),
    path_ppt = out, mensajes_progreso = FALSE,
    plan = list(s = p_slide_1_grafico(p_radar(modo = "publicos", vars = vars, corte = "3,4", forma = forma, tabla = "si",
                                              tabla_titulo = "TOP TWO BOX"), titulo = "Comparativo")))))
  out
}
.ltf_slide <- function(pptx) {
  ex <- tempfile(); utils::unzip(pptx, exdir = ex)
  f <- list.files(file.path(ex, "ppt", "slides"), pattern = "^slide[0-9]+\\.xml$", full.names = TRUE)
  xml2::read_xml(f[length(f)])
}
.ltf_tabla <- function(xml) {
  ns <- xml2::xml_ns(xml)
  fr <- xml2::xml_find_first(xml, "//p:graphicFrame[.//a:tbl]")
  off <- xml2::xml_find_first(fr, "./p:xfrm/a:off"); ext <- xml2::xml_find_first(fr, "./p:xfrm/a:ext")
  list(xml = as.character(fr), top = as.numeric(xml2::xml_attr(off, "y")) / 914400,
       alto = as.numeric(xml2::xml_attr(ext, "cy")) / 914400)
}

test_that("junto a barras y a líneas y puntos, la tabla lleva la franja de color y la leyenda, como en el radar", {
  skip_if_not_installed("flextable")
  col <- toupper(sub("#", "", .std_paleta("actores")[1:2]))
  for (forma in c("barras", "puntos")) {
    xml <- .ltf_slide(.ltf_render(forma)); nombre <- c(barras = "barras_series", puntos = "pesas")[[forma]]
    f <- .lam_geom_formas(xml); t <- .ltf_tabla(xml)
    # Una franja por público, del color de su serie, y las cifras del mismo público debajo.
    relleno <- function(n) toupper(xml2::xml_attr(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]/p:spPr/a:solidFill/a:srgbClr", n)), "val"))
    expect_identical(relleno(paste0(nombre, ":franja")), col, info = forma)
    celdas <- xml2::xml_text(xml2::xml_find_all(xml, "//a:tbl//a:tc"))
    expect_identical(celdas[1], "Tema 1", info = forma)                     # sin fila de encabezado
    expect_false(any(c("Docentes", "Estudiantes") %in% celdas), info = forma)
    # El nombre va una sola vez en la lámina: en la leyenda, bajo la tabla y dentro de su ancho.
    textos <- xml2::xml_text(xml2::xml_find_all(xml, "//p:sp//a:p"))
    expect_equal(sum(grepl("docentes", textos, ignore.case = TRUE) & !grepl("^Base", textos)), 1L, info = forma)
    ley <- f[f$nombre == "leyenda:texto", ]; fr <- f[f$nombre == paste0(nombre, ":franja"), ]
    expect_gt(min(ley$y), t$top + t$alto); expect_lt(max(fr$y), t$top)
    expect_lte(max(ley$x + ley$w), .std_geom("ancho") - .std_geom("margen_der") + 0.05)
    expect_false(grepl("D8D8D8|757070", t$xml, ignore.case = TRUE))         # ni relleno gris ni rejilla
  }
})

test_that("cada fila de la tabla queda a la altura de su criterio en el gráfico", {
  skip_if_not_installed("flextable")
  for (forma in c("barras", "puntos")) {
    xml <- .ltf_slide(.ltf_render(forma)); f <- .lam_geom_formas(xml); t <- .ltf_tabla(xml)
    rot <- f[f$nombre == c(barras = "barras:rotulo", puntos = "pesas:rotulo")[[forma]], ]
    centro <- sort(rot$y + rot$h / 2); fila <- t$alto / 4
    expect_equal(centro, t$top + (seq_len(4) - 0.5) * fila, tolerance = 0.02, info = forma)
  }
})

test_that("el color de cada columna se cruza por el nombre de la serie; sin pareja, la tabla conserva su encabezado", {
  info <- list(ejes = "Tema 1", grupos = c("Docentes TC", "Estudiantes"), series = c("Docentes", "Estudiantes"),
               cifras = matrix(c("80%", "70%"), 1), encabezado = " ")
  tb <- .lam_tabla_publicos(info, c(Estudiantes = "#222222", Docentes = "#111111"))
  expect_identical(tb$colores, c("Docentes TC" = "#111111", Estudiantes = "#222222"))   # la leyenda usa el nombre que escribió el analista
  expect_null(.lam_tabla_publicos(info, c(Docentes = "#111111", Egresados = "#222222")))
  expect_null(.lam_tabla_publicos(NULL, c(Docentes = "#111111")))
})

test_that("la columna de criterios se ensancha hasta dejarlos en una línea si al gráfico le sobra ancho", {
  tb <- .lam_tabla_publicos(list(ejes = c("Comunicación de decisiones", "Agilidad"), grupos = c("A", "B"), series = c("A", "B"),
                                 cifras = matrix("80%", 2, 2), encabezado = " "), c(A = "#111111", B = "#222222"))
  caja <- list(x0 = 0.495, y0 = 1.7, x1 = 13.018, y1 = 6.67)
  l <- .lam_tabla_publicos_lugar(tb, caja, 5.1)
  expect_identical(l$lineas, 1L); expect_gt(l$ws[1], .std_comp("tabla_radar", "pasos")[[1]]$col1)
  expect_gte(l$graf_x1 - caja$x0, 5.1)
  justo <- .lam_tabla_publicos_lugar(tb, caja, l$graf_x1 - caja$x0 + 0.15)   # sin ancho de sobra, el criterio va en dos líneas
  expect_identical(justo$lineas, 2L)
})

test_that("ocho criterios de tres públicos caben con su tabla: cede el aire entre grupos, no la tabla", {
  esp <- preparar_barras_series(paste("Criterio", 1:8), c("A", "B", "C"), matrix(0.8, 8, 3), matrix("80%", 8, 3),
                                c(A = "#111111", B = "#222222", C = "#333333"), marcas_eje = TRUE)
  p <- .tabla_nativa_adjuntar(structure(ggplot2::ggplot(), pulso_series_espec = esp), data.frame(a = "x"), estilo = list(
    lugar_auto = TRUE, tabla_dibuja = "barras", tabla_ejes = esp$categorias, tabla_grupos = esp$series, tabla_encabezado = " ",
    tabla_info = list(ejes = esp$categorias, grupos = esp$series, series = esp$series, cifras = esp$cifras, encabezado = " ")))
  ct <- .lam_barras_series_caja_tabla(p, FALSE)
  expect_false(is.null(ct$publicos))
  G <- .lam_barras_series_geom(esp, ct$caja)
  expect_true(G$cabe); expect_gte(G$b, .LAM_BS$b_min); expect_gte(G$gap_g, .LAM_BS$gap_grupo_min - 1e-9)
})

test_that("la tabla que no cabe junto a las barras se omite con aviso también en el informe entero", {
  v <- list(c("3", "4", "3", "1"), c("3", "3", "4", "4")); K <- 11L
  fu <- function(pre) { d <- data.frame(id = 1:4); for (k in seq_len(K)) d[[paste0(pre, k)]] <- v[[k %% 2L + 1L]]
    l <- paste0("l", pre); n <- paste0(pre, seq_len(K))
    list(data = d, inst = list(survey = data.frame(type = c("integer", rep("select_one", K)), list_name = c(NA, rep(l, K)), name = c("id", n), label = c("id", n)),
                               choices = data.frame(list_name = l, name = as.character(1:4), label = c("Muy mal", "Mal", "Bien", "Muy bien")))) }
  a <- fu("a"); b <- fu("b"); avisos <- character(0)
  withCallingHandlers(suppressWarnings(reporte_ppt_plan(
    data = list(docentes = a$data, estudiantes = b$data), instrumento = list(docentes = a$inst, estudiantes = b$inst),
    path_ppt = tempfile(fileext = ".pptx"), mensajes_progreso = FALSE,
    plan = list(s = p_slide_1_grafico(p_radar(modo = "publicos", corte = "3,4", forma = "barras", tabla = "si", tabla_titulo = "TTB",
      vars = setNames(lapply(seq_len(K), function(k) c(paste0("docentes$a", k), paste0("estudiantes$b", k))),
                      paste("Criterio de nombre largo que pide dos líneas en la tabla, número", seq_len(K)))), titulo = "Muchos")))),
    message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  expect_match(avisos, "la tabla no cabe ni al costado ni debajo", all = FALSE)
})

test_that("por el camino general, la tabla al costado se centra en el alto del cajón", {
  g <- list(tabla_dibuja = "barras", tabla_ejes = paste("Tema", 1:4), tabla_grupos = c("Docentes", "Estudiantes"),
            tabla_encabezado = "TOP TWO BOX")
  loc <- list(left = 0.495, top = 1.65, width = 12.523, height = 4.77)
  d <- .lam_tabla_costado_geom(g, loc)
  expect_identical(d$lugar, "costado")
  expect_equal(d$top + d$height / 2, loc$top + loc$height / 2, tolerance = 1e-6)
})

source("setup-load-all.R")

# Los ejemplos de "Cómo leer este informe" se parecen a los gráficos del informe (coordinación de CCSS, 2026-11-26):
#   - la cifra del Top Two Box del ejemplo va al cuerpo de la columna Top Two Box de una escala, no a 44 pt;
#   - la figura de las diferencias muestra un gráfico de barras con su título y su base y, a su lado, los recuadros
#     rotulados con su nivel de confianza; ni la figura ni los textos describen la forma (flechas, bordes).

.cl_mazo <- function(plan) {
  df <- data.frame(p = rep(c("a", "b"), 10))
  inst <- list(survey = data.frame(name = "p", type = "select_one l", list_name = "l", label = "P"),
               choices = data.frame(list_name = "l", name = c("a", "b"), label = c("Sí", "No")), orders_list = NULL)
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = df, instrumento = inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  lapply(seq_len(length(officer::read_pptx(out))), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}
.cl_pieza <- function(x, n) xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n))
.cl_pt <- function(x, n) as.numeric(xml2::xml_attr(xml2::xml_find_first(.cl_pieza(x, n), ".//a:rPr"), "sz")) / 100
.cl_caja <- function(x, n) {
  f <- function(nodo, at) as.numeric(xml2::xml_attr(xml2::xml_find_first(.cl_pieza(x, n), nodo), at)) / 914400
  list(l = f(".//a:off", "x"), t = f(".//a:off", "y"), w = f(".//a:ext", "cx"), h = f(".//a:ext", "cy"))
}

.cl_tarjeta <- function(fila, p, fragil, cruce = "area") list(cruce = cruce, fila = fila, total = mean(p), cifra_total = paste0(round(mean(p)), "%"),
  fragil = fragil, brecha = abs(diff(p)), grupos = data.frame(codigo = c("1", "2"), etiqueta = c("Economía y Finanzas", "CP, RR. II., Antropología y Sociología"),
  p = p, dir = c("up", "down"), fragil = fragil, stringsAsFactors = FALSE))
.cl_lectura <- function(con_95 = TRUE, con_grafico = TRUE) {
  r <- .sig_regla_fabrica(); r$prueba <- "rao_scott"; r$correccion <- "bh_informe"; r$conglomerado <- "aula"
  list(tarjeta = .cl_tarjeta("Académica", c(44, 17), FALSE),
       tarjeta_95 = if (con_95) .cl_tarjeta("Deportiva", c(19, 9), TRUE, "sexo"), rotulo_cruce_95 = "Sexo",
       grafico = if (con_grafico) .fig_ejemplo_grafico("¿Perteneces a alguna agrupación o colectivo?", c("Voluntariado", "Académica", "Deportiva", "Ninguna"),
                                                       c(44, 29, 14, 28), base = "Base: 400 estudiantes del sexto al noveno nivel curricular"),
       tipo = "multiple", rotulo_cruce = "Área", regla = r, cruces = c("Área", "Sexo"),
       opcion = .tarjetas_opcion(list(tarjetas_diferencias = list(publico = "estudiantes"))),
       bases = list(list(cruce = "Área", grupos = c("Economía y Finanzas", "CPRIAS"), n = c(224, 176))))
}
# Backend que anota lo que se dibuja, en las coordenadas finales.
.cl_registro <- function() {
  env <- new.env(); env$txt <- list(); env$rect <- list(); env$tri <- list()
  mk <- function(z, ox, oy) list(
    rect = function(l, t, w, h, fill = NULL, borde = NULL, pt = 0.75, punteado = FALSE, radio = 0, nombre = "")
      env$rect[[length(env$rect) + 1L]] <- list(l = ox + l * z, t = oy + t * z, w = w * z, h = h * z, punteado = punteado, nombre = nombre),
    txt = function(s, l, t, w, h, size, color, bold = FALSE, align = "left", nombre = "", una_linea = FALSE)
      env$txt[[length(env$txt) + 1L]] <- list(s = s, l = ox + l * z, t = oy + t * z, w = w * z, h = h * z, size = size * z, nombre = nombre),
    tri = function(x, yc, dir, fragil, alto = 0.075)
      env$tri[[length(env$tri) + 1L]] <- list(x = ox + x * z, y = oy + yc * z, dir = dir, fragil = fragil))
  list(env = env, mk = mk)
}
.cl_de <- function(lista, nombre) Filter(function(x) identical(x$nombre, nombre), lista)
.cl_forma <- "[Ff]lecha|[Tt]ri[aá]ngulo|[Bb]orde|punteado"

test_that("PPT: la cifra del Top Two Box del ejemplo va al cuerpo de la columna Top Two Box de una escala", {
  lam <- .cl_mazo(list(a = p_slide_top_two_box(valores = c(5, 10, 15, 40, 30), etiquetas = c("Totalmente en desacuerdo", "En desacuerdo",
                                               "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Totalmente de acuerdo"),
                                               top_two_indices = c(4, 5))))
  x <- lam[[1]]
  expect_identical(xml2::xml_text(.cl_pieza(x, "ttb:cifra")), "70%")
  expect_equal(.cl_pt(x, "ttb:cifra"), .std_pt("cifra"))                          # 14 pt, como `box:cifra`; antes 44 pt
  expect_equal(.cl_pt(x, "ttb:cifra"), unique(.cl_pt(x, "cifra")))                      # el mismo cuerpo que las cifras de la barra
  expect_equal(.cl_pt(x, "ttb:rotulo"), .std_pt("rotulo_top_two_box"))
  expect_identical(xml2::xml_text(.cl_pieza(x, "ttb:suma")), "40% + 30%")
  expect_lt(.cl_pt(x, "ttb:suma"), .cl_pt(x, "ttb:cifra"))
  # La cifra queda a la altura de la barra y a su derecha, dentro de la lámina; la suma, debajo sin montarse.
  seg <- lapply(.cl_caja(x, "segmento"), `[`, 1L); cif <- .cl_caja(x, "ttb:cifra"); sum_ <- .cl_caja(x, "ttb:suma"); rot <- .cl_caja(x, "ttb:rotulo")
  expect_gte(cif$t, seg$t); expect_lte(sum_$t + sum_$h, seg$t + seg$h + 0.05)
  expect_gte(sum_$t, cif$t + cif$h - 0.06)
  expect_lte(rot$t + rot$h, seg$t + 0.01)
  expect_lte(cif$l + cif$w, .std_geom("ancho") - .std_geom("margen_der") + 0.01)
})

test_that("Word: la cifra del Top Two Box del ejemplo va al cuerpo de la columna del box, con la escala de 3 a 5 puntos que se pida", {
  capa <- function(g, etiqueta) Filter(function(l) identical(l$aes_params$label, etiqueta), g$layers)[[1]]
  g <- .word_g_box_explica()
  expect_equal(capa(g, "90%")$aes_params$size, .word_pt(.WORD_ESCALA_PT$box_cifra))      # antes .word_pt(24)
  expect_equal(capa(g, "TOP TWO BOX")$aes_params$size, .word_pt(.WORD_ESCALA_PT$box_rotulo))
  expect_lt(capa(g, "35% + 55%")$aes_params$size, capa(g, "90%")$aes_params$size)
  g5 <- .word_g_box_explica(c(5, 10, 15, 40, 30), rotulos = c("Totalmente en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo",
                                                               "De acuerdo", "Totalmente de acuerdo"))
  expect_equal(capa(g5, "70%")$aes_params$size, .word_pt(.WORD_ESCALA_PT$box_cifra))
  expect_identical(capa(g5, "40% + 30%")$aes_params$label, "40% + 30%")
  expect_error(.word_g_box_explica(c(50, 50), rotulos = c("Sí", "No")))                  # dos puntos no son una escala
  png <- .word_png(g5, attr(g5, "alto")); expect_gt(file.size(png), 1000)
})

test_that("diferencias: los recuadros van rotulados con su nivel de confianza y nada describe la forma", {
  r <- .cl_registro()
  .tarjetas_lectura_figura(r$mk, .cl_lectura(), "horizontal")
  textos <- vapply(r$env$txt, `[[`, "", "s")
  expect_identical(vapply(.cl_de(r$env$txt, "lectura:cabecera"), `[[`, "", "s"),
                   c("Diferencia con 99% de confianza", "Diferencia con 95% de confianza"))
  expect_false(any(grepl(.cl_forma, textos)))
  # Las flechas se explican por lo que indican, bajo los recuadros.
  expect_identical(vapply(.cl_de(r$env$txt, "lectura:leyenda"), `[[`, "", "s"), c("Mayor que el resto", "Menor que el resto"))
  # Los recuadros siguen siendo los del informe: borde continuo y punteado, cada uno con el rótulo de su cruce.
  cajas <- Filter(function(x) x$nombre %in% c("tarjeta:99", "tarjeta:95"), r$env$rect)
  expect_identical(vapply(cajas, `[[`, logical(1), "punteado"), c(FALSE, TRUE))
  expect_identical(vapply(.cl_de(r$env$txt, "tarjeta:cruce"), `[[`, "", "s"), c("ÁREA", "SEXO"))
  tx <- .tarjetas_textos_lectura(.cl_lectura())
  expect_identical(tx$frase_ppt, "Además del gráfico general, se muestra un recuadro con los grupos que se diferencian del resto.")
  expect_match(tx$metodo_ppt, "^Diferencias de al menos 10 puntos\\. Prueba de Rao-Scott por aula")
  prosa <- stats::na.omit(tx$parrafos_word)
  expect_false(any(grepl(.cl_forma, c(tx$frase_ppt, tx$metodo_ppt, prosa))))
  expect_match(prosa[1], "^Además del gráfico general, se muestra un recuadro con los grupos de estudiantes que se diferencian del resto")
  expect_match(paste(prosa, collapse = " "), "99% de confianza y una que se confirma con un 95%", fixed = TRUE)
  expect_false(any(grepl("[\u00ab\u00bb\u00b7\u2014]", c(tx$frase_ppt, tx$metodo_ppt, prosa))))
})

test_that("diferencias: la figura lleva un gráfico de barras con título y base, y los recuadros van uno al lado del otro", {
  r <- .cl_registro()
  M <- .tarjetas_lectura_figura(r$mk, .cl_lectura(), "horizontal")
  expect_identical(vapply(.cl_de(r$env$txt, "ejemplo:titulo"), `[[`, "", "s"), "¿Perteneces a alguna agrupación o colectivo?")
  expect_identical(vapply(.cl_de(r$env$txt, "ejemplo:rotulo"), `[[`, "", "s"), c("Voluntariado", "Académica", "Deportiva", "Ninguna"))
  expect_identical(vapply(.cl_de(r$env$txt, "ejemplo:cifra"), `[[`, "", "s"), c("44%", "29%", "14%", "28%"))
  expect_identical(vapply(.cl_de(r$env$txt, "ejemplo:base"), `[[`, "", "s"), "Base: 400 estudiantes del sexto al noveno nivel curricular")
  barras <- .cl_de(r$env$rect, "ejemplo:barra"); pistas <- .cl_de(r$env$rect, "ejemplo:pista")
  expect_length(barras, 4L); expect_length(pistas, 4L)
  expect_equal(vapply(barras, `[[`, 0, "w") / vapply(pistas, `[[`, 0, "w"), c(44, 29, 14, 28) / 100, tolerance = 1e-9)
  # Horizontal: el gráfico a la izquierda; los dos recuadros a su derecha, a la misma altura y sin montarse.
  c1 <- M$tarjetas[[1]]$caja; c2 <- M$tarjetas[[2]]$caja
  expect_gte(c1$l, M$grafico$l + M$grafico$w); expect_equal(c1$t, c2$t); expect_gte(c2$l, c1$l + c1$w)
  fin_grafico <- max(vapply(c(pistas, .cl_de(r$env$txt, "ejemplo:cifra")), function(x) x$l + x$w, 0))
  expect_lte(fin_grafico, c1$l)
  # La base queda debajo de la última barra y dentro del alto de la figura.
  base <- .cl_de(r$env$txt, "ejemplo:base")[[1]]
  expect_gte(base$t, max(vapply(pistas, function(x) x$t + x$h, 0))); expect_lte(base$t + base$h, M$h + 1e-9)
  # Vertical (Word): el gráfico arriba y los recuadros debajo, también lado a lado.
  V <- .tarjetas_lectura_figura_medidas(.cl_lectura(), "vertical")
  v1 <- V$tarjetas[[1]]$caja; v2 <- V$tarjetas[[2]]$caja
  expect_gte(v1$t, V$grafico$t + V$grafico$h); expect_equal(v1$t, v2$t); expect_gte(v2$l, v1$l + v1$w)
  expect_lt(V$w, M$w); expect_equal(V$grafico$w, V$w)                              # el gráfico, al ancho de la figura
  # Sin gráfico (un plan que no lo puede armar) o sin recuadro de 95%, la figura sale con lo que hay.
  sin <- .tarjetas_lectura_figura_medidas(.cl_lectura(con_grafico = FALSE), "horizontal")
  expect_null(sin$grafico); expect_equal(sin$tarjetas[[1]]$caja$l, 0)
  expect_length(.tarjetas_lectura_figura_medidas(.cl_lectura(con_95 = FALSE), "horizontal")$tarjetas, 1L)
})

test_that("el gráfico de ejemplo conserva el orden, recorta a las categorías mayores y no pierde las que la figura comenta", {
  rot <- paste("Opción", 1:13); val <- c(44, 29, 14, 14, 9, 7, 4, 4, 3, 1, 28, 6, 5)
  g <- .fig_ejemplo_grafico("Título", rot, val, base = "Base: 400 casos", conservar = "Opción 10")
  expect_length(g$rotulos, .FIG_EJEMPLO$max_filas)
  expect_true("Opción 10" %in% g$rotulos)
  expect_identical(g$rotulos, rot[rot %in% g$rotulos])                             # en el orden del gráfico
  expect_identical(g$cifras[1:2], c("44%", "29%"))
  expect_null(.fig_ejemplo_grafico("Título", character(0), numeric(0)))
  # Como las barras de una pregunta en el informe: de mayor a menor, con "Otros" y "Ninguna" al final en su orden.
  d <- .fig_ejemplo_grafico("T", c("Otros", "Deportiva", "Ninguna", "Voluntariado", "Académica"), c(1, 14, 28, 44, 29), orden = "descendente")
  expect_identical(d$rotulos, c("Voluntariado", "Académica", "Deportiva", "Otros", "Ninguna"))
  expect_identical(d$cifras, c("44%", "29%", "14%", "1%", "28%"))
  expect_null(.fig_ejemplo_grafico("Título", c("A", "B"), c(60, 40), base = "")$base)   # sin base declarada no se inventa
  # Un rótulo largo se parte y su fila crece: no pisa a la siguiente.
  largo <- .fig_ejemplo_grafico("T", c("Trabajaré en una organización no gubernamental o de la sociedad civil", "Otra"), c(30, 70))
  m <- .fig_ejemplo_medidas(largo, 4)
  expect_gt(m$filas[1], m$filas[2]); expect_match(m$rotulos[1], "\n", fixed = TRUE)
  expect_gt(m$w_barra, 1)                                                          # la barra conserva su tramo
  # La imagen para el Word: 300 ppp al ancho del texto, con el alto que mide el gráfico.
  png <- .word_fig_ejemplo_png(g, ancho = 6.27)
  dims <- dim(png::readPNG(as.character(png)))
  expect_equal(dims[2], round(6.27 * .std_word("figura", "dpi")), tolerance = 2)
  expect_equal(dims[1] / dims[2], attr(png, "alto") / 6.27, tolerance = 0.02)
})

test_that("el ejemplo se elige de una pregunta que tenga recuadro de 99% y de 95%; si no hay, el de 95% viene de otra", {
  cand <- function(pedido, fragil, brecha, grupos = 2L) list(pedido = pedido, r = list(id = pedido), t = list(fragil = fragil, brecha = brecha,
    grupos = data.frame(etiqueta = head(c("A", "B"), grupos), dir = head(c("up", "down"), grupos), stringsAsFactors = FALSE)))
  # La pregunta 2 tiene los dos niveles: gana aunque la 1 tenga la mayor diferencia.
  el <- .tarjetas_lectura_elegir(list(cand(1L, FALSE, 39), cand(2L, FALSE, 27), cand(2L, TRUE, 19, grupos = 1L), cand(3L, TRUE, 20)))
  expect_identical(el$firme$pedido, 2L); expect_identical(el$fragil$pedido, 2L); expect_equal(el$fragil$t$brecha, 19)
  # Ninguna pregunta tiene los dos: la de 99% de mayor diferencia y la de 95% con dos grupos de mayor diferencia.
  el <- .tarjetas_lectura_elegir(list(cand(1L, FALSE, 39), cand(2L, FALSE, 27), cand(3L, TRUE, 20), cand(4L, TRUE, 25, grupos = 1L)))
  expect_identical(el$firme$pedido, 1L); expect_identical(el$fragil$pedido, 3L)
  # Solo diferencias de 95%: sale una sola, sin repetirse.
  el <- .tarjetas_lectura_elegir(list(cand(1L, TRUE, 12)))
  expect_identical(el$firme$pedido, 1L); expect_null(el$fragil)
  expect_null(.tarjetas_lectura_elegir(list()))
})

test_that("la lámina y la imagen del Word salen con el gráfico, los rótulos de confianza y sin describir la forma", {
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_tarjetas_lectura(doc, "Cómo leer las diferencias entre grupos", .cl_lectura(), "Graficos2", "Office Theme")
  f <- tempfile(fileext = ".pptx"); print(o$doc, target = f)
  x <- xml2::read_xml(unz(f, "ppt/slides/slide1.xml"))
  textos <- xml2::xml_text(xml2::xml_find_all(x, "//p:sp"))
  for (s in c("Diferencia con 99% de confianza", "Diferencia con 95% de confianza", "Voluntariado",
              "Base: 400 estudiantes del sexto al noveno nivel curricular",
              "Además del gráfico general, se muestra un recuadro con los grupos que se diferencian del resto."))
    expect_true(s %in% textos, info = s)
  expect_false(any(grepl(.cl_forma, textos)))
  expect_true("prosecnur:lectura_diferencias" %in% xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"))
  # Nada sale de la lámina ni baja de la línea del método.
  off <- xml2::xml_find_all(x, "//p:sp/p:spPr/a:xfrm"); num <- function(nodo, at) as.numeric(xml2::xml_attr(xml2::xml_find_first(off, nodo), at)) / 914400
  expect_true(all(num("a:off", "x") >= 0)); expect_true(all(num("a:off", "x") + num("a:ext", "cx") <= .std_geom("ancho") + 0.01))
  metodo <- .cl_caja(x, "lectura:metodo")
  piezas <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[starts-with(@name,'ejemplo:') or starts-with(@name,'tarjeta:') or @name='lectura:leyenda']]/p:spPr/a:xfrm")
  fin <- (as.numeric(xml2::xml_attr(xml2::xml_find_first(piezas, "a:off"), "y")) + as.numeric(xml2::xml_attr(xml2::xml_find_first(piezas, "a:ext"), "cy"))) / 914400
  expect_true(all(fin <= metodo$t + 0.06))
  png <- .word_tarjetas_lectura_png(.cl_lectura(), ancho = 6.27)
  dims <- dim(png::readPNG(as.character(png)))
  expect_equal(dims[2] / dims[1], 6.27 / attr(png, "alto"), tolerance = 0.02)
  expect_equal(dims[2], round(6.27 * .std_word("figura", "dpi")), tolerance = 2)   # 300 ppp al ancho del texto
})

test_that("el título y el orden del gráfico de ejemplo salen de lo que declara la lámina del plan", {
  g <- list(graficador = "p_barras_agrupadas", args = list(var = "E1", overrides = list(orden_barras = "mayor_menor")))
  una <- list(payload = list(titulo = "¿Qué esperas dentro de cinco años?", grafico = g, base = "Base: 400 estudiantes"))
  expect_identical(.tarjetas_titulo_del_plan(una), "¿Qué esperas dentro de cinco años?")
  expect_identical(.tarjetas_orden_del_plan(una), "mayor_menor")
  # En una lámina de dos gráficos manda el título del gráfico de la ranura; sin orden declarado, el del instrumento.
  der <- list(graficador = "p_barras_agrupadas", args = list(var = "A12", titulo = "¿Cómo solventas tus estudios?"))
  dos <- list(payload = list(titulo = "Colegio y financiamiento", izquierda = g, derecha = der))
  expect_identical(.tarjetas_titulo_del_plan(dos, der), "¿Cómo solventas tus estudios?")
  expect_null(.tarjetas_orden_del_plan(dos, der))
  expect_null(.tarjetas_titulo_del_plan(list(payload = list(grafico = list(graficador = "p", args = list())))))
})

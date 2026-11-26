source("setup-load-all.R")

# Los ejemplos de "Cómo leer este informe" (coordinación de CCSS, 2026-11-26):
#   - la cifra del Top Two Box del ejemplo va al cuerpo de la columna Top Two Box de una escala, no a 44 pt;
#   - la figura de las diferencias usa un ejemplo ficticio y corto, no un resultado del estudio; los recuadros, rotulados
#     con su nivel de confianza, son la pieza principal; ni la figura ni los textos describen la forma (flechas, bordes);
#   - título, gráfico, recuadros, leyenda y base van sobre el mismo eje central.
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


.cl_lectura <- function(con_95 = TRUE, con_grafico = TRUE) {
  r <- .sig_regla_fabrica(); r$prueba <- "rao_scott"; r$correccion <- "bh_informe"; r$conglomerado <- "aula"
  ej <- .tarjetas_lectura_ejemplo(r)
  if (!con_95) ej$tarjeta_95 <- NULL
  if (!con_grafico) ej$grafico <- NULL
  c(ej, list(regla = r, cruces = c("Área", "Sexo"), opcion = .tarjetas_opcion(list(tarjetas_diferencias = list(publico = "estudiantes"))),
             bases = list(list(cruce = "Área", grupos = c("Economía y Finanzas", "CPRIAS"), n = c(224, 176)))))
}
# Backend que anota lo que se dibuja, en las coordenadas finales.
.cl_registro <- function() {
  env <- new.env(); env$txt <- list(); env$rect <- list(); env$tri <- list()
  mk <- function(z, ox, oy) list(
    rect = function(l, t, w, h, fill = NULL, borde = NULL, pt = 0.75, punteado = FALSE, radio = 0, nombre = "")
      env$rect[[length(env$rect) + 1L]] <- list(l = ox + l * z, t = oy + t * z, w = w * z, h = h * z, punteado = punteado, radio = radio, nombre = nombre),
    txt = function(s, l, t, w, h, size, color, bold = FALSE, align = "left", nombre = "", una_linea = FALSE)
      env$txt[[length(env$txt) + 1L]] <- list(s = s, l = ox + l * z, t = oy + t * z, w = w * z, h = h * z, size = size * z, align = align, nombre = nombre),
    tri = function(x, yc, dir, fragil, alto = 0.075)
      env$tri[[length(env$tri) + 1L]] <- list(x = ox + x * z, y = oy + yc * z, dir = dir, fragil = fragil, alto = alto * z))
  list(env = env, mk = mk)
}
.cl_de <- function(lista, nombre) Filter(function(x) identical(x$nombre, nombre), lista)
.cl_forma <- "[Ff]lecha|[Tt]ri[aá]ngulo|[Bb]orde|punteado"
# Centro horizontal de un texto según su alineación (un texto centrado ocupa su caja; uno a la izquierda, su tinta).
.cl_centro <- function(x) x$l + x$w / 2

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
  # Mismo eje para todo: la barra con su columna va centrada en la lámina y la leyenda, centrada en ese conjunto.
  centro <- .std_geom("ancho") / 2
  expect_equal((seg$l + rot$l + rot$w) / 2, centro, tolerance = 0.02)
  ley <- .cl_pieza(x, "leyenda:texto"); izq <- min(as.numeric(xml2::xml_attr(xml2::xml_find_first(ley, ".//a:off"), "x"))) / 914400
  ultimo <- ley[[length(ley)]]; der <- as.numeric(xml2::xml_attr(xml2::xml_find_first(ultimo, ".//a:off"), "x")) / 914400 + 0.1 + .lam_ancho_tinta(xml2::xml_text(ultimo), .std_pt("leyenda"))
  expect_equal((izq - 0.2 + der) / 2, centro, tolerance = 0.15)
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


test_that("diferencias: el ejemplo es ficticio, corto y no trae nada del estudio", {
  ej <- .tarjetas_lectura_ejemplo(.sig_regla_fabrica())
  expect_lte(length(ej$grafico$rotulos), 4L)                                     # tres o cuatro barras, no diez
  expect_identical(ej$grafico$base, "Ejemplo ilustrativo con cifras ficticias.")
  expect_equal(sum(ej$grafico$valores), 100)
  # Cifras coherentes: el total de cada recuadro es el del gráfico y el promedio de sus dos grupos.
  for (t in list(ej$tarjeta, ej$tarjeta_95)) {
    expect_equal(t$total, ej$grafico$valores[match(t$fila, ej$grafico$rotulos)])
    expect_equal(mean(t$grupos$p), t$total); expect_identical(t$grupos$dir, c("up", "down"))
    expect_gte(abs(diff(t$grupos$p)), 15)
  }
  expect_false(isTRUE(ej$tarjeta$fragil)); expect_true(ej$tarjeta_95$fragil)
  expect_null(.tarjetas_lectura_ejemplo(list(fragiles = "ocultar"))$tarjeta_95)  # si el estudio no muestra las de 95%, el ejemplo tampoco
  # La lectura que prepara el export usa ese ejemplo aunque el plan tenga tarjetas reales: del estudio solo salen la
  # regla, los cruces y las bases.
  real <- list(cruce = "area", fila = "Trabajaré en una empresa privada", total = 35, cifra_total = "35%", fragil = FALSE, brecha = 39,
               grupos = data.frame(codigo = c("1", "2"), etiqueta = c("Economía y Finanzas", "CPRIAS"), p = c(52, 13), dir = c("up", "down"),
                                   fragil = FALSE, stringsAsFactors = FALSE))
  calculo <- list(tarjetas = list(real), tipo = "multiple", opcion = .tarjetas_opcion(list(tarjetas_diferencias = list(publico = "estudiantes"))),
                  cruces = "area", rotulos_cruce = c(area = "Área"),
                  grupos = data.frame(cruce = "area", codigo = c("1", "2"), etiqueta = c("Economía y Finanzas", "CPRIAS"), n = c(224, 176), stringsAsFactors = FALSE))
  previo <- as.list(.tarjetas_estado); on.exit({ .tarjetas_estado$fuente <- previo$fuente; .tarjetas_estado$lectura <- previo$lectura }, add = TRUE)
  .tarjetas_estado$fuente <- list(data = data.frame(x = 1))
  local_mocked_bindings(.tarjetas_calcular = function(...) calculo, .sig_informe_vigente = function() list(regla = .sig_regla_fabrica()))
  plan <- list(slides = list(list(payload = list(titulo = "¿Qué esperas dentro de cinco años?", base = "Base: 400 estudiantes",
    grafico = list(graficador = "p_barras_agrupadas", args = list(var = "E1")), meta = list(tarjetas_diferencias = list(activo = TRUE, publico = "estudiantes"))))))
  .tarjetas_plan_lectura(plan)
  lec <- .tarjetas_lectura_vigente()
  expect_false(is.null(lec))
  expect_identical(lec$tarjeta, ej$tarjeta); expect_identical(lec$tarjeta_95, ej$tarjeta_95); expect_identical(lec$grafico, ej$grafico)
  r <- .cl_registro(); .tarjetas_lectura_figura(r$mk, lec)
  dibujado <- paste(vapply(r$env$txt, `[[`, "", "s"), collapse = " | ")
  for (s in c("Economía", "CPRIAS", "empresa privada", "cinco años", "52%", "13%", "400 estudiantes")) expect_false(grepl(s, dibujado, fixed = TRUE), info = s)
  expect_identical(lec$cruces, "Área"); expect_identical(lec$bases[[1]]$n, c(224, 176))   # lo del estudio va en la prosa del Word
})

test_that("diferencias: los recuadros van rotulados con su nivel de confianza y nada describe la forma", {
  r <- .cl_registro()
  .tarjetas_lectura_figura(r$mk, .cl_lectura())
  textos <- vapply(r$env$txt, `[[`, "", "s")
  expect_identical(vapply(.cl_de(r$env$txt, "lectura:cabecera"), `[[`, "", "s"),
                   c("Diferencia con 99% de confianza", "Diferencia con 95% de confianza"))
  expect_false(any(grepl(.cl_forma, textos)))
  expect_identical(vapply(.cl_de(r$env$txt, "lectura:leyenda"), `[[`, "", "s"), c("Mayor que el resto", "Menor que el resto"))
  # Los recuadros siguen siendo los del informe: borde continuo y punteado, cada uno con el rótulo de su cruce.
  cajas <- Filter(function(x) x$nombre %in% c("tarjeta:99", "tarjeta:95"), r$env$rect)
  expect_identical(vapply(cajas, `[[`, logical(1), "punteado"), c(FALSE, TRUE))
  expect_identical(vapply(.cl_de(r$env$txt, "tarjeta:cruce"), `[[`, "", "s"), c("SEXO", "EDAD"))
  tx <- .tarjetas_textos_lectura(.cl_lectura())
  expect_identical(tx$frase_ppt, "Además del gráfico general, se muestra un recuadro con los grupos que se diferencian del resto.")
  expect_match(tx$metodo_ppt, "^Diferencias de al menos 10 puntos\\. Prueba de Rao-Scott por aula")
  prosa <- stats::na.omit(tx$parrafos_word)
  expect_false(any(grepl(.cl_forma, c(tx$frase_ppt, tx$metodo_ppt, prosa))))
  expect_match(prosa[1], "^Además del gráfico general, se muestra un recuadro con los grupos de estudiantes que se diferencian del resto")
  expect_match(prosa[2], "En el ejemplo, que usa cifras ficticias, en \"Todas las semanas\" el grupo \"Mujeres\" alcanza 62% frente al 50% del total, y el grupo \"Hombres\", 38%.", fixed = TRUE)
  expect_match(paste(prosa, collapse = " "), "99% de confianza y una que se confirma con un 95%", fixed = TRUE)
  expect_false(any(grepl("[\u00ab\u00bb\u00b7\u2014]", c(tx$frase_ppt, tx$metodo_ppt, prosa))))
})

test_that("diferencias: título, gráfico, recuadros, leyenda y base van sobre el mismo eje central, y los recuadros son la pieza principal", {
  r <- .cl_registro()
  M <- .tarjetas_lectura_figura(r$mk, .cl_lectura())
  cx <- M$w / 2; tol <- 1e-6
  # Título y base: texto centrado en una caja que ocupa el ancho de la figura.
  for (n in c("ejemplo:titulo", "ejemplo:base")) {
    x <- .cl_de(r$env$txt, n); expect_length(x, 1L)
    expect_identical(x[[1]]$align, "center"); expect_equal(.cl_centro(x[[1]]), cx, tolerance = tol); expect_equal(x[[1]]$w, M$w, tolerance = tol)
  }
  expect_identical(.cl_de(r$env$txt, "ejemplo:base")[[1]]$s, "Ejemplo ilustrativo con cifras ficticias.")
  # El gráfico general: su tinta (del rótulo más largo al final de la pista) centrada en el eje, y más angosta que los recuadros.
  pistas <- .cl_de(r$env$rect, "ejemplo:pista"); rot <- .cl_de(r$env$txt, "ejemplo:rotulo")
  expect_length(pistas, 3L)
  izq <- min(vapply(rot, function(x) x$l + x$w - .lam_ancho_tinta(x$s, .FIG_EJEMPLO$pt_rotulo), 0)); der <- max(vapply(pistas, function(x) x$l + x$w, 0))
  expect_equal((izq + der) / 2, cx, tolerance = 0.03)
  expect_equal(vapply(.cl_de(r$env$rect, "ejemplo:barra"), `[[`, 0, "w") / vapply(pistas, `[[`, 0, "w"), c(50, 30, 20) / 100, tolerance = 1e-9)
  # Los dos recuadros: lado a lado, a la misma altura, simétricos respecto del eje y a todo el ancho de la figura.
  c1 <- M$tarjetas[[1]]$caja; c2 <- M$tarjetas[[2]]$caja
  expect_equal(c1$t, c2$t); expect_gt(c2$l, c1$l + c1$w)
  expect_equal((c1$l + c2$l + c2$w) / 2, cx, tolerance = tol); expect_equal(c1$l, 0, tolerance = tol); expect_equal(c2$l + c2$w, M$w, tolerance = tol)
  expect_gt(c1$w + c2$w, 1.5 * (der - izq))                                       # los recuadros pesan más que el gráfico general
  expect_gte(c1$t, max(vapply(pistas, function(x) x$t + x$h, 0)))                 # y van debajo de él
  # Cada rótulo de confianza, centrado sobre su recuadro.
  cab <- .cl_de(r$env$txt, "lectura:cabecera")
  expect_identical(vapply(cab, `[[`, "", "align"), c("center", "center"))
  expect_equal(vapply(cab, .cl_centro, 0), c(c1$l + c1$w / 2, c2$l + c2$w / 2), tolerance = tol)
  # La leyenda de las flechas: un bloque centrado en el eje, bajo los recuadros y sobre la base.
  ley <- .cl_de(r$env$txt, "lectura:leyenda"); n <- length(r$env$tri); fl <- r$env$tri[(n - 1L):n]
  izq_l <- fl[[1]]$x; der_l <- ley[[2]]$l + .lam_ancho_tinta(ley[[2]]$s, .LECTURA_FIG$pt_leyenda)
  expect_equal((izq_l + der_l) / 2, cx, tolerance = 0.01)
  expect_true(all(vapply(ley, `[[`, 0, "t") >= c1$t + max(c1$h, c2$h)))
  expect_lt(max(vapply(ley, function(x) x$t + x$h, 0)), .cl_de(r$env$txt, "ejemplo:base")[[1]]$t)
  # Cada flecha, llena (dice la dirección, no el nivel), antes de su texto y centrada en el alto de su letra.
  expect_identical(vapply(fl, `[[`, "", "dir"), c("up", "down")); expect_false(any(vapply(fl, `[[`, logical(1), "fragil")))
  expect_true(all(vapply(fl, `[[`, 0, "x") < vapply(ley, `[[`, 0, "l")))
  expect_equal(vapply(fl, `[[`, 0, "y"), vapply(ley, function(x) x$t + x$h / 2, 0), tolerance = 0.01)
  # En la lámina la flecha baja lo que el cuadro de texto baja su letra: queda a la altura de la letra, no encima.
  lz <- .lam_lienzo(); expect_gt(.tarjetas_lectura_mk_ppt(lz)(1, 0, 0)$baja_letra, 0)
  # Con un solo recuadro o sin gráfico la figura conserva su eje.
  uno <- .tarjetas_lectura_figura_medidas(.cl_lectura(con_95 = FALSE))
  expect_length(uno$tarjetas, 1L); expect_equal(uno$tarjetas[[1]]$caja$l + uno$tarjetas[[1]]$caja$w / 2, uno$w / 2, tolerance = tol)
  sin <- .tarjetas_lectura_figura_medidas(.cl_lectura(con_grafico = FALSE))
  expect_null(sin$grafico); expect_null(sin$base); expect_lt(sin$h, M$h)
})

test_that("el gráfico de ejemplo: orden, recorte, cifra que no cabe y base centrada en un recuadro", {
  rot <- paste("Opción", 1:13); val <- c(44, 29, 14, 14, 9, 7, 4, 4, 3, 1, 28, 6, 5)
  g <- .fig_ejemplo_grafico("Título", rot, val, base = "Base: 400 casos", conservar = "Opción 10")
  expect_length(g$rotulos, .FIG_EJEMPLO$max_filas)
  expect_true("Opción 10" %in% g$rotulos)
  expect_identical(g$rotulos, rot[rot %in% g$rotulos])                             # en el orden del gráfico
  expect_null(.fig_ejemplo_grafico("Título", character(0), numeric(0)))
  d <- .fig_ejemplo_grafico("T", c("Otros", "Deportiva", "Ninguna", "Voluntariado", "Académica"), c(1, 14, 28, 44, 29), orden = "descendente")
  expect_identical(d$rotulos, c("Voluntariado", "Académica", "Deportiva", "Otros", "Ninguna"))
  expect_null(.fig_ejemplo_grafico("Título", c("A", "B"), c(60, 40), base = "")$base)   # sin base declarada no se inventa
  # Un rótulo largo se parte y su fila crece: no pisa a la siguiente.
  largo <- .fig_ejemplo_grafico("T", c("Trabajaré en una organización no gubernamental o de la sociedad civil", "Otra"), c(30, 70))
  m <- .fig_ejemplo_medidas(largo, 4)
  expect_gt(m$filas[1], m$filas[2]); expect_match(m$rotulos[1], "\n", fixed = TRUE); expect_gt(m$w_barra, 1)
  # El ejemplo de la base: sin título, con la base centrada dentro de un recuadro punteado y redondeado, también centrado.
  eb <- .fig_ejemplo_grafico("Nivel", paste("Nivel", 6:9), c(35, 30, 20, 15), base = "Base: 400 estudiantes del sexto al noveno nivel curricular")
  r <- .cl_registro(); b <- r$mk(1, 0, 0)
  .fig_ejemplo_dibujar(b, eb, list(l = 0, t = 0, w = 5), titulo = FALSE, base_recuadro = TRUE)
  expect_length(.cl_de(r$env$txt, "ejemplo:titulo"), 0L)
  base <- .cl_de(r$env$txt, "ejemplo:base")[[1]]; caja <- .cl_de(r$env$rect, "ejemplo:base:recuadro")[[1]]
  expect_identical(base$align, "center"); expect_equal(.cl_centro(base), 2.5); expect_equal(caja$l + caja$w / 2, 2.5)
  expect_true(caja$punteado); expect_gt(caja$radio, 0)
  tinta <- .lam_ancho_tinta(base$s, .FIG_EJEMPLO$pt_base, TRUE)
  expect_gt(caja$w, tinta + 0.2); expect_lte(caja$w, 5)                           # el texto cabe con su margen
  expect_lte(caja$t, base$t); expect_gte(caja$t + caja$h, base$t + base$h)
  expect_gte(caja$t, max(vapply(.cl_de(r$env$rect, "ejemplo:pista"), function(x) x$t + x$h, 0)))
  # La pista llega al borde derecho de la caja; una cifra que no cabe a la derecha de su barra entra a la barra.
  expect_equal(max(vapply(.cl_de(r$env$rect, "ejemplo:pista"), function(x) x$l + x$w, 0)), 5)
  lleno <- .cl_registro(); .fig_ejemplo_dibujar(lleno$mk(1, 0, 0), .fig_ejemplo_grafico("T", c("A", "B"), c(97, 3)), list(l = 0, t = 0, w = 3))
  cif <- .cl_de(lleno$env$txt, "ejemplo:cifra"); barra <- .cl_de(lleno$env$rect, "ejemplo:barra")[[1]]
  expect_lte(cif[[1]]$l + cif[[1]]$w, barra$l + barra$w); expect_lte(max(vapply(cif, function(x) x$l + x$w, 0)), 3)
  # La imagen para el Word: 300 ppp al ancho del texto, con el alto que mide el gráfico.
  png <- .word_fig_ejemplo_png(eb, ancho = 6.27, titulo = FALSE, base_recuadro = TRUE)
  dims <- dim(png::readPNG(as.character(png)))
  expect_equal(dims[2], round(6.27 * .std_word("figura", "dpi")), tolerance = 2)
  expect_equal(dims[1] / dims[2], attr(png, "alto") / 6.27, tolerance = 0.02)
})

test_that("la lámina y la imagen del Word salen con el ejemplo ficticio, centradas y sin describir la forma", {
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_tarjetas_lectura(doc, "Cómo leer las diferencias entre grupos", .cl_lectura(), "Graficos2", "Office Theme")
  f <- tempfile(fileext = ".pptx"); print(o$doc, target = f)
  x <- xml2::read_xml(unz(f, "ppt/slides/slide1.xml"))
  textos <- xml2::xml_text(xml2::xml_find_all(x, "//p:sp"))
  for (s in c("Diferencia con 99% de confianza", "Diferencia con 95% de confianza", "Todas las semanas", "Ejemplo ilustrativo con cifras ficticias.",
              "Además del gráfico general, se muestra un recuadro con los grupos que se diferencian del resto."))
    expect_true(s %in% textos, info = s)
  expect_false(any(grepl(.cl_forma, textos)))
  expect_true("prosecnur:lectura_diferencias" %in% xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"))
  # En la lámina, la base y el título del ejemplo quedan centrados en el ancho de la lámina, y los recuadros simétricos.
  centro <- .std_geom("ancho") / 2
  for (n in c("ejemplo:base", "ejemplo:titulo")) { cj <- .cl_caja(x, n); expect_equal(cj$l + cj$w / 2, centro, tolerance = 0.01) }
  expect_identical(xml2::xml_attr(xml2::xml_find_first(.cl_pieza(x, "ejemplo:base"), ".//a:pPr"), "algn"), "ctr")
  c99 <- .cl_caja(x, "tarjeta:99"); c95 <- .cl_caja(x, "tarjeta:95")
  expect_equal((c99$l + c95$l + c95$w) / 2, centro, tolerance = 0.01); expect_equal(c99$t, c95$t, tolerance = 0.001)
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
  # La tinta de la imagen queda centrada: el margen izquierdo y el derecho miden lo mismo.
  a <- png::readPNG(as.character(png)); cols <- which(colSums(a[, , 4] > 0.05) > 0)
  expect_lt(abs((min(cols) - 1) - (dims[2] - max(cols))), 12)
})

source("setup-load-all.R")

.mr_fixture <- function(dist_labels = c("Chorrillos", "Comas", "El Agustino", "Distrito Inventado"), pct = c(77, 55, 51, 60), n = 100) {
  filas <- lapply(seq_along(pct), function(k) data.frame(dist = as.character(k), sat = c(rep("5", pct[k]), rep("2", n - pct[k]))))
  list(data = do.call(rbind, filas),
       inst = list(survey = data.frame(name = c("sat", "dist"), type = c("select_one s", "select_one d"), list_name = c("s", "d"), label = c("Satisfacción", "Distrito")),
                   choices = data.frame(list_name = c(rep("s", 5), rep("d", length(dist_labels))), name = c(as.character(1:5), as.character(seq_along(dist_labels))),
                                        label = c("Muy insatisfecho", "Insatisfecho", "Ni uno ni otro", "Satisfecho", "Muy satisfecho", dist_labels)),
                   orders_list = NULL))
}

test_that("el indicador por distrito es el porcentaje en el corte y casa con la cartografía por nombre o por UBIGEO", {
  fx <- .mr_fixture()
  f <- .mapa_resultado_calcular(fx$data, fx$inst, "sat", "dist", c("4", "5"))
  expect_equal(f$porcentaje, c(77, 55, 51, 60)); expect_identical(f$n, rep(100L, 4))
  expect_identical(attr(f, "indicador"), c("Satisfecho", "Muy satisfecho"))
  cas <- .mapa_resultado_casar(f, .mapa_resultado_lima())
  expect_identical(cas$ubigeo, c("150108", "150110", "150111", NA))
  por_cod <- .mapa_resultado_casar(data.frame(codigo = "150132", etiqueta = "SJL", porcentaje = 50, n = 3L), .mapa_resultado_lima())
  expect_identical(por_cod$ubigeo, "150132")
})

test_that("la espec pinta por clases, ordena el ranking y nombra lo que no casa o no llega al mínimo", {
  fx <- .mr_fixture()
  f <- .mapa_resultado_casar(.mapa_resultado_calcular(fx$data, fx$inst, "sat", "dist", c("4", "5")), .mapa_resultado_lima())
  f$n[f$etiqueta == "El Agustino"] <- 3L
  e <- .espec_mapa_resultado(f, c(55, 65, 75), min_n = 5L, indicador = c("Satisfecho", "Muy satisfecho"))
  expect_identical(e$forma, "resultado")
  expect_identical(e$ranking$distrito, c("Chorrillos", "Comas"))
  expect_identical(e$ranking$color, c(.std_color("azul"), "#8EA3C6"))
  # Ronda 2, ítem 4: «Con menos de 5 casos» va aparte de «Sin encuestados».
  expect_identical(e$leyenda$rotulos, c("Menos de 55 %", "55 a 64 %", "65 a 74 %", "75 % a más", "Con menos de 5 casos", "Sin encuestados"))
  expect_identical(e$pocos$distrito, "El Agustino"); expect_identical(e$pocos$n, 3L)
  expect_identical(e$panel$titulo, "Satisfecho o muy satisfecho")
  expect_identical(e$sin_casar, "Distrito Inventado"); expect_identical(e$pocos_casos, "El Agustino")
  lima <- e$capas[[1]]$datos
  expect_identical(unique(lima$fill[lima$ubigeo == "150111"]), .MAPA_DIST()$otra)
  expect_identical(unique(lima$fill[lima$ubigeo == "150101"]), .std_color("mapa_fuera"))
})

test_that("la 104 sale nativa en el motor, con su ranking, y avisa por su nombre el distrito que no ubicó", {
  fx <- .mr_fixture()
  out <- tempfile(fileext = ".pptx")
  plan <- list(p_slide_1_grafico(p_mapa_resultado_distrital("sat", cruces = "dist", corte = c("4", "5"), rotulo = "Satisfechos o muy satisfechos"),
                                 titulo = "Satisfacción por distrito"))
  msgs <- testthat::capture_messages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  expect_true(any(grepl("no se ubicaron en la cartografía de Lima: Distrito Inventado", msgs, fixed = TRUE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  nm <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
  expect_true("prosecnur:grafico:mapa:panel" %in% nm)
  txt <- function(n) xml2::xml_text(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
  expect_identical(txt("mapa:distrito"), c("Chorrillos", "Comas", "El Agustino"))
  expect_identical(txt("mapa:valor"), c("77%", "55%", "51%"))
  expect_identical(txt("panel:pregunta"), "Satisfechos o muy satisfechos")
})

test_that("la lista cabe con 1, 13, 14, 26, 27 y los 50 distritos de Lima y Callao (en hasta cuatro columnas)", {
  lima <- .mapa_resultado_lima()
  f <- data.frame(codigo = lima$ubigeo, etiqueta = lima$distrito, porcentaje = seq(40, 90, length.out = nrow(lima)), n = 50L, ubigeo = lima$ubigeo)
  for (k in c(1L, 13L, 14L, 26L, 27L, nrow(lima))) expect_true(.lam_mapa_resultado_cabe(.espec_mapa_resultado(f[seq_len(k), ])), label = paste(k, "distritos"))
  expect_identical(nrow(lima), 50L)
  vacio <- .espec_mapa_resultado(f[0, ])
  expect_identical(nrow(vacio$ranking), 0L); expect_true(.lam_mapa_resultado_cabe(vacio))
})

test_that("las guardas de los puntos comparativos: códigos fuera de escala, distritos fuera de opciones, corte trivial o solapado", {
  fx <- .mr_fixture()
  d <- fx$data; d$sat[1] <- "7"
  expect_error(.mapa_resultado_calcular(d, fx$inst, "sat", "dist", c("4", "5")), "fuera de su escala: 7")
  d <- fx$data; d$dist[1] <- "99"
  expect_error(.mapa_resultado_calcular(d, fx$inst, "sat", "dist", c("4", "5")), "fuera de sus opciones: 99")
  expect_error(.mapa_resultado_calcular(fx$data, fx$inst, "sat", "dist", as.character(1:5)), "subconjunto propio")
  expect_error(.mapa_resultado_calcular(fx$data, fx$inst, "sat", "dist", c("4", "5"), excluir_opciones = "5"), "se solapan")
  expect_identical(.mapa_nombre_distrito(c("PACHACAMAC", "BRENA")), c("Pachacámac", "Breña"))
  e <- .espec_mapa_resultado(data.frame(codigo = "150108", etiqueta = "Chorrillos", porcentaje = 60, n = 5L, ubigeo = "150108"), cortes = c(55.5, 70))
  expect_identical(e$leyenda$rotulos[2], "55.5 a menos de 70 %")
})

test_that("la 104 con 30 distritos sale nativa con todas sus cifras y una barra del color de su clase por distrito", {
  lima <- .mapa_resultado_lima()[1:30, ]
  fx <- .mr_fixture(dist_labels = lima$distrito, pct = rep(c(40, 60, 80), 10), n = 100)
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, plan = list(p_slide_1_grafico(
    p_mapa_resultado_distrital("sat", cruces = "dist", corte = c("4", "5")), titulo = "Treinta")), path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  vals <- xml2::xml_text(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='mapa:valor']]"))
  expect_length(vals, 30L)
  expect_length(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='mapa:barra']]"), 30L)
})

test_that("ítem 4 del catálogo: la 104 se dibuja con el lenguaje del mapa de distribución, sin cambiar sus números", {
  fx <- .mr_fixture()
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, plan = list(p_slide_1_grafico(
    p_mapa_resultado_distrital("sat", cruces = "dist", corte = c("4", "5")), titulo = "Satisfacción")), path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  nm <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
  # Tarjeta del mapa y de la lista, leyenda en bloques con «Sin encuestados» y barra sobre su pista.
  for (n in c("mapa:tarjeta", "mapa:lista_tarjeta", "leyenda:clase", "leyenda:extra", "mapa:barra_fondo", "mapa:barra")) expect_true(n %in% nm, label = n)
  txt <- function(n) xml2::xml_text(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
  expect_identical(txt("mapa:valor"), c("77%", "55%", "51%"))
  expect_true("Sin encuestados" %in% txt("leyenda:texto"))
  expect_identical(txt("leyenda:rango"), c("Menos de 55\u00a0%", "55 a 64\u00a0%", "65 a 74\u00a0%", "75\u00a0% a más"))
  # La barra mide el porcentaje sobre el 100 % de su pista.
  ext <- function(n) as.numeric(xml2::xml_attr(xml2::xml_find_first(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)), ".//a:ext"), "cx"))
  expect_equal(ext("mapa:barra")[1] / ext("mapa:barra_fondo")[1], 0.77, tolerance = 0.01)
  # Un porcentaje no se suma entre distritos: no hay fila «Otros distritos».
  expect_false(any(grepl("^Otros", txt("mapa:distrito"))))
})

test_that("ronda 2, ítem 4: n visible, mínimo de 30 por defecto, pocos casos y sin encuestas separados, y el pie lo dice", {
  expect_identical(formals(p_mapa_resultado_distrital)$min_n, 30)
  # Chorrillos con 100 casos, Comas con 1 y El Agustino en la lista sin ninguna respuesta (0 casos).
  fx <- .mr_fixture(dist_labels = c("Chorrillos", "Comas", "El Agustino"), pct = c(77, 1), n = 100)
  fx$data <- fx$data[!(fx$data$dist == "2" & seq_len(nrow(fx$data)) > 101), ]
  expect_identical(as.integer(table(fx$data$dist)[["2"]]), 1L)
  attr(fx$data, "var_peso") <- NULL
  fx$data$peso <- rep(c(0.5, 1.5), length.out = nrow(fx$data))
  out <- tempfile(fileext = ".pptx")
  msgs <- testthat::capture_messages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, plan = list(p_slide_1_grafico(
    p_mapa_resultado_distrital("sat", cruces = "dist", corte = c("4", "5")), titulo = "Satisfacción")), path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  txt <- function(n) xml2::xml_text(xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
  expect_identical(txt("mapa:distrito"), "Chorrillos")
  expect_identical(txt("mapa:n"), "n = 100")
  expect_true(all(c("Sin encuestados", "Con menos de 30 casos") %in% txt("leyenda:texto")))
  pie <- txt("Base lamina")
  expect_match(pie, "Con menos de 30 casos, sin porcentaje: Comas (n = 1)", fixed = TRUE)
  expect_false(grepl("El Agustino", pie, fixed = TRUE))   # sin encuestas no es «pocos casos»
  expect_match(pie, "Porcentajes ponderados; n sin ponderar", fixed = TRUE)
  expect_true(any(grepl("sin porcentaje, aparte: Comas", msgs, fixed = TRUE)))
})

test_that("catálogo, ronda 3: con título de dos líneas y subtítulo, la pregunta y la tarjeta del mapa quedan bajo el subtítulo", {
  tit <- "San Isidro concentra la mayor satisfacción de los egresados (88 %) y el distrito de Lima, la menor (48 %)"
  sub <- "En general, ¿qué tan satisfecho está con la atención en la Unidad?"
  fondo <- .lam_titulo_fondo(tit, sub)
  fr <- .lam_mapa_franja(sub, tit)
  expect_gte(fr$y_preg, fondo + 0.12 - 1e-9)
  sin <- .lam_mapa_franja(sub, tit, con_pregunta = FALSE)
  expect_gte(sin$y0, fondo + 0.12 - 1e-9)
  # Sin título no cambia nada (compatibilidad con quien no lo pasa).
  expect_identical(.lam_mapa_franja(sub), .lam_mapa_franja(sub, NULL))
  fx <- .mr_fixture()
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, plan = list(p_slide_1_grafico(
    p_mapa_resultado_distrital("sat", cruces = "dist", corte = c("4", "5"), rotulo = "Satisfechos o muy satisfechos"), titulo = tit, subtitulo = sub)),
    path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  y_de <- function(n) as.numeric(xml2::xml_attr(xml2::xml_find_first(xml2::xml_find_first(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)), ".//a:off"), "y")) / 914400
  expect_gte(y_de("panel:pregunta"), fondo + 0.12 - 0.01)
})

test_that("catálogo, ronda 4: si cabe se mide con el alto que deja el título de la lámina", {
  lima <- .mapa_resultado_lima()
  f <- data.frame(codigo = lima$ubigeo, etiqueta = lima$distrito, porcentaje = seq(40, 90, length.out = nrow(lima)), n = 50L, ubigeo = lima$ubigeo)
  e <- .espec_mapa_resultado(f)
  largo <- paste("Lima concentra la mayor satisfacción de los egresados y Santiago de Surco la menor, con diferencias que se mantienen",
                 "entre todos los grupos del estudio y en todas las preguntas")
  # Con la tinta real (3279a5fb4) los 50 distritos caben en cuatro columnas bajo ese título. Desde 2b1823c7 un título
  # de más de cuatro líneas se achica hasta 16 pt (lamina_titulo_largo.R), así que el doble ya cabe: el que no deja
  # sitio es uno seis veces más largo, que a 16 pt sigue bajando el fondo del bloque del título.
  largo <- paste(rep(largo, 6L), collapse = " ")
  sub <- "En general, ¿qué tan satisfecho está con la atención en la Unidad y con los servicios que recibe?"
  expect_true(.lam_mapa_resultado_cabe(e))
  expect_gt(.lam_mapa_res_tarjeta_geo(e, sub, largo)$fr$y0, .lam_mapa_res_tarjeta_geo(e, sub)$fr$y0)
  # Los 50 distritos no caben bajo ese título con subtítulo de dos líneas: la lámina no lo da por bueno.
  expect_false(.lam_mapa_resultado_cabe(e, largo, sub))
  # El compositor pasa el título y el subtítulo de la lámina.
  sl <- p_slide_1_grafico(p_mapa_resultado_distrital("x$a", cruces = "x$d", corte = "1"), titulo = largo, subtitulo = sub)
  p <- ggplot2::ggplot(); attr(p, "pulso_espec") <- e
  expect_false(.lam_compositor_aplica(p, sl))
  expect_true(.lam_compositor_aplica(p, p_slide_1_grafico(p_mapa_resultado_distrital("x$a", cruces = "x$d", corte = "1"), titulo = "Corto")))
})

test_that("catálogo, ronda 5: el n va en su columna, con calle, y el aviso dice que fue el título", {
  fx <- .mr_fixture()
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, plan = list(p_slide_1_grafico(
    p_mapa_resultado_distrital("sat", cruces = "dist", corte = c("4", "5"), min_n = 1), titulo = "Satisfacción")), path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  caja <- function(n) { sp <- xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n))
    data.frame(x = as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:off"), "x")) / 914400,
               y = as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:off"), "y")) / 914400,
               w = as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ".//a:ext"), "cx")) / 914400) }
  n <- caja("mapa:n"); v <- caja("mapa:valor"); b <- caja("mapa:barra_fondo")
  expect_true(all(n$x + n$w + .LAM_MAPA_RES_CALLE <= v$x + 1e-6))  # su columna, con la calle antes de la cifra: no se le monta
  expect_true(all(b$x + b$w + .LAM_MAPA_RES_CALLE <= n$x + 1e-6))  # y la barra termina con su calle antes del n
  # El aviso cuando no cabe por el título.
  lima <- .mapa_resultado_lima()
  f <- data.frame(codigo = lima$ubigeo, etiqueta = lima$distrito, porcentaje = seq(40, 90, length.out = nrow(lima)), n = 50L, ubigeo = lima$ubigeo)
  e <- .espec_mapa_resultado(f)
  largo <- paste("Lima concentra la mayor satisfacción de los egresados y Santiago de Surco la menor, con diferencias que se mantienen",
                 "entre todos los grupos del estudio y en todas las preguntas")
  # Con la tinta real (3279a5fb4) los 50 distritos caben en cuatro columnas bajo ese título. Desde 2b1823c7 un título
  # de más de cuatro líneas se achica hasta 16 pt (lamina_titulo_largo.R), así que el doble ya cabe: el que no deja
  # sitio es uno seis veces más largo, que a 16 pt sigue bajando el fondo del bloque del título.
  largo <- paste(rep(largo, 6L), collapse = " ")
  sl <- p_slide_1_grafico(p_mapa_resultado_distrital("x$a", cruces = "x$d", corte = "1"), titulo = largo,
                          subtitulo = "En general, ¿qué tan satisfecho está con la atención en la Unidad y con los servicios que recibe?")
  p <- ggplot2::ggplot(); attr(p, "pulso_espec") <- e
  m <- testthat::capture_messages(expect_false(.lam_compositor_aplica(p, sl)))
  expect_true(any(grepl("el ranking no cabe bajo el título y el subtítulo", m, fixed = TRUE)))
  m2 <- testthat::capture_messages(.lam_compositor_aplica(p, p_slide_1_grafico(p_mapa_resultado_distrital("x$a", cruces = "x$d", corte = "1"), titulo = "Corto")))
  expect_false(any(grepl("el ranking no cabe", m2, fixed = TRUE)))
})

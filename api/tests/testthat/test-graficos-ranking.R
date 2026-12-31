source("setup-load-all.R")

# Preguntas de ordenamiento (tipo `rank`): el resumen (graficos_ranking_orden.R), el gráfico (graficador_ranking.R), su
# lámina nativa (lamina_ranking.R) y su lugar en el plan sugerido y el inventario del selector.

.rk_cod <- c("a", "b", "c")
.rk_lab <- c("Salud", "Empleo", "Seguridad")

test_that("la columna madre se lee con espacios, punto y coma, comas y rótulos; lo ajeno se avisa", {
  pos <- .ranking_posiciones_de_texto(c("b a c", "c;a;b", "Seguridad, Salud", "", NA, "a x b"), .rk_cod, .rk_lab)
  expect_identical(unname(pos[1, ]), c(2L, 1L, 3L))
  expect_identical(unname(pos[2, ]), c(2L, 3L, 1L))
  expect_identical(unname(pos[3, ]), c(2L, NA, 1L))          # parcial y por rótulo
  expect_true(all(is.na(pos[4, ])) && all(is.na(pos[5, ])))
  expect_identical(unname(pos[6, ]), c(1L, 2L, NA))          # la ficha ajena no ocupa un lugar
  expect_identical(attr(pos, "desconocidas"), "x")
})

test_that("una columna por opción con su número de lugar rehace los lugares sin huecos", {
  d <- data.frame(`p/a` = c(1, 3, NA), `p/b` = c(2, 1, NA), `p/c` = c(4, NA, NA), check.names = FALSE)
  pos <- .ranking_posiciones(d, "p", .rk_cod, .rk_lab)
  expect_identical(unname(pos[1, ]), c(1L, 2L, 3L))          # 1, 2, 4 pasa a 1, 2, 3
  expect_identical(unname(pos[2, ]), c(2L, 1L, NA))
  expect_true(all(is.na(pos[3, ])))
})

test_that("la pregunta de orden con tabla de lugares se lee de pX_l<código>, no de lo marcado", {
  # Kobo guarda lo marcado de la opción múltiple de menor a mayor código ("a b c" aunque el orden fuera c, a, b).
  d <- data.frame(p = c("a b c", "a c", "b", ""), p_la = c("2", "1", NA, NA), p_lb = c("3", NA, NA, NA),
                  p_lc = c("1", "2", NA, NA), stringsAsFactors = FALSE)
  pos <- .ranking_posiciones(d, "p", .rk_cod, .rk_lab, tipo = "select_multiple lista")
  expect_identical(unname(pos[1, ]), c(2L, 3L, 1L))
  expect_identical(unname(pos[2, ]), c(1L, NA, 2L))
  expect_identical(unname(pos[3, ]), c(NA, 1L, NA))          # una sola marcada: la tabla no se pregunta y va primera
  expect_true(all(is.na(pos[4, ])))
  r <- .ranking_resumen(pos, .rk_lab)
  expect_equal(unname(r$dist["c", 1]), 1 / 3)                # leída como orden, lo marcado daba "a" primera siempre
})

test_that("quien marcó una sola opción entra a la base aunque falte la columna madre", {
  # La base del informe trae lo marcado en p.<código> y no la columna p (reporte_data.R la quita).
  lugares <- data.frame(p_la = c("2", NA, NA, NA), p_lb = c("3", NA, NA, NA), p_lc = c("1", NA, NA, NA), stringsAsFactors = FALSE)
  marcas <- data.frame(p.a = c(1, 0, 0, NA), p.b = c(1, 1, 0, NA), p.c = c(1, 0, 0, NA))
  lee <- function(d) .ranking_posiciones(d, "p", .rk_cod, .rk_lab, tipo = "select_multiple lista")
  con_barra <- stats::setNames(marcas, sub(".", "/", names(marcas), fixed = TRUE))
  for (d in list(cbind(marcas, lugares), cbind(con_barra, lugares),
                 cbind(lugares, p_1ra = c("c", "b", NA, NA), p_2da = c("a", NA, NA, NA), p_3ra = c("b", NA, NA, NA)))) {
    pos <- lee(d)
    expect_identical(unname(pos[1, ]), c(2L, 3L, 1L))
    expect_identical(unname(pos[2, ]), c(NA, 1L, NA))
    expect_true(all(is.na(pos[3:4, ])))                      # quien no marcó nada sigue fuera
    expect_identical(.ranking_resumen(pos, .rk_lab)$base_casos, 2L)
  }
  # Dos marcadas y ningún lugar: no hay orden que leer.
  dos <- cbind(marcas, lugares); dos$p.a[2] <- 1
  expect_true(all(is.na(lee(dos)[2, ])))
})

test_that("sin la tabla de lugares se leen los puestos pX_1ra, pX_2da; una opción múltiple sin orden falla", {
  d <- data.frame(p = c("a b c", "a c"), p_1ra = c("c", "a"), p_2da = c("a", "c"), p_3ra = c("b", NA), stringsAsFactors = FALSE)
  pos <- .ranking_posiciones(d, "p", .rk_cod, .rk_lab, tipo = "select_multiple lista")
  expect_identical(unname(pos[1, ]), c(2L, 3L, 1L))
  expect_identical(unname(pos[2, ]), c(1L, NA, 2L))
  # Los puestos con el rótulo (con espacios) también se leen.
  dl <- data.frame(p = "a b", p_1ra = "Empleo", p_2da = "Salud", stringsAsFactors = FALSE)
  expect_identical(unname(.ranking_posiciones(dl, "p", .rk_cod, .rk_lab)[1, ]), c(2L, 1L, NA))
  expect_error(.ranking_posiciones(d["p"], "p", .rk_cod, .rk_lab, tipo = "select_multiple lista"), "opción múltiple")
  # Un `rank` sigue leyendo el orden de su columna madre.
  expect_identical(unname(.ranking_posiciones(d["p"], "p", .rk_cod, .rk_lab, tipo = "rank lista")[1, ]), c(1L, 2L, 3L))
})

test_that("el resumen reparte cada opción en sus lugares, ordena por puntaje y pondera", {
  pos <- .ranking_posiciones_de_texto(c("a b c", "a c b", "b a c", "c b a"), .rk_cod, .rk_lab)
  r <- .ranking_resumen(pos, .rk_lab)
  expect_identical(r$opciones$etiqueta, c("Salud", "Empleo", "Seguridad"))
  expect_equal(r$opciones$promedio, c(1.75, 2, 2.25))
  expect_equal(unname(rowSums(r$dist)), c(1, 1, 1))           # ordenamiento completo: cada fila suma el 100 %
  expect_equal(unname(colSums(r$dist)), c(1, 1, 1))           # y cada lugar lo ocupa una sola opción
  expect_equal(unname(r$dist["a", 1]), 0.5)
  expect_true(r$completo); expect_identical(r$base_casos, 4L); expect_identical(r$lugares, 3L)
  rp <- .ranking_resumen(pos, .rk_lab, peso = c(1, 1, 1, 5))   # la cuarta persona pone Seguridad primero
  expect_identical(rp$opciones$etiqueta[1], "Seguridad")
  expect_equal(rp$base_ponderada, 8)
  expect_error(.ranking_resumen(.ranking_posiciones_de_texto(c("", NA), .rk_cod, .rk_lab), .rk_lab), "Nadie ordenó")
})

test_that("en un ordenamiento parcial el puntaje no premia a la que pocos ubicaron arriba", {
  # Seguridad: una sola persona la pone primera; Salud: todos la ubican, en segundo lugar.
  pos <- .ranking_posiciones_de_texto(c("c a", "b a", "b a", "b a"), .rk_cod, .rk_lab)
  r <- .ranking_resumen(pos, .rk_lab)
  expect_false(r$completo)
  expect_identical(r$opciones$etiqueta, c("Empleo", "Salud", "Seguridad"))
  expect_equal(r$opciones$promedio[3], 1)                      # promedio 1, pero sólo un cuarto la ubicó
  expect_equal(unname(r$sin_ubicar), c(0.25, 0, 0.75))
  e <- attr(graficar_ranking(r), "pulso_espec")
  expect_identical(e$columna$encabezado, "Entre los dos primeros")
  expect_identical(e$columna$cifras, c("75%", "100%", "25%"))
  expect_identical(e$categorias$rotulo, c("1.er lugar", "2.\u00ba lugar", "No la ubicó"))
})

test_that("las tres lecturas arman su especificación; dejar fuera y recortar lo dicen", {
  pos <- .ranking_posiciones_de_texto(c("a b c", "a c b", "b a c", "c b a"), .rk_cod, .rk_lab)
  r <- .ranking_resumen(pos, .rk_lab)
  d <- attr(graficar_ranking(r, resaltar = "Empleo"), "pulso_espec")
  expect_identical(d$tipo, "ranking"); expect_identical(d$forma, "distribucion")
  # De fábrica la posición promedio (Gonzalo, 2026-12-18); la mediana queda como opción.
  expect_identical(d$columna$encabezado, "Posición promedio"); expect_identical(d$columna$cifras, c("1.8", "2.0", "2.3"))
  dm <- attr(graficar_ranking(r, centro = "mediana"), "pulso_espec")
  expect_identical(dm$columna$encabezado, "Posición mediana"); expect_identical(dm$columna$cifras, c("1.er", "2.\u00ba", "2.\u00ba"))
  expect_identical(d$destacadas, c(FALSE, TRUE, FALSE)); expect_identical(d$puestos, 1:3)
  pr <- attr(graficar_ranking(r, estilo = "promedio"), "pulso_espec")
  expect_identical(pr$columna$encabezado, "En primer lugar"); expect_identical(pr$columna$cifras, c("50%", "25%", "25%"))
  pp <- attr(graficar_ranking(r, estilo = "primeros", primeros = 2), "pulso_espec")
  expect_identical(pp$tipo, "ranking"); expect_identical(pp$forma, "primeros")   # misma geometría que las otras lecturas
  expect_identical(pp$columna$encabezado, "Entre los dos primeros"); expect_equal(max(pp$anchos_rel), 0.75)
  expect_identical(pp$encabezado, "% que la ubicó entre los dos primeros lugares")
  expect_identical(pp$columna$cifras, c("75%", "75%", "50%"))
  c2 <- attr(graficar_ranking(r, cifra_derecha = "primeros", primeros = 2), "pulso_espec")
  expect_identical(c2$columna$encabezado, "Entre los dos primeros"); expect_identical(c2$columna$cifras, c("75%", "75%", "50%"))
  c9 <- attr(graficar_ranking(r, estilo = "mapa", cifra_derecha = "primeros", primeros = 9), "pulso_espec")   # se acota a 3 lugares
  expect_identical(c9$columna$encabezado, "Entre los tres primeros"); expect_identical(c9$columna$cifras, c("100%", "100%", "100%"))
  t2 <- attr(graficar_ranking(r, top_n = 2), "pulso_espec")
  expect_identical(t2$rotulos, c("Salud", "Empleo")); expect_match(t2$nota_recorte, "2 primeras de 3")
  sin <- .ranking_sin_opciones(r, "Empleo")
  expect_identical(sin$opciones$etiqueta, c("Salud", "Seguridad")); expect_identical(sin$opciones$puesto, 1:2)
  expect_error(.ranking_sin_opciones(r, .rk_lab), "todas")
})

test_that("la lámina nativa dibuja puesto, rótulo, tramos, columna y leyenda; cabe mientras la fila tenga 0.3 in (14 opciones), con 15 no", {
  pos <- .ranking_posiciones_de_texto(c("a b c", "a c b", "b a c", "c b a"), .rk_cod, .rk_lab)
  e <- attr(graficar_ranking(.ranking_resumen(pos, .rk_lab)), "pulso_espec")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_ranking(doc, e, "Prioridades", folio = 1)
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
  txt <- function(n) xml2::xml_text(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
  expect_identical(txt("ranking:puesto_numero"), c("1", "2", "3"))
  expect_identical(txt("ranking:rotulo"), .rk_lab)
  expect_identical(txt("ranking:columna_cifra"), c("1.8", "2.0", "2.3"))
  expect_identical(txt("ranking:columna_encabezado"), "Posición promedio")
  expect_true(all(c("1.er lugar", "3.er lugar") %in% txt("leyenda:texto")))
  expect_true(.lam_ranking_cabe(e))
  e14 <- e; e14$rotulos <- rep(e$rotulos, 5)[1:14]
  expect_true(.lam_ranking_cabe(e14))
  e15 <- e; e15$rotulos <- rep(e$rotulos, 5)[1:15]
  expect_false(.lam_ranking_cabe(e15))
  ep <- attr(graficar_ranking(.ranking_resumen(pos, .rk_lab), estilo = "promedio", centro = "mediana"), "pulso_espec")
  op <- .lam_laminas_ranking(doc, ep, "Promedio", folio = 2)
  out2 <- tempfile(fileext = ".pptx"); print(op$doc, target = out2)
  xml2_ <- xml2::read_xml(unz(out2, sprintf("ppt/slides/slide%d.xml", length(op$doc))))
  expect_length(xml2::xml_find_all(xml2_, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:punto']]"), 3L)
  expect_length(xml2::xml_find_all(xml2_, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:banda']]"), 3L)   # del 1.er al 3.er cuartil
})

test_that("la posición mediana y los cuartiles son lugares que existen, ponderados", {
  expect_identical(.ranking_cuantil(c(1, 2, 3, 3), rep(1, 4), 0.5), 2)
  expect_identical(.ranking_cuantil(c(1, 2, 3, 3), c(1, 1, 1, 5), 0.5), 3)
  expect_identical(.ranking_cuantil(c(1, NA, 4), rep(1, 3), 0.75), 4)
  expect_true(is.na(.ranking_cuantil(c(NA, NA), c(1, 1), 0.5)))
  pos <- .ranking_posiciones_de_texto(c("a b c", "a c b", "b a c", "c b a"), .rk_cod, .rk_lab)
  r <- .ranking_resumen(pos, .rk_lab)
  expect_equal(r$opciones$mediana, c(1, 2, 2)); expect_equal(r$opciones$q1, c(1, 1, 1)); expect_equal(r$opciones$q3, c(2, 2, 3))
  e <- attr(graficar_ranking(r, estilo = "promedio", centro = "mediana"), "pulso_espec")
  expect_null(attr(graficar_ranking(r, estilo = "promedio"), "pulso_espec")$rango)
  expect_equal(e$rango$desde, c(1, 1, 1)); expect_match(e$nota, "posición mediana")
})

test_that("preferencia por pares: % que pone la fila antes que la columna, quien no ubica una la pone después", {
  # Parcial: "c a" pone c antes que a y que b (b sin ubicar); "b a" pone b antes que a y que c.
  pos <- .ranking_posiciones_de_texto(c("c a", "b a", "b a", "b a"), .rk_cod, .rk_lab)
  r <- .ranking_resumen(pos, .rk_lab)
  expect_equal(unname(r$pares["b", "a"]), 0.75); expect_equal(unname(r$pares["a", "b"]), 0.25)
  expect_equal(unname(r$pares["a", "c"]), 0.75); expect_equal(unname(r$pares["c", "b"]), 0.25)
  expect_true(all(is.na(diag(r$pares))))
  e <- attr(graficar_ranking(r, estilo = "pares"), "pulso_espec")
  expect_identical(e$forma, "pares"); expect_identical(e$cabeceras, c("1", "2", "3"))
  expect_identical(e$columna$encabezado, "Gana a"); expect_identical(e$columna$cifras, c("2 de 2", "1 de 2", "0 de 2"))
  expect_match(e$nota, "antes que la de la columna")
  sin <- .ranking_sin_opciones(r, "Salud"); expect_identical(dim(sin$pares), c(2L, 2L))
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_ranking(doc, e, "Pares", folio = 1)
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
  expect_length(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:celda']]"), 6L)   # sin la diagonal
  m <- attr(graficar_ranking(r, estilo = "mapa"), "pulso_espec")
  expect_identical(m$cabeceras, c("1.er lugar", "2.\u00ba lugar", "No la ubicó"))
  expect_identical(dim(m$tonos), c(3L, 3L))
  om <- .lam_laminas_ranking(doc, m, "Mapa", folio = 2)
  out2 <- tempfile(fileext = ".pptx"); print(om$doc, target = out2)
  xm <- xml2::read_xml(unz(out2, sprintf("ppt/slides/slide%d.xml", length(om$doc))))
  expect_length(xml2::xml_find_all(xm, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:celda']]"), 9L)
  expect_s3_class(graficar_ranking(r, estilo = "pares"), "ggplot"); expect_s3_class(graficar_ranking(r, estilo = "mapa"), "ggplot")
})

.rk_inst <- function() list(
  survey = data.frame(name = c("prio", "sexo"), type = c("rank tema", "select_one sx"), list_name = c("", "sx"),
                      label = c("Ordene los temas", "Sexo"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = c("tema", "tema", "tema", "sx", "sx"), name = c(.rk_cod, "1", "2"),
                       label = c(.rk_lab, "Hombre", "Mujer"), stringsAsFactors = FALSE),
  orders_list = NULL)

test_that("en la ruta real p_ranking sale nativo, con su base y el filtro aplicado", {
  skip_if_not_installed("officer")
  set.seed(3); N <- 60
  dat <- data.frame(prio = vapply(seq_len(N), function(i) paste(sample(.rk_cod), collapse = " "), ""),
                    sexo = rep(c("1", "2"), N / 2), stringsAsFactors = FALSE)
  plan <- list(a = p_slide_1_grafico(grafico = p_ranking("prio"), titulo = "Prioridades"),
               b = p_slide_1_grafico(grafico = p_ranking("prio", estilo = "promedio", filtros = list(sexo = "2")), titulo = "Mujeres"),
               c = p_slide_1_grafico(grafico = p_ranking("prio", estilo = "primeros"), titulo = "Primer lugar"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = dat, instrumento = .rk_inst(), plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  sl <- function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))
  grupos <- function(k) xml2::xml_attr(xml2::xml_find_all(sl(k), "//p:grpSp/p:nvGrpSpPr/p:cNvPr"), "name")
  expect_true("prosecnur:grafico:ranking" %in% grupos(1))
  expect_true("prosecnur:grafico:ranking" %in% grupos(2))
  expect_true("prosecnur:grafico:ranking" %in% grupos(3))
  expect_match(paste(xml2::xml_text(xml2::xml_find_all(sl(1), "//a:t")), collapse = " "), "Base: 60")
  expect_match(paste(xml2::xml_text(xml2::xml_find_all(sl(2), "//a:t")), collapse = " "), "Base: 30")
  expect_error(p_ranking("prio", estilo = "otro"), "estilo")
  expect_error(p_ranking("prio", primeros = 0), "primeros")
})

test_that("el plan sugerido grafica una pregunta de ordenamiento con p_ranking y el inventario la cuenta", {
  g <- .graficos_chart_for_var(list(name = "prio", label = "Ordene los temas", tipo = "rank tema", choices = list()), "prio")
  expect_identical(g$graficador, "p_ranking")
  expect_identical(.graficos_graphable_reason(list(tipo = "rank tema", data_available = TRUE, name = "prio", label = "x"))$graphable, TRUE)
  src <- list(data_sources = list(b = data.frame(prio = "a b c", sexo = "1", stringsAsFactors = FALSE)),
              inst_sources = list(b = .rk_inst()))
  expect_identical(.graficos_inventario_preguntas("b", src)$orden, 1L)
  expect_identical(.graficos_tipos_usa("p_ranking")$pregunta, I("orden"))
})

test_that("con una columna por opción la base del pie es la del gráfico y el plan sugerido no la da por vacía", {
  skip_if_not_installed("officer")
  # 40 casos: 20 ordenan con lugares 2 y 3 (sin ningún 1) y 20 no ordenan nada. La base son los 20 que ordenaron.
  N <- 40; ordena <- rep(c(TRUE, FALSE), each = N / 2)
  dat <- data.frame(prio_a = ifelse(ordena, 2, NA), prio_b = ifelse(ordena, 3, NA), prio_c = NA_real_,
                    sexo = rep(c("1", "2"), N / 2), stringsAsFactors = FALSE)
  plan <- list(a = p_slide_1_grafico(grafico = p_ranking("prio"), titulo = "Prioridades"))
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = dat, instrumento = .rk_inst(), plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  txt <- paste(xml2::xml_text(xml2::xml_find_all(xml2::read_xml(unz(out, "ppt/slides/slide1.xml")), "//a:t")), collapse = " ")
  expect_match(txt, "Base: 20")
  expect_identical(.ranking_n_con_orden(dat, "prio"), 20L)
  vars <- .graficos_extract_vars_from_inst(.rk_inst(), data = dat, source_name = "b")
  prio <- Filter(function(v) identical(v$name, "prio"), vars)[[1]]
  expect_true(isTRUE(prio$data_available))
})

test_that("el realce distingue las primeras opciones sin tocar las demás", {
  pos <- .ranking_posiciones_de_texto(c("a b c", "a c b", "b a c", "c b a"), .rk_cod, .rk_lab)
  r <- .ranking_resumen(pos, .rk_lab)
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  forma <- function(realce, n = 2L, estilo = "distribucion") {
    e <- attr(graficar_ranking(r, estilo = estilo, realce = realce, realce_n = n), "pulso_espec")
    o <- .lam_laminas_ranking(doc, e, "Realce", folio = 1)
    out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
  }
  cuantas <- function(xml, n) length(xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", n)))
  negritas <- function(xml) xml2::xml_attr(xml2::xml_find_first(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:rotulo']]"), ".//a:rPr"), "b")
  # Sin realce, ningún rótulo en negrita y ninguna pieza de realce.
  x0 <- forma("ninguno")
  expect_false(any(negritas(x0) %in% "1"))
  expect_identical(sum(vapply(c("banda", "filete", "llave", "contorno"), function(z) cuantas(x0, paste0("ranking:realce_", z)), 0L)), 0L)
  # Insignias: las dos primeras en azul lleno con el número blanco; la tercera, como siempre.
  xi <- forma("insignias")
  expect_identical(negritas(xi), c("1", "1", "0"))
  relleno <- xml2::xml_attr(xml2::xml_find_first(xml2::xml_find_all(xi, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:puesto']]"), ".//a:srgbClr"), "val")
  expect_identical(relleno[1:2], rep(sub("#", "", .std_color("azul")), 2)); expect_false(identical(relleno[3], relleno[1]))
  expect_identical(cuantas(forma("banda"), "ranking:realce_banda"), 1L)
  expect_identical(cuantas(forma("filete"), "ranking:realce_filete"), 1L)
  expect_identical(cuantas(forma("contorno"), "ranking:realce_contorno"), 2L)
  xl <- forma("llave", estilo = "promedio")
  expect_identical(cuantas(xl, "ranking:realce_llave"), 3L)
  expect_identical(xml2::xml_text(xml2::xml_find_all(xl, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:realce_rotulo']]")), "Los dos primeros")
  xc <- forma("coral")
  relleno_c <- xml2::xml_attr(xml2::xml_find_first(xml2::xml_find_all(xc, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:puesto']]"), ".//a:srgbClr"), "val")
  expect_identical(relleno_c[1], sub("#", "", .std_color("coral")))
  expect_error(graficar_ranking(r, realce = "atenuar"))
  # Realzar todas no realza nada: no hay "demás".
  expect_identical(cuantas(forma("filete", n = 3L), "ranking:realce_filete"), 0L)
  expect_identical(p_ranking("prio", realce = "banda", realce_n = 2)$overrides[c("realce", "realce_n")], list(realce = "banda", realce_n = 2L))
})

test_that("el control Mostrar quienes no la ubicaron llega a overrides desde el editor", {
  args <- .clean_rebuild_args(list(var = "p1", mostrar_sin_ubicar = FALSE), p_ranking)
  el <- do.call(p_ranking, args)
  expect_false(el$overrides$mostrar_sin_ubicar)
  expect_null(p_ranking("p1")$overrides$mostrar_sin_ubicar)
})

test_that("con muchas opciones la fila no saca cifras con guía que pisarían la barra de arriba", {
  cod <- paste0("o", 1:10); lab <- setNames(paste("Opción", 1:10), cod)
  set.seed(3)
  txt <- vapply(1:120, function(i) paste(sample(cod, 10, prob = 10:1), collapse = " "), "")
  r <- .ranking_resumen(.ranking_posiciones_de_texto(txt, cod, lab), lab)
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  fuera <- function(r) {
    e <- attr(graficar_ranking(r), "pulso_espec")
    o <- .lam_laminas_ranking(doc, e, "Muchas", folio = 1)
    out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    x <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))
    length(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='cifra_fuera']]"))
  }
  expect_identical(fuera(r), 0L)
  # Con seis opciones la fila tiene aire y las cifras chicas siguen saliendo con su guía.
  pos <- .ranking_posiciones_de_texto(c(rep("a b c", 30), "c b a"), .rk_cod, .rk_lab)
  expect_gt(fuera(.ranking_resumen(pos, .rk_lab)), 0L)
})

test_that("en la lámina de dos gráficos cada ranking se dibuja con las piezas de la lámina, no como imagen", {
  skip_if_not_installed("officer")
  set.seed(5); N <- 40
  dat <- data.frame(prio = vapply(seq_len(N), function(i) paste(sample(.rk_cod), collapse = " "), ""),
                    sexo = rep(c("1", "2"), N / 2), stringsAsFactors = FALSE)
  plan <- list(a = p_slide_2_graficos(izquierda = p_ranking("prio"), derecha = p_ranking("prio", estilo = "mapa"),
                                      titulo = "Prioridades"))
  out <- tempfile(fileext = ".pptx")
  on.exit(unlink(out), add = TRUE)
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = dat, instrumento = .rk_inst(), plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  x <- xml2::read_xml(unz(out, "ppt/slides/slide1.xml"))
  nombres <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
  expect_length(xml2::xml_find_all(x, "//p:pic"), 0L)
  expect_identical(sum(nombres == "ranking:puesto"), 6L)
  rot <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:rotulo']]")
  expect_setequal(unique(xml2::xml_text(rot)), .rk_lab)
  # las dos piezas quedan una a cada lado, sin pisarse
  xs <- as.numeric(xml2::xml_attr(xml2::xml_find_first(rot, ".//a:off"), "x")) / 914400
  expect_identical(length(unique(round(xs, 2))), 2L)
  # la misma opción a la misma altura en los dos paneles, aunque la distribución reserve su leyenda
  ys <- as.numeric(xml2::xml_attr(xml2::xml_find_first(rot, ".//a:off"), "y"))
  alturas <- tapply(ys, xml2::xml_text(rot), function(v) diff(range(v)))
  expect_true(all(alturas == 0))
})

test_that("con 13 opciones el ranking sigue en las piezas de la lámina, sola y en la de dos gráficos", {
  skip_if_not_installed("officer")
  set.seed(9); N <- 200
  cod <- sprintf("m%02d", 1:13); lab <- paste("Medio de prueba", 1:13)
  dat <- data.frame(med = vapply(seq_len(N), function(i) paste(sample(cod, 13, prob = 13:1), collapse = " "), ""), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = "med", type = "rank md", list_name = "", label = "Ordene los medios", stringsAsFactors = FALSE),
               choices = data.frame(list_name = "md", name = cod, label = lab, stringsAsFactors = FALSE), orders_list = NULL)
  plan <- list(a = p_slide_1_grafico(grafico = p_ranking("med"), titulo = "Medios"),
               b = p_slide_2_graficos(izquierda = p_ranking("med"), derecha = p_ranking("med", estilo = "promedio"), titulo = "Dos"))
  out <- tempfile(fileext = ".pptx")
  on.exit(unlink(out), add = TRUE)
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = dat, instrumento = inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  sl <- function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k)))
  for (k in 1:2) {
    expect_length(xml2::xml_find_all(sl(k), "//p:pic"), 0L)
    expect_identical(sum(xml2::xml_attr(xml2::xml_find_all(sl(k), "//p:cNvPr"), "name") == "ranking:puesto"), 13L * k)
  }
  # en el panel angosto el eje no escribe 13 ordinales que se pisan: van los números impares y el último
  eje <- xml2::xml_text(xml2::xml_find_all(sl(2), "//p:sp[p:nvSpPr/p:cNvPr[@name='ranking:eje']]"))
  expect_identical(eje[nzchar(eje)], as.character(c(1, 3, 5, 7, 9, 11, 13)))
})

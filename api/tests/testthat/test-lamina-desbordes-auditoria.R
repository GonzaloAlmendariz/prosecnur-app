source("setup-load-all.R")

# Auditoría de desbordes de Gráficos (docs/qa/catalogo-desbordes-graficos-2026-12-19.md): catálogo renderizado con
# textos largos, seis públicos y muchas opciones. Cada prueba fija la cuenta que evita un choque visto en el render.

titulo3 <- "Todos los aspectos de gestión y de atención superan el 50 % de valoración positiva, según la medición de este año en las cuatro sedes de la Facultad"
titulo2 <- "Los egresados son los que menos desacuerdo expresan con la tutoría: 17 % frente a 25 % y 26 %"

test_that("A: un título de tres líneas con subtítulo baja la zona de datos bajo el subtítulo; uno de dos no la mueve", {
  sub <- "Gestión y atención en la Unidad"
  expect_equal(.lam_subtitulo_desplazo(titulo2, sub), 0)
  dy <- .lam_subtitulo_desplazo(titulo3, sub)
  expect_gt(dy, 0)
  expect_gte(.std_valor("ppt", "geometria", "zona_datos_y0") + dy, .lam_titulo_fondo(titulo3, sub) + 0.1)
  expect_equal(.lam_subtitulo_desplazo(titulo3, NULL), 0)
  # .lam_con_titulo aplica el desplazo y deja dicho el fondo del título para los encabezados sobre la zona
  .lam_con_titulo(titulo3, sub = sub, {
    expect_gte(.std_geom("zona_datos_y0"), .lam_titulo_fondo(titulo3, sub) + 0.1)
    expect_equal(getOption("prosecnur.lam_titulo_fondo"), .lam_titulo_fondo(titulo3, sub))
    expect_gte(.lam_escala_y_bajo_titulo(0.35), .lam_titulo_fondo(titulo3, sub) + 0.35)
  })
  expect_null(getOption("prosecnur.lam_titulo_fondo"))
  expect_equal(.lam_escala_y_bajo_titulo(0.35), -Inf)
})

test_that("I: un título de tres líneas sin subtítulo baja la zona lo que piden las cabeceras sobre ella", {
  expect_gt(.lam_cabecera_desplazo(titulo3, NULL), 0.2)
  expect_identical(.lam_cabecera_desplazo(titulo2, NULL), 0)
})

test_that("la lámina recompuesta al cierre del mazo conserva la zona de datos con que se compuso", {
  rehacer <- NULL
  .lam_con_titulo(titulo3, sub = "Gestión y atención en la Unidad", {
    rehacer <- .lam_gf_con_contexto(function() .std_geom("zona_datos_y0"))
    y_compuesta <- .std_geom("zona_datos_y0")
  })
  expect_equal(.std_geom("zona_datos_y0"), .std_valor("ppt", "geometria", "zona_datos_y0"))
  expect_equal(withr::with_options(list(prosecnur.lam_gf_tope = 0.3), rehacer()), y_compuesta)
  expect_equal(.std_geom("zona_datos_y0"), .std_valor("ppt", "geometria", "zona_datos_y0"))
})

test_that("cada parte registrada se recompone con su propio dibujo, no con el de la última parte", {
  fns <- list()
  for (k in 1:3) { dibujar <- local({ k_ <- k; function() k_ }); fns[[k]] <- .lam_gf_con_contexto(dibujar) }
  expect_identical(vapply(fns, function(f) f(), 0L), 1:3)
})

test_that("B: una escala que no cabe sobre su leyenda se aprieta hasta caber; primero la barra, luego el aire", {
  medir <- function(e) 6 * e$fila
  st <- .lam_escala_apretar_al_tope(list(g = 0.5, fila = 0.85, gap = 0.1, extra_gap = 0), medir, 4.2)
  expect_lte(medir(st), 4.2 + 1e-9)
  expect_gte(st$g, 0.24)
  expect_gte(st$fila - st$g, 0.04)
  holgado <- list(g = 0.4, fila = 0.6, gap = 0.1, extra_gap = 0)
  expect_identical(.lam_escala_apretar_al_tope(holgado, medir, 4.2), holgado)
  # Con dos filas de leyenda el tope sube 0.3 in por fila sobre la base
  expect_lt(.lam_escala_tope_barras(2L), .lam_escala_tope_barras(1L) + 1e-9)
  expect_equal(.lam_escala_tope_barras(1L, leyenda = FALSE), Inf)
})

test_that("C: ninguna afirmación de la divergente pasa del alto de su fila", {
  filas <- c("Los procesos administrativos de la Unidad (matrícula, constancias, convalidaciones y reclamos) son ágiles y se resuelven en los plazos establecidos.",
             "Las autoridades de la Facultad informan con la debida anticipación las decisiones académicas y administrativas que afectan a la Unidad y a su comunidad.",
             "La Unidad escucha las sugerencias de su comunidad y comunica qué cambios hizo a partir de ellas.",
             "Los requisitos para los trámites académicos están publicados de forma clara, completa y actualizada en los canales oficiales de la Facultad.",
             "Los espacios de estudio individuales y grupales son suficientes en número, horario y equipamiento.",
             "La biblioteca cuenta con el material bibliográfico físico y digital que necesito para mis cursos.")
  ar <- .lam_divergentes_area(filas, .std_geom("zona_datos_y0") + 0.6, .std_geom("contenido_y1"))
  expect_true(all(vapply(filas, function(t) .lam_alto_txt(t, ar$wq, ar$size, TRUE) <= ar$fila, TRUE)))
  expect_gte(ar$size, 9.5)
})

test_that('C: la leyenda del resumen divergente baja el cuerpo antes de pisar la de "Sin información"', {
  ge <- list(ml = 0.49, fin = 12.95, wsi = 1.6, hay_si = TRUE)
  largos <- c("Totalmente en desacuerdo con la afirmación", "En desacuerdo con la afirmación",
              "De acuerdo con la afirmación", "Totalmente de acuerdo con la afirmación")
  pt <- .lam_divergentes_resumen_pt_leyenda(largos, ge)
  expect_lt(pt, 11)
  expect_equal(.lam_divergentes_resumen_pt_leyenda(c("En desacuerdo", "De acuerdo"), ge), 11)
})

test_that("D: la columna de rótulos de boxplot y media se ensancha para rótulos largos y no pasa de su tope", {
  cortos <- c("Hombre", "Mujer")
  largos <- c("Trabaja como dependiente en una empresa pública o privada", "Trabaja de forma independiente o tiene su propio negocio")
  expect_equal(.lam_num_ancho_rotulo(cortos, 1.75, 12), 1.75)
  w <- .lam_num_ancho_rotulo(largos, 1.75, 12)
  expect_gt(w, 1.75); expect_lte(w, 3.4)
  expect_true(all(.lam_lineas_tinta(largos, w, 12, TRUE) <= 2L) || w == 3.4)   # corte por palabras, como PowerPoint
  expect_equal(.graficador_ancho_eje_cat_auto(25, 6), 25)
  expect_equal(.graficador_ancho_eje_cat_auto(NULL, 10), 10)
  expect_equal(.graficador_ancho_eje_cat_auto(NULL, 4), 25)
})

test_that("E: la leyenda de la serie con nombres largos se reparte en filas", {
  largos <- c("Elaboración e interpretación de estados financieros consolidados", "Planeamiento y cumplimiento tributario",
              "Auditoría financiera, operativa y de cumplimiento")
  expect_gt(.graficador_serie_filas_leyenda(largos, "abajo"), 1L)
  expect_equal(.graficador_serie_filas_leyenda(c("2018", "2021"), "abajo"), 1L)
  expect_null(.graficador_serie_filas_leyenda(largos, "derecha"))
})

test_that("E: la serie del recetario con nombres largos arma su leyenda en varias filas", {
  largos <- c("Elaboración e interpretación de estados financieros consolidados", "Planeamiento y cumplimiento tributario",
              "Auditoría financiera, operativa y de cumplimiento")
  df <- expand.grid(.periodo = c("2018", "2021", "2026"), .serie = largos, stringsAsFactors = FALSE)
  df$.y <- c(70, 75, 80, 60, 62, 79, 72, 74, 73)
  df$.periodo <- factor(df$.periodo, levels = c("2018", "2021", "2026")); df$.serie <- factor(df$.serie, levels = largos)
  cols <- stats::setNames(c("#081F5C", "#4F7FAF", "#8E9DBD"), largos)
  p <- .serie_recetario(df, cols)
  expect_gt(p$guides$guides$colour$params$nrow %||% p$guides$colour$nrow %||% 1L, 1L)
  expect_s3_class(ggplot2::ggplot_build(p), "ggplot_built")
})

test_that("B: la familia de grosores registra la barra ya apretada al tope, no la de antes de apretar", {
  niv <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo", t5 = "SIN INF")
  d <- data.frame(item = sprintf("p%02d", 1:4), N = 51, t1 = 0, t2 = 0.2, t3 = 0.3, t4 = 0.5, t5 = 0, rotulo = sprintf("Competencia %d", 1:4))
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), niv, var_etiqueta_categoria = "rotulo",
                       colores_grupos = as.list(setNames(.std_paleta("likert"), niv)), barra_extra_preset = "top2box", top2box_labels = niv[3:4])
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  vistos <- numeric(0)
  o <- with_mocked_bindings(suppressMessages(.lam_laminas_escala(doc, e, "Comunicación", folio = 1)),
    .lam_gf_anotar = function(lz, grosor, filas, ncat = NA_integer_) { vistos <<- c(vistos, grosor); invisible(lz) },
    .lam_escala_apretar_al_tope = function(estado, medir, tope) { estado$g <- 0.3; medir(estado); estado })
  x <- o$doc$slide$get_slide(o$doc$cursor)$get()
  sp <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='segmento']]")
  dibujado <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:ext"), "cy")) / 914400
  expect_equal(unique(round(vistos, 3)), 0.3)
  expect_equal(unique(round(dibujado, 3)), 0.3)
})

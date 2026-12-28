source("setup-load-all.R")

# `p_slide_cifras_y_graficos` con ranuras en blanco (mazo de propuestas, 2026-12-28): con una cifra y un gráfico, el gráfico
# quedaba en un cuarto de lámina, con su enunciado escrito dos veces y montado sobre la leyenda, y el subtítulo no salía.

.cg_fuente <- function() {
  esc <- c("Muy satisfecho", "Satisfecho", "Ni satisfecho ni insatisfecho", "Insatisfecho", "Muy insatisfecho")
  inst <- list(survey = data.frame(name = c("sat", "sector"), type = c("select_one sat", "select_one sec"), list_name = c("sat", "sec"),
                                   label = c("¿Qué tan satisfecho está con la comunicación de la Universidad?", "Sector"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c(rep("sat", 5), rep("sec", 3)), name = c(1:5, 1:3), label = c(esc, "Privado", "Público", "Independiente"),
                                    stringsAsFactors = FALSE), orders_list = NULL, listas_ordinales_declaradas = "sat")
  list(datos = data.frame(sat = rep(as.character(1:5), c(12, 76, 15, 8, 7)), sector = rep(c("1", "2", "3"), length.out = 118), stringsAsFactors = FALSE), inst = inst)
}
.cg_g <- function(tipo, ...) list(graficador = tipo, args = list(...))
.cg_cifra <- .cg_g("p_cifra", var = "sat", modo = "porcentaje", categoria = "Satisfecho", rotulo = "está satisfecho")
.cg_escala <- .cg_g("p_barras_apiladas", var = "sat")
#' Las piezas de la lámina rearmada desde el plan del editor: nombre, texto y caja en pulgadas
.cg_piezas <- function(payload) {
  f <- .cg_fuente(); s <- .graficos_rebuild_slide_json(list(id = "l1", tipo = "p_slide_cifras_y_graficos", payload = payload))
  out <- withr::local_tempfile(fileext = ".pptx")
  suppressWarnings(suppressMessages(reporte_ppt_plan(data = f$datos, instrumento = f$inst, plan = p_plan(slides = list(s)), path_ppt = out, mensajes_progreso = FALSE)))
  xml <- xml2::read_xml(.pptx_leer_parte(out, .pptx_slide_paths(out)[1]))
  sp <- xml2::xml_find_all(xml, "//p:sp[p:spPr/a:xfrm]")
  num <- function(ruta, at) as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, ruta), at)) / 914400
  data.frame(nombre = xml2::xml_attr(xml2::xml_find_first(sp, "./p:nvSpPr/p:cNvPr"), "name"),
             texto = vapply(sp, function(x) paste(xml2::xml_text(xml2::xml_find_all(x, ".//a:t")), collapse = ""), ""),
             x = num("./p:spPr/a:xfrm/a:off", "x"), y = num("./p:spPr/a:xfrm/a:off", "y"), w = num("./p:spPr/a:xfrm/a:ext", "cx"), h = num("./p:spPr/a:xfrm/a:ext", "cy"))
}

test_that("una cifra y un gráfico van lado a lado y la escala lleva una barra por respuesta", {
  skip_if_not_installed("withr")
  p <- .cg_piezas(list(titulo = "Dos de cada tres están satisfechos", subtitulo = "Satisfacción con la comunicación", cifra_izquierda = .cg_cifra, grafico_derecha = .cg_escala))
  valor <- p[p$nombre == "cifra:valor", ]; barras <- p[p$nombre == "barra", ]; rot <- p[p$nombre == "rotulo", ]
  expect_identical(nrow(valor), 1L); expect_identical(nrow(barras), 5L)
  expect_lt(valor$x + valor$w, min(rot$x))                                                      # la cifra, a la izquierda del gráfico
  expect_gt(max(barras$y + barras$h) - min(barras$y), 3)                                         # el gráfico usa el alto de la lámina
  expect_lt(abs((valor$y + valor$h / 2) - (min(barras$y) + max(barras$y + barras$h)) / 2), 0.7)  # frente al gráfico, no arriba
  expect_true("Satisfacción con la comunicación" %in% p$texto)
  expect_identical(sum(p$texto == .cg_fuente()$inst$survey$label[1]), 1L)                        # el enunciado, una sola vez
})

test_that("la pregunta que ya es el subtítulo no se repite sobre su gráfico", {
  skip_if_not_installed("withr")
  q <- .cg_fuente()$inst$survey$label[1]
  p <- .cg_piezas(list(titulo = "Dos de cada tres están satisfechos", subtitulo = q, cifra_centro = .cg_cifra, grafico_izquierda = .cg_escala))
  expect_identical(sum(p$texto == q), 1L)
})

test_that("las ranuras en blanco no reservan lugar y las cinco llenas quedan como la lámina 171", {
  ancho <- .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der"); w <- function(g) vapply(g$paneles, `[[`, 0, "w")
  todas <- .lam_cifras_graficos_geo()
  expect_equal(w(todas), c(rep((ancho - 0.8) / 3, 3), rep((ancho - .std_geom("separacion_paneles")) / 2, 2)))
  expect_null(todas$paneles[[4]]$receta); expect_null(todas$cifra_centrada)
  expect_equal(w(.lam_cifras_graficos_geo(c(2L, 1L))), c(rep((ancho - 0.4) / 2, 2), ancho))
  sin <- .lam_cifras_graficos_geo(c(0L, 2L))
  expect_length(sin$filetes, 0L); expect_equal(sin$paneles[[1]]$y, .std_geom("zona_datos_y0"))   # el lugar de la banda, para los gráficos
  expect_length(.lam_cifras_graficos_geo(c(3L, 0L))$paneles, 3L)
  # En blanco es la que rellena el rearmado del plan; con la plantilla (sin composición nativa) o vacía del todo, las cinco.
  s <- .graficos_rebuild_slide_json(list(tipo = "p_slide_cifras_y_graficos", payload = list(titulo = "x", cifra_izquierda = .cg_cifra, grafico_derecha = .cg_escala)))
  n <- .SLIDES_COMPOSICION$cifras_y_graficos
  expect_identical(.composicion_ranuras_usadas(s, "cifras_y_graficos", n), c("cifra_izquierda", "grafico_derecha"))
  expect_identical(.composicion_ranuras_usadas(utils::modifyList(s, list(meta = list(motor_nativo = FALSE))), "cifras_y_graficos", n), n)
  vacia <- .graficos_rebuild_slide_json(list(tipo = "p_slide_cifras_y_graficos", payload = list(titulo = "x")))
  expect_identical(.composicion_ranuras_usadas(vacia, "cifras_y_graficos", n), n)
  expect_null(getOption("prosecnur.lam_cifras_graficos"))   # la composición no deja la opción puesta
})

source("setup-load-all.R")

# `zonas` del mapa de distribución (CCSS Perfil 2026, Gráfico 12): cada distrito se pinta con el color de su zona, tenga
# o no encuestados; la lista tiene una fila por zona en el orden declarado; el que vive en un distrito sin zona va a
# "Sin zona" con aviso, y la base no cambia. Fixture sintético con distritos de Lima y del Callao.

.mdz_fx <- function() {
  lima <- c("San Miguel", "Lince", "Comas", "Chorrillos", "Santiago de Surco", "Cieneguilla")
  callao <- c("Callao", "Bellavista")
  n_lima <- c(15, 10, 8, 5, 4, 2); n_callao <- c(6, 3)
  dl <- c(rep(as.character(seq_along(lima)), n_lima), rep(NA, sum(n_callao)))
  dc <- c(rep(NA, sum(n_lima)), rep(as.character(seq_along(callao)), n_callao))
  inst <- list(survey = data.frame(name = c("dl", "dc"), type = c("select_one ll", "select_one lc"), list_name = c("ll", "lc"),
                                   label = c("Distrito de Lima", "Distrito del Callao"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = c(rep("ll", length(lima)), rep("lc", length(callao))),
                                    name = c(seq_along(lima), seq_along(callao)), label = c(lima, callao), stringsAsFactors = FALSE),
               orders_list = NULL)
  list(data = data.frame(dl = dl, dc = dc, stringsAsFactors = FALSE), inst = inst)
}
.mdz_render <- function(fx, el) {
  data_sources <- list(s = fx$data); instrument_sources <- list(s = fx$inst)
  attr(.render_mapa_distribucion(el), "pulso_espec")
}
.mdz_zonas <- list("Próximos" = c("San Miguel", "Lince"),
                   "Norte y Callao" = c("Comas", "Ancón", "Callao", "Bellavista"),   # Ancón: sin encuestados
                   "Sur" = c("Chorrillos", "Santiago de Surco"))

test_that("cada distrito va con el color de su zona, con o sin encuestados, y la lista tiene una fila por zona", {
  fx <- .mdz_fx()
  e <- suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", juntar = "dc", zonas = .mdz_zonas)))
  cols <- .mapa_dist_zonas_colores()
  color_de <- function(n) e$areas$color[e$areas$nombre == n]
  expect_identical(color_de("San Miguel"), cols[1]); expect_identical(color_de("Lince"), cols[1])
  expect_identical(color_de("Ancón"), cols[2])                     # zona sin encuestados: se pinta igual
  expect_identical(color_de("Bellavista"), cols[2]); expect_identical(color_de("Chorrillos"), cols[3])
  expect_identical(color_de("Cieneguilla"), .MAPA_DIST()$vacio)    # fuera de las zonas
  expect_identical(e$lista$nombre, names(.mdz_zonas))               # orden declarado
  expect_equal(e$lista$n, c(25, 17, 9))
  expect_identical(e$lista$color, cols[1:3])
  expect_length(e$clases$colores, 0L)                               # la lista hace de leyenda
})

test_that("quien vive en un distrito sin zona no se descarta: va a Sin zona, se avisa, y la base cuadra", {
  fx <- .mdz_fx()
  expect_message(e <- .mdz_render(fx, p_mapa_distribucion("dl", juntar = "dc", zonas = .mdz_zonas)), "Cieneguilla")
  expect_identical(e$extra$nombre, "Cieneguilla"); expect_equal(e$extra$n, 2)
  expect_equal(sum(e$lista$n) + sum(e$extra$n), e$base)
  expect_identical(e$base, nrow(fx$data))
  f <- .lam_mapa_dist_filas(e, 10L)
  expect_match(f$nombre[nrow(f)], "^Sin zona \\(1\\)$")
  expect_equal(sum(f$frac), 1)
})

test_that("la ventana abarca las zonas enteras, también los distritos sin encuestados", {
  fx <- .mdz_fx()
  sin <- suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", juntar = "dc")))
  con <- suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", juntar = "dc", zonas = .mdz_zonas)))
  ancon <- con$areas[con$areas$nombre == "Ancón", ]
  expect_lt(max(.mapa_dist_ventana(sin)$lat), ancon$cy)            # sin zonas, Ancón queda fuera
  expect_gte(max(.mapa_dist_ventana(con)$lat), ancon$cy)
})

test_that("la declaración se valida: distrito en dos zonas, zona vacía, nombre que no casa con el mapa", {
  expect_error(p_mapa_distribucion("dl", zonas = list(A = c("Lince", "Comas"), B = c("lince"))), "dos zonas")
  expect_error(p_mapa_distribucion("dl", zonas = list(A = "Lince")), "entre 2")
  expect_error(p_mapa_distribucion("dl", zonas = list(A = "Lince", B = character(0))), "no nombra distritos")
  z <- p_mapa_distribucion("dl", zonas = "Norte | Comas, Ancón\nSur | Chorrillos")$zonas
  expect_identical(z, list(Norte = c("Comas", "Ancón"), Sur = "Chorrillos"))
  fx <- .mdz_fx()
  expect_error(suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", zonas = list(A = "Lince", B = "Distrito Inventado")))),
               "Distrito Inventado")
})

test_that("la lámina y el Word dibujan el mapa por zonas sin clases en la leyenda", {
  skip_if_not_installed("officer")
  fx <- .mdz_fx()
  e <- suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", juntar = "dc", zonas = .mdz_zonas)))
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  doc <- .lam_laminas_mapa_distribucion(doc, e, "Zona de residencia")$doc
  f <- tempfile(fileext = ".pptx"); print(doc, target = f)
  d <- tempfile(); utils::unzip(f, exdir = d)
  sl <- xml2::read_xml(file.path(d, "ppt/slides/slide1.xml"))
  nombres <- xml2::xml_attr(xml2::xml_find_all(sl, "//p:cNvPr"), "name"); textos <- xml2::xml_text(xml2::xml_find_all(sl, "//a:t"))
  expect_false("leyenda:clase" %in% nombres)
  expect_true(all(names(.mdz_zonas) %in% textos))
  # Sin leyenda bajo el mapa: solo tendría "Distrito fuera de las zonas", y un único ítem no se dibuja (CCSS, 2026-11-26).
  expect_false("Distrito fuera de las zonas" %in% textos)
  expect_false(any(c("leyenda:extra", "leyenda:texto", "leyenda:otra") %in% nombres))
  expect_true(.mapa_dist_sin_leyenda(e)); expect_identical(nrow(e$leyenda_extras), 0L)
  g <- .word_g_mapa_distribucion(e)
  expect_s3_class(g, "ggplot")
  expect_gt(attr(g, "alto"), 1)
  png <- .word_png(g, attr(g, "alto")); expect_gt(file.size(png), 1000)
  # El mapa de distribución de siempre conserva su leyenda: con clases o con más de un ítem se dibuja.
  normal <- suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", juntar = "dc")))
  expect_false(.mapa_dist_sin_leyenda(normal))
  con_franja <- e; con_franja$leyenda_extras <- data.frame(texto = "Distrito fuera de las zonas", tipo = "vacio", grupo = NA_integer_, stringsAsFactors = FALSE)
  expect_equal(attr(.word_g_mapa_distribucion(con_franja), "alto") - attr(g, "alto"), 0.52, tolerance = 1e-6)   # la franja de la leyenda cede su alto
})

test_that("la pregunta sobre la tarjeta no repite el título de la lámina", {
  skip_if_not_installed("officer")
  fx <- .mdz_fx()
  e <- suppressMessages(.mdz_render(fx, p_mapa_distribucion("dl", titulo = "Zona de residencia", zonas = .mdz_zonas)))
  expect_identical(e$pregunta, "Zona de residencia")
  pregunta_en <- function(titulo) {
    doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
    doc <- .lam_laminas_mapa_distribucion(doc, e, titulo)$doc
    f <- tempfile(fileext = ".pptx"); print(doc, target = f); d <- tempfile(); utils::unzip(f, exdir = d)
    "mapa:pregunta" %in% xml2::xml_attr(xml2::xml_find_all(xml2::read_xml(file.path(d, "ppt/slides/slide1.xml")), "//p:cNvPr"), "name")
  }
  expect_false(pregunta_en("Zona de residencia"))
  expect_true(pregunta_en("Dónde viven los estudiantes"))
})

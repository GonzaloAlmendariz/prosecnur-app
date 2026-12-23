source("setup-load-all.R")

# Una pregunta con un solo público dejaba una barra de 1.3 cm, o una cifra pegada al borde, en una lámina vacía (Gonzalo,
# 2026-12-23). lamina_escala_categorias.R, lamina_cifra_sola.R, lamina_pregunta_dicotomia.R.

.us_escala <- function(v, ...) p_barras_multiapiladas(modo = "var", vars = as.list(paste0("est$", v)), ...)

test_that("una escala de un solo público va con una barra por categoría y la llave del Top Two Box", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(.us_escala("a1", top2box = TRUE, top2box_labels = .ld_escala[3:4]))
  rot <- .ld_formas(m, "rotulo"); bar <- .ld_formas(m, "barra"); cif <- .ld_formas(m, "cifra"); box <- .ld_formas(m, "box:cifra")
  expect_identical(rot$texto[order(rot$y)], rev(.ld_escala))                              # la de mayor acuerdo arriba
  expect_equal(nrow(bar), 4L); expect_equal(nrow(cif), 4L)
  p <- as.numeric(sub("%", "", cif$texto[order(cif$y)])) / 100; w <- bar$w[order(bar$y)]
  expect_equal(w / p, rep(w[1] / p[1], 4), tolerance = 0.05)                              # el largo es el porcentaje
  expect_identical(as.numeric(sub("%", "", box$texto)), 100 * sum(p[1:2]))
  llave <- .ld_formas(m, "llave"); y <- sort(bar$y)
  expect_equal(min(llave$y), y[1], tolerance = 0.01)                                      # abarca las dos de acuerdo, no más
  expect_equal(max(llave$y + llave$h), y[2] + bar$h[1], tolerance = 0.01)
})

test_that("las categorías del Top Two Box van arriba aunque el instrumento declare la escala al revés", {
  # En dos informes reales con la escala en sentidos opuestos, lo positivo salía arriba en uno y abajo en el otro.
  niv <- c(c1 = "Totalmente en desacuerdo", c2 = "En desacuerdo", c3 = "De acuerdo", c4 = "Totalmente de acuerdo")
  d <- data.frame(item = "a", N = 100, c1 = .1, c2 = .2, c3 = .4, c4 = .3, rotulo = "Afirmación")
  orden <- function(cols) {
    e <- preparar_escala(d, "item", "N", cols, niv[cols], var_etiqueta_categoria = "rotulo")
    e$box <- list(unidades = 70, cols = c("c3", "c4"), cifras = "70%", rotulo = "TOP TWO BOX")
    .lam_escala_categorias_geom(e, 1L)$rot[1:4]
  }
  expect_identical(orden(paste0("c", 1:4)), unname(rev(niv))); expect_identical(orden(paste0("c", 4:1)), unname(rev(niv)))
})

test_that("con texto largo, cifras chicas o los casos encendidos nada se pierde ni se pisa y la barra no baja de 1.12 cm", {
  skip_if_not_installed("officer")
  for (largo in c(FALSE, TRUE)) for (chica in c(FALSE, TRUE)) for (casos in c(FALSE, TRUE)) {
    e <- .nor_espec(1L, largo = largo, chica = chica); e$mostrar_respuestas <- casos; caso <- paste(largo, chica, casos)
    o <- .lam_laminas_escala(.nor_doc(), e, "Gestión de la Unidad", base = "Base: 172 estudiantes", folio = 1)
    expect_identical(o$partes, 1L, info = caso)
    out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    expect_equal(nrow(.lam_verificar_geometria(out)), 0L, info = caso)
    f <- .nor_laminas(o)[[1]]; de <- function(n) f[f$nombre == n, , drop = FALSE]
    expect_identical(.ld_texto(de("pregunta")$texto), .ld_texto(as.character(e$filas$rotulo)), info = caso)
    seg <- .lam_escala_seg(e, 1L); propias <- !(e$categorias$especial %in% TRUE) | seg$dibujar
    expect_equal(nrow(de("rotulo")), sum(propias), info = caso); expect_equal(nrow(de("cifra")), sum(propias), info = caso)
    grosor <- unique(round(de("barra")$h * 2.54, 2)); expect_length(grosor, 1L); expect_gte(grosor, 1.12); expect_lte(grosor, 1.30)
    expect_equal(nrow(de("respuestas")), as.integer(casos), info = caso)
  }
})

test_that("la frecuencia de un solo público va en su orden y sin llave", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(.us_escala("frec"))
  rot <- .ld_formas(m, "rotulo")
  expect_identical(rot$texto[order(rot$y)], .ld_frecuencia)
  expect_null(.ld_formas(m, "llave"))
})

test_that("con dos afirmaciones o en un panel la escala conserva su barra apilada", {
  skip_if_not_installed("officer")
  dos <- .ld_lamina(.us_escala(c("a1", "a2"), top2box = TRUE, top2box_labels = .ld_escala[3:4]))
  expect_null(.ld_formas(dos, "rotulo")); expect_equal(length(unique(round(.ld_formas(dos, "segmento")$y, 2))), 2L)
  panel <- .ld_mazo(p_slide_2_graficos(titulo = "Dos gráficos", izquierda = .us_escala("a1"), derecha = p_barras_agrupadas("est$sn")))
  expect_gt(nrow(.ld_formas(panel, "segmento")), 2L)
})

test_that("la Sí/No apilada de una sola pregunta escribe su pregunta", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(.us_escala("sn"))
  expect_true(any(grepl("¿Conoce la misión de la Facultad?", .ld_texto(m[[1]]$formas$texto), fixed = TRUE)))
  # Cuando el título ya es la pregunta no se repite.
  m <- .ld_lamina(.us_escala("sn"), titulo = "¿Conoce la misión de la Facultad?")
  expect_equal(sum(grepl("¿Conoce la misión de la Facultad?", .ld_texto(m[[1]]$formas$texto), fixed = TRUE)), 1L)
})

test_that("una sola cifra toma la lámina: grande, centrada, con lo que mide y sus casos", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_cifra("est$sn", modo = "porcentaje", categoria = "1", rotulo = "conoce la misión"))
  v <- .ld_formas(m, "cifra:valor"); r <- .ld_formas(m, "cifra:rotulo")
  expect_identical(v$texto, "59%"); expect_gte(v$pt, 80); expect_identical(r$texto, "conoce la misión")
  expect_equal(v$x + v$w / 2, r$x + r$w / 2, tolerance = 0.01)
  centro <- (.std_geom("zona_datos_y0") + .std_geom("contenido_y1")) / 2
  d <- .ld_formas(m, "cifra:detalle"); expect_equal((v$y + d$y + d$h) / 2, centro, tolerance = 0.05)
})

test_that("el promedio de una pregunta sin grupos es una cifra, no una barra, y dice qué mide", {
  skip_if_not_installed("officer")
  m <- .ld_lamina(p_numerico("est$horas", metrica = "mean"))
  expect_null(.ld_formas(m, "numerico:columna"))
  expect_identical(.ld_formas(m, "cifra:rotulo")$texto, "Horas de estudio a la semana")
  expect_match(.ld_formas(m, "cifra:valor")$texto, "^[0-9]+([.][0-9])?$")
})

test_that("una cifra larga baja de cuerpo hasta caber en el ancho de la lámina", {
  it <- list(valor = strrep("9", 40), rotulo = "respuestas", detalle = "")
  g <- .lam_cifra_sola_geom(it)
  expect_lt(g$pt, .std_comp("cifra_sola", "valor")); expect_gte(g$pt, .std_comp("cifra_sola", "valor_min"))
})

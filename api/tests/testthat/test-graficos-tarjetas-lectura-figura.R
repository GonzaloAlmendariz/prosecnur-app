source("setup-load-all.R")

# La figura que explica las tarjetas de diferencias (coordinador, CCSS, 2026-11-25): una tarjeta de 99% y una de 95%,
# cada una con su encabezado, y junto a la primera lo que dice cada fila (el total y la flecha hacia arriba y hacia
# abajo). Se dibuja una vez con primitivas y sale igual en la lámina "Cómo leer las diferencias" y en el Word.

.lf_tarjeta <- function(fila, p, fragil) list(cruce = "area", fila = fila, total = mean(p), cifra_total = paste0(round(mean(p)), "%"),
  fragil = fragil, brecha = abs(diff(p)), grupos = data.frame(codigo = c("1", "2"), etiqueta = c("Economía y Finanzas", "CP, RR. II., Antropología y Sociología"),
  p = p, dir = c("up", "down"), fragil = fragil, stringsAsFactors = FALSE))
.lf_lectura <- function(con_95 = TRUE) {
  r <- .sig_regla_fabrica(); r$prueba <- "rao_scott"; r$correccion <- "bh_informe"; r$conglomerado <- "aula"
  list(tarjeta = .lf_tarjeta("Trabajaré en una empresa privada", c(52, 13), FALSE),
       tarjeta_95 = if (con_95) .lf_tarjeta("Trabajaré en el sector público", c(34, 15), TRUE), rotulo_cruce_95 = "Sexo",
       tipo = "multiple", rotulo_cruce = "Área", regla = r, cruces = "Área",
       opcion = .tarjetas_opcion(list(tarjetas_diferencias = list(publico = "estudiantes"))),
       bases = list(list(cruce = "Área", grupos = c("Economía y Finanzas", "CPRIAS"), n = c(224, 176))))
}
# Backend que anota lo que se dibuja, en las coordenadas finales.
.lf_registro <- function() {
  env <- new.env(); env$txt <- list(); env$rect <- list(); env$tri <- list(); env$lin <- list()
  mk <- function(z, ox, oy) list(
    rect = function(l, t, w, h, fill = NULL, borde = NULL, pt = 0.75, punteado = FALSE, radio = 0, nombre = "")
      env$rect[[length(env$rect) + 1L]] <- list(l = ox + l * z, t = oy + t * z, w = w * z, h = h * z, punteado = punteado, nombre = nombre),
    txt = function(s, l, t, w, h, size, color, bold = FALSE, align = "left", nombre = "", una_linea = FALSE)
      env$txt[[length(env$txt) + 1L]] <- list(s = s, l = ox + l * z, t = oy + t * z, size = size * z, nombre = nombre),
    tri = function(x, yc, dir, fragil, alto = 0.075)
      env$tri[[length(env$tri) + 1L]] <- list(x = ox + x * z, y = oy + yc * z, dir = dir, fragil = fragil),
    lin = function(x1, y1, x2, y2, color, pt = 0.75) env$lin[[length(env$lin) + 1L]] <- c(ox + x1 * z, oy + y1 * z, ox + x2 * z, oy + y2 * z))
  list(env = env, mk = mk)
}

test_that("la figura dibuja una tarjeta de 99% y una de 95%, cada una con su encabezado", {
  r <- .lf_registro()
  .tarjetas_lectura_figura(r$mk, .lf_lectura(), "horizontal")
  textos <- vapply(r$env$txt, `[[`, "", "s")
  expect_true(all(c("Flecha llena y borde continuo", "99% de confianza", "Flecha solo con borde y borde punteado", "95% de confianza") %in% textos))
  # Cada tarjeta con el rótulo de su propio cruce (CCSS v7.37: la de 95% compara por sexo y decía "ÁREA").
  cruces <- vapply(Filter(function(x) identical(x$nombre, "tarjeta:cruce"), r$env$txt), `[[`, "", "s")
  expect_identical(cruces, c("ÁREA", "SEXO"))
  cajas <- Filter(function(x) x$nombre %in% c("tarjeta:99", "tarjeta:95"), r$env$rect)
  expect_length(cajas, 2L)
  expect_identical(vapply(cajas, `[[`, logical(1), "punteado"), c(FALSE, TRUE))   # borde continuo y punteado
  # Flechas: llenas en la de 99%, solo con borde en la de 95%, hacia arriba y hacia abajo en las dos.
  tri <- do.call(rbind, lapply(r$env$tri, as.data.frame))
  expect_true(all(c("up", "down") %in% tri$dir[!tri$fragil]))
  expect_true(all(c("up", "down") %in% tri$dir[tri$fragil]))
})

test_that("junto a la primera tarjeta, cada anotación queda a la altura de su fila y con su guía hasta el borde", {
  r <- .lf_registro()
  M <- .tarjetas_lectura_figura(r$mk, .lf_lectura(), "horizontal")
  anot <- Filter(function(x) identical(x$nombre, "lectura:anotacion"), r$env$txt)
  expect_identical(vapply(anot, `[[`, "", "s"), c("Total de estudiantes", "Mayor que el resto", "Menor que el resto"))
  caja <- M$tarjetas[[1]]$caja
  fy <- .tarjetas_lectura_filas_y(M$tarjetas[[1]]$t, caja$w, "multiple")
  # Cada anotación está a la izquierda de la tarjeta, en el orden de las filas.
  expect_true(all(vapply(anot, `[[`, numeric(1), "l") < caja$l))
  # En la forma vertical, la segunda tarjeta explica sus flechas sin repetir la nota del total.
  rv <- .lf_registro(); .tarjetas_lectura_figura(rv$mk, .lf_lectura(), "vertical")
  av <- vapply(Filter(function(x) identical(x$nombre, "lectura:anotacion"), rv$env$txt), `[[`, "", "s")
  expect_identical(av, c("Total de estudiantes", "Mayor que el resto", "Menor que el resto", "Mayor que el resto", "Menor que el resto"))
  ys <- vapply(anot, `[[`, numeric(1), "t")
  expect_true(all(diff(ys) > 0))
  expect_equal(ys + 0.09, caja$t + c(fy$total, fy$grupos), tolerance = 1e-9)
  # Cada guía termina en el borde izquierdo de la tarjeta, a la altura de su fila.
  fin <- vapply(r$env$lin, `[[`, numeric(1), 3)
  expect_equal(fin, rep(caja$l - 0.02, 3), tolerance = 1e-9)
})

test_that("las dos formas: lado a lado en la lámina, una debajo de la otra en el Word; sin ejemplo de 95%, una sola", {
  h <- .tarjetas_lectura_figura_medidas(.lf_lectura(), "horizontal")
  v <- .tarjetas_lectura_figura_medidas(.lf_lectura(), "vertical")
  expect_gt(h$w, v$w); expect_gt(v$h, h$h)
  expect_equal(h$tarjetas[[1]]$caja$t, h$tarjetas[[2]]$caja$t)
  expect_gt(v$tarjetas[[2]]$caja$t, v$tarjetas[[1]]$caja$t + v$tarjetas[[1]]$caja$h)
  uno <- .tarjetas_lectura_figura_medidas(.lf_lectura(con_95 = FALSE), "horizontal")
  expect_length(uno$tarjetas, 1L)
})

test_that("el Word recibe la figura como imagen del ancho del texto y la lámina la dibuja en piezas nativas", {
  png <- .word_tarjetas_lectura_png(.lf_lectura(), ancho = 6.27)
  expect_true(file.exists(png))
  dims <- dim(png::readPNG(as.character(png)))
  expect_equal(dims[2] / dims[1], 6.27 / attr(png, "alto"), tolerance = 0.02)
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_tarjetas_lectura(doc, "Cómo leer las diferencias entre grupos", .lf_lectura(), "Graficos2", "Office Theme")
  f <- tempfile(fileext = ".pptx"); print(o$doc, target = f)
  xml <- paste(readLines(unz(f, "ppt/slides/slide1.xml"), warn = FALSE), collapse = "")
  for (s in c("Flecha llena y borde continuo", "Flecha solo con borde y borde punteado", "Mayor que el resto", "Menor que el resto"))
    expect_match(xml, s, fixed = TRUE)
  expect_identical(lengths(regmatches(xml, gregexpr('name="tarjeta:9[59]"', xml))), 2L)
})

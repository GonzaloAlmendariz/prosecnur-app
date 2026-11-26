source("setup-load-all.R")

# La figura que explica las tarjetas de diferencias se dibuja una vez con primitivas y sale igual en la lámina "Cómo
# leer las diferencias" y en el Word (coordinador, CCSS, 2026-11-25). Su composición y su ejemplo, que desde el
# 2026-11-26 es ficticio y va centrado, se prueban en test-como-leer-ejemplos.R; aquí, que una lectura armada a mano
# (dos tarjetas con cruces distintos) siga saliendo en las dos salidas con el rótulo de cada cruce.

.lf_tarjeta <- function(fila, p, fragil) list(cruce = "area", fila = fila, total = mean(p), cifra_total = paste0(round(mean(p)), "%"),
  fragil = fragil, brecha = abs(diff(p)), grupos = data.frame(codigo = c("1", "2"), etiqueta = c("Grupo uno", "Grupo dos"),
  p = p, dir = c("up", "down"), fragil = fragil, stringsAsFactors = FALSE))
.lf_lectura <- function() {
  r <- .sig_regla_fabrica(); r$prueba <- "rao_scott"; r$correccion <- "bh_informe"; r$conglomerado <- "aula"
  list(tarjeta = .lf_tarjeta("Primera opción", c(52, 13), FALSE), tarjeta_95 = .lf_tarjeta("Segunda opción", c(34, 15), TRUE), rotulo_cruce_95 = "Sexo",
       tipo = "multiple", rotulo_cruce = "Área", regla = r, cruces = "Área",
       opcion = .tarjetas_opcion(list(tarjetas_diferencias = list(publico = "estudiantes"))),
       bases = list(list(cruce = "Área", grupos = c("Grupo uno", "Grupo dos"), n = c(224, 176))))
}

test_that("una lectura sin gráfico sale en la lámina y en el Word con sus dos tarjetas y el rótulo de cada cruce", {
  png <- .word_tarjetas_lectura_png(.lf_lectura(), ancho = 6.27)
  expect_true(file.exists(png))
  dims <- dim(png::readPNG(as.character(png)))
  expect_equal(dims[2] / dims[1], 6.27 / attr(png, "alto"), tolerance = 0.02)
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_tarjetas_lectura(doc, "Cómo leer las diferencias entre grupos", .lf_lectura(), "Graficos2", "Office Theme")
  f <- tempfile(fileext = ".pptx"); print(o$doc, target = f)
  x <- xml2::read_xml(unz(f, "ppt/slides/slide1.xml"))
  textos <- xml2::xml_text(xml2::xml_find_all(x, "//p:sp"))
  for (s in c("Diferencia con 99% de confianza", "Diferencia con 95% de confianza", "Mayor que el resto", "Menor que el resto", "ÁREA", "SEXO"))
    expect_true(s %in% textos, info = s)
  expect_false(any(grepl("[Ff]lecha|[Bb]orde", textos)))
  expect_length(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='tarjeta:99' or @name='tarjeta:95']]"), 2L)
})

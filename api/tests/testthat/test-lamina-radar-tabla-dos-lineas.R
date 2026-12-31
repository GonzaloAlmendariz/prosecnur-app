# Radar con tabla (recetario p. 92, en la lámina de un gráfico) cuyos ejes no caben en una línea de la primera columna
# (lámina 69 de acrconta_mazo, «Formulación del perfil de egreso»: «Aprendizaje autónomo e investigación»). La compuerta
# exigía una línea y la lámina caía entera a la ruta anterior, con las guías de depuración. La tabla al costado va pegada
# al margen derecho (lamina_radar_costado.R); un eje de dos líneas sólo alarga las filas.

.rt2_ejes <- c("Aprendizaje autónomo e investigación", "Comunicación eficaz", "Trabajo en equipo", "Razonamiento matemático",
               "Ética y ciudadanía")
.rt2_espec <- function(ejes = .rt2_ejes) {
  v <- list(Docentes = c(96, 98, 98, 100, 96), Estudiantes = c(96, 94, 99, 94, 98), Egresados = c(93, 95, 98, 96, 98))
  d <- do.call(rbind, lapply(names(v), function(g) data.frame(eje = ejes, grupo = g, valor = v[[g]][seq_along(ejes)])))
  attr(suppressWarnings(graficar_radar(d, escala_valor = "proporcion_100", usar_canvas = TRUE, mostrar_tabla_derecha = TRUE,
                                       titulo_tabla = "Tema")), "pulso_espec")
}
.rt2_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))

test_that("un eje que pide dos líneas en la primera columna deja el radar con tabla en el motor nativo", {
  e <- .rt2_espec()
  expect_true(.lam_radar_cabe(e))
  expect_true(.lam_compositor_aplica(structure(ggplot2::ggplot(), pulso_espec = e), list()))
  o <- .lam_laminas_radar(.rt2_doc(), e, "Formulación del perfil de egreso", folio = 69, base = "Base: 51 docentes")
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  x <- .pptx_leer_parte(out, .pptx_slide_paths(out)[[length(o$doc)]])
  expect_identical(.pptx_lamina_estado(x), "nativa")
  xml <- xml2::read_xml(x)
  # La tabla donde la pone `.lam_radar_tabla_lugar`: al margen derecho, con su primera columna.
  t <- .lam_radar_tabla_lugar(e)
  off <- xml2::xml_find_first(xml, "//p:graphicFrame[.//a:tbl]/p:xfrm/a:off")
  expect_equal(as.numeric(xml2::xml_attr(off, "x")) / 914400, t$x, tolerance = 0.01)
  cols <- as.numeric(xml2::xml_attr(xml2::xml_find_all(xml, "//a:tbl/a:tblGrid/a:gridCol"), "w")) / 914400
  expect_equal(cols[1], t$ws[1], tolerance = 0.01)
  altos <- as.numeric(xml2::xml_attr(xml2::xml_find_all(xml, "//a:tbl/a:tr"), "h")) / 914400
  # Cada fila tiene el alto de las dos líneas de su letra con su relleno, y la tabla termina sobre el pie del contenido.
  expect_length(altos, length(.rt2_ejes)); expect_true(all(abs(altos - altos[1]) < 1e-6))
  expect_gte(altos[1], 2 * t$pt * 1.2 / 72 + .std_comp("tabla_radar", "aire_celda") - 0.01)
  y <- as.numeric(xml2::xml_attr(off, "y")) / 914400
  expect_lte(y + sum(altos), .std_geom("contenido_y1") + 0.01)
  celdas <- xml2::xml_text(xml2::xml_find_all(xml, "//a:tbl//a:tc"))
  expect_true(all(.rt2_ejes %in% celdas))
})

test_that("con ejes cortos la tabla va a 15 pt, y un eje largo cabe en hasta dos líneas", {
  e1 <- .rt2_espec(c("Estados financieros", "Auditoría", "Costos y presupuestos", "Finanzas", "Tributación"))
  expect_true(.lam_radar_cabe(e1))
  t1 <- .lam_radar_tabla_lugar(e1)
  expect_equal(t1$pt, 15); expect_equal(t1$fila, max(.std_comp("tabla_radar", "fila"), t1$fila_min))
  e3 <- .rt2_espec(); e3$ejes[1] <- "Aprendizaje autónomo e investigación formativa"
  expect_lte(.lam_radar_tabla_lugar(e3)$lineas, 2L)
  expect_true(.lam_radar_cabe(e3))
})

# El subtítulo quedaba pegado al título de una línea y suelto bajo el de dos (dos informes, 2026-12-28).

.sa_y <- function(titulo, sub) {
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  doc <- .lam_titulo(officer::add_slide(doc, "Graficos2", "Office Theme"), titulo, sub = sub); x <- doc$slide$get_slide(doc$cursor)$get()
  g <- function(n, a) as.numeric(xml2::xml_attr(xml2::xml_find_first(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]/p:spPr/a:xfrm/%s", n, a$e)), a$k)) / 914400
  c(titulo = g("Titulo lamina", list(e = "a:off", k = "y")), sub = g("Subtitulo lamina", list(e = "a:off", k = "y")),
    barra = g("titulo:barra", list(e = "a:off", k = "y")) + g("titulo:barra", list(e = "a:ext", k = "cy")))
}
.sa_largo <- "Los estudiantes valoran que las autoridades informen a tiempo y con claridad las decisiones que afectan a la Unidad"

test_that("el subtítulo queda a la misma distancia de un título de una línea que de uno de dos", {
  sub <- "¿Qué tan de acuerdo está con las siguientes afirmaciones?"; linea <- .std_pt("titulo") * 1.2 / 72
  uno <- .sa_y("Gestión de la Unidad", sub); dos <- .sa_y(.sa_largo, sub)
  expect_identical(.lam_titulo_lineas(.sa_largo), 2L)
  expect_equal(uno[["sub"]] - uno[["titulo"]] - linea, dos[["sub"]] - dos[["titulo"]] - 2 * linea, tolerance = 0.01)
  # La barra del título llega al subtítulo.
  expect_gt(uno[["barra"]], uno[["sub"]] + 0.05 + .std_pt("subtitulo") / 72 * 0.8)
})

test_that("el aire no mete el subtítulo en la zona de datos ni mueve el gráfico", {
  for (s in c("Corto", strrep("¿Qué tan de acuerdo está con las afirmaciones sobre la gestión de la Unidad? ", 2))) {
    expect_lte(.lam_titulo_fondo("Una línea", s), .std_geom("zona_datos_y0") + 0.001)
    expect_identical(.lam_subtitulo_desplazo("Una línea", s), 0)
  }
  expect_identical(.lam_subtitulo_aire("Una línea", NULL), 0)
})

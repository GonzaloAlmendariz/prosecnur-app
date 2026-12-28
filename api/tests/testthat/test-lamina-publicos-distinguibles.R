# Públicos que se confundían (Acreditación, 2026-12-28): el quinto del resumen de puntos repetía color y marcador, y dos azules
# del radar se reconocían solo donde sus líneas iban separadas. Además, la mediana tapaba el punto
# que caía sobre ella.

.pd_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
.pd_nombres <- function(xml) xml2::xml_attr(xml2::xml_find_all(xml, "//p:sp/p:nvSpPr/p:cNvPr"), "name")
.pd_xml <- function(doc) doc$slide$get_slide(doc$cursor)$get()

test_that("con cinco y seis públicos ninguno repite el color de otro", {
  for (k in 4:7) { z <- .contraste_colores_grupos(k); expect_length(z, k); expect_false(anyDuplicated(toupper(z)) > 0L) }
  expect_identical(.contraste_colores_grupos(4L), unname(.std_paleta("grupos")))   # hasta cuatro, los de siempre
  for (k in 5:6) expect_false(.contraste_colores_cercanos(.contraste_colores_grupos(k)))
  expect_false(anyDuplicated(unname(.contraste_colores(paste("Público", 1:6)))) > 0L)
})

test_that("la mediana es fina y va delante: no tapa el punto que cae sobre ella ni se pierde entre varios", {
  pub <- c("Estudiantes", "Docentes")
  d <- data.frame(publico = factor(rep(pub, c(5, 4)), levels = pub), item = paste0("p", 1:9), valor = c(84, 90, 58, 77, 95, 73, 40, 59.6, 80))
  o <- .lam_laminas_panorama(.pd_doc(), attr(graficar_panorama(d), "pulso_espec"), "Panorama", folio = 1)
  n <- .pd_nombres(.pd_xml(if (inherits(o, "rpptx")) o else o$doc)); med <- which(n == "panorama:mediana"); pt <- which(n == "panorama:punto")
  expect_length(med, 2L); expect_true(med[1] > pt[5] && med[1] < pt[6]); expect_gt(med[2], pt[9])
  expect_lte(.PANORAMA_MEDIANA, 0.09 / 4)
})

test_that("la mediana asoma arriba y abajo de los puntos que caen sobre ella, también en filas bajas", {
  for (h in c(0.32, 0.34, 0.5, 1.4)) for (n in c(1L, 5L, 12L, 21L)) {
    dy <- .panorama_desplazamientos(rep(83, n)); f <- .panorama_fila(dy, rep(5, n), 5, h, 0.11)
    expect_gte(f$media - (max(abs(f$dy)) + 0.055), 0.03)
    expect_lte(f$media, h / 2)                                                       # no llega a la fila vecina
  }
  dy <- .panorama_desplazamientos(1:12)
  expect_equal(.panorama_fila(dy, seq(1, 4, length.out = 12), 9, 0.34, 0.11)$dy, dy * 0.62 * 0.34)   # sin puntos encima, como siempre
})

.pd_radar <- function(colores, valores = NULL, criterios = c("Finanzas", "Costos", "Auditoría", "Tributación", "Visión empresarial", "Ética"), con_tabla = TRUE) {
  g <- names(colores); d <- expand.grid(eje = criterios, grupo = g, stringsAsFactors = FALSE)
  d$valor <- valores %||% (70 + (seq_len(nrow(d)) * 7) %% 25)
  e <- attr(suppressWarnings(graficar_radar(d, escala_valor = "proporcion_100", usar_canvas = TRUE, mostrar_tabla_derecha = TRUE, titulo_tabla = "Competencia")), "pulso_espec")
  e$colores <- as.list(colores); e$con_tabla <- con_tabla; e
}
.pd_azules <- c(Docentes = "#1F4E9E", Estudiantes = "#C55A11", Egresados = "#2456A8")

test_that("el segundo de dos públicos de color parecido va con línea discontinua y puntos sin relleno, y la leyenda lo repite", {
  expect_identical(.lam_radar_discontinuos(.pd_azules), c(FALSE, FALSE, TRUE))
  expect_false(any(.lam_radar_discontinuos(unname(.std_paleta("grupos")))))
  x <- .pd_xml(.lam_laminas_radar(.pd_doc(), .pd_radar(.pd_azules), "Competencias", folio = 1)$doc)
  serie <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='radar:serie']]"); raya <- vapply(serie, function(s) length(xml2::xml_find_all(s, ".//a:prstDash")), 0L)
  expect_identical(raya, c(0L, 0L, 1L))
  # Los colores no cambian: el tercero sigue en su azul, en la línea y en el contorno de sus puntos.
  expect_identical(xml2::xml_attr(xml2::xml_find_first(serie[[3]], ".//a:ln//a:srgbClr"), "val"), "2456A8")
  hueco <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='radar:punto']][p:spPr/a:ln//a:srgbClr[@val='2456A8']]"); expect_length(hueco, 6L)
  expect_true(.lam_color_hueco(.lam_radar_colores_leyenda(.pd_azules), 3L)); expect_false(.lam_color_hueco(.lam_radar_colores_leyenda(.pd_azules), 1L))
})

test_that("los radares con tabla miden lo mismo con criterios cortos y largos", {
  largos <- c("Finanzas corporativas", "Costos y presupuestos", "Auditoría y aseguramiento", "Tributación nacional", "Visión empresarial", "Ética profesional")
  r <- vapply(list(c("Finanzas", "Costos", "Auditoría", "Tributos", "Visión", "Ética"), largos, c(largos, "Sistemas de información contable")), function(cr) {
    e <- .pd_radar(.pd_azules, criterios = cr); .lam_radar_nat_geom(e, .lam_radar_nat_caja(e, 1.7, 4.97))$r
  }, 0)
  expect_equal(r, rep(.LAM_RADAR_NAT$r_parejo, 3), tolerance = 1e-6)
})

test_that("la cifra de un anillo queda separada de las series", {
  for (s in 1:12) {
    set.seed(s); e <- .pd_radar(.pd_azules, stats::runif(18, 62, 94)); e$lo <- 60; e$hi <- 100; e$anillos <- c(70, 80, 90, 100)
    G <- .lam_radar_nat_geom(e, c(0.5, 1.7, 6, 4.6)); rr <- function(v) pmin(1, pmax(0, (v - e$lo) / (e$hi - e$lo))); d <- .lam_radar_nat_niveles(e, G, rr, 10)
    expect_gte(nrow(d), 2L); h <- 10 * 1.2 / 72 / 2
    for (a in e$grupos) {
      f <- rr(100 * e$valores[, a]) * G$r; x <- G$cx + f * cos(G$ang); y <- G$cy - f * sin(G$ang); k <- c(seq_along(x)[-1], 1L)
      for (t in seq(0, 1, 0.02)) { px <- x + t * (x[k] - x); py <- y + t * (y[k] - y)
        for (i in seq_len(nrow(d))) expect_false(any(px > d$x[i] - 0.04 & px < d$x[i] + d$w[i] + 0.04 & abs(py - d$y[i]) < h + 0.04)) }
    }
  }
})

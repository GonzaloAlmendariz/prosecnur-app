# La comparación de un informe con su versión anterior (lamina_comparar_mazos.R, ADR 0164). Cada hallazgo grave tiene aquí
# el caso que lo provoca: láminas que salían del mazo (DCI, 22-12), barra adelgazada (Acreditación, 22-12), cifra que
# falta, letra más chica y choque nuevo.

.cmp_mazo <- function(titulos, cambio = NULL) {
  doc <- .nor_doc()
  for (i in seq_along(titulos)) doc <- suppressMessages(.lam_laminas_escala(doc, .nor_espec(i + 2L), titulos[i], base = "Base: 172 encuestados", folio = i))$doc
  if (!is.null(cambio)) cambio(doc$slide$get_slide(1L)$get())
  out <- tempfile(fileext = ".pptx"); print(doc, target = out); out
}
.cmp_formas <- function(x, nombre) xml2::xml_find_all(x, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre))
.cmp_t <- c("Las autoridades informan a tiempo", "Los espacios son suficientes", "Los trámites son claros")

test_that("un informe igual a sí mismo no tiene diferencias, y una lámina añadida solo se anota", {
  a <- .cmp_mazo(.cmp_t)
  expect_equal(nrow(.lam_comparar_mazos(a, a)), 0L)
  otro <- .cmp_mazo(c(.cmp_t, "Una lámina más"))
  expect_identical(.lam_comparar_mazos(a, otro, choques = FALSE)$hallazgo, "lamina_nueva")
  h <- .lam_huella_mazo(a)
  expect_identical(h$barras, 3:5); expect_identical(h$titulo, .cmp_t)
  expect_equal(h$grosor_min, c(1.30, 1.30, 1.12), tolerance = 0.005)
})

test_that("una lámina que sale del mazo es grave y se nombra por su título", {
  r <- .lam_comparar_mazos(.cmp_mazo(.cmp_t), .cmp_mazo(.cmp_t[1:2]), choques = FALSE)
  expect_identical(r$hallazgo, "lamina_perdida"); expect_true(r$grave)
  expect_identical(r$titulo, .cmp_t[3])
})

test_that("una barra adelgazada bajo el mínimo, una cifra que falta, una letra más chica y un choque son graves", {
  antes <- .cmp_mazo(.cmp_t)
  con <- function(cambio) .lam_comparar_mazos(antes, .cmp_mazo(.cmp_t, cambio))
  r <- con(function(x) for (n in .cmp_formas(x, "segmento")) xml2::xml_set_attr(xml2::xml_find_first(n, "p:spPr/a:xfrm/a:ext"), "cy", round(0.61 / 2.54 * 914400)))
  expect_identical(r$despues[r$hallazgo == "barra_bajo_minimo"], "0.61 cm")
  r <- con(function(x) xml2::xml_remove(.cmp_formas(x, "box:cifra")[[1]]))
  expect_identical(r$hallazgo, "cifra_perdida")
  r <- con(function(x) for (n in .cmp_formas(x, "cifra")) xml2::xml_set_attr(xml2::xml_find_first(n, "p:txBody//a:rPr"), "sz", "800"))
  expect_identical(r$despues[r$hallazgo == "letra_menor"], "8.0 pt")
  r <- con(function(x) { n <- .cmp_formas(x, "leyenda:texto"); for (k in n) xml2::xml_set_attr(xml2::xml_find_first(k, "p:spPr/a:xfrm/a:off"), "x", xml2::xml_attr(xml2::xml_find_first(n[[1]], "p:spPr/a:xfrm/a:off"), "x")) })
  expect_true("choque_nuevo" %in% r$hallazgo)
  expect_true(all(r$grave))
})

test_that("un cambio de grosor sobre el mínimo se anota sin ser grave", {
  r <- .lam_comparar_mazos(.cmp_mazo(.cmp_t), .cmp_mazo(.cmp_t, function(x) for (n in .cmp_formas(x, "segmento"))
    xml2::xml_set_attr(xml2::xml_find_first(n, "p:spPr/a:xfrm/a:ext"), "cy", round(1.20 / 2.54 * 914400))), choques = FALSE)
  expect_identical(r$hallazgo, "grosor"); expect_false(r$grave)
})

test_that("un texto que falta es grave, y partirlo en otra línea no lo es", {
  antes <- .cmp_mazo(.cmp_t)
  r <- .lam_comparar_mazos(antes, .cmp_mazo(.cmp_t, function(x) xml2::xml_remove(.cmp_formas(x, "premisa")[[1]])), choques = FALSE)
  expect_identical(r$hallazgo, "texto_perdido"); expect_true(r$grave); expect_identical(r$antes, .nor_txt[1])
  partido <- .cmp_mazo(.cmp_t, function(x) { n <- xml2::xml_find_first(.cmp_formas(x, "premisa")[[1]], ".//a:t"); xml2::xml_set_text(n, sub(" ", "  ", xml2::xml_text(n))) })
  expect_equal(nrow(.lam_comparar_mazos(antes, partido, choques = FALSE)), 0L)
})

test_that("la letra se compara por tipo de texto: la base a 10 pt no tapa un enunciado que baja de 14 a 11", {
  r <- .lam_comparar_mazos(.cmp_mazo(.cmp_t), .cmp_mazo(.cmp_t, function(x) for (n in .cmp_formas(x, "premisa"))
    xml2::xml_set_attr(xml2::xml_find_first(n, "p:txBody//a:rPr"), "sz", "1100")), choques = FALSE)
  expect_identical(r$hallazgo, "letra_menor"); expect_identical(r$antes, "premisa a 14.0 pt"); expect_identical(r$despues, "11.0 pt")
})

test_that("una cifra que falta dentro de una tabla es grave", {
  con_tabla <- function(borrar = FALSE) {
    doc <- officer::add_slide(.nor_doc(), layout = "Graficos2", master = "Office Theme")
    d <- data.frame(Pregunta = c("Tutoría", "Biblioteca"), Docentes = c("81%", "64%"), stringsAsFactors = FALSE)
    if (borrar) d$Docentes[2] <- ""
    doc <- officer::ph_with(doc, flextable::flextable(d), location = officer::ph_location(left = 1, top = 2, width = 5, height = 2))
    out <- tempfile(fileext = ".pptx"); print(doc, target = out); out
  }
  r <- .lam_comparar_mazos(con_tabla(), con_tabla(TRUE), choques = FALSE)
  expect_identical(r$hallazgo, "cifra_perdida"); expect_identical(r$antes, "64%")
})

test_that("un texto en una forma sin nombre se compara igual y no detiene la comparación", {
  sin_nombre <- function(quitar = FALSE) .cmp_mazo(.cmp_t, function(x) {
    n <- .cmp_formas(x, "premisa")[[1]]
    if (quitar) xml2::xml_remove(n) else xml2::xml_set_attr(xml2::xml_find_first(n, "p:nvSpPr/p:cNvPr"), "name", "")
  })
  antes <- sin_nombre()
  expect_equal(nrow(.lam_comparar_mazos(antes, antes, choques = FALSE)), 0L)
  expect_identical(.lam_comparar_mazos(antes, sin_nombre(TRUE), choques = FALSE)$hallazgo, "texto_perdido")
})

test_that("un cambio en las viñetas de una lámina de texto se informa, y un espacio duro no", {
  # Se quitó "Conclusión: " de tres viñetas y la comparación terminó en verde: el cuerpo de la lámina se descartaba como si
  # fuera el folio (2026-12-28).
  mazo <- function(vinetas) {
    out <- tempfile(fileext = ".pptx")
    suppressMessages(suppressWarnings(reporte_ppt_plan(data = data.frame(p = c("a", "b")), path_ppt = out, mensajes_progreso = FALSE,
      instrumento = list(survey = data.frame(name = "p", type = "select_one l", list_name = "l", label = "P"),
                         choices = data.frame(list_name = "l", name = c("a", "b"), label = c("Sí", "No")), orders_list = NULL),
      plan = list(p_slide_texto("Conclusiones", bullets = vinetas)))))
    out
  }
  v <- c("Conclusión: la mitad conoce la misión.", "El 38 % la consulta."); a <- mazo(v)
  expect_equal(nrow(.lam_comparar_mazos(a, a, choques = FALSE)), 0L)
  r <- .lam_comparar_mazos(a, mazo(c("La mitad conoce la misión.", v[2])), choques = FALSE)
  expect_identical(r$hallazgo, "texto_perdido"); expect_true(r$grave); expect_match(r$antes, v[1], fixed = TRUE)
  duro <- .cmp_mazo(.cmp_t, function(x) { n <- xml2::xml_find_first(.cmp_formas(x, "premisa")[[1]], ".//a:t"); xml2::xml_set_text(n, sub(" ", "\u00a0", xml2::xml_text(n))) })
  expect_equal(nrow(.lam_comparar_mazos(.cmp_mazo(.cmp_t), duro, choques = FALSE)), 0L)
})

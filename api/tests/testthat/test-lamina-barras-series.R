source("setup-load-all.R")

# Barras de varias series y panorama de seis públicos con piezas nativas (pedido de Gonzalo, 2026-12-20: todos los
# gráficos del PPT nativos). lamina_barras_series.R, lamina_contraste.R.

.bs_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
.bs_espec <- function(S = 6L) {
  cats <- c("Elaboración e interpretación de estados financieros consolidados", "Planeamiento y cumplimiento tributario",
            "Auditoría financiera, operativa y de cumplimiento")
  series <- c("Docentes", "Estudiantes", "Egresados", "Administrativos", "Autoridades", "Empleadores")[seq_len(S)]
  v <- matrix(c(0.87, 0.90, 0.77, 0.87, 0.73, 0.74, 0.87, 0.81, 0.78, 0.91, 0.87, 0.83, 0.83, 0.67, 0.67, 0.85, 0.71, 0.76)[seq_len(3 * S)], 3, S)
  preparar_barras_series(cats, series, v, matrix(paste0(round(100 * v), "%"), 3, S),
                         stats::setNames(.std_paleta("actores")[seq_len(S)], series), escala_completa = TRUE, marcas_eje = TRUE)
}

test_that("la espec de varias series cruza cada cifra por categoría y serie, no por posición", {
  df <- data.frame(cat = c("No", "Sí", "No", "Sí"), .serie = factor(c("Hombre", "Hombre", "Mujer", "Mujer"), levels = c("Mujer", "Hombre")),
                   .valor_plot = c(0.43, 0.57, 0.39, 0.61), lab = c("43%", "57%", "39%", "61%"), stringsAsFactors = FALSE)
  e <- .espec_barras_series_agrupadas(df, "cat", c("Sí", "No"), c(Mujer = "#081F5C", Hombre = "#4F81B0"))
  expect_identical(e$tipo, "barras_series"); expect_identical(e$categorias, c("Sí", "No")); expect_identical(e$series, c("Mujer", "Hombre"))
  expect_identical(unname(e$cifras["Sí", ]), c("61%", "57%")); expect_equal(unname(e$valores["No", "Hombre"]), 0.43)
  expect_null(.espec_barras_series_agrupadas(df, "cat", c("Sí", "No"), c(), orientacion = "vertical"))   # sólo horizontal
})

test_that("seis públicos por tres criterios salen en piezas nativas, sin choques y con la leyenda debajo", {
  e <- .bs_espec()
  expect_true(.lam_barras_series_cabe(e))
  p <- structure(list(), pulso_series_espec = e)
  expect_null(attr(p, "pulso_espec"))   # el nombre del atributo no lo alcanza la coincidencia parcial de `attr()`
  doc <- .lam_barras_series_slide_1(.bs_doc(), p, "En auditoría, los tres públicos están entre 74 % y 78 % de acuerdo",
                                    base = "Base: 52 docentes", sub = "¿Qué tan de acuerdo está?")
  out <- tempfile(fileext = ".pptx"); print(doc, target = out)
  expect_equal(nrow(.lam_contar_no_nativas(out)), 0L)
  expect_equal(nrow(.lam_verificar_geometria(out)), 0L)
  xml <- xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(doc))))
  nm <- xml2::xml_attr(xml2::xml_find_all(xml, "//p:cNvPr"), "name")
  expect_equal(sum(nm == "barras:barra"), 18L); expect_equal(sum(nm == "barras:cifra"), 18L)
  expect_true("prosecnur:grafico:barras_series" %in% nm)
  expect_false("Antetitulo lamina" %in% nm)                                        # la leyenda va debajo (Gonzalo, 2026-12-29)
  ley <- xml2::xml_text(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[starts-with(@name, 'leyenda')]]"))
  expect_true(all(e$series %in% trimws(ley)))
  rot <- xml2::xml_text(xml2::xml_find_all(xml, "//p:sp[p:nvSpPr/p:cNvPr[@name='barras:rotulo']]"))
  expect_true(any(grepl("consolidados", rot)))                                     # el criterio entero, sin recortar
})

test_that("lo que no cabe a lo alto no se compone nativo", {
  e <- .bs_espec()
  con <- function(K) preparar_barras_series(paste("Criterio", 1:K), e$series, matrix(0.5, K, 6), matrix("50%", K, 6), e$colores)
  expect_true(.lam_barras_series_cabe(con(14L)))    # un panel por serie (lamina_barras_series_paneles.R)
  expect_false(.lam_barras_series_cabe(con(40L)))
})

test_that("el radar de públicos con menos de cinco criterios deja la espec de barras nativas", {
  datos <- data.frame(eje = factor(rep(c("Estados financieros", "Tributación", "Auditoría"), 2), levels = c("Estados financieros", "Tributación", "Auditoría")),
                      grupo = factor(rep(c("docentes", "estudiantes"), each = 3)), valor = c(87, 90, 77, 87, 73, 74), n = 50)
  g <- suppressWarnings(.radar_mb_barras(datos))
  e <- attr(g, "pulso_series_espec")
  expect_identical(e$tipo, "barras_series"); expect_identical(e$series, c("Docentes", "Estudiantes"))
  expect_identical(e$categorias, c("Estados financieros", "Tributación", "Auditoría"))
  expect_identical(unname(e$cifras["Tributación", "Estudiantes"]), "73%")
})

test_that("el panorama de seis públicos es nativo; con nueve, no", {
  e <- list(tipo = "panorama", publicos = c("Estudiantes", "Docentes", "Egresados", "Administrativos", "Autoridades", "Empleadores"))
  expect_true(.lam_panorama_cabe(e))
  e$publicos <- paste("Público", 1:9); expect_false(.lam_panorama_cabe(e))
})

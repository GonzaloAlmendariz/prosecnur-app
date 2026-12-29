source("setup-load-all.R")

# Preguntas de nueve opciones o más con textos largos: la columna de rótulos ocupaba más de la mitad de la lámina y las
# barras quedaban angostas (Gonzalo, 2026-12-23). lamina_barras_ancho.R, lamina_barras_series_paneles.R.

.mo_util <- function() .std_geom("ancho") - .std_geom("margen_izq") - .std_geom("margen_der")

test_that("nueve opciones con texto largo van en una lámina, a 12 pt, con la columna en menos de la mitad del ancho", {
  skip_if_not_installed("officer")
  # Con un título de tres líneas y la pregunta de subtítulo, la columna llegaba al 60 % del ancho.
  m <- .ld_lamina(p_barras_agrupadas("est$tema"), subtitulo = "¿Qué tema le interesa más?",
                  titulo = "La vida universitaria y los eventos académicos son los temas sobre los que más estudiantes quieren recibir información de la Universidad durante el año")
  expect_length(m, 1L)                                                            # decisión del 22-12: no se parten
  rot <- .ld_formas(m, "rotulo"); bar <- .ld_formas(m, "barra")
  expect_setequal(.ld_texto(rot$texto), .ld_temas)
  expect_gte(min(rot$pt), 12)
  expect_lt(max(rot$w) / .mo_util(), 0.5)
  expect_equal(diff(range(bar$h)), 0, tolerance = 1e-3)
})

test_that("un rótulo partido no toca al de la fila vecina", {
  U <- .std_geom("contenido_y1") - .std_geom("zona_datos_y0")
  fila <- U / 9
  r <- .lam_barras_ancho_rotulos(.ld_temas, .mo_util(), 14, fila)
  expect_true(all(.lam_barras_alto_rotulo(.ld_temas, r$wlab, r$size) <= r$fila + 0.006))
})

test_that("las filas toman el aire del bloque antes de que la columna pase de su tope", {
  largos <- paste("Una opción con un texto bastante más largo que las demás para obligar a partirla en dos líneas, número", 1:9)
  sin <- .lam_barras_ancho_rotulos(largos, .mo_util(), 14, 0.36); con <- .lam_barras_ancho_rotulos(largos, .mo_util(), 14, 0.36, fila_max = 0.5)
  expect_lt(con$wlab, sin$wlab); expect_gt(con$fila, 0.36); expect_gte(con$size, 12)
})

test_that("con diez o doce opciones, un texto largo entre dos cortos se parte sin ensanchar la columna ni bajar de 12.5 pt", {
  # Se le pedía una fila de dos líneas para él solo: la columna pasaba al 46 % del ancho y la letra a 12 pt.
  diez <- c("Vida universitaria (actividades en el campus)", "Eventos (coloquios, seminarios, congresos)", "Temas de actualidad",
            "Gestión institucional (actividades entre instituciones, convenios, autoridades)", "Bienestar", "Investigación y formación",
            "Decisiones de la gestión central y su efecto en las facultades y centros", "Logros", "Identidad", "Otros")
  doce <- c("Becas, créditos educativos y apoyo económico para estudiantes", paste("Opción", 2:12))
  for (caso in list(list(r = diez, fila = 0.385), list(r = doce, fila = 0.385))) {
    r <- .lam_barras_ancho_rotulos(caso$r, .mo_util(), 14, caso$fila)
    expect_gte(r$size, 12.5); expect_lte(r$wlab, .lam_inicio_pasos()[1] - 0.12 - .std_geom("margen_izq") + 1e-6)
    lin <- .lam_lineas_tinta(caso$r, r$wlab, r$size); tinta <- lin * r$size * 1.2 / 72; expect_equal(max(lin), 2)
    expect_true(all((tinta[-1] + tinta[-length(tinta)]) / 2 + 0.03 <= r$fila + 0.006))   # con aire entre él y sus vecinos
  }
})

test_that("con ocho opciones o menos el texto se parte en dos líneas: ni la letra ni las barras ceden", {
  # Pasar todo a una línea ensanchaba la columna y acortaba las barras entre 15 y 25 % en los informes reales.
  ocho <- c("Eventos académicos abiertos a toda la comunidad", "Gestión institucional (convenios, autoridades, etc.)", paste("Opción", 3:8))
  r <- .lam_barras_ancho_rotulos(ocho, .mo_util(), 14, 0.578)
  expect_equal(r$size, 14); expect_equal(r$wlab, .lam_inicio_pasos()[1] - 0.12 - .std_geom("margen_izq")); expect_lte(max(.lam_lineas_tinta(ocho, r$wlab, 14)), 2)
})

test_that("un texto partido no deja una palabra sola en su última línea", {
  t <- "Actualización del plan de estudios según las necesidades del mercado"
  expect_equal(.lam_lineas_tinta(t, 5.2, 12)[[1]], 2)
  w <- .lam_barras_ancho_parejo(t, 5.2, 12)
  expect_lt(w, 4.2); expect_equal(.lam_lineas_tinta(t, w, 12)[[1]], 2)     # a 5.2 in "mercado" quedaba solo
  expect_equal(.lam_barras_ancho_parejo("Bienestar", 5.2, 12), 5.2)
})

.mo_series <- function(K, S) {
  v <- matrix(rep(c(.79, .67, .83, .62, .77), length.out = K * S), K, S); s <- c("Docentes", "Estudiantes", "Posgrado", "Administrativos", "Egresados")[seq_len(S)]
  c(preparar_barras_series(rep(.ld_afirmaciones, length.out = K), s, v, matrix(paste0(round(100 * v), "%"), K, S), stats::setNames(.std_paleta("actores")[seq_len(S)], s), escala_completa = TRUE),
    list(publicos = TRUE))
}
.mo_forma <- function(e) .lam_barras_series_forma(e, .lam_barras_series_caja(TRUE), .lam_barras_series_caja(FALSE))

test_that("las barras de varios grupos pasan a un panel por grupo cuando la cifra de 12 pt tocaría a la vecina", {
  expect_identical(.mo_forma(.mo_series(3, 3)), "grupos")
  expect_identical(.mo_forma(.mo_series(8, 5)), "paneles")
  expect_identical(.mo_forma(.mo_series(12, 2)), "paneles")
  g <- .lam_barras_series_geom(.mo_series(3, 3), .lam_barras_series_caja(TRUE))
  expect_gte(g$b, .std_comp("barras_paneles", "barra_min"))
})

test_that("los paneles comparten la escala, encabezan con la franja de su color y escriben cada criterio una vez", {
  skip_if_not_installed("officer")
  e <- .mo_series(8, 5); p <- structure(list(), pulso_series_espec = e)
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  doc <- .lam_barras_series_slide_1(doc, p, "Ocho criterios y cinco públicos")
  out <- tempfile(fileext = ".pptx"); print(doc, target = out)
  expect_equal(nrow(.lam_verificar_geometria(out)), 0L)
  f <- .lam_geom_formas(xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(doc)))))
  de <- function(n) f[f$nombre == n, , drop = FALSE]
  expect_identical(de("barras:serie")$texto, e$series)
  expect_equal(nrow(de("barras:rotulo")), 8L); expect_equal(nrow(de("barras:barra")), 40L)
  w <- de("barras:barra")$w; v <- as.numeric(sub("%", "", de("barras:cifra")$texto))
  expect_equal(w / v, rep(w[1] / v[1], 40), tolerance = 0.01)
  # Las cifras de una columna no se tocan: la fila es más alta que su letra.
  expect_gt(min(diff(sort(unique(round(de("barras:barra")$y, 3))))), .std_comp("barras_paneles", "cifra_pt") * 1.2 / 72)
})

# Ola 3, O3 y O5: la divergente que sale como imagen en una lámina de dos gráficos en vertical, junto a una apilada nativa.
#   O3: sin fondo blanco propio, con la paleta de la escala del estándar (la de la apilada), leyenda y rótulos al cuerpo del
#       estándar, la cifra de «SIN INF» que no cabe en su columna encima con guía (antes, blanca y cortada) y ninguna forma
#       con geometría inválida (la leyenda centrada en el panel dejaba su última clave fuera del lienzo).
#   O5: la cifra de fuera deja al menos 0.03 in de aire con la barra de la fila de arriba.
# Fixture sintético (helper-ola2-laminas.R, `.ola2_e1b`).
#
# 2026-12-20 (todos los gráficos en piezas nativas): la divergente ya no va como imagen. Por defecto la lámina sale partida
# en dos láminas nativas (lamina_partir_composicion.R); con "Una sola lámina" (`meta$una_lamina`) la divergente va achicada
# en piezas nativas (lamina_miniatura_nativa.R). Las pruebas de lámina miden ahora eso; las de unidad del graficador
# (grosor con aire, leyenda en filas, canal de rótulos, cifras de fuera) siguen para la ruta anterior.

.o3_lamina <- function(meta = list(una_lamina = TRUE)) {
  fx <- .ola2_e1b()
  .ola2_pptx(fx, list(p_slide_2_graficos_vertical(
    titulo = "Divergente y apilada",
    superior = p_barras_divergentes(vars = c("doc$q1", "doc$q2"), n_negativas = 2, incluir_neutro = FALSE),
    inferior = p_barras_apiladas(var = "doc$q1"), meta = meta)))
}

test_that("la divergente con una apilada en vertical sale en piezas nativas: partida o achicada, con la paleta de la escala", {
  skip_if_not_installed("officer")
  partida <- .o3_lamina(meta = list())
  expect_identical(length(officer::read_pptx(partida)), 2L)
  expect_identical(nrow(.lam_contar_no_nativas(partida)), 0L)
  pth <- .o3_lamina()
  expect_identical(length(officer::read_pptx(pth)), 1L)
  expect_identical(nrow(.lam_contar_no_nativas(pth)), 0L)
  s <- .leer_parte_zip(pth, "ppt/slides/slide1.xml")
  expect_true(grepl('name="prosecnur:grafico:miniatura"', s, fixed = TRUE))
  expect_false(grepl("2147483647", s, fixed = TRUE))                     # ninguna forma fuera del lienzo
  expect_false(grepl('cx="-', s, fixed = TRUE))
  lk <- toupper(sub("^#", "", unname(.std_paleta("likert"))))
  for (col in lk) expect_true(grepl(sprintf('val="%s"', col), s, fixed = TRUE), info = col)
  expect_false(grepl('val="FFFFFF"', s, fixed = TRUE))                   # sin rectángulo blanco de fondo
  cj <- .ola2_cajas(pth, 1)
  ley <- cj[cj$texto == "SIN INF", , drop = FALSE]
  expect_gte(nrow(ley), 2L)                                              # la clave de las dos leyendas
  expect_true(all(ley$x1 <= .std_geom("ancho") + 1e-6))
})

test_that("la divergente achicada no monta sus cifras y conserva una sola escala para todos sus textos", {
  skip_if_not_installed("officer")
  pth <- .o3_lamina()
  cj <- .ola2_cajas(pth, 1)
  apilada_y <- min(cj$y0[cj$texto == "Pregunta uno" & cj$pt >= .std_pt("pregunta") - 0.05])   # el enunciado del panel de abajo
  div <- cj[cj$y1 < apilada_y - 0.1, , drop = FALSE]
  cif <- div[.ola2_es_cifra(div$texto), , drop = FALSE]
  expect_gte(nrow(cif), 8L)
  # Tinta de cada cifra (centro de su caja y ancho del texto): ninguna pisa a otra.
  centro <- (cif$x0 + cif$x1) / 2; media <- .lam_ancho_tinta(cif$texto, cif$pt, bold = TRUE) / 2
  for (i in seq_len(nrow(cif) - 1L)) for (j in (i + 1L):nrow(cif)) {
    if (min(cif$y1[i], cif$y1[j]) - max(cif$y0[i], cif$y0[j]) <= 0.01) next
    expect_gte(abs(centro[i] - centro[j]) - media[i] - media[j], 0, label = paste(cif$texto[i], cif$texto[j]))
  }
  # Una sola escala: cada texto de la divergente mide lo mismo que en su lámina propia (la partida) por un mismo factor,
  # que no baja del 80 %.
  ref <- .ola2_cajas(.o3_lamina(meta = list()), 1)
  textos <- c("Pregunta uno", "Pregunta dos", "Totalmente en desacuerdo", "De acuerdo", "SIN INF")
  f <- vapply(textos, function(t) min(div$pt[div$texto == t]) / min(ref$pt[ref$texto == t]), 0)
  expect_gte(min(f), 0.8)
  expect_lte(diff(range(f)), 0.03)
})

test_that("sin alto el grosor no cambia; con un lienzo bajo y cifras de fuera bajo otra fila, baja lo justo", {
  df <- data.frame(.item = factor(c("A", "A", "B", "B"), levels = c("B", "A")), .cat = c("n1", "p1", "n1", "p1"),
                   .signo = c(-3, 90, -2, 80), .valor = c(3, 90, 2, 80), .lado = c("neg", "pos", "neg", "pos"),
                   .orden_apilado = c(1, 1, 1, 1))
  expect_identical(.divergentes_grosor_con_aire(df, NULL, 0.68, 0, 14, 12, 100, TRUE, 10, NULL, 1L), 0.68)
  g <- .divergentes_grosor_con_aire(df, NULL, 0.68, 0, 14, 12, 100, TRUE, 10, 2.5, 1L)
  expect_lt(g, 0.68)
  in_fila <- (2.5 - (0.3 + 0.3 + 0.25 + 0.25)) / (2 + 1.2)
  expect_gte((1 - g - 0.06) * in_fila - 14 * 0.75 / 72, 0.03 - 1e-9)
  expect_identical(.divergentes_grosor_con_aire(df, NULL, 0.68, 0, 14, 12, 100, TRUE, 10, 8, 1L), 0.68)   # lienzo alto: cabe
})

test_that("la leyenda se parte en filas sólo si no cabe en el ancho", {
  rot <- c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "SIN INF")
  expect_identical(.divergentes_leyenda_filas(rot, 12, 10.05), 1L)
  expect_gt(.divergentes_leyenda_filas(rot, 12, 5), 1L)
  expect_identical(.divergentes_leyenda_filas(rot, 12, NULL), 1L)
})

# G-a..G-d (captura de Gonzalo, lámina «G. 2 vertical divergente con saldo», 2026-11-08: «un gráfico con fondo blanco y otros
# sin fondo […]; tamaños de texto inconsistentes, y un espacio exagerado para etiquetas cuando sus labels son cortos»). G-a y
# G-b medían la imagen de la divergente; en piezas nativas los dos gráficos usan las piezas del estándar.

test_that("G-c: el canal de rótulos de la apilada mide el rótulo más largo más su aire", {
  expect_equal(.apiladas_canal_dinamico(0.37, 0.47, c("Asociado", "Jefe de Práctica"), 12, 10)$w_etq,
               max(.APILADAS_CANAL_MIN_IN, .lam_ancho_tinta("Jefe de Práctica", 12, TRUE) + .APILADAS_CANAL_AIRE_IN) / 10, tolerance = 1e-9)
  expect_identical(.apiladas_canal_dinamico(0.1, 0.6, c("Un rótulo bastante largo que no cabe en una pulgada"), 12, 10)$w_etq, 0.1)   # lo declarado es el tope
})

test_that("G-d: las cifras de fuera no cruzan la línea del cero; el lado izquierdo mide el desacuerdo, no el acuerdo", {
  lab <- data.frame(.item = factor(c("A", "A"), levels = "A"), .cat = c("n1", "n2"), .signo = c(-3, -8), .valor = c(3, 8),
                    .lado = c("neg", "neg"), .orden_apilado = c(2, 1), .lab = c("3%", "8%"))
  df <- rbind(lab[, 1:6], data.frame(.item = factor("A", levels = "A"), .cat = "p1", .signo = 80, .valor = 80, .lado = "pos", .orden_apilado = 1))
  pos <- .divergentes_cifras_posiciones(lab, df, 14, 0.03, 0.68)
  w_u <- (.ancho_texto_in(pos$.lab, 14) + 0.06) / 0.03
  expect_true(all(!pos$.dentro))
  expect_true(all(pos$.x + w_u / 2 <= 0 + 1e-9))                           # enteras a la izquierda del cero
  expect_equal(.divergentes_tope_izquierdo(df, 100), max(11 * 1.15, 12))
})

# Gonzalo, 2026-12-22 (DCI, frecuencia por medio): con una barra por premisa y aire de sobra entre premisas, las cifras
# chicas que salen encima de su tramo (6 %, 2 %, 5 %) perdieron su guía. Sólo van sin guía cuando no hay aire sobre la
# barra (muchos públicos o filas apretadas): el aire se mide hasta la barra de arriba, no dentro de la fila.

.gub_formas <- function(doc) {
  x <- doc$slide$get_slide(doc$cursor)$get()
  sp <- xml2::xml_find_all(x, "//p:sp")
  nm <- xml2::xml_attr(xml2::xml_find_first(sp, "p:nvSpPr/p:cNvPr"), "name")
  g <- function(a) as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, paste0("p:spPr/a:xfrm/", if (a %in% c("x", "y")) "a:off" else "a:ext")),
                                             switch(a, x = "x", y = "y", w = "cx", h = "cy"))) / 914400
  data.frame(nombre = nm, x = g("x"), y = g("y"), w = g("w"), h = g("h"), stringsAsFactors = FALSE)
}

.gub_lamina <- function(por_premisa = TRUE) {
  niv <- c(t1 = "Diariamente", t2 = "Varias veces por semana", t3 = "Una vez por semana", t4 = "Quincenalmente",
           t5 = "Mensualmente", t6 = "Ocasionalmente")
  d <- data.frame(item = sprintf("m%d", 1:4), N = 300,
                  t1 = c(0.26, 0.55, 0.17, 0.13), t2 = c(0.42, 0.29, 0.39, 0.30), t3 = c(0.19, 0.08, 0.22, 0.31),
                  t4 = c(0.06, 0.03, 0.10, 0.11), t5 = c(0.02, 0.01, 0.04, 0.05), t6 = c(0.05, 0.04, 0.08, 0.10),
                  rotulo = c("Instagram", "Correos institucionales", "Instagram Mi Campus", "Boletín"))
  e <- preparar_escala(d, "item", "N", paste0("t", 1:6), niv, var_etiqueta_categoria = "rotulo",
                       colores_grupos = as.list(setNames(.std_paleta("likert")[c(1:5, 5)], niv)))
  if (por_premisa) { e$filas$grupo_id <- e$filas$item; e$filas$grupo_titulo <- e$filas$rotulo }
  suppressMessages(.lam_laminas_escala(officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")),
                                       e, "Frecuencia por medio", folio = 1))
}

test_that("con una barra por premisa y aire entre premisas, cada cifra chica fuera del tramo lleva su guía", {
  f <- .gub_formas(.gub_lamina()$doc)
  cf <- f[f$nombre == "cifra_fuera", ]
  expect_gt(nrow(cf), 0)
  guias <- f[f$nombre == "guia", ]
  # Cada cifra fuera tiene una guía que baja hacia su barra, también la de la primera barra.
  con_guia <- vapply(seq_len(nrow(cf)), function(i) any(guias$y >= cf$y[i] & guias$y <= cf$y[i] + cf$h[i] + 0.15), TRUE)
  expect_true(all(con_guia))
})

test_that("la cifra chica conserva su guía con 0.26 in de aire y baja lo justo para no quedar más cerca de la barra de arriba", {
  # Medición con cuatro informes (2026-12-23): siete láminas con 0.26 a 0.278 in entre barras perdían la guía y la cifra
  # quedaba suelta. Gonzalo, 2026-12-22: la guía se quita solo en casos extremos.
  seg <- data.frame(ancho = c(0.02, 0.98), cifra = c("2%", "98%"), color = c("#C0504D", "#1F497D"), dibujar = TRUE, blanca = FALSE)
  for (aire in c(0.26, 0.27, 0.278, 0.36)) {
    lz <- .lam_lienzo(); .lam_barra_apilada(lz, 5, 3, 6, seg, 0.44, aire = aire)
    doc <- officer::add_slide(officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")), "Graficos2", "Office Theme")
    f <- .lam_geom_formas(.lam_agrupar(doc, lz, nombre = "prueba")$slide$get_slide(1)$get())
    cf <- f[f$nombre == "cifra_fuera" & f$tipo == "texto", ]
    expect_equal(sum(f$nombre == "guia"), 1L, info = aire)
    base <- cf$y + 0.05 + 0.905 * cf$pt / 72
    expect_gte(base - 0.716 * cf$pt / 72 - (3 - aire), 3 - base - 1e-3)   # de la barra de arriba a la tinta, y de la tinta a la suya
    expect_lte(f$y[f$nombre == "guia"], 3); expect_gt(f$y[f$nombre == "guia"], base)      # la guía no toca el número
  }
  lz <- .lam_lienzo(); .lam_barra_apilada(lz, 5, 3, 6, seg, 0.44, aire = 0.22)   # sin lugar para la guía, la cifra va pegada a su barra
  doc <- officer::add_slide(officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp")), "Graficos2", "Office Theme")
  expect_false("guia" %in% .lam_geom_formas(.lam_agrupar(doc, lz, nombre = "prueba")$slide$get_slide(1)$get())$nombre)
})

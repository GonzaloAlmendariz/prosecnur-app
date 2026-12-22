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

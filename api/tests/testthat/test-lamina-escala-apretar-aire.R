# Acreditación p27 (Gonzalo, 2026-12-22: "¿por qué las barras salen tan delgadas?"): una afirmación con seis públicos que
# no cabía sobre su leyenda adelgazaba la barra hasta el piso declarado (0.35 cm en el .pulso) aunque sobrara aire entre
# filas. Ahora cede primero ese aire y la barra no baja del piso del estándar mientras haya aire que ceder.

test_that("el aire sobrante se cede antes que la barra", {
  withr::local_options(prosecnur.grosor_piso_cm = 0.35)
  medir <- function(e) 6 * e$fila + 5 * e$gap
  st <- .lam_escala_apretar_al_tope(list(g = 0.44, fila = 1.0, gap = 0.1, extra_gap = 0), medir, 4.9)
  expect_lte(medir(st), 4.9 + 1e-9)
  expect_equal(st$g, 0.44)                                    # bastó con el aire
  st2 <- .lam_escala_apretar_al_tope(list(g = 0.6, fila = 1.0, gap = 0.1, extra_gap = 0), medir, 3.6)
  expect_lte(medir(st2), 3.6 + 1e-9)
  expect_gte(st2$g, .lam_escala_piso_estandar_in() - 1e-6)    # adelgaza hasta el piso del estándar, no hasta el declarado
})

test_that("seis públicos con piso declarado de 0.35 cm conservan la barra gruesa", {
  withr::local_options(prosecnur.grosor_piso_cm = 0.35)
  niv <- c(t1 = "Totalmente en desacuerdo", t2 = "En desacuerdo", t3 = "De acuerdo", t4 = "Totalmente de acuerdo", t5 = "SIN INF")
  act <- c("Estudiantes de pregrado 2026", "Docentes ordinarios y contratados", "Egresados de los últimos cinco años",
           "Empleadores y grupos de interés", "Personal administrativo de la facultad", "Autoridades")
  d <- data.frame(item = sprintf("a%d", 1:6), actor = act, N = c(400, 80, 120, 30, 60, 12), grupo = "P1",
                  t1 = c(.01, .04, .03, .04, .02, .04), t2 = c(.11, .04, .07, .03, .04, .07), t3 = c(.47, .43, .45, .44, .54, .48),
                  t4 = c(.37, .45, .40, .47, .38, .37), t5 = c(.04, .04, .05, .02, .02, .04))
  e <- preparar_escala(d, "item", "N", paste0("t", 1:5), niv, var_etiqueta_categoria = "actor", var_grupo_id = "grupo",
                       colores_grupos = as.list(setNames(.std_paleta("likert"), niv)), barra_extra_preset = "top2box", top2box_labels = niv[3:4])
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_escala(doc, e, "Los docentes del programa demuestran dominio de los temas que enseñan y los relacionan con la práctica profesional del contador",
                           ante = "Escalas", base = "Base: 702", folio = 27)
  x <- o$doc$slide$get_slide(o$doc$cursor)$get()
  sp <- xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='segmento']]")
  h <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sp, "p:spPr/a:xfrm/a:ext"), "cy")) / 914400
  expect_identical(o$partes, 1L)
  expect_gte(min(h), 0.43)   # antes 0.344 in (0.87 cm) con este piso
})

test_that("en la lámina de varios bloques la cifra chica no adelgaza la barra bajo el piso del estándar", {
  withr::local_options(prosecnur.grosor_piso_cm = 0.35)
  items <- list(list(premisas = list(list(filas = vector("list", 6L)))))
  dec <- with_mocked_bindings(.lam_multilista_grosor(items, 6L, disp = 1, fijo = 0.5),
                              .lam_multilista_peq = function(it) TRUE, .lam_escala_alto = function(premisas, nb) 6 * 0.7)
  g0 <- .std_grosor(6L, "escala_apilada")
  expect_gte(dec$decidir(1)$grosor, min(g0, .lam_escala_piso_estandar_in()) - 1e-6)   # antes: g0 - 0.12
})

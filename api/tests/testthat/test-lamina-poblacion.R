# Cuadrícula de población (p_slide_4_graficos_poblacion; láminas 193 y 210 del recetario, ADR 0093, N7): va por la
# disposición `paneles_4` de las mixtas, como la de cuatro gráficos.

# N20 (2026-10-22): sólo Sí/No es dicotomía; «sexo» y «grado» son aquí preguntas Sí/No (p. ej. «¿Es mujer?», «¿Tiene posgrado?») para que
# la cuadrícula dibuje sus dos dicotomías. `p_dicotomica()` dentro de una mixta de cuatro gráficos no llega al motor (ver informe).
.pb_fixture <- function() {
  cargo <- c("Decano(a) o director(a)", "Coordinador(a)", "Jefe(a) de departamento", "Secretario(a) académico(a)")
  anios <- c("Menos de 2 años", "De 2 a 4 años", "Más de 4 años")
  df <- data.frame(cargo = rep(cargo, c(20, 50, 30, 20)), anios = rep(anios, c(40, 60, 20)), sexo = rep(c("Sí", "No"), c(70, 50)),
                   grado = rep(c("Sí", "No"), c(50, 70)), edad = rep(18:29, 10), stringsAsFactors = FALSE)
  ch <- rbind(data.frame(list_name = "lc", name = cargo, label = cargo), data.frame(list_name = "la", name = anios, label = anios),
              data.frame(list_name = "ls", name = c("Sí", "No"), label = c("Sí", "No")),
              data.frame(list_name = "lg", name = c("Sí", "No"), label = c("Sí", "No")))
  inst <- list(survey = data.frame(name = c("cargo", "anios", "sexo", "grado", "edad"), type = c(paste("select_one", c("lc", "la", "ls", "lg")), "integer"),
                                   list_name = c("lc", "la", "ls", "lg", NA), label = c("Cargo", "Años en el cargo", "Sexo", "Máximo grado alcanzado", "Edad"),
                                   stringsAsFactors = FALSE), choices = ch, orders_list = NULL)
  list(df = df, inst = inst)
}
.pb_lams <- function(plan) {
  f <- .pb_fixture(); out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = f$df, instrumento = f$inst, plan = plan, path_ppt = out, mensajes_progreso = FALSE)))
  lapply(seq_len(length(officer::read_pptx(out))), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}

# Revisión del PPT v7.23 de CCSS, ítem 11: las dos Sí/No de abajo van como barras apiladas clásicas, no como franjas partidas.
test_that("la cuadrícula de población sale nativa, con la pregunta de cada panel y dos Sí/No apiladas abajo (193)", {
  lam <- .pb_lams(list(a = p_slide_4_graficos_poblacion(p_barras_categoricas("cargo"), p_barras_categoricas("anios"),
                                                       p_barras_categoricas("sexo"), p_barras_categoricas("grado"), titulo = "Perfil de las autoridades")))
  x <- lam[[1]]; nm <- xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name")
  expect_true(any(grepl("^prosecnur:grafico", nm)))
  txt <- xml2::xml_text(xml2::xml_find_all(x, "//a:t"))
  expect_true(all(c("Cargo", "Años en el cargo", "Sexo", "Máximo grado alcanzado") %in% txt))
  expect_equal(sum(nm == "dicotomia:cifra"), 0L)
  expect_equal(sum(nm == "barra:segmento"), 4L)                                             # dos apiladas, dos segmentos cada una
})

# P4 (checklist-poblacion-y-filtro, 2026-10-14): antes volvía entera a la ruta anterior; luego el panel sin pieza nativa
# llevaba su gráfico (ggplot por rvg) dentro de su panel. Desde 2026-12-20 todo va en piezas nativas: por defecto la lámina
# sale partida (lamina_partir_composicion.R) y con "Una sola lámina" ese panel va achicado en piezas nativas
# (lamina_miniatura_nativa.R).
test_that("una cuadrícula con un panel que no tiene pieza nativa sale nativa: partida o con ese panel achicado", {
  partida <- .pb_lams(list(a = p_slide_4_graficos_poblacion(p_barras_categoricas("cargo"), p_barras_categoricas("anios"),
                                                           p_barras_categoricas("sexo"), p_histograma("edad"), titulo = "Con histograma")))
  expect_gte(length(partida), 2L)
  for (x in partida) expect_false(any(grepl("^(mixta:respaldo|tx|pg|rc|pt|ln|pl|cl)[0-9]*$",
                                           xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr"), "name"))))
  lam <- .pb_lams(list(a = p_slide_4_graficos_poblacion(p_barras_categoricas("cargo"), p_barras_categoricas("anios"),
                                                       p_barras_categoricas("sexo"), p_histograma("edad"), titulo = "Con histograma",
                                                       meta = list(una_lamina = TRUE))))
  expect_length(lam, 1L)
  nm <- xml2::xml_attr(xml2::xml_find_all(lam[[1]], "//p:cNvPr"), "name")
  expect_true(any(grepl("^prosecnur:grafico", nm)))
  expect_true("prosecnur:grafico:miniatura" %in% nm)
  expect_false("mixta:respaldo" %in% nm)
})

test_that("un rótulo que cabe en una línea con la tinta medida no manda el panel a la ruta anterior", {
  e <- preparar_categorica(c("Coordinador(a)", "Jefe(a) de departamento", "Decano(a) o director(a)", "Secretario(a) académico(a)"),
                           c(.42, .25, .17, .16), c("42%", "25%", "17%", "16%"))
  P <- .lam_mixta_geo("paneles_4")$paneles[[1]]
  expect_true(.lam_mixta_cabe(e, P, "Cargo", "120 respuestas"))
})

test_that("la lámina de población sólo lleva la base que declaró el analista: cada panel ya nombra su público", {
  els <- function() list(p_barras_categoricas("cargo"), p_barras_categoricas("anios"), p_barras_categoricas("sexo"), p_barras_categoricas("grado"))
  e <- els()
  lam <- .pb_lams(list(a = p_slide_4_graficos_poblacion(e[[1]], e[[2]], e[[3]], e[[4]], titulo = "Sin base"),
                       b = p_slide_4_graficos_poblacion(e[[1]], e[[2]], e[[3]], e[[4]], titulo = "Con base", base = "Base: 120 autoridades"),
                       c = p_slide_4_graficos_poblacion(e[[1]], e[[2]], e[[3]], e[[4]], titulo = "Oculta", base = "Base: 120 autoridades",
                                                        meta = list(suppress_base_placeholder = TRUE))))
  base_de <- function(x) paste(xml2::xml_text(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[@name='Base lamina']]")), collapse = "")
  # G9 (2026-10-13): los cuatro paneles son del mismo público con el mismo n, así que su «120 respuestas» pasa a la
  # esquina de la lámina en vez de repetirse en cada panel.
  # CCSS-15 (2026-10-24, cambio deliberado): sin sufijo declarado, «Base: N» como las demás rutas (graficos_base_pie_forma.R).
  expect_identical(base_de(lam[[1]]), "Base: 120")
  expect_identical(base_de(lam[[2]]), "Base: 120 autoridades")
  # Con la base oculta a propósito, la lámina no la escribe y cada panel conserva la suya.
  expect_identical(base_de(lam[[3]]), "")
  expect_gt(length(xml2::xml_find_all(lam[[3]], "//p:sp[p:nvSpPr/p:cNvPr[@name='panel:base']]")), 0L)
})

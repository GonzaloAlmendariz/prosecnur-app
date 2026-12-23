# La escala junto a otro gráfico en la misma lámina (lamina_panel_escala.R): va en una sola lámina cuando los dos caben,
# con las columnas de la lámina de escala; si no caben, la lámina se parte. Gonzalo, 2026-12-23.

.pe_cola <- " que afectan a los estudiantes de la Unidad."
.pe_escala <- function(n, ...) .nor_espec(n, largo = TRUE, cola = .pe_cola, ...)
.pe_cat <- function(n = 6L) {
  p <- rev(seq_len(n)) / sum(seq_len(n)); preparar_categorica(paste(c("Quinto", "Sexto", "Séptimo", "Octavo", "Noveno", "Décimo")[seq_len(n)], "ciclo"), p, sprintf("%.0f%%", 100 * p), NULL)
}
.pe_caben <- function(especs, tipo, preguntas = c("", "Nivel curricular")) .lam_perfil_plan(especs, .lam_mixta_geo(tipo), as.list(preguntas),
                                                    vector("list", length(especs)), rep(FALSE, length(especs)), titulo = "Título")$caben
.pe_formas <- function(especs, tipo, preguntas = c("", "Nivel curricular")) {
  .nor_laminas(.lam_laminas_mixta(.nor_doc(), especs, tipo, as.list(preguntas), titulo = "Título", base = "Base: 172 estudiantes"))[[1]]
}

test_that("tres afirmaciones de una oración caben sobre una categórica de seis opciones, con la misma barra y sin choques", {
  e <- list(.pe_escala(3L), .pe_cat())
  expect_identical(.pe_caben(e, "graficos_2_vertical"), c(TRUE, TRUE))
  f <- .pe_formas(e, "graficos_2_vertical"); L <- .std_valor("ppt", "geometria", "likert")
  seg <- f[f$nombre == "segmento", ]; lab <- f[f$nombre == "panel:rotulo" & f$tipo == "texto", ]
  # Las columnas de la lámina de escala: el enunciado en el margen, la barra y su ancho.
  expect_equal(min(seg$x), L$x_barra, tolerance = 0.005)
  expect_equal(max(seg$x + seg$w), L$x_barra + L$ancho_barra, tolerance = 0.005)
  expect_equal(unique(round(lab$x, 3)), round(L$x_premisa, 3))
  expect_gte(min(lab$pt), min(unlist(.std_comp("panel_escala", "letra_ancho_pt"))))
  expect_equal(unique(round(seg$h, 2)), unique(round(f$h[f$nombre == "barra"], 2)))      # una sola barra en la lámina
  expect_gte(min(seg$h), .std_piso_panel_in() - 0.005)
  expect_equal(nrow(.lam_geom_choques(f, 13.333, 7.5)), 0L)
  # La letra no baja al mínimo mientras quede alto libre bajo el título.
  expect_equal(unique(lab$pt), unlist(.std_comp("panel_escala", "letra_ancho_pt"))[1])
})

test_that("el verificador mide la escala de una lámina de varios gráficos con el piso de panel", {
  o <- .lam_laminas_mixta(.nor_doc(), list(.pe_escala(3L), .pe_cat()), "graficos_2_vertical", list("", "Nivel curricular"), titulo = "Título", base = "Base: 172 estudiantes")
  p <- tempfile(fileext = ".pptx"); print(o$doc, target = p)
  h <- verificar_mazo(p)$hallazgos
  expect_false(any(grepl("^(R1|B3) ", h$regla)))
  expect_true(any(grepl("^R1 ", verificar_mazo(p, utils::modifyList(.VERIF_UMBRALES, list(grosor_escala_panel_cm = 1)))$hallazgos$regla)))   # la regla sí la mide
})

test_that("dos escalas con otra lista, una sobre otra, empiezan y terminan igual aunque una no lleve Top Two Box", {
  sino <- preparar_escala(data.frame(item = c("a", "b"), N = 172, s = c(.59, .75), n = c(.41, .25), rotulo = c("¿Conoce la misión?", "¿Sabe dónde consultarla?")),
                          "item", "N", c("s", "n"), c(s = "Sí", n = "No"), var_etiqueta_categoria = "rotulo", colores_grupos = list("Sí" = "#081F5C", "No" = "#9DC3E6"))
  e <- list(.pe_escala(3L), sino)
  expect_identical(.pe_caben(e, "graficos_2_vertical", c("", "")), c(TRUE, TRUE))
  f <- .pe_formas(e, "graficos_2_vertical", c("", "")); seg <- f[f$nombre == "segmento", ]
  borde <- vapply(split(seg, round(seg$y, 2)), function(s) c(min(s$x), max(s$x + s$w)), c(0, 0))
  expect_equal(ncol(borde), 5L)
  expect_lt(max(apply(borde, 1L, function(v) diff(range(v)))), 0.01)
  expect_length(unique(round(seg$h, 2)), 1L)
  expect_length(unique(f$pt[f$nombre == "panel:rotulo" & f$tipo == "texto"]), 1L)
  expect_true(all(c("Sí", "De acuerdo") %in% f$texto[f$nombre == "leyenda:texto"]))      # cada una con su leyenda
})

test_that("en media lámina la columna crece con el enunciado y la escala no se parte", {
  e <- list(.pe_escala(4L), .pe_cat())
  expect_identical(.pe_caben(e, "graficos_2"), c(TRUE, TRUE))
  f <- .pe_formas(e, "graficos_2"); lab <- f[f$nombre == "panel:rotulo" & f$tipo == "texto", ]
  lineas <- mapply(.lam_lineas_tinta, lab$texto, lab$w, lab$pt, TRUE)
  expect_lte(max(lineas), 4)
  # El enunciado no toca el de la fila vecina.
  tinta <- lineas * lab$pt * 1.2 / 72; centro <- lab$y + lab$h / 2
  expect_true(all(utils::tail(centro - tinta / 2, -1) - utils::head(centro + tinta / 2, -1) > 0.08))
})

test_that("lo que no cabe sigue partiéndose: nueve afirmaciones largas sobre una categórica", {
  expect_false(all(.pe_caben(list(.pe_escala(9L), .pe_cat()), "graficos_2_vertical")))
})

test_that("en un panel bajo que ya cabía la barra conserva el ancho del panel", {
  # `geo$w` completaba con `geo$wlab` y la barra salía del ancho de la columna de rótulos.
  e <- .nor_espec(1L, publicos = 2L, chica = FALSE); lz <- .lam_lienzo(); w <- 5.9
  geo <- .lam_panel_geo_regla(e, 0.5, 1.6, w, 2.9, "Pregunta")
  expect_true(geo$cabe); expect_null(geo[["ajustada"]])
  .lam_panel_mixto(lz, e, 0.5, 1.6, w, 2.9, "Pregunta")
  cj <- lz$cajas[grepl('name="segmento"', unlist(lz$formas), fixed = TRUE)]
  expect_equal(max(vapply(cj, function(b) b[3], 0)), 0.5 + w - geo$ttb, tolerance = 0.01)
})

test_that("una escala de públicos a todo el ancho conserva la columna angosta; junto a una con enunciados se alinea con ella", {
  pub <- .nor_espec(1L, publicos = 2L, chica = FALSE); w <- 12.3
  solo <- .lam_panel_geo_regla(pub, 0.495, 1.6, w, 2.9, "Tutoría")
  expect_true(solo$cabe); expect_lte(solo$wlab, .std_comp("panel_escala", "columna_min")); expect_false(isTRUE(solo$ancha))
  junto <- .lam_panel_escala_comun(list(solo, .lam_panel_geo_regla(.pe_escala(3L), 0.495, 1.6, w, 2.9)))
  expect_true(.lam_panel_geo_regla(pub, 0.495, 1.6, w, 2.9, "Tutoría", estilo = list(escala = junto, titulo_pt = 16))$ancha)
})

# ---- casos de la revisión del 2026-12-23: afirmaciones por público, "Una sola lámina" y paneles angostos ----

.pe_enunciados <- function(espec) gsub("\\s+", " ", unique(as.character(espec$filas$grupo_id)))
.pe_textos <- function(f) gsub("\\s+", " ", trimws(f$texto[f$tipo == "texto"]))

test_that("varias afirmaciones por público: cada bloque lleva su enunciado, a todo el ancho y en media lámina", {
  por_publico <- .pe_escala(2L, publicos = 2L)
  for (tipo in c("graficos_2_vertical", "graficos_2")) {
    e <- list(por_publico, .pe_cat(4L))
    expect_identical(.pe_caben(e, tipo), c(TRUE, TRUE), info = tipo)
    f <- .pe_formas(e, tipo); en <- f[f$nombre == "panel:enunciado" & f$tipo == "texto", ]
    expect_setequal(gsub("\\s+", " ", en$texto), .pe_enunciados(por_publico))
    expect_equal(nrow(.lam_geom_choques(f, 13.333, 7.5)), 0L, info = tipo)
    # Cada enunciado queda en la altura de sus dos barras (al lado) o sobre ellas y bajo las del bloque anterior (encima).
    ys <- sort(unique(round(f$y[f$nombre == "segmento"], 3))); en <- en[order(en$y), ]; medio <- en$y + en$h / 2
    if (identical(tipo, "graficos_2")) {
      expect_true(all(medio < ys[c(1, 3)])); expect_gt(medio[2], ys[2])
    } else expect_true(all(medio > ys[c(1, 3)] & medio < ys[c(2, 4)] + 0.5))
  }
})

test_that("una sola afirmación por público es la pregunta de su panel, también con dos escalas; un título del analista manda", {
  una <- .pe_escala(1L, publicos = 3L); txt <- .pe_enunciados(una)
  expect_identical(.lam_panel_pregunta(una, ""), as.character(una$filas$grupo_id)[1])
  expect_identical(.lam_panel_pregunta(una, "Tutoría"), "Tutoría")
  expect_identical(.lam_panel_pregunta(.pe_escala(2L), ""), "")          # sin públicos, el enunciado ya es el rótulo de la fila
  otra <- .nor_espec(1L, publicos = 3L, largo = TRUE, prefijo = "Además, ", cola = .pe_cola)
  for (dibujar in list(.lam_laminas_paneles, .lam_laminas_vertical)) {
    f <- .nor_laminas(list(doc = dibujar(.nor_doc(), list(una, otra), c("", ""), titulo = "Dos escalas", base = "Base: 172 estudiantes")))[[1]]
    expect_true(all(c(txt, .pe_enunciados(otra)) %in% .pe_textos(f)))
    expect_equal(nrow(.lam_geom_choques(f, 13.333, 7.5)), 0L)
  }
  # Con varias afirmaciones, la lámina de dos escalas del recetario no las escribe: va por la que sí.
  g <- lapply(list(.pe_escala(2L, publicos = 2L), una), function(e) { p <- ggplot2::ggplot(); attr(p, "pulso_espec") <- e; p })
  expect_false(.lam_compositor_aplica_paneles(g)); expect_true(.lam_compositor_aplica_paneles(g[c(2, 2)]))
})

test_that("con \"Una sola lámina\" la barra de la escala no baja del piso aunque el otro gráfico vaya ajustado a su celda", {
  withr::local_options(prosecnur.lam_una_lamina = TRUE)
  f <- .pe_formas(list(.pe_escala(4L), .pe_cat(6L)), "graficos_2_vertical")
  expect_gte(min(f$h[f$nombre == "segmento"]), .std_piso_panel_in() - 0.005)
  expect_equal(nrow(.lam_geom_choques(f, 13.333, 7.5)), 0L)
  ajustadas <- list(tipo = "barras", cabe = TRUE, ajustada = TRUE, g = 0.1)
  escala <- list(tipo = "escala", cabe = TRUE, ajustada = TRUE, g = 0.4, size_lab = 12)
  expect_null(.lam_panel_escala_comun(list(escala, ajustadas)))
  expect_equal(.lam_panel_escala_comun(list(escala, list(tipo = "barras", cabe = TRUE, g = 0.3)))$g, 0.3)
})

test_that("si el enunciado no cabe al lado, va encima de su barra: tres gráficos en fila y enunciados muy largos", {
  largo <- .nor_espec(2L, largo = TRUE, cola = paste0(.nor_cola, " universitaria, incluidas las sedes descentralizadas y los programas de posgrado"))
  casos <- list(graficos_3_fila = list(.pe_escala(3L), .pe_cat(4L), .pe_cat(3L)), graficos_2 = list(largo, .pe_cat()))
  for (tipo in names(casos)) {
    e <- casos[[tipo]]; preg <- c("", rep("Nivel curricular", length(e) - 1L))
    expect_true(all(.pe_caben(e, tipo, preg)), info = tipo)
    f <- .pe_formas(e, tipo, preg); en <- f[f$nombre == "panel:enunciado" & f$tipo == "texto", ]
    expect_setequal(gsub("\\s+", " ", en$texto), gsub("\\s+", " ", e[[1]]$filas$rotulo))
    expect_equal(nrow(.lam_geom_choques(f, 13.333, 7.5)), 0L, info = tipo)
    seg <- f[f$nombre == "segmento", ]
    expect_gte(max(seg$x + seg$w) - min(seg$x), .std_comp("panel_escala", "barra_min"))
    expect_lte(max(mapply(.lam_lineas_tinta, en$texto, en$w, en$pt, TRUE)), .std_comp("panel_escala", "lineas_max"))
  }
})

test_that("la barra de Sí/No mide lo mismo que la de la escala, y la cifra chica queda más cerca de su barra", {
  sino <- preparar_categorica(c("Sí", "No"), c(.59, .41), c("59%", "41%"), NULL)
  f <- .pe_formas(list(.pe_escala(3L), sino), "graficos_2", c("", "¿Conoce la misión?"))
  alto_sino <- f$h[f$tipo != "texto" & f$x > 6.7 & f$h > 0.2 & f$h < 0.8 & f$w > 0.5]
  expect_gt(length(alto_sino), 0L)
  expect_equal(max(alto_sino), max(f$h[f$nombre == "segmento"]), tolerance = 0.01)
  ocho <- preparar_categorica(paste("Opción", 1:8), (8:1) / 36, sprintf("%.0f%%", 100 * (8:1) / 36), NULL)
  f <- .pe_formas(list(.pe_escala(2L), ocho), "graficos_2_vertical")
  s <- f[f$nombre == "segmento", ]; ys <- sort(unique(round(s$y, 3))); ch <- f[f$nombre == "cifra_fuera" & f$tipo == "texto" & f$y > ys[1], ]
  expect_gt(nrow(ch), 0L)
  base <- ch$y + 0.05 + 0.905 * ch$pt / 72
  expect_true(all(ys[2] - base <= base - 0.716 * ch$pt / 72 - ys[1] - max(s$h) + 1e-6))
})

# La composición que no cabe con los tamaños mínimos se parte en láminas nativas (lamina_partir_composicion.R) y la
# lámina de varios gráficos centra el panel corto de cada fila (lamina_mixtas_centrado.R). Decisión de Gonzalo, 2026-12-20:
# avisa y sale partida; "Una sola lámina" (`meta$una_lamina`) la deja en una. Fixtures `.ola4_clima()` (helper-ola4-laminas.R).

.textos_lamina <- function(pptx, k) {
  x <- xml2::read_xml(unzip(pptx, sprintf("ppt/slides/slide%d.xml", k), exdir = tempfile()))
  xml2::xml_text(xml2::xml_find_all(x, ".//a:t"))
}

test_that("cuatro gráficos que no caben salen en dos láminas de dos, nativas, con su base y el aviso", {
  skip_if_not_installed("officer"); skip_if_not_installed("xml2")
  r <- .ola4_lamina_i(meta = list())
  expect_identical(length(officer::read_pptx(r$pptx)), 2L)
  expect_equal(nrow(.lam_contar_no_nativas(r$pptx)), 0L)
  t1 <- .textos_lamina(r$pptx, 1L); t2 <- .textos_lamina(r$pptx, 2L)
  expect_true("Cuatro gráficos con exclusión" %in% t1)
  expect_true(any(grepl("(cont.)", t2, fixed = TRUE)))
  # Cada parte con su base: la exclusión y las diferencias son de los gráficos de arriba.
  expect_true(any(grepl("Excluye el grupo Principal", t1, fixed = TRUE)))
  expect_false(any(grepl("Excluye", t2, fixed = TRUE)))
  expect_true(any(grepl("sale en 2 láminas", r$avisos, fixed = TRUE)))
})

test_that("con \"Una sola lámina\" la composición no se parte", {
  skip_if_not_installed("officer")
  r <- .ola4_lamina_i()
  expect_identical(length(officer::read_pptx(r$pptx)), 1L)
  expect_false(any(grepl("sale en 2 láminas", r$avisos, fixed = TRUE)))
})

test_that("dos gráficos en vertical con una divergente salen en dos láminas nativas; la segunda lleva su pregunta", {
  skip_if_not_installed("officer"); skip_if_not_installed("xml2")
  r <- .ola4_lamina_g(meta = list())
  expect_identical(length(officer::read_pptx(r$pptx)), 2L)
  expect_equal(nrow(.lam_contar_no_nativas(r$pptx)), 0L)
  expect_true("Existe un buen clima laboral en la Unidad." %in% .textos_lamina(r$pptx, 2L))
})

test_that("la base que declaró el analista sigue en cada lámina partida, antes que la nota de cada gráfico", {
  skip_if_not_installed("officer"); skip_if_not_installed("xml2")
  fx <- .ola4_clima()
  r <- .ola4_render_con_avisos(fx, list(p_slide_2_graficos_vertical(
    titulo = "Dos gráficos en vertical, base declarada", base = "Base: docentes ordinarios encuestados en 2026", meta = list(),
    superior = p_barras_divergentes(vars = c("doc$regl", "doc$clima"), n_negativas = 2, incluir_neutro = FALSE),
    inferior = p_barras_apiladas(var = "doc$clima", cruces = "doc$cat", overrides = .ola4_t2)))
  )
  expect_identical(length(officer::read_pptx(r$pptx)), 2L)
  for (k in 1:2) expect_true(any(grepl("docentes ordinarios encuestados en 2026", .textos_lamina(r$pptx, k), fixed = TRUE)), info = k)
})

test_that("un gráfico con texto sin título no toma el enunciado de un gráfico de resumen (R8-6)", {
  el <- p_barras_agrupadas(var = "doc$sx", overrides = list(estilo = "resumen"))
  s <- list(.slide_type = "text_r", slots = list(plot = el))
  expect_null(.texto2_con_titulo(s, function(v) "Sexo")$slots$title)
  s$slots$plot <- p_barras_agrupadas(var = "doc$sx")
  expect_identical(.texto2_con_titulo(s, function(v) "Sexo")$slots$title, "Sexo")
})

test_that("el panel corto de una fila baja a centrarse frente al más alto; el enunciado no se mueve", {
  lz <- .lam_lienzo()
  .lam_txt(lz, "Pregunta", 0.5, 1.6, 6, 0.3, nombre = "panel:pregunta")
  .lam_caja(lz, 0.5, 2.2, 6, 0.3, "#000000", nombre = "barra")
  P <- list(list(x = 0.5, y = 1.6, w = 6, h = 4), list(x = 7, y = 1.6, w = 6, h = 4))
  fines <- .lam_mixta_centrar(lz, P, list(1:2, 3L), c(3, 5))
  expect_equal(fines, c(4, 5))
  expect_equal(lz$cajas[[1]][2], 1.6)      # el enunciado queda arriba
  expect_equal(lz$cajas[[2]][2], 3.2)      # la barra baja (5 - 3) / 2
  # Diferencias chicas no se corren.
  expect_equal(.lam_mixta_centrar(lz, P, list(1:2, 3L), c(4.9, 5)), c(4.9, 5))   # 0.05 < 0.15
  expect_identical(.lam_piezas_desde(lz, 1L), 2L)
  expect_identical(.lam_piezas_desde(lz, 2L), integer(0))
})

test_that("el filete vertical termina antes de la leyenda y no baja de los gráficos", {
  lz <- .lam_lienzo()
  .lam_txt(lz, "Totalmente de acuerdo", 5, 5.5, 3, 0.3, nombre = "leyenda")
  f <- .lam_filetes_sin_leyenda(list(list(tipo = "v", x = 6.7, y0 = 1.65, y1 = 6.7), list(tipo = "h", x0 = 0, x1 = 1, y = 2)), lz, 1L)
  expect_equal(f[[1]]$y1, 5.35); expect_identical(f[[2]]$tipo, "h")
  g <- .lam_filetes_sin_leyenda(list(list(tipo = "v", x = 6.7, y0 = 1.65, y1 = 6.7)), .lam_lienzo(), integer(0), fin_contenido = 4)
  expect_equal(g[[1]]$y1, 4.25)
})

test_that("la miniatura escala posiciones, tamaños, letra, líneas y márgenes con un solo factor", {
  xml <- paste0('<p:sp><p:nvSpPr><p:cNvPr id="7" name="barra"/></p:nvSpPr><p:spPr><a:xfrm><a:off x="1000" y="2000"/>',
                '<a:ext cx="400" cy="200"/></a:xfrm><a:ln w="12700"/></p:spPr><p:txBody><a:bodyPr lIns="91440"/>',
                '<a:p><a:r><a:rPr sz="1400"/><a:t>42%</a:t></a:r></a:p></p:txBody></p:sp>')
  out <- .lam_miniatura_transformar(xml, bx = 1000, by = 2000, x0 = 50, y0 = 60, s = 0.5)
  expect_match(out, '<a:off x="50" y="60"', fixed = TRUE)
  expect_match(out, '<a:ext cx="200" cy="100"', fixed = TRUE)
  expect_match(out, 'sz="700"', fixed = TRUE)
  expect_match(out, '<a:ln w="6350"', fixed = TRUE)
  expect_match(out, 'lIns="45720"', fixed = TRUE)
  expect_match(.lam_miniatura_ids(paste0(out, out), 20L), '<p:cNvPr id="21".*<p:cNvPr id="22"')
})

test_that("la miniatura reconoce cifras montadas por su tinta, no por su caja", {
  cifra <- function(x, t) sprintf(paste0('<p:sp><p:spPr><a:xfrm><a:off x="%d" y="0"/><a:ext cx="%d" cy="200000"/></a:xfrm></p:spPr>',
                                         '<p:txBody><a:p><a:pPr algn="ctr"/><a:r><a:rPr sz="1200"/><a:t>%s</a:t></a:r></a:p></p:txBody></p:sp>'),
                                  as.integer(x * .EMU), as.integer(0.64 * .EMU), t)
  expect_false(.lam_miniatura_solapa(c(cifra(0, "8%"), cifra(0.4, "8%"))))   # cajas cruzadas, tintas separadas
  expect_true(.lam_miniatura_solapa(c(cifra(0, "8%"), cifra(0.1, "15%"))))
})

source("setup-load-all.R")

# Decisión G11 (2026-12-19): «Radar con más de 4 públicos: la tabla va debajo o en la lámina siguiente; con más de 8 ejes,
# barras.» Hasta 4 públicos, la tabla sigue al costado como antes. Con más, debajo del radar si cabe con la letra de la
# casa; si no, en la lámina siguiente con el mismo título. Con más de 8 criterios, el radar entre públicos se dibuja como
# barras comparativas con las mismas cifras y colores por público, y lo avisa. Las cifras no cambian.

.mp_comp <- c("Estados financieros", "Auditoría", "Costos y presupuestos", "Finanzas", "Tributación", "Visión empresarial")
.mp_publicos <- c("Docentes", "Estudiantes", "Egresados", "Empleadores", "Autoridades")
# Nombres largos (Acreditación, 2026-12-20). Gonzalo eligió (2026-12-20): hasta 5 públicos la tabla va al costado a
# 11 pt; con 6 o más, sigue G11 (debajo o en la lámina siguiente).
.mp_largos <- c("Docentes de pregrado", "Estudiantes de pregrado", "Estudiantes", "Administrativos", "Egresados")
.mp_seis <- c(.mp_largos, "Grupos de interés")
.mp_datos <- function(ejes = .mp_comp, grupos = .mp_publicos) {
  v <- c(98, 96, 92, 96, 94, 92, 91, 95, 93)
  do.call(rbind, lapply(seq_along(grupos), function(j) data.frame(eje = ejes, grupo = grupos[j], valor = v[seq_along(ejes)] - j)))
}
.mp_espec <- function(...) attr(suppressWarnings(graficar_radar(.mp_datos(...), escala_valor = "proporcion_100", usar_canvas = TRUE,
                                                                mostrar_tabla_derecha = TRUE, titulo_tabla = "Competencia")), "pulso_espec")
.mp_doc <- function() officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
.mp_xmls <- function(doc, n0) {
  out <- tempfile(fileext = ".pptx"); print(doc, target = out)
  lapply(seq.int(n0 + 1L, length(doc)), function(k) xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", k))))
}
.mp_textos <- function(xml, xp = "//a:t") xml2::xml_text(xml2::xml_find_all(xml, xp))

test_that("hasta 5 públicos la tabla va al costado; con 6, debajo o en la lámina siguiente (G11)", {
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_publicos[1:3])), "costado")
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_publicos[1:4])), "costado")
  # Con 5 públicos, cortos o largos, la tabla a 11 pt cabe al costado (lamina_radar_costado.R).
  expect_identical(.lam_radar_disposicion(.mp_espec()), "costado")
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_largos)), "costado")
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_seis)), "siguiente")                       # 6 criterios: no cabe debajo
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_seis, ejes = .mp_comp[1:3])), "debajo")    # 3 criterios: cabe debajo
  e <- .mp_espec(); e$con_tabla <- FALSE
  expect_identical(.lam_radar_disposicion(e), "sin_tabla")
  # Con 5 públicos el radar ya no cae a la ruta anterior: la lámina nativa lo compone.
  expect_true(.lam_radar_cabe(.mp_espec()))
  expect_true(.lam_radar_cabe(.mp_espec(grupos = .mp_largos)))
  expect_true(.lam_radar_cabe(.mp_espec(grupos = .mp_seis)))
  expect_true(.lam_radar_cabe(.mp_espec(grupos = .mp_seis, ejes = .mp_comp[1:3])))
})

test_that("G11: con 6 públicos y 6 criterios la tabla va en la lámina siguiente, con el mismo título y las mismas cifras", {
  skip_if_not_installed("officer")
  e <- .mp_espec(grupos = .mp_seis)
  doc <- .mp_doc(); n0 <- length(doc)
  o <- suppressMessages(.lam_laminas_radar(doc, e, "Formulación del perfil de egreso", ante = "Radar", folio = 7L, base = "Base: 51 docentes"))
  expect_identical(o$partes, 2L)
  x <- .mp_xmls(o$doc, n0)
  expect_length(x, 2L)
  # Primera: el radar solo, centrado, sin tabla.
  expect_length(xml2::xml_find_all(x[[1]], "//a:tbl"), 0L)
  expect_true("prosecnur:grafico:radar" %in% xml2::xml_attr(xml2::xml_find_all(x[[1]], "//p:cNvPr"), "name"))
  # Segunda: la tabla, con el mismo título, sus encabezados y las cifras de la espec.
  expect_true(all(vapply(x, function(s) "Formulación del perfil de egreso" %in% .mp_textos(s), TRUE)))
  expect_false(any(grepl("(cont.)", .mp_textos(x[[2]]), fixed = TRUE)))
  celdas <- xml2::xml_text(xml2::xml_find_all(x[[2]], "//a:tbl//a:tc"))
  expect_identical(celdas[1:7], c("Competencia", .mp_seis))
  cuerpo <- matrix(celdas[-(1:7)], ncol = 7, byrow = TRUE)
  expect_identical(cuerpo[, 1], .mp_comp)
  expect_identical(unname(cuerpo[, -1]), unname(e$cifras))
  # Letra de la casa en la tabla: 13 pt en el cuerpo (no se encoge).
  sz <- as.numeric(xml2::xml_attr(xml2::xml_find_all(x[[2]], "//a:tbl//a:tr[position() > 1]//a:rPr"), "sz"))
  expect_true(length(sz) > 0 && all(sz == 1300))
  expect_true(all(c("Base: 51 docentes") %in% .mp_textos(x[[2]])))
})

test_that("G11: con 6 públicos y 3 criterios la tabla va debajo del radar, en la misma lámina y dentro de ella", {
  skip_if_not_installed("officer")
  e <- .mp_espec(grupos = .mp_seis, ejes = .mp_comp[1:3])
  doc <- .mp_doc(); n0 <- length(doc)
  o <- suppressMessages(.lam_laminas_radar(doc, e, "Formulación del perfil de egreso", folio = 7L, base = "Base: 51 docentes"))
  expect_identical(o$partes, 1L)
  x <- .mp_xmls(o$doc, n0)[[1]]
  pos <- function(xp) {
    xf <- xml2::xml_find_first(x, xp)
    off <- xml2::xml_find_first(xf, ".//a:off|.//p:xfrm/a:off"); ext <- xml2::xml_find_first(xf, ".//a:ext|.//p:xfrm/a:ext")
    c(y = as.numeric(xml2::xml_attr(off, "y")), h = as.numeric(xml2::xml_attr(ext, "cy"))) / 914400
  }
  radar <- pos("//p:*[p:nvPicPr/p:cNvPr[@name='prosecnur:grafico:radar'] or p:nvGraphicFramePr/p:cNvPr[@name='prosecnur:grafico:radar'] or p:nvSpPr/p:cNvPr[@name='prosecnur:grafico:radar'] or p:nvGrpSpPr/p:cNvPr[@name='prosecnur:grafico:radar']]")
  tabla <- pos("//p:graphicFrame[.//a:tbl]")
  expect_gte(tabla[["y"]], radar[["y"]] + radar[["h"]] - 1e-6)                 # la tabla empieza bajo el radar
  expect_lte(tabla[["y"]] + tabla[["h"]], .std_geom("contenido_y1") + 0.01)     # y termina sobre el pie del contenido
  # El radar nativo (lamina_radar_nativo.R) mide lo que dibuja, no la caja de 3 in que se le reserva: un triángulo con sus
  # rótulos ocupa menos alto que la caja, pero no queda diminuto.
  expect_gte(radar[["h"]], 2)
  celdas <- xml2::xml_text(xml2::xml_find_all(x, "//a:tbl//a:tc"))
  expect_identical(celdas[1:7], c("Competencia", .mp_seis))
  sz <- as.numeric(xml2::xml_attr(xml2::xml_find_all(x, "//a:tbl//a:tr[position() > 1]//a:rPr"), "sz"))
  expect_true(all(sz == 1300))
})

# ---- con más de 8 criterios, barras ------------------------------------------------------------------------------------

.mp_fuente <- function(prefijo, n_temas, valores) {
  data <- data.frame(id = seq_along(valores[[1]]), stringsAsFactors = FALSE)
  for (k in seq_len(n_temas)) data[[paste0(prefijo, k)]] <- as.character(valores[[(k - 1L) %% length(valores) + 1L]])
  lst <- paste0("lst_", prefijo); vars <- paste0(prefijo, seq_len(n_temas))
  list(data = data, inst = list(
    survey = data.frame(type = c("integer", rep("select_one", n_temas)), list_name = c(NA, rep(lst, n_temas)),
                        name = c("id", vars), label = c("id", vars), stringsAsFactors = FALSE),
    choices = data.frame(list_name = lst, name = as.character(1:4), label = c("Muy mal", "Mal", "Bien", "Muy bien"), stringsAsFactors = FALSE)))
}
.mp_render <- function(n, k = 5L, forma = NULL) {
  v <- list(c("3", "4", "3", "1", "4", "3", "3", "2"), c("3", "3", "4", "4", "1", "3", "3", "3"), c("4", "4", "4", "2", "1", "3", "1", "3"))
  pub <- tolower(.mp_publicos[seq_len(k)])
  src <- lapply(seq_len(k), function(j) .mp_fuente(letters[j], n, list(v[[(j - 1L) %% 3L + 1L]], v[[j %% 3L + 1L]])))
  data_sources <- stats::setNames(lapply(src, `[[`, "data"), pub)
  instrument_sources <- stats::setNames(lapply(src, `[[`, "inst"), pub)
  vars <- stats::setNames(lapply(seq_len(n), function(t) paste0(pub, "$", letters[seq_len(k)], t)), paste("Tema", seq_len(n)))
  el <- p_radar(modo = "publicos", vars = vars, corte = "3,4", corte_etiqueta = "Bien + Muy bien", forma = forma)
  avisos <- character(0)
  g <- withCallingHandlers(suppressWarnings(.render_radar_publicos(el)), message = function(m) {
    avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage")
  })
  list(g = g, avisos = avisos[grepl(.PULSO_AVISO_SELLO, avisos, fixed = TRUE)],
       datos = .radar_mb_datos(vars, "3,4", list(data_sources = data_sources, inst_sources = instrument_sources)))
}
.mp_es_barras <- function(g) any(vapply(g$layers, function(l) inherits(l$geom, c("GeomBar", "GeomCol")), TRUE))

test_that("G11: con 9 criterios el radar entre públicos sale como barras comparativas, con las mismas cifras y colores, y avisa", {
  r <- .mp_render(9L)
  expect_true(.mp_es_barras(r$g))
  expect_length(r$avisos, 1L)
  expect_match(r$avisos, "más de 8 criterios", fixed = TRUE)
  expect_match(r$avisos, "tiene 9", fixed = TRUE)
  expect_match(r$avisos, "barras comparativas", fixed = TRUE)
  # Mismas cifras que el radar, con el redondeo de la casa.
  expect_equal(sort(as.numeric(r$g$data$valor)), sort(as.numeric(r$datos$valor)))
  expect_setequal(r$g$data$etiqueta, .pulso_fmt_pct_half_up(r$datos$valor, 0L, escala = 1))
  # Colores por público: los de la paleta de actores del radar, en el orden de los públicos.
  b <- ggplot2::ggplot_build(r$g)$data[[1]]
  pal <- unname(.std_paleta("actores"))
  por_grupo <- tapply(b$fill, b$group, unique)
  expect_true(all(toupper(unlist(por_grupo)) %in% toupper(pal[1:5])))
  expect_length(unique(b$fill), 5L)
  # Con 8 sigue siendo radar; con la forma «radar» elegida, también con 9 (con el aviso de siempre).
  expect_false(.mp_es_barras(.mp_render(8L)$g))
  r9 <- .mp_render(9L, forma = "radar")
  expect_false(.mp_es_barras(r9$g))
  expect_true(any(grepl("pueden no leerse bien", r9$avisos, fixed = TRUE)))
})

test_that("G11: con más de 24 barras, un panel por público con la cifra a 10 pt y sin leyenda", {
  d <- .mp_render(9L)$datos
  g <- .radar_mb_barras(d)
  expect_s3_class(g$facet, "FacetGrid")
  b <- ggplot2::ggplot_build(g)
  expect_equal(unique(b$data[[2]]$size * ggplot2::.pt), 10)
  expect_identical(length(unique(b$layout$layout$PANEL)), nlevels(d$grupo))
  expect_identical(g$theme$legend.position %||% "none", "none")
  expect_false(isTRUE(g$layers[[1]]$show.legend))
  pocos <- d[d$eje %in% levels(d$eje)[1:3] & d$grupo %in% levels(d$grupo)[1:2], ]
  pocos$eje <- droplevels(pocos$eje); pocos$grupo <- droplevels(pocos$grupo)
  expect_equal(unique(ggplot2::ggplot_build(.radar_mb_barras(pocos))$data[[2]]$size * ggplot2::.pt), 11)
})

test_that("5 públicos: radar y tabla a 11 pt lado a lado, ejes enteros partidos", {
  skip_if_not_installed("officer")
  e <- .mp_espec()
  doc <- .mp_doc(); n0 <- length(doc)
  o <- suppressMessages(.lam_laminas_radar(doc, e, "Formulación del perfil de egreso", folio = 7L, base = "Base: 51 docentes"))
  expect_identical(o$partes, 1L)
  x <- .mp_xmls(o$doc, n0)[[1]]
  t <- .lam_radar_tabla_lugar(e)
  off <- xml2::xml_find_first(x, "//p:graphicFrame[.//a:tbl]/p:xfrm/a:off")
  expect_equal(as.numeric(xml2::xml_attr(off, "x")) / 914400, t$x, tolerance = 0.01)
  expect_lte(t$x + sum(t$ws), .std_geom("ancho") - .std_geom("margen_der") + 0.01)   # pegada al margen derecho, dentro
  expect_gte(.lam_radar_geom(e)$unidad, .LAM_RADAR_U_MIN)
  sz <- as.numeric(xml2::xml_attr(xml2::xml_find_all(x, "//a:tbl//a:tr[position() > 1]//a:rPr"), "sz"))
  expect_true(length(sz) > 0 && all(sz == 1100))
  # Con 5 de nombre largo también; con 6, sigue G11.
  expect_true(.lam_radar_angosta_cabe(.mp_espec(grupos = .mp_largos)))
  expect_false(.lam_radar_angosta_cabe(.mp_espec(grupos = .mp_seis)))
})

test_that("el radar solo (tabla en la lámina siguiente) toma el ancho del contenido y no recorta los ejes", {
  e <- .lam_radar_espec_solo(.mp_espec(grupos = .mp_largos, ejes = c(.mp_comp[1:4], "Responsabilidad social universitaria")), "siguiente")
  g <- .lam_radar_geom(e)
  expect_gt(g$unidad, min(.LAM_RADAR$ancho / 4.3, .LAM_RADAR$alto / 2.5))   # más grande que el del recetario
  expect_false(any(grepl("…", g$rot, fixed = TRUE)))
  expect_true(any(grepl("\n", g$rot)))                                          # el eje largo va partido
  expect_identical(gsub("\n", " ", g$rot), c(.mp_comp[1:4], "Responsabilidad social universitaria"))
})

test_that("con 5 públicos la tabla se angosta y el radar no baja del tamaño que tiene con 4", {
  for (g in list(.mp_publicos, .mp_largos)) {
    t4 <- .lam_radar_tabla_lugar(.mp_espec(grupos = g[1:4])); t5 <- .lam_radar_tabla_lugar(.mp_espec(grupos = g))
    expect_gte(t5$zona_w, .LAM_RADAR_ZONA_MIN - 1e-9)
    expect_gte(.lam_radar_geom(.mp_espec(grupos = g))$unidad, 0.95 * .lam_radar_geom(.mp_espec(grupos = g[1:4]))$unidad)
    expect_lte(t5$lineas_enc, 2L)
  }
  # Con 4 la tabla conserva el relleno y la letra de 11 pt: solo se angosta cuando hace falta.
  expect_identical(.lam_radar_tabla_lugar(.mp_espec(grupos = .mp_publicos[1:4]))$pt, list(enc = 11, cuerpo = 11, lr = 6))
})

source("setup-load-all.R")

# Dónde va la tabla de un radar entre públicos (ADR 0165): al costado mientras su letra no baje de 12 pt ni el radar de su
# mínimo; si no, en la lámina siguiente con el mismo título. Con más de 8 criterios, el radar se dibuja como barras
# comparativas con las mismas cifras y colores por público, y lo avisa (G11). Las cifras no cambian.

.mp_comp <- c("Estados financieros", "Auditoría", "Costos y presupuestos", "Finanzas", "Tributación", "Visión empresarial")
.mp_publicos <- c("Docentes", "Estudiantes", "Egresados", "Empleadores", "Autoridades")
# Nombres largos (Acreditación, 2026-12-20).
.mp_largos <- c("Docentes de pregrado", "Estudiantes de pregrado", "Estudiantes", "Administrativos", "Egresados")
.mp_seis <- c(.mp_largos, "Grupos de interés")
.mp_ocho <- c(.mp_seis, "Autoridades", "Posgrado")
# Ocho criterios, dos de ellos de más de una línea: la tabla no cabe al costado con 12 pt.
.mp_comp8 <- c(.mp_comp, "Capacidad para aprender de forma autónoma a lo largo de la vida profesional",
               "Responsabilidad social universitaria y compromiso con la comunidad")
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

test_that("la tabla va al costado mientras quepa con 12 pt; si no, en la lámina siguiente, y ninguna cae al respaldo", {
  for (g in list(.mp_publicos[1:3], .mp_publicos[1:4], .mp_publicos, .mp_largos, .mp_seis, .mp_ocho[1:7])) {
    expect_identical(.lam_radar_disposicion(.mp_espec(grupos = g)), "costado", info = length(g))
  }
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_seis, ejes = .mp_comp[1:3])), "costado")
  expect_identical(.lam_radar_disposicion(.mp_espec(grupos = .mp_seis, ejes = .mp_comp8)), "siguiente")
  e <- .mp_espec(); e$con_tabla <- FALSE
  expect_identical(.lam_radar_disposicion(e), "sin_tabla")
  for (k in 3:8) for (ejes in list(.mp_comp[1:3], .mp_comp, .mp_comp8)) {
    expect_true(.lam_radar_cabe(.mp_espec(grupos = .mp_ocho[1:k], ejes = ejes)), info = paste(k, "públicos,", length(ejes), "criterios"))
  }
})

test_that("con 6 públicos y 8 criterios largos la tabla va en la lámina siguiente, con el mismo título, la franja y las mismas cifras", {
  skip_if_not_installed("officer")
  e <- .mp_espec(grupos = .mp_seis, ejes = .mp_comp8)
  doc <- .mp_doc(); n0 <- length(doc)
  o <- suppressMessages(.lam_laminas_radar(doc, e, "Formulación del perfil de egreso", ante = "Radar", folio = 7L, base = "Base: 51 docentes"))
  expect_identical(o$partes, 2L)
  x <- .mp_xmls(o$doc, n0)
  expect_length(x, 2L)
  # Primera: el radar solo, centrado, sin tabla.
  expect_length(xml2::xml_find_all(x[[1]], "//a:tbl"), 0L)
  expect_true("prosecnur:grafico:radar" %in% xml2::xml_attr(xml2::xml_find_all(x[[1]], "//p:cNvPr"), "name"))
  # Segunda: la tabla, con el mismo título, la franja de color y la leyenda de la tabla al costado.
  expect_true(all(vapply(x, function(s) "Formulación del perfil de egreso" %in% .mp_textos(s), TRUE)))
  expect_false(any(grepl("(cont.)", .mp_textos(x[[2]]), fixed = TRUE)))
  filas <- lapply(xml2::xml_find_all(x[[2]], "//a:tbl//a:tr"), function(f) gsub("\\s+", " ", xml2::xml_text(xml2::xml_find_all(f, "./a:tc"))))
  cuerpo <- do.call(rbind, filas[vapply(filas, function(f) f[1] %in% .mp_comp8, TRUE)])
  expect_identical(cuerpo[, 1], .mp_comp8)
  expect_identical(unname(cuerpo[, -1]), unname(e$cifras))
  nm <- xml2::xml_attr(xml2::xml_find_all(x[[2]], "//p:cNvPr"), "name")
  expect_equal(sum(nm == "leyenda:texto"), 6L)
  # Una franja por público; la de uno con trazo discontinuo va en tres tramos (lamina_radar_trazos.R).
  expect_equal(sum(nm == "radar:franja"), 6L + 2L * sum(.lam_radar_discontinuos(e$colores[e$grupos])))
  sz <- as.numeric(xml2::xml_attr(xml2::xml_find_all(x[[2]], "//a:tbl//a:rPr"), "sz"))
  expect_true(length(sz) > 0 && all(sz >= 1200))
  expect_true("Base: 51 docentes" %in% .mp_textos(x[[2]]))
  expect_equal(nrow(.lam_verificar_geometria(local({ out <- tempfile(fileext = ".pptx"); print(o$doc, target = out); out }))), 0L)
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
       datos = .radar_mb_datos(vars, "3,4", list(data_sources = data_sources, inst_sources = instrument_sources), decimales = 0L))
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

test_that("5 públicos: radar y tabla lado a lado con cifras de 12 pt o más, ejes enteros partidos", {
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
  sz <- as.numeric(xml2::xml_attr(xml2::xml_find_all(x, "//a:tbl//a:rPr"), "sz"))
  expect_gte(t$pt, 12); expect_true(length(sz) > 0 && all(sz == 100 * t$pt))
  # Con 5 de nombre largo y con 6 también.
  expect_true(.lam_radar_angosta_cabe(.mp_espec(grupos = .mp_largos)))
  expect_true(.lam_radar_angosta_cabe(.mp_espec(grupos = .mp_seis)))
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
    expect_gte(t5$pt, 12); expect_lte(t5$pt, t4$pt)
  }
  # Con 4 la tabla conserva la letra mayor: solo se achica cuando hace falta.
  expect_equal(.lam_radar_tabla_lugar(.mp_espec(grupos = .mp_publicos[1:4]))$pt, 15)
})

test_that("las cifras de los anillos no van encima de una serie y se leen al menos dos", {
  # Con cinco públicos, "60%" y "70%" tapaban las líneas; con cinco criterios solo se leía el primer anillo.
  for (g in list(.mp_publicos[1:3], .mp_publicos)) for (n in 5:6) {
    e <- .mp_espec(grupos = g, ejes = .mp_comp[seq_len(n)])
    set.seed(n); e$valores[] <- stats::runif(length(e$valores), 0.57, 0.83); e$lo <- 50; e$hi <- 90; e$anillos <- c(60, 70, 80, 90)
    G <- .lam_radar_nat_geom(e, c(0.5, 1.7, 6, 4.6)); rr <- function(v) pmin(1, pmax(0, (v - e$lo) / (e$hi - e$lo)))
    niv <- .lam_radar_nat_niveles(e, G, rr, 10)
    expect_gte(nrow(niv), 2L)
    for (s in e$grupos) {
      f <- rr(100 * e$valores[, s]) * G$r; x <- G$cx + f * cos(G$ang); y <- G$cy - f * sin(G$ang); k <- c(seq_along(x)[-1], 1L)
      for (t in seq(0, 1, 0.05)) for (i in seq_len(nrow(niv))) {
        px <- x + t * (x[k] - x); py <- y + t * (y[k] - y)
        expect_false(any(px > niv$x[i] & px < niv$x[i] + niv$w[i] & abs(py - niv$y[i]) < 10 * 1.2 / 72 / 2))
      }
    }
  }
})

test_that("dos cifras de la escala no quedan pegadas en el mismo renglón", {
  # "90%" y "100%" a 0.06 in, a un lado del centro, se leían como una sola cifra.
  e <- .mp_espec(grupos = .mp_publicos[1:3], ejes = .mp_comp[1:6]); e$lo <- 60; e$hi <- 100; e$anillos <- c(70, 80, 90, 100)
  G <- .lam_radar_nat_geom(e, c(0.5, 1.7, 5.6, 4.4)); rr <- function(v) pmin(1, pmax(0, (v - e$lo) / (e$hi - e$lo)))
  for (s in c(11, 17, 23, 26)) {
    set.seed(s); e$valores[] <- stats::runif(length(e$valores), 0.65, 0.85)
    d <- .lam_radar_nat_niveles(e, G, rr, 10); expect_gte(nrow(d), 3L)
    for (i in seq_len(nrow(d))[-1]) for (j in seq_len(i - 1L))
      expect_true(max(d$x[i] - d$x[j] - d$w[j], d$x[j] - d$x[i] - d$w[i]) >= 0.11 || abs(d$y[i] - d$y[j]) >= 10 * 1.2 / 72 + 0.02)
  }
})

test_that("entre dos lados con las mismas cifras gana el que no deja ninguna pegada a una serie", {
  # "90%" quedaba a menos de 1 mm de dos líneas, en el lado de siempre, y otro lado lo recibía con aire.
  e <- .mp_espec(grupos = .mp_publicos[1:3], ejes = .mp_comp[1:6]); e$lo <- 60; e$hi <- 100; e$anillos <- c(70, 80, 90, 100)
  G <- .lam_radar_nat_geom(e, c(0.5, 1.7, 5.6, 4.4)); rr <- function(v) pmin(1, pmax(0, (v - e$lo) / (e$hi - e$lo)))
  set.seed(6); e$valores[] <- stats::runif(length(e$valores), 0.65, 0.95)
  d <- .lam_radar_nat_niveles(e, G, rr, 10); expect_gte(nrow(d), 3L); expect_false(any(d$justo))
})

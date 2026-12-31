# Las normas de la lámina de escala en combinación (ADR 0164): número de afirmaciones y de públicos, cifras chicas, textos
# largos, título de varias líneas, varios bloques y ajustes del proyecto. Se mide la lámina escrita. Un caso que falla dice
# qué norma se rompió y en qué lámina.

.nor_memo <- new.env(parent = emptyenv())   # el mismo caso con los mismos ajustes se escribe una vez
.nor_correr <- function(n, publicos = 0L, chica = TRUE, largo = FALSE, titulo = "Tres de cada cuatro estudiantes valoran la información") {
  k <- paste(n, publicos, chica, paste(largo, collapse = ""), titulo, getOption("prosecnur.grosor_piso_cm", "sin"))
  if (is.null(.nor_memo[[k]])) .nor_memo[[k]] <- .nor_escribir(n, publicos, chica, largo, titulo)
  .nor_memo[[k]]
}
.nor_escribir <- function(n, publicos, chica, largo, titulo) {
  e <- .nor_espec(n, publicos, chica, largo)
  o <- suppressMessages(.lam_laminas_escala(.nor_doc(), e, titulo, base = "Base: 172 encuestados", folio = 1))
  textos <- c(paste0(.nor_txt[seq_len(n)], ifelse(rep_len(largo, n), .nor_cola, "")), if (publicos) .nor_pub[seq_len(publicos)])
  list(partes = o$partes, laminas = .nor_laminas(o),
       mal = .nor_revisar(.nor_laminas(o), n * max(1L, publicos), textos, .nor_cifras(e), una_afirmacion = n == 1L && publicos > 0L))
}
.nor_firma <- function(laminas) lapply(laminas, function(f) round(as.matrix(f[f$nombre == "segmento", c("x", "y", "w", "h")]), 3))

test_that("toda combinación de afirmaciones, públicos, cifras chicas y largo del texto cumple las normas", {
  # Una afirmación de un público va por categorías y tiene sus propias normas (test-lamina-un-solo-publico.R).
  casos <- rbind(expand.grid(n = c(2:7, 9), publicos = 0L, chica = c(FALSE, TRUE), largo = c(FALSE, TRUE)),
                 expand.grid(n = 1L, publicos = c(2L, 5:9), chica = c(FALSE, TRUE), largo = FALSE),
                 merge(data.frame(n = c(2L, 3L, 2L, 4L, 2L), publicos = c(2L, 2L, 3L, 2L, 5L)), expand.grid(chica = TRUE, largo = c(FALSE, TRUE))))
  mal <- unlist(lapply(seq_len(nrow(casos)), function(i) {
    q <- casos[i, ]; r <- .nor_correr(q$n, q$publicos, q$chica, q$largo)
    if (length(r$mal)) sprintf("%d afirmaciones, %d públicos, cifra chica %s, texto largo %s: %s", q$n, q$publicos, q$chica, q$largo, r$mal)
  }))
  expect_identical(as.character(mal), character(0))
})

test_that("hasta seis barras con textos cortos van en una sola lámina, y la más llena no pasa a dos por las cifras chicas", {
  for (n in 1:6) for (chica in c(FALSE, TRUE)) expect_identical(.nor_correr(n, chica = chica)$partes, 1L)
  for (p in 2:9) expect_identical(.nor_correr(1L, p)$partes, 1L)
})

test_that("un título de tres líneas baja el gráfico sin romper ninguna norma", {
  largo <- paste(rep("Tres de cada cuatro estudiantes valoran cómo informan las autoridades y piden", 3), collapse = " ")
  for (n in c(2L, 4L, 6L)) expect_identical(.nor_correr(n, titulo = largo)$mal, character(0))
  expect_identical(.nor_correr(1L, 7L, titulo = largo)$mal, character(0))
})

test_that("un ajuste del proyecto no adelgaza la barra: el informe con el grosor en 0.35 o en 0 sale igual que sin declararlo", {
  for (q in list(c(4L, 0L), c(6L, 0L), c(1L, 7L))) {
    sin <- .nor_firma(.nor_correr(q[1], q[2])$laminas)
    for (piso in c(0, 0.35)) { op <- options(prosecnur.grosor_piso_cm = piso); con <- .nor_firma(.nor_correr(q[1], q[2])$laminas); options(op); expect_equal(con, sin) }
  }
})

test_that("dos láminas con las mismas barras miden lo mismo aunque una lleve cifras chicas o textos largos", {
  alto <- function(...) unique(unlist(lapply(.nor_correr(...)$laminas, function(f) round(f$h[f$nombre == "segmento"] * 2.54, 2))))
  for (n in 2:4) expect_equal(unique(c(alto(n, chica = FALSE), alto(n, chica = TRUE), alto(n, largo = TRUE))), 1.30)
  for (n in 5:6) expect_equal(unique(c(alto(n, chica = FALSE), alto(n, chica = TRUE))), 1.12)
})

test_that("la separación es la misma entre todas las barras aunque los enunciados tengan distinto alto o solo una lleve cifra chica", {
  huecos <- function(...) unlist(lapply(.nor_correr(...)$laminas, function(f) {
    y <- sort(unique(round(f$y[f$nombre == "segmento"], 3))); d <- diff(y); if (length(d) > 1L) max(d) - min(d)
  }))
  for (largo in list(c(TRUE, FALSE, FALSE, FALSE), c(FALSE, FALSE, TRUE, FALSE, FALSE))) expect_lt(max(huecos(length(largo), largo = largo)), 0.01)
  for (n in 3:6) expect_lt(max(huecos(n)), 0.01)
  expect_lt(max(huecos(1L, 6L)), 0.01)
})

test_that("entre dos afirmaciones de varios públicos quedan 1.40 cm: cede el aire entre públicos o la lámina se parte", {
  # Contabilidad y Arte (22-12): al juntar láminas partidas la separación entre temas bajaba a 0.95 cm (B2 de verificar_mazo).
  revisar <- function(f, publicos) {
    s <- f[f$nombre == "segmento", ]; hueco <- (diff(sort(unique(round(s$y, 3)))) - s$h[1]) * 2.54
    entre <- seq_along(hueco) %% publicos == 0L
    if (!any(entre)) return(invisible())
    expect_gte(min(hueco[entre]), 1.40); expect_lt(max(hueco[!entre]), min(hueco[entre]))
    p <- f[f$nombre == "premisa" & f$tipo == "texto", ]; p <- p[order(p$y), ]
    expect_gte(min(p$y[-1] - (p$y + p$h)[-nrow(p)]), .std_rep("entre_textos_visible") - 0.005)   # ni se tocan dos enunciados largos
  }
  for (caso in list(c(3L, 2L), c(2L, 3L), c(2L, 2L))) for (chica in c(TRUE, FALSE)) {
    f <- .nor_laminas(suppressMessages(.lam_laminas_escala(.nor_doc(), .nor_espec(caso[1], caso[2], chica = chica), "Gestión", folio = 1)))
    expect_length(f, 1L); revisar(f[[1]], caso[2])
  }
  # Con enunciados de ocho líneas no hay alto para tres afirmaciones: van en dos láminas, no apretadas en una.
  e <- .nor_espec(3L, 2L, largo = TRUE, cola = paste0(.nor_cola, " y de los equipos de apoyo que trabajan en cada una de las sedes"))
  f <- .nor_laminas(suppressMessages(.lam_laminas_escala(.nor_doc(), e, "Gestión", folio = 1)))
  expect_length(f, 2L); for (x in f) revisar(x, 2L)
})

test_that("un enunciado muy largo no adelgaza las barras de su lámina: llevan el grosor que les toca o la lámina se parte", {
  # Arte p15 (23-12): con cuatro barras y un enunciado de nueve líneas salían a 1.12 cm; las demás de cuatro barras, a 1.30.
  t <- function(lineas) list(hn = lineas * 0.235, nf = 1, chica = TRUE, lab = 0.34)
  for (y0 in c(1.35, 1.7, 2.1)) for (l in 2:12) for (l2 in c(2, 4, 6)) {
    r <- .lam_reparto_decidir(list(list(titulo_alto = 0, con_box = TRUE, leyenda_filas = 0L, temas = list(t(l), t(l2), t(2), t(2)))), y0, .lam_piso_leyenda())
    if (r$cabe) expect_equal(r$g * 2.54, 1.30)
  }
  f <- .nor_laminas(suppressMessages(.lam_laminas_escala(.nor_doc(), .nor_espec(4L, 2L, largo = c(TRUE, FALSE, FALSE, TRUE)), .nor_txt[1], folio = 1)))
  expect_true(all(vapply(f, function(x) abs(max(x$h[x$nombre == "segmento"]) * 2.54 - 1.30) < 0.01, TRUE)))
})

test_that("con subtítulo el enunciado va sin negrita y se mide sin negrita", {
  # La medida contaba la negrita aunque la lámina no la llevara: sobraban líneas y las barras quedaban desiguales.
  p <- .lam_escala_premisas(.nor_espec(4L, largo = TRUE), negrita = FALSE)[[1]]; b <- .lam_escala_premisas(.nor_espec(4L, largo = TRUE))[[1]]
  expect_identical(.lam_alto_premisa_txt(p$texto, 3.3, p$negrita), unname(.lam_alto_tinta(p$texto, 3.3, .std_pt("enunciado"), FALSE)[[1]]))
  expect_lt(.lam_ancho_tinta(p$texto, 14, FALSE), .lam_ancho_tinta(b$texto, 14, TRUE))
  f <- .nor_laminas(suppressMessages(.lam_laminas_escala(.nor_doc(), .nor_espec(4L, largo = TRUE), "Gestión", sub = "Docentes", folio = 1)))[[1]]
  t <- f[f$nombre == "premisa", ]
  expect_false(any(t$bold))
  expect_equal(t$h, vapply(seq_len(nrow(t)), function(i) .lam_alto_tinta(t$texto[i], t$w[i], t$pt[i], FALSE)[[1]], 0), tolerance = 0.01, ignore_attr = TRUE)
})

test_that("varios bloques en una lámina cumplen las mismas normas", {
  bloque <- function(n, tag, ...) list(espec = .nor_espec(n, prefijo = paste0(tag, ". "), ...), titulo = paste("Bloque", tag))
  casos <- list(list(bloque(1, "A"), bloque(1, "B")), list(bloque(2, "A"), bloque(2, "B")), list(bloque(3, "A"), bloque(3, "B", chica = FALSE)),
                list(bloque(4, "A", largo = TRUE), bloque(4, "B")), list(bloque(2, "A"), bloque(2, "B"), bloque(2, "C")), list(bloque(7, "A")))
  for (bl in casos) {
    o <- suppressMessages(.lam_laminas_multilista(.nor_doc(), list(bloques = bl), "Recursos de apoyo", base = "Base: 172 encuestados", folio = 1))
    n <- vapply(bl, function(b) nrow(b$espec$filas), 1L)
    textos <- unlist(lapply(bl, function(b) c(b$titulo, as.character(vapply(.lam_escala_premisas(b$espec), `[[`, "", "texto")))))
    expect_identical(.nor_revisar(.nor_laminas(o), sum(n), textos, unlist(lapply(bl, function(b) .nor_cifras(b$espec)))), character(0))
  }
})

test_that("la revisión reconoce los defectos que llegaron a los informes", {
  r <- .nor_correr(6L); buena <- r$laminas; e <- .nor_espec(6L); textos <- .nor_txt[1:6]; cifras <- .nor_cifras(e)
  con <- function(cambio) .nor_revisar(list(cambio(buena[[1]])), 6L, textos, cifras)
  expect_identical(con(identity), character(0))
  expect_match(con(function(f) { s <- f$nombre == "segmento"; f$h[s] <- 0.61 / 2.54; f }), "barra de 0.61 cm", all = FALSE)       # Acreditación, 22-12
  expect_match(con(function(f) { s <- which(f$nombre == "segmento")[1]; f$h[s] <- 1.30 / 2.54; f }), "distinto grosor", all = FALSE)
  expect_match(con(function(f) { s <- f$nombre == "cifra"; f$pt[s] <- 9; f }), "letra de cifra a 9.0 pt", all = FALSE)
  expect_match(con(function(f) f[-which(f$nombre == "cifra_fuera")[1], ]), "faltan cifras", all = FALSE)
  expect_match(con(function(f) f[!(f$nombre == "segmento" & f$y == max(f$y[f$nombre == "segmento"])), ]), "5 barras escritas de 6", all = FALSE)
  expect_match(con(function(f) { s <- grepl("^leyenda", f$nombre); f$y[s] <- f$y[s] - 0.9; f }), "la leyenda toca", all = FALSE)
  expect_match(con(function(f) { s <- f$nombre == "premisa"; f$w[s] <- 0.9; f }), "se parte en su cuadro", all = FALSE)            # "Administrativo / s"
  expect_match(con(function(f) { s <- f$nombre == "cifra_fuera"; f$y[s] <- f$y[s] - 0.12; f }), "más cerca de la barra de arriba", all = FALSE)   # nueve públicos
})

test_that("una afirmación de dos líneas comparada por públicos no pisa la cifra chica de la primera barra", {
  # La afirmación encabeza la escala y crece hacia arriba: su segunda línea caía sobre la cifra (2026-12-28).
  for (p in c(2L, 4L)) {
    r <- .nor_correr(1L, p, largo = TRUE); f <- r$laminas[[length(r$laminas)]]; tema <- f[f$nombre == "premisa", ]
    expect_identical(r$mal, character(0), info = p); expect_equal(nrow(tema), 1L)
    lin <- .lam_lineas_tinta(tema$texto, tema$w, .std_pt("enunciado"), TRUE); expect_gte(lin, 2L)
    fin <- tema$y + 0.05 + lin * .std_pt("enunciado") * 1.2 / 72
    barra <- f[f$nombre == "segmento", ]; barra <- barra[barra$y == min(barra$y), ]
    chica <- f[grepl("^[0-9]+%$", f$texto) & f$y + f$h <= min(barra$y) + 0.1 & f$x >= min(barra$x) - 0.4, ]
    expect_gt(nrow(chica), 0L); expect_lte(fin, min(chica$y) + 0.06)
  }
})

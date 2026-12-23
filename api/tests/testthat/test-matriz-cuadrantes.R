source("setup-load-all.R")

# G16 (Gonzalo, 2026-10-13: «Sí, vamos con matriz de cuadrantes»): cada tema con dos medidas que el estudio ya tiene; la
# app no calcula ninguna. Lámina 91 del recetario.
.mc_sources <- function() {
  n <- 100
  d1 <- data.frame(a = c(rep("4", 80), rep("1", 20)), b = c(rep("4", 30), rep("1", 70)), stringsAsFactors = FALSE)
  d2 <- data.frame(a = c(rep("4", 60), rep("1", 40)), b = c(rep("4", 90), rep("1", 10)), stringsAsFactors = FALSE)
  inst <- list(survey = data.frame(name = c("a", "b"), type = "select_one esc", label = c("Pregunta A", "Pregunta B"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "esc", name = c("1", "4"), label = c("Nada", "Mucho"), stringsAsFactors = FALSE))
  list(data_sources = list(docentes = d1, estudiantes = d2), inst_sources = list(docentes = inst, estudiantes = inst))
}

test_that("cada medida se calcula en su base y la base de la lámina dice el n de cada una", {
  src <- .mc_sources()
  d <- .matriz_cuadrantes_datos(list(A = c("docentes$a", "estudiantes$a"), B = c("docentes$b", "estudiantes$b")), "4", "4", src)
  expect_equal(d$x, c(80, 30)); expect_equal(d$y, c(60, 90))
  expect_identical(.matriz_cuadrantes_base(d), "Base: 100 docentes y 100 estudiantes.")
  expect_identical(.matriz_cuadrantes_eje("Docentes", "docentes$a", "4", src), "Docentes: Mucho")
})

test_that("las líneas cortan en el promedio o en el valor declarado; los cuadrantes neutros salvo que se nombren", {
  d <- data.frame(tema = c("A", "B", "C"), x = c(80, 30, 60), y = c(60, 90, 20))
  e <- attr(graficar_matriz_cuadrantes(d), "pulso_espec")
  expect_equal(c(e$cx, e$cy), c(mean(d$x), mean(d$y)))
  expect_identical(e$cuadrante, c("arriba_der", "arriba_izq", "abajo_der"))
  expect_identical(e$nombres$arriba_der, "Altos en ambos")
  e2 <- attr(graficar_matriz_cuadrantes(d, linea_x = 50, linea_y = 50, nombres = list(arriba_izq = "Prioridad")), "pulso_espec")
  expect_equal(c(e2$cx, e2$cy), c(50, 50)); expect_identical(e2$nombres$arriba_izq, "Prioridad"); expect_identical(e2$linea, "valor")
})

test_that("el constructor pide dos preguntas por tema y las respuestas de cada indicador", {
  el <- p_matriz_cuadrantes(list(A = list("docentes$a", "estudiantes$a")), corte_x = list("4"), corte_y = "4,5")
  expect_identical(el$corte_y, "4,5"); expect_identical(el$destacado, "arriba_izq")
  expect_error(p_matriz_cuadrantes(list(A = "docentes$a"), "4", "4"), "dos preguntas")
  expect_error(p_matriz_cuadrantes(list(A = c("x$a", "y$a")), "", "4"), "respuestas")
  expect_error(p_matriz_cuadrantes(list(A = c("x$a", "y$a")), "4", "4", linea = "valor"), "dónde corta")
})

test_that("la lámina 91 sale en piezas: puntos, nombres de cuadrantes, lista del destacado; nombres que se pisan se avisan", {
  skip_if_not_installed("officer")
  d <- data.frame(tema = c("Salud", "Bienestar", "Cultura", "Trámites"), x = c(30, 80, 45, 60), y = c(85, 70, 40, 30))
  e <- attr(graficar_matriz_cuadrantes(d, eje_x = "Docentes", eje_y = "Estudiantes", nombre_x = "Docentes", nombre_y = "Estudiantes"), "pulso_espec")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp") %||% "")
  skip_if(length(doc) < 0)
  avisos <- character(0)
  o <- withCallingHandlers(.lam_laminas_cuadrantes(doc, e, titulo = "Matriz"), message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  x <- paste(readLines(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))), warn = FALSE), collapse = "")
  expect_match(x, 'name="prosecnur:grafico:cuadrantes"', fixed = TRUE)
  expect_match(x, "Altos en ambos", fixed = TRUE)
  expect_match(x, ">Salud<", fixed = TRUE)
  expect_false(any(grepl("se pisan", avisos)))
  # Seis nombres largos con sus puntos juntos se separan con su línea guía; con cuarenta alguno no encuentra lugar libre y
  # la lámina lo avisa (no se acortan solos).
  largos <- data.frame(tema = paste("Estoy satisfecho(a) con la calidad del servicio número", 1:40), x = 50 + (1:40) / 10, y = 50 + (1:40) / 10)
  e3 <- attr(graficar_matriz_cuadrantes(largos), "pulso_espec")
  px <- function(v) 1.2 + 7.2 * (v - e3$lim_x[1]) / diff(e3$lim_x); py <- function(v) 2.1 + 3.7 * (e3$lim_y[2] - v) / diff(e3$lim_y)
  u <- .lam_cuadrantes_rotulos(e3, px, py, 1.2, 7.2, 2.1, 3.7)
  expect_true(any(vapply(u, function(r) r$choques > 0, logical(1))))
})

test_that("F3.4: el rótulo de las líneas, la unidad de cada eje y la cifra ya formateada viajan en la espec", {
  skip_if_not_installed("officer")
  d <- data.frame(tema = c("A", "B", "C"), x = c(80, 30, 60), y = c(60, 90, 20), cifra_x = c("80.0", "30.0", "60.0"),
                  cifra_y = c("60.0", "90.0", "20.0"))
  e <- attr(graficar_matriz_cuadrantes(d, linea_x = 55, linea_y = 50, rotulo_linea = "Total", unidad_x = "", unidad_y = ""), "pulso_espec")
  expect_identical(e$rotulo_linea, "Total")
  expect_identical(c(e$unidad_x, e$unidad_y), c("", ""))
  expect_identical(e$cifra_x, d$cifra_x)
  # Sin rótulo ni unidad, la matriz de preguntas sigue igual: "Promedio" y porcentajes.
  e0 <- attr(graficar_matriz_cuadrantes(d[, c("tema", "x", "y")]), "pulso_espec")
  expect_null(e0$rotulo_linea); expect_null(e0$cifra_x); expect_identical(e0$unidad_x, "%")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp") %||% "")
  leer <- function(espec) {
    o <- suppressMessages(.lam_laminas_cuadrantes(doc, espec, titulo = "Matriz"))
    out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    paste(readLines(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))), warn = FALSE), collapse = "")
  }
  e$lista <- TRUE   # la lista es opcional y viene apagada (Gonzalo, 2026-12-20)
  x <- leer(e)
  expect_match(x, ">Total 55<", fixed = TRUE)
  expect_match(x, ">90.0<", fixed = TRUE)   # la lista del destacado escribe la cifra recibida
  expect_false(grepl(">55%<", x, fixed = TRUE))
  expect_match(leer(e0), ">Promedio 57%<", fixed = TRUE)
})

# Verificador F3.4 (2026-12-06): con el corte en 65 de un eje de 60 a 80, el nombre "Alto en el eje vertical" se montaba
# sobre el rótulo "Corte 65". Los nombres, el rótulo de cada línea y las cifras de los ejes no se pisan nunca, con el
# corte cerca de cualquier borde.
.mc_cajas <- function(x) {
  sp <- regmatches(x, gregexpr("<p:sp>.*?</p:sp>", x, perl = TRUE))[[1]]
  nombre <- sub('.*<p:cNvPr id="[0-9]+" name="([^"]+)".*', "\\1", sp)
  num <- function(pat) as.numeric(sub(paste0(".*", pat, '="(-?[0-9]+)".*'), "\\1", sp)) / 914400
  texto <- vapply(regmatches(sp, gregexpr("<a:t>[^<]*</a:t>", sp)), function(t) paste(gsub("</?a:t>", "", t), collapse = " "), "")
  cj <- data.frame(nombre = nombre, texto = texto, l = num("<a:off x"), t = num("<a:off x=\"-?[0-9]+\" y"), w = num("<a:ext cx"),
                   h = num("<a:ext cx=\"-?[0-9]+\" cy"), stringsAsFactors = FALSE)
  # La tinta de cada texto, no su caja: con su tamaño, su negrita y su alineación (márgenes de 0.1 in a los lados y 0.05 arriba).
  pt <- suppressWarnings(as.numeric(sub('.*sz="([0-9]+)".*', "\\1", sp)) / 100)
  negrita <- grepl('b="1"', sp, fixed = TRUE)
  alin <- sub('.*algn="([a-z]+)".*', "\\1", sp)
  ancho <- vapply(seq_along(sp), function(i) if (is.na(pt[i])) 0 else .lam_ancho_tinta(texto[i], pt[i], negrita[i]), 0)
  cj$tinta_l <- ifelse(alin == "ctr", cj$l + cj$w / 2 - ancho / 2, ifelse(alin == "r", cj$l + cj$w - 0.1 - ancho, cj$l + 0.1))
  cj$tinta_r <- cj$tinta_l + ancho
  cj$tinta_t <- cj$t + 0.05; cj$tinta_b <- cj$t + 0.05 + ifelse(is.na(pt), 0, pt * 1.2 / 72)
  cj$ancho <- ancho; cj$pt <- pt
  cj
}

test_that("con el corte cerca de un borde, los nombres de los cuadrantes y el rótulo del corte no se pisan", {
  skip_if_not_installed("officer")
  d <- data.frame(tema = c("Hombre", "Mujer"), x = c(69.5, 68.9), y = c(68, 65.5))
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp") %||% "")
  for (corte in list(c(65, 65), c(75, 75), c(65, 75), c(75, 65))) {   # lo más cerca del borde: el eje deja 5 puntos de aire
    e <- attr(graficar_matriz_cuadrantes(d, linea_x = corte[1], linea_y = corte[2], destacado = "arriba_der",
                                         eje_x = "Gestión financiera", eje_y = "Visión empresarial"), "pulso_espec")
    expect_identical(c(e$lim_x, e$lim_y), c(60, 80, 60, 80))
    o <- suppressMessages(.lam_laminas_cuadrantes(doc, e, titulo = "Matriz"))
    out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    cj <- .mc_cajas(paste(readLines(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))), warn = FALSE), collapse = ""))
    cj <- cj[cj$nombre %in% c("cuadrantes:nombre", "cuadrantes:corte", "cuadrantes:eje_x", "cuadrantes:eje_y",
                              "cuadrantes:lista_titulo", "cuadrantes:tema"), , drop = FALSE]
    expect_equal(sum(cj$nombre == "cuadrantes:corte"), 2L)
    # Cada nombre cabe en una línea de su caja.
    nom <- cj[cj$nombre == "cuadrantes:nombre", ]
    expect_true(all(nom$ancho + 0.2 <= nom$w + 1e-6), info = paste(corte, collapse = "/"))
    for (i in seq_len(nrow(cj) - 1L)) for (j in (i + 1L):nrow(cj)) {
      a <- cj[i, ]; b <- cj[j, ]
      if (a$nombre == b$nombre && a$nombre %in% c("cuadrantes:eje_x", "cuadrantes:eje_y")) next
      pisa <- a$tinta_l < b$tinta_r && b$tinta_l < a$tinta_r && a$tinta_t < b$tinta_b && b$tinta_t < a$tinta_b
      expect_false(pisa, info = sprintf("corte %s: \"%s\" pisa \"%s\"", paste(corte, collapse = "/"), a$texto, b$texto))
    }
  }
})

test_that("sin nombre de medida, cada eje de un público distinto se nombra por su público", {
  expect_identical(.matriz_cuadrantes_publicos(list("estudiantes$g1", "docentes$g1")), list("Estudiantes", "Docentes"))
  expect_null(.matriz_cuadrantes_publicos(list("estudiantes$g1", "estudiantes$g2")))   # misma base: el eje ya se distingue por la pregunta
  expect_null(.matriz_cuadrantes_publicos(list("g1", "g2")))
})

test_that("la matriz sola usa todo el ancho y conserva el resaltado; los cuadrantes nombran al público de cada eje", {
  skip_if_not_installed("officer")
  d <- data.frame(tema = c("A", "B", "C"), x = c(80, 30, 60), y = c(60, 90, 20))
  e <- attr(graficar_matriz_cuadrantes(d, nombre_x = "Estudiantes de pregrado", nombre_y = "Docentes"), "pulso_espec")
  expect_false(isTRUE(e$lista))
  expect_identical(e$nombres$arriba_izq, "Alto en docentes")
  expect_identical(e$nombres$abajo_der, "Alto en estudiantes de pregrado")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- suppressMessages(.lam_laminas_cuadrantes(doc, e, titulo = "Matriz"))
  out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  x <- paste(readLines(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))), warn = FALSE), collapse = "")
  expect_match(x, "cuadrantes:destacado", fixed = TRUE)          # el fondo del cuadrante sigue
  expect_false(grepl("cuadrantes:lista_titulo", x, fixed = TRUE))  # sin lista
  expect_match(x, "F8E3E2|CA5651")                                 # y el coral de sus puntos
  # Sin nombre de eje, los neutros de siempre.
  expect_identical(.cuadrantes_nombres_por_eje()[["arriba_izq"]], "Alto en el eje vertical")
})

test_that("el pie de la matriz nombra a cada público por su rótulo, no por la clave de la base", {
  withr::local_options(prosecnur.rotulos_base = list(est_pre = "Estudiantes de pregrado"))
  d <- data.frame(tema = "A", x = 1, y = 2, nx = 10, ny = 20, base_x = "est_pre", base_y = "docentes")
  expect_identical(.matriz_cuadrantes_base(d), "Base: 10 estudiantes de pregrado y 20 docentes.")
})

test_that("un rótulo no queda tachado por la línea del promedio si tiene otro lugar libre (Acreditación p38)", {
  # Un tema justo sobre la línea horizontal del promedio: centrado en su punto, la línea le pasaba por la mitad.
  espec <- list(temas = c("Ética y ciudadanía", "Investigación"), x = c(60, 80), y = c(70, 85), cx = 70, cy = 70,
                cuadrante = c("abajo_izq", "arriba_der"), destacado = "abajo_der")
  px <- function(v) 1 + (v - 50) / 50 * 8; py <- function(v) 1 + (100 - v) / 50 * 5
  u <- .lam_cuadrantes_rotulos(espec, px, py, xl = 1, wl = 8, yt = 1, hy = 5)
  for (k in seq_along(u)) expect_identical(.lam_cuadrantes_cruza_lineas(u[[k]], px(70), py(70)), 0, info = espec$temas[k])
  expect_identical(u[[1]]$choques, 0)
  # La regla: la línea que sólo pasa por el relleno del cuadro no cuenta.
  expect_identical(.lam_cuadrantes_cruza_lineas(list(l = 0, t = 0, w = 2, h = 0.3), lx = 0.05, ly = 0.02), 0)
  expect_identical(.lam_cuadrantes_cruza_lineas(list(l = 0, t = 0, w = 2, h = 0.3), lx = 1, ly = 0.15), 2)
})

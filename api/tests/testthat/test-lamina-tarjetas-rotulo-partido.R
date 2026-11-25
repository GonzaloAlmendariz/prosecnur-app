source("setup-load-all.R")

# CCSS PPT v7.35, láminas 44 y 54: el último rótulo de grupo de una tarjeta de diferencias salía montado sobre su barra
# ("Algún padre o tutor con estudios universitarios"). El motor cuenta las líneas del rótulo con una holgura del 5 %
# (PowerPoint compone más angosto que la tinta medida) y dibujaba un cuadro que el programa volvía a partir por su
# cuenta: en la frontera, LibreOffice ponía una línea más de las contadas. Ahora el rótulo va partido por el motor y el
# cuadro no lo vuelve a partir, así que lo contado y lo dibujado son lo mismo en cualquier programa.

.rp_tarjeta <- function() list(
  cruce = "primera_gen", fila = "Fines de semana", total = 0.09, fragil = TRUE,
  grupos = data.frame(etiqueta = c("Ningún padre o tutor con estudios universitarios", "Algún padre o tutor con estudios universitarios"),
                      p = c(0.21, 0.01), dir = c("up", "down"), fragil = c(TRUE, TRUE), stringsAsFactors = FALSE))

# Backend que anota cada texto en vez de dibujarlo.
.rp_backend <- function() {
  env <- new.env(); env$txt <- list()
  list(env = env,
       rect = function(...) invisible(NULL), tri = function(...) invisible(NULL),
       txt = function(s, l, t, w, h, size, color, bold = FALSE, align = "left", nombre = "tarjeta:texto", una_linea = FALSE) {
         env$txt[[length(env$txt) + 1L]] <- list(s = s, w = w, h = h, size = size, nombre = nombre, una_linea = una_linea)
       })
}

test_that(".lam_partir_tinta parte en las mismas líneas que cuenta .lam_lineas_tinta", {
  textos <- c("Algún padre o tutor con estudios universitarios", "CP, RR. II., Antropología y Sociología", "Mujer",
              "Ningún padre o tutor con estudios universitarios")
  for (w in c(1.6, 2.2, 2.9, 3.5)) for (x in textos) {
    partido <- strsplit(.lam_partir_tinta(x, w, 10, TRUE), "\n", fixed = TRUE)[[1]]
    expect_identical(length(partido), as.integer(.lam_lineas_tinta(x, w, 10, TRUE)), info = paste(x, w))
    expect_identical(paste(partido, collapse = " "), x)   # no pierde ni cambia palabras
  }
})

test_that("el cuadro de texto que no parte lleva wrap none y un salto por cada línea; el de siempre no cambia", {
  lz <- .lam_lienzo(); .lam_txt(lz, "uno dos\ntres", 0, 0, 2, 0.4, 10, una_linea = TRUE)
  xml <- lz$formas[[1]]
  expect_match(xml, 'wrap="none"', fixed = TRUE)
  expect_identical(lengths(regmatches(xml, gregexpr("<a:br>", xml, fixed = TRUE))), 1L)
  expect_match(xml, "<a:t>uno dos</a:t>", fixed = TRUE); expect_match(xml, "<a:t>tres</a:t>", fixed = TRUE)
  lz2 <- .lam_lienzo(); .lam_txt(lz2, "uno dos tres", 0, 0, 2, 0.4, 10)
  expect_match(lz2$formas[[1]], 'wrap="square"', fixed = TRUE)
  expect_false(grepl("<a:br>", lz2$formas[[1]], fixed = TRUE))
})

test_that("el rótulo de grupo se dibuja con las líneas que el motor contó, en la tarjeta ancha y en la angosta", {
  for (w in c(3.4, 1.9)) {   # la tarjeta junto a la barra (lámina 44) y la del panel de dos columnas (lámina 54)
    t <- .rp_tarjeta(); b <- .rp_backend()
    h <- .lam_tarjeta_alto(t, w, tipo = "multiple")
    .lam_tarjeta_dibujar(b, t, list(l = 0, t = 0, w = w, h = h), "Estudios de padres", tipo = "multiple")
    rot <- Filter(function(x) identical(x$nombre, "tarjeta:grupo:rotulo"), b$env$txt)
    expect_length(rot, 2L)
    m <- .lam_tarjeta_medidas(w, t$grupos$etiqueta)
    for (r in rot) {
      lineas <- strsplit(r$s, "\n", fixed = TRUE)[[1]]
      original <- t$grupos$etiqueta[match(paste(lineas, collapse = " "), t$grupos$etiqueta)]
      expect_false(is.na(original))
      expect_true(r$una_linea)                                               # el cuadro no vuelve a partir
      expect_identical(length(lineas), .lam_tarjeta_lineas_nombre(original, m))   # lo dibujado es lo contado
      expect_equal(r$h, length(lineas) * m$pt_nombre * 1.2 / 72)             # y el alto reservado es el de esas líneas
    }
  }
  # El caso de la lámina 44: los dos rótulos miden más que la caja (3.12 in) y se cuentan como una línea.
  m <- .lam_tarjeta_medidas(3.4, .rp_tarjeta()$grupos$etiqueta)
  expect_gt(.lam_ancho_tinta("Algún padre o tutor con estudios universitarios", m$pt_nombre, TRUE), m$wi)
  expect_identical(.lam_tarjeta_lineas_nombre("Algún padre o tutor con estudios universitarios", m), 1L)
})

# ---- Leyenda del resumen ejecutivo ----------------------------------------------------------------------------------

# Regla del informe de CCSS: en el resumen ejecutivo solo van las diferencias de 99 % de confianza. Una lámina que ya no
# muestra ninguna de 95 % no la ofrece en su leyenda (Gonzalo, 2026-11-25).
test_that("la leyenda de diferencias deja fuera el nivel frágil cuando la página no muestra ninguno", {
  nombres <- function(lz) unlist(regmatches(unlist(lz$formas), gregexpr('name="leyenda:[^"]+"', unlist(lz$formas))))
  con <- .lam_lienzo(); .lam_dif_leyenda(con, 0.5, 6.5)
  sin <- .lam_lienzo(); .lam_dif_leyenda(sin, 0.5, 6.5, con_fragiles = FALSE)
  expect_true(any(grepl("leyenda:95", nombres(con))))
  expect_false(any(grepl("leyenda:95", nombres(sin))))
  expect_true(any(grepl("leyenda:99", nombres(sin))))
  expect_false(any(grepl("95%", unlist(sin$formas), fixed = TRUE)))
})

test_that("una página del resumen sabe si muestra alguna diferencia frágil", {
  firme <- list(capitulos = list(list(cifras = list(list(comparacion = list(partes = list(list(texto = "A 52%", dir = "up", fragil = FALSE))))))))
  fragil <- firme; fragil$capitulos[[1]]$cifras[[1]]$comparacion$partes[[1]]$fragil <- TRUE
  expect_false(.lam_halla_res_hay_fragiles(firme))
  expect_true(.lam_halla_res_hay_fragiles(fragil))
  expect_false(.lam_halla_res_hay_fragiles(list()))
})

# La estrella del emblema de PULSO y de la PUCP va siempre clara (Gonzalo, 2026-12-22): sobre fondo claro es un hueco
# del emblema relleno; sobre fondo oscuro, una figura blanca del emblema de contorno.

.lpe_inst <- function(...) file.path("..", "..", "inst", ...)

# Alfa en el centro de la estrella y en el cielo a su izquierda, a partir de la caja del emblema.
.lpe_estrella <- function(px) {
  a <- if (length(dim(px)) == 3L && dim(px)[3] %in% c(2L, 4L)) px[, , dim(px)[3]] else 1 - px[, , 1]
  col <- which(apply(a, 2, max) > 0.3)
  fin <- which(diff(col) > 1L)
  cols <- col[seq_len(if (length(fin)) fin[[1]] else length(col))]
  filas <- which(apply(a[, cols], 1, max) > 0.3)
  en <- function(fx, fy) a[min(filas) + round(fy * length(filas)), min(cols) + round(fx * length(cols))]
  list(estrella = max(outer(c(0.285, 0.295, 0.305), c(0.295, 0.31), Vectorize(en))),
       estrella_min = min(outer(c(0.285, 0.295), c(0.295, 0.305), Vectorize(en))), cielo = en(0.15, 0.40))
}

test_that("los logos para fondo claro llevan la estrella hueca en el emblema relleno", {
  skip_if_not_installed("png")
  for (f in c(.lpe_inst("estandar", "logos", c("logo_pulso.png", "logo_pucp.png")), .lpe_inst("hojas_ruta", "assets", "logo_pulso.png"),
              .lpe_inst("ppt_assets", "brand", "pulso-pucp", c("navy.png", "black.png")))) {
    m <- .lpe_estrella(png::readPNG(f))
    expect_lt(m$estrella_min, 0.2, label = f)
    expect_gt(m$cielo, 0.8, label = f)
  }
})

test_that("los logos para fondo oscuro llevan la estrella blanca en el emblema de contorno", {
  skip_if_not_installed("png")
  for (f in c(.lpe_inst("ppt_assets", "brand", "pulso-pucp", "white.png"), .lpe_inst("estandar", "logos", "emblema_blanco.png"))) {
    m <- .lpe_estrella(png::readPNG(f))
    expect_gt(m$estrella, 0.8, label = f)
    expect_lt(m$cielo, 0.2, label = f)
  }
})

test_that("ninguna plantilla de PowerPoint trae el emblema de contorno en azul", {
  skip_if_not_installed("png")
  for (p in list.files(.lpe_inst("plantillas"), "[.]pptx$", full.names = TRUE)) {
    dir <- withr::local_tempdir()
    utils::unzip(p, exdir = dir)
    for (img in list.files(file.path(dir, "ppt", "media"), "[.]png$", full.names = TRUE)) {
      px <- png::readPNG(img)
      if (length(dim(px)) != 3L || !dim(px)[3] %in% c(2L, 4L)) next
      # Emblema en negativo: el complemento de la tinta dentro del círculo se parece al relleno.
      a <- px[, , dim(px)[3]]
      col <- which(apply(a, 2, max) > 0.3)
      fin <- which(diff(col) > 1L)
      if (!length(fin)) next
      cols <- col[seq_len(fin[[1]])]
      filas <- which(apply(a[, cols, drop = FALSE], 1, max) > 0.3)
      if (length(cols) < 24L || abs(length(cols) / length(filas) - 1) > 0.08) next
      disco <- outer(seq(-1, 1, length.out = length(filas)), seq(-1, 1, length.out = length(cols)), function(y, x) x^2 + y^2 <= 1)
      expect_null(.logo_emblema_buscar((1 - a[filas, cols]) * disco, minimo = 0.6), label = paste(basename(p), basename(img)))
    }
  }
})

test_that("la silueta blanca de un logo con el emblema lo cambia por el de contorno, y otro logo no se toca", {
  skip_if_not_installed("png")
  for (f in .lpe_inst("estandar", "logos", c("logo_pulso.png", "logo_pucp.png"))) {
    s <- .cmail_white_silhouette(png::readPNG(f))
    m <- .lpe_estrella(.logo_emblema_negativo(s))
    expect_gt(m$estrella, 0.8, label = f)
    expect_lt(m$cielo, 0.2, label = f)
  }
  otro <- array(1, c(60, 160, 4)); otro[, , 4] <- 0; otro[10:50, 10:50, 4] <- 1; otro[10:50, 70:150, 4] <- 1
  expect_identical(.logo_emblema_negativo(otro), otro)
})

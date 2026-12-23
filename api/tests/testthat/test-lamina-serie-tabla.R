source("setup-load-all.R")

# Una serie de más de cuatro líneas salía sin ninguna cifra y con seis azules parecidos en la leyenda (Gonzalo,
# 2026-12-23). La tabla bajo el gráfico es la leyenda, como en el radar. lamina_serie_tabla.R.

.st_serie <- function(S, K = 3L) {
  data.frame(eje = rep(.ld_afirmaciones[seq_len(S)], each = K), grupo = rep(c("2018", "2021", "2026", "2027", "2028", "2029")[seq_len(K)], S),
             valor = 40 + (seq_len(S * K) * 7) %% 45, n = 200L, stringsAsFactors = FALSE)
}
.st_lamina <- function(df, ...) {
  e <- attr(graficar_serie_temporal(df, ...), "pulso_espec")
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  o <- .lam_laminas_serie_lineas(doc, e, "Evolución"); out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
  list(espec = e, archivo = out, formas = .lam_geom_formas(xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc))))))
}

test_that("seis series llevan sus cifras en una tabla, cada columna bajo su medición", {
  skip_if_not_installed("officer")
  df <- .st_serie(6L); l <- .st_lamina(df)
  de <- function(n) l$formas[l$formas$nombre == n, , drop = FALSE]
  cif <- de("serie:cifra"); punto <- de("serie:punto")
  expect_equal(nrow(cif), 18L)
  expect_identical(cif$texto, paste0(round(df$valor), "%"))
  centros <- sort(unique(round(cif$x + cif$w / 2, 2)))
  expect_length(centros, 3L)
  expect_true(all(vapply(round(punto$x + punto$w / 2, 2), function(x) min(abs(x - centros)) < 0.02, TRUE)))
  expect_identical(.ld_texto(de("leyenda:texto")$texto), .ld_afirmaciones[1:6])
  expect_equal(nrow(.lam_verificar_geometria(l$archivo)), 0L)
})

test_that("con la tabla el eje abraza los datos por decenas, salvo que el analista lo fije", {
  df <- .st_serie(6L); df$valor <- 51 + df$valor %% 25
  e <- attr(graficar_serie_temporal(df), "pulso_espec")
  expect_identical(e$eje[["lo"]], 40)                                    # con las cifras junto a los puntos hace falta aire
  expect_equal(.lam_serie_tabla_eje(e), c(lo = 50, hi = 80, paso = 10))
  fijo <- attr(graficar_serie_temporal(df, limite_y = c(0, 100)), "pulso_espec")
  expect_equal(.lam_serie_tabla_eje(fijo)[["hi"]], 100); expect_equal(.lam_serie_tabla_eje(fijo)[["lo"]], 0)
})

test_that("desde cinco series cada una lleva un color distinto y no un tono de azul", {
  cinco <- attr(graficar_serie_temporal(.st_serie(5L)), "pulso_espec")$colores
  expect_identical(toupper(unname(cinco)), toupper(unlist(.std_paleta("lineas"), use.names = FALSE)[1:5]))
  expect_length(unique(cinco), 5L)
})

test_that("con dos series que caben las cifras siguen junto a sus puntos, sin tabla", {
  skip_if_not_installed("officer")
  l <- .st_lamina(.st_serie(2L))
  expect_false(.lam_serie_tabla_aplica(l$espec)); expect_false("serie:cebra" %in% l$formas$nombre)
  expect_equal(sum(l$formas$nombre == "serie:cifra"), 6L)
})

test_that("si el gráfico no pide cifras tampoco sale la tabla", {
  e <- attr(graficar_serie_temporal(.st_serie(6L), mostrar_valores = FALSE), "pulso_espec")
  expect_false(.lam_serie_tabla_aplica(e))
})

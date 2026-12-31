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

test_that("la serie con tabla empieza en el margen y ocupa el ancho, como la serie sin tabla", {
  # La columna de nombres de la tabla corría también el gráfico, que empezaba a media lámina (Gonzalo, 2026-12-24).
  skip_if_not_installed("officer")
  ml <- .std_geom("margen_izq"); fin <- .std_geom("ancho") - .std_geom("margen_der")
  for (K in c(3L, 6L)) for (S in c(2L, 6L)) {
    f <- .st_lamina(.st_serie(S, K))$formas; guia <- f[f$nombre == "serie:guia", ]; punto <- f[f$nombre == "serie:punto", ]
    expect_equal(min(guia$x), ml + 0.6, tolerance = 0.01); expect_equal(max(guia$x + guia$w), fin - 0.1, tolerance = 0.01)
    expect_lt(min(punto$x), if (S > 5L) ml + 3.5 else ml + 1.6)      # con la tabla, solo cede lo que miden los nombres
    expect_gt(max(punto$x), fin - 1.6)
  }
})

test_that("los nombres de la tabla no parten una palabra ni tocan la primera cifra, y el gráfico conserva su alto", {
  nombres <- list(c("Docentes", "Estudiantes", "Egresados", "Administrativos", "Empleadores", "Posgrado"), .ld_afirmaciones[1:6])
  for (n in nombres) for (K in c(3L, 8L, 12L)) {
    df <- data.frame(eje = rep(n, each = K), grupo = rep(2011 + seq_len(K), 6L), valor = 50 + (seq_len(6L * K) * 7) %% 30, n = 200L)
    e <- attr(graficar_serie_temporal(df), "pulso_espec"); G <- .lam_serie_tabla_geo(e)
    expect_gte(G$w_nom, max(.lam_ancho_tinta(unlist(strsplit(n, " ")), G$pt)))
    expect_gte(G$XS[1] - G$w_cif / 2 - (G$x_nom + G$w_nom), 0.15)
    expect_gte(G$ybot - G$ytop, 1.9)
  }
})

test_that("la serie de dos mediciones ocupa la lámina de margen a margen", {
  # Empezaba a 3.7 in del borde y terminaba a 3.6 del otro.
  skip_if_not_installed("officer")
  for (S in c("Servicios de tutoría", "Docentes")) {
    e <- attr(graficar_serie_temporal(data.frame(eje = S, grupo = c("Estudiantes 2021", "Estudiantes"), valor = c(64, 83), n = 158L)), "pulso_espec")
    expect_identical(e$tipo, "serie2")
    doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
    o <- .lam_laminas_serie2(doc, e, "Tutoría"); out <- tempfile(fileext = ".pptx"); print(o$doc, target = out)
    f <- .lam_geom_formas(xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(o$doc)))))
    ml <- .std_geom("margen_izq"); fin <- .std_geom("ancho") - .std_geom("margen_der")
    expect_equal(min(f$x[f$nombre == "serie2:cifra_inicial"]), ml, tolerance = 0.02)
    expect_equal(max((f$x + f$w)[f$nombre == "serie2:cifra_final"]), fin, tolerance = 0.02)
    expect_equal(nrow(.lam_verificar_geometria(out)), 0L)
  }
})

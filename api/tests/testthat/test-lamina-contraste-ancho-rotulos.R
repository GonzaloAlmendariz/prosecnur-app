source("setup-load-all.R")

# H4 (Arte, 2026-11-09) y S5 (Gonzalo, 2026-11-09: «sobreestimas el tamaño de las etiquetas del eje, y demasiado»): la
# columna de rótulos del contraste mide lo que piden sus rótulos con la tinta real: en una línea los de largo común
# (hasta 1.5 veces la mediana); el largo se parte en hasta cuatro y el área de puntos se queda con el resto
# (`.lam_rotulos_columna`, lamina_rotulos_columna.R). O2: nunca más que el tope de la casa (lamina_rotulos_tope.R).

.lca_espec <- function(rotulos) {
  n <- length(rotulos)
  d <- data.frame(eje = rep(rotulos, 2), grupo = rep(c("Estudiantes", "Docentes"), each = n),
                  valor = c(seq(60, 85, length.out = n), seq(70, 95, length.out = n)), n_casos = rep(c(279, 115), each = n))
  .espec_contraste(d, base_en = "nota")
}
.lca_lineas <- function(ge) vapply(ge$textos, .lam_rotulo_lineas, 0L, w = ge$m$wrot, size = ge$size)

test_that("O2: rótulos que pasan del tope de la casa van en la columna del inicio común y, si no caben en una línea, en dos", {
  rot <- c("Las autoridades de Formación General son accesibles para realizar cualquier consulta.",
           "Estoy satisfecho(a) con los canales de comunicación que me ofrece la Unidad.",
           "Las autoridades de la Unidad son accesibles para realizar cualquier consulta.", "Servicio de Bienestar Psicológico y salud")
  ge <- .lam_contraste_geom(.lca_espec(rot), titulo = "Contraste de públicos")
  expect_true(ge$cabe)
  # O2 (Gonzalo, 2026-11-09, su resumen revisado a mano): antes iban en una línea con una columna de más de 3.8 in; el
  # área de puntos manda y la columna no pasa del tope de la casa (lamina_rotulos_tope.R).
  expect_equal(ge$m$xl, .lam_inicio_x())   # 2026-12-29: el inicio común reemplaza el tope por familia
  l <- unname(.lca_lineas(ge))
  expect_true(all(l >= 1L & l <= 4L))           # en una línea si cabe en el tope; si no, en dos a cuatro, sin "…"
  expect_false(any(grepl("…", ge$textos, fixed = TRUE)))
  expect_gte(ge$m$xr - ge$m$xl, 6)
})

test_that("un rótulo largo se parte en hasta cuatro líneas y el área de puntos se queda con el resto", {
  largo <- paste("Los(as) estudiantes conocen las instancias a donde deben recurrir si tienen un problema académico o",
                 "administrativo en la Facultad y en el Departamento")
  ge <- .lam_contraste_geom(.lca_espec(c(largo, "Servicio de salud")), titulo = "Contraste de públicos")
  expect_true(ge$cabe)
  expect_gt(ge$m$xr - ge$m$xl, 5)
  l <- unname(.lca_lineas(ge))
  expect_identical(l[2], 1L)
  expect_gte(l[1], 2L)   # O2: en las líneas que pida dentro del tope; más de cuatro, entero y con aviso (S4)
  expect_equal(ge$m$xl, .lam_inicio_x())   # 2026-12-29: el inicio común reemplaza el tope por familia
  expect_false(any(grepl("…", ge$textos, fixed = TRUE)))
})

test_that("con rótulos cortos o medianos el gráfico empieza en el mismo punto, y el área de puntos llega hasta la tabla", {
  # Gonzalo, 2026-12-29: de una lámina a otra el gráfico no cambia de lugar; solo se corre por un texto que no cabe.
  ge <- .lam_contraste_geom(.lca_espec(c("Servicio de salud", "Biblioteca")), titulo = "Contraste de públicos")
  x_de <- function(r) .lam_contraste_geom(.lca_espec(c(r, "Biblioteca")), titulo = "Contraste de públicos")$m$xl
  expect_equal(ge$m$xl, .lam_inicio_corto()); expect_equal(x_de("Grupos de mensajería"), ge$m$xl)
  expect_equal(x_de("Las autoridades son accesibles para cualquier consulta"), .lam_inicio_x())   # no entra en una línea: el inicio común
  expect_gt(ge$m$xr - ge$m$xl, 5)
})

# 07-F7: el tipo de medida viaja dentro del .sav aunque el equipo no tenga pyreadstat. Antes, en SPSS todo era Escala.

.stm_datos <- function() {
  con <- function(x, m, ...) structure(x, measure = m, ...)
  data.frame(id = 1:3) |> within({
    acuerdo_con_la_gestion <- con(haven::labelled(c(1, 2, 99), c("En desacuerdo" = 1, "De acuerdo" = 2, "No sabe" = 99), label = "Opinión"), "ordinal")
    sexo <- con(haven::labelled(c(1, 2, 1), c("Mujer" = 1, "Hombre" = 2), label = "Sexo"), "nominal")
    comentario <- con(c(strrep("texto largo ", 80), "ñandú", NA), "nominal", label = "Comentario")
    edad <- con(c(20, 30.5, NA), "scale")
    fecha <- con(as.Date("2026-01-01") + 0:2, "scale")
  })
}

test_that("la medida queda dentro del archivo, también con textos de varios segmentos, y los datos no cambian", {
  d <- .stm_datos()
  p <- withr::local_tempfile(fileext = ".sav")
  haven::write_sav(d, p, compress = TRUE)
  antes <- haven::read_sav(p, user_na = TRUE)
  esperado <- c(acuerdo_con_la_gestion = 2L, sexo = 1L, comentario = 1L, edad = 3L, fecha = 3L)
  expect_false(identical(.sav_medidas_del_archivo(p)[names(esperado)], esperado))   # lo que escribe haven

  expect_true(.sav_fijar_medidas(p, d))
  expect_identical(.sav_medidas_del_archivo(p)[names(esperado)], esperado)
  expect_equal(haven::read_sav(p, user_na = TRUE), antes)
})

test_that("un archivo que no se deja leer queda sin cambios y se informa", {
  p <- withr::local_tempfile(fileext = ".sav")
  writeBin(as.raw(rep(1:200, 3)), p)
  antes <- readBin(p, "raw", n = 600)
  expect_false(.sav_fijar_medidas(p, .stm_datos()))
  expect_identical(readBin(p, "raw", n = 600), antes)
})

test_that("exportar la base deja la medida dentro del archivo sin el componente adicional", {
  withr::local_envvar(PROSECNUR_SAV_WRITER = "haven")
  inst <- list(survey = data.frame(type = c("select_one sexo", "integer"), name = c("sexo", "edad"), label = c("Sexo", "Edad")),
               choices = data.frame(list_name = "sexo", name = c("1", "2"), label = c("Mujer", "Hombre")))
  p <- withr::local_tempfile(fileext = ".sav")
  out <- .bases_export_sav(data.frame(sexo = c("1", "2"), edad = c(20, 30)), inst, p)
  expect_true(attr(out, "sav_medidas_ok"))
  expect_identical(.sav_medidas_del_archivo(p), c(sexo = 1L, edad = 3L))
})

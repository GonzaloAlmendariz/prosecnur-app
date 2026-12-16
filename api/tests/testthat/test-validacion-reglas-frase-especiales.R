# La regla "Fuera de la lista de opciones" admite los códigos especiales de la
# casa además de las opciones; la frase los separa y el catálogo no avisa por
# ellos (antes: "no está entre Mujer, Hombre, 90, 94..." y el aviso "compara
# Sexo con 90, 94... que no están entre sus opciones").

ctx_sexo <- function() {
  estado <- new.env(parent = emptyenv())
  estado$incompleta <- FALSE
  estado$fuera_de_opciones <- list()
  list(etiquetas = list(sexo = "Sexo", p1 = "Puntaje"), tipos = list(sexo = "unica", p1 = "numerica"),
       opciones = list(sexo = list(`1` = "Mujer", `2` = "Hombre", `3` = "Prefiero no responder")),
       condiciones = list(), roles = list(), estado = estado, aviso = NULL)
}

texto_de <- function(fichas) {
  paste(vapply(fichas, function(f) as.character(f$texto %||% f$valor %||% f$etiqueta %||% ""), character(1)), collapse = "")
}

test_that("los especiales van al final, sin anotarse como valores fuera de las opciones", {
  ctx <- ctx_sexo()
  x <- ast_not_in_set("sexo", c("1", "2", "3", "90", "94", "99"))
  frase <- texto_de(.vrf_cond(x, ctx))
  expect_equal(frase, "Sexo no está entre Mujer, Hombre y Prefiero no responder, ni es un código especial (90, 94 o 99)")
  expect_length(ctx$estado$fuera_de_opciones, 0L)
})

test_that("un valor que no es opción ni especial sigue avisándose", {
  ctx <- ctx_sexo()
  x <- ast_not_in_set("sexo", c("1", "2", "5"))
  .vrf_cond(x, ctx)
  expect_length(ctx$estado$fuera_de_opciones, 1L)
  expect_equal(ctx$estado$fuera_de_opciones[[1]]$valor, "5")
})

test_that("en positivo, los especiales se dicen como alternativa", {
  ctx <- ctx_sexo()
  x <- ast_in_set("sexo", c("1", "98"))
  expect_equal(texto_de(.vrf_cond(x, ctx)), "Sexo es Mujer, o un código especial (98)")
})

test_that("sin ninguna opción de la lista entre los valores, un 99 se lee como valor", {
  ctx <- ctx_sexo()
  x <- ast_in_set("sexo", "99")
  expect_equal(texto_de(.vrf_cond(x, ctx)), "Sexo es 99")
  expect_length(ctx$estado$fuera_de_opciones, 1L)
})

test_that("la regla de la lista no repite cada opción por su código y su rótulo", {
  ctx <- ctx_sexo()
  x <- ast_not_in_set("sexo", c("1", "2", "3", "Mujer", "Hombre", "Prefiero no responder"))
  expect_equal(texto_de(.vrf_cond(x, ctx)), "Sexo no está entre Mujer, Hombre y Prefiero no responder")
  expect_length(ctx$estado$fuera_de_opciones, 0L)
  # Un rótulo sin su código en la lista se conserva.
  y <- ast_in_set("sexo", c("1", "Hombre"))
  expect_equal(texto_de(.vrf_cond(y, ctx)), "Sexo es Mujer o Hombre")
})

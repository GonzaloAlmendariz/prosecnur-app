# ACNUR PDM EDP (2026-12-02): `meta/rootUuid` estaba en `variables_excluidas`,
# pero la carga lo deja en la data como `meta.rootuuid` y la base relacional lo
# seguía exportando. Una variable excluida se reconoce también por su nombre
# normalizado (minúsculas y "/" como ".").

test_that("la base excluye una variable aunque su nombre llegue normalizado", {
  df <- data.frame(`meta.rootuuid` = "uuid:1", edad = 30, `obstacle.time` = 0L,
                   check.names = FALSE)
  out <- .excluir_cols(df, c("meta/rootUuid", "obstacle/time"))
  expect_identical(names(out), "edad")
})

test_that("Frecuencias y el libro de códigos excluyen el mismo nombre normalizado", {
  cols <- c("meta.rootuuid", "edad", "meta.rootuuid_extra")
  expect_identical(.analitica_excluded_data_cols(cols, "meta/rootUuid"), c(TRUE, FALSE, FALSE))
})

test_that("una variable no excluida con nombre parecido se conserva", {
  df <- data.frame(meta_rootuuid = "x", edad = 30, check.names = FALSE)
  expect_identical(names(.excluir_cols(df, "meta/rootUuid")), c("meta_rootuuid", "edad"))
})

test_that("excluir un nombre que existe tal cual no se lleva a otra variable por mayúsculas", {
  df <- data.frame(P1 = 1, p1 = 2, `a.b` = 3, a_b = 4, check.names = FALSE)
  expect_identical(names(.excluir_cols(df, "P1")), c("p1", "a.b", "a_b"))
  expect_identical(.analitica_excluded_data_cols(names(df), "P1"), c(TRUE, FALSE, FALSE, FALSE))
  expect_identical(names(.excluir_cols(df, "a/b")), c("P1", "p1", "a_b"))
})

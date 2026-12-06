# "Lo que escribieron" muestra las respuestas como se escribieron, no normalizadas.

source("setup-load-all.R")

test_that("cada ejemplo es la escritura más frecuente de su grupo, en el orden de frecuencia", {
  vals <- c("Me lo contó un docente", "me lo conto un docente", "Me lo contó un docente",
            "Afiches en el pabellón", "Afiches en el pabellón", "Afiches en el pabellón", "Redes")
  normed <- .normalize_text(vals)
  expect_identical(.codif_preview_textos(vals, normed), c("Afiches en el pabellón", "Me lo contó un docente", "Redes"))
  expect_identical(.codif_preview_textos(vals, normed, 1L), "Afiches en el pabellón")
  expect_identical(.codif_preview_textos(character(0), character(0)), character(0))
})

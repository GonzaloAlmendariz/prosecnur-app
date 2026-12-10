# El texto de un "Otro" se propone con confianza 1 para su pregunta cerrada cuando se llama como ella más un sufijo
# de "Otro". Kobo nombra ese texto `<pregunta>_other`: antes caía en 0.6 (solo por empezar con el nombre).

test_that("los sufijos de Otro de Kobo y en español dan confianza 1", {
  data_df <- data.frame(
    lugar = c("1", "2"),
    lugar_other = c("feria", ""),
    lugar_especificar = c("", "x"),
    lugar_specify = c("", ""),
    lugar_detalle_extra = c("", ""),
    stringsAsFactors = FALSE
  )
  section_info <- data.frame(name = names(data_df), section = "s1", stringsAsFactors = FALSE)
  text_rows <- data.frame(name = names(data_df)[-1], stringsAsFactors = FALSE)
  cands <- .candidatos_texto_for("lugar", data_df, section_info, text_rows)
  conf <- stats::setNames(vapply(cands, function(c) c$confianza, numeric(1)), vapply(cands, function(c) c$col, character(1)))
  expect_equal(unname(conf[["lugar_other"]]), 1)
  expect_equal(unname(conf[["lugar_especificar"]]), 1)
  expect_equal(unname(conf[["lugar_specify"]]), 1)
  # Un texto que solo empieza con el nombre sigue en 0.6.
  expect_equal(unname(conf[["lugar_detalle_extra"]]), 0.6)
})

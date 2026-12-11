# El rendimiento del control por encuestador (efectivas en la plataforma sobre
# intentos declarados por coordinación) se mide sobre las MISMAS UMP. Caso a
# mano: UMP 1 con 10 intentos declarados y 4 efectivas en la plataforma; UMP 2
# sin registro todavía y 6 efectivas. Rendimiento = 4 / 10 = 40 %, no 10 / 10.

test_that("el rendimiento cuenta solo las efectivas de las UMP con intentos declarados", {
  u <- function(efectivas, intentos) list(role = "titular", respuestas = efectivas, efectivas_kobo = as.integer(efectivas),
                                          intentos_declarados = intentos, efectivas_coordinacion = NA_integer_,
                                          diferencia_coordinacion = NA_integer_)
  a <- .mtap_agregar(list(u(4L, 10L), u(6L, NA_integer_)))
  expect_identical(a$efectivas_kobo, 10L)
  expect_identical(a$intentos_declarados, 10L)
  expect_identical(a$efectivas_kobo_con_intentos, 4L)
  expect_equal(a$rendimiento, 0.4)
  sin <- .mtap_agregar(list(u(6L, NA_integer_)))
  expect_true(is.na(sin$rendimiento))
})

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

# Desglose del registro: UMP 1 declara 3 desocupadas (código 1), 2 rechazos (4)
# y 4 efectivas (8); UMP 2, 1 desocupada y 2 efectivas; UMP 3 sin registro.
# Suma por código: 1 = 4, 4 = 2, 8 = 6.
test_that("el control suma lo declarado por código de resultado", {
  u <- function(conteos) list(role = "titular", respuestas = 0L, efectivas_kobo = 0L, intentos_declarados = NA_integer_,
                              efectivas_coordinacion = NA_integer_, diferencia_coordinacion = NA_integer_, conteos = conteos)
  a <- .mtap_agregar(list(u(list(`1` = 3L, `4` = 2L, `8` = 4L)), u(list(`1` = 1L, `8` = 2L)), u(list())))
  expect_identical(a$conteos[["1"]], 4L)
  expect_identical(a$conteos[["4"]], 2L)
  expect_identical(a$conteos[["8"]], 6L)
  expect_length(.mtap_agregar(list(u(list())))$conteos, 0L)
})

# Código 99 (manzana no elegible): se declara pero no es un intento (Gonzalo,
# 2026-12-11). M1 declara 2 efectivas, 6 desocupadas y 1 manzana no elegible:
# intentos 8, no 9; el 99 sigue en el desglose por código.
test_that("la manzana no elegible no suma intentos", {
  audit <- data.frame(advance_block_id = c("M1", "M1"), pulso_code = c("P844", "P844"),
                      advance_valid = c("true", "true"), stringsAsFactors = FALSE)
  asig <- list(ok = TRUE, sin_fuente = FALSE, stale = FALSE, desactualizada = FALSE, code_format = "PXXX",
               equipo = list(list(codigo = "P844", nombre = "Ana Ruiz")),
               asignacion = list(list(id_manzana = "M1", label = "UMP 1", role = "titular", codigo = "P844", origen = "explicita")))
  estados <- list(stale = FALSE, desactualizada = FALSE,
    codigos = list(list(codigo = "8", grupo = "efectiva"), list(codigo = "1", grupo = "no_aplicada"),
                   list(codigo = "99", grupo = "manzana")),
    unidades = list(list(id_manzana = "M1", conteos = list(`8` = 2L, `1` = 6L, `99` = 1L))))
  r <- monitoreo_territorial_asignacion_planificada_desde(audit, asig, estados = estados)
  expect_identical(r$por_ump[[1]]$intentos_declarados, 8L)
  ana <- r$por_encuestador[[1]]
  expect_identical(ana$intentos_declarados, 8L)
  expect_equal(ana$rendimiento, 0.25)
  expect_identical(ana$conteos[["99"]], 1L)
})

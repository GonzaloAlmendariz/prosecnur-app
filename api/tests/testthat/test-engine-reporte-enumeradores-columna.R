# La columna del enumerador se comprueba antes de lanzar el job. Antes, una
# columna que no existía en ninguna base lanzaba el proceso de fondo y fallaba
# adentro: con una base, con el mensaje del motor ("`col_enumerador` no existe
# en `data`"); con varias, después de copiar todas las bases al worker.

# --- Helper puro ---------------------------------------------------------------

test_that("no avisa si al menos una base tiene la columna", {
  fuentes <- list(
    `2024` = data.frame(otra = 1:3),
    `2026` = data.frame(encuestador = c("Ana", "Luis", "Ana"))
  )
  expect_null(enumeradores_aviso_columna_ausente(fuentes, "encuestador"))
})

test_that("con una base sin la columna, el aviso habla de la base", {
  fuentes <- list(principal = data.frame(otra = 1:3))
  aviso <- enumeradores_aviso_columna_ausente(fuentes, "encuestador")

  expect_type(aviso, "character")
  expect_match(aviso, "\"encuestador\" no existe en la base", fixed = TRUE)
  expect_match(aviso, "Diseñar → Enumeradores", fixed = TRUE)
})

test_that("con varias bases sin la columna, el aviso dice cuántas son", {
  fuentes <- list(
    `2024` = data.frame(otra = 1:3),
    `2025` = data.frame(otra = 1:3),
    `2026` = data.frame(otra = 1:3)
  )
  aviso <- enumeradores_aviso_columna_ausente(fuentes, "encuestador")

  expect_match(aviso, "no existe en ninguna de las 3 bases", fixed = TRUE)
})

test_that("el aviso no filtra jerga del motor (backticks ni nombres de parámetros)", {
  aviso <- enumeradores_aviso_columna_ausente(list(b = data.frame(x = 1)), "encuestador")

  expect_false(grepl("`", aviso, fixed = TRUE))
  expect_false(grepl("col_enumerador", aviso, fixed = TRUE))
})

test_that("sin bases no bloquea: esa falta la reporta la carga, no este aviso", {
  expect_null(enumeradores_aviso_columna_ausente(list(), "encuestador"))
})

# --- Endpoint -------------------------------------------------------------------

.enum_col_jobs_de <- function(sid) {
  ids <- ls(.jobs)
  Filter(function(id) identical(.jobs[[id]]$sid, sid), ids)
}

# POST real al handler montado: wrap_endpoint convierte el api_error en
# respuesta, así que se leen el status y el cuerpo como los vería el cliente.
.enum_col_post <- function(sid, col_enumerador) {
  ep <- .bv_endpoint(mount_analitica, "POST", "/api/analitica/enumeradores")
  res <- plumber:::PlumberResponse$new()
  cuerpo <- ep$getFunc()(req = .bv_req(sid, NULL), res = res, col_enumerador = col_enumerador)
  list(status = as.integer(res$status), error = cuerpo$error)
}

test_that("POST /api/analitica/enumeradores rechaza al instante una columna inexistente (varias bases)", {
  sid <- .bv_estudio()
  out <- .enum_col_post(sid, "columna_que_no_existe")

  expect_identical(out$status, 404L)
  expect_identical(out$error$code, "E_COL_NOT_FOUND")
  expect_match(out$error$message, "no existe en ninguna de las 2 bases", fixed = TRUE)

  # Lo importante: ningún proceso de fondo se lanzó para un pedido imposible.
  expect_length(.enum_col_jobs_de(sid), 0L)
})

test_that("POST /api/analitica/enumeradores con una sola base da un mensaje para la persona", {
  sid <- session_create()
  .bv_add_base(sid, "2026", .bv_inst_2026(),
               .bv_xlsx_bytes(list(data = .bv_data_2026())), "data_2026.xlsx", "xlsx")
  out <- .enum_col_post(sid, "columna_que_no_existe")

  expect_identical(out$status, 404L)
  expect_match(out$error$message, "\"columna_que_no_existe\" no existe en la base", fixed = TRUE)
  expect_length(.enum_col_jobs_de(sid), 0L)
})

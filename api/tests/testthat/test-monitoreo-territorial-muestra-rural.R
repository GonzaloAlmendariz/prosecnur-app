# ADR 0158 §9: avance por centro poblado de la muestra rural en Monitoreo.

.mtr_rural <- function(columna = "cp") {
  list(columna = columna, distritos = list(list(
    ubigeo = "010101", distrito = "Chachapoyas", provincia = "Chachapoyas",
    centros = list(
      list(upm = "0101010001", centros = "0101010001", nombres = "Centro 1", encuestas = 16L, titular = TRUE,
           cierto = TRUE, reemplazo = "", reemplaza_a = ""),
      list(upm = "0101010002", centros = c("0101010002", "0101010007"), nombres = c("Centro 2", "Centro 7"),
           encuestas = 8L, titular = TRUE, cierto = FALSE, reemplazo = "0101010003", reemplaza_a = ""),
      list(upm = "0101010003", centros = "0101010003", nombres = "Centro 3", encuestas = 8L, titular = FALSE,
           cierto = FALSE, reemplazo = "", reemplaza_a = "0101010002"),
      list(upm = "0101010004", centros = "0101010004", nombres = "Centro 4", encuestas = 8L, titular = TRUE,
           cierto = FALSE, reemplazo = "", reemplaza_a = "")
    )
  )))
}

# Casos: `cp` con el código del centro, `valida` el avance de la plataforma, `edad` para el filtro.
.mtr_casos <- function(cp, valida = rep(TRUE, length(cp)), edad = rep(30, length(cp)), ubigeo = rep("010101", length(cp))) {
  audit <- data.frame(row_index = seq_along(cp), advance_valid = valida, age = edad, ubigeo = ubigeo, stringsAsFactors = FALSE)
  data <- data.frame(cp = cp, stringsAsFactors = FALSE)
  list(audit = audit, data = data)
}

test_that("cuenta por centro elegido, con los agrupados y el reemplazo, y sin compensar entre centros", {
  cp <- c(rep("0101010001", 18), "0101010002", "0101010007", "0101010003", "0101010003", "0101010009", "")
  x <- .mtr_casos(cp)
  r <- monitoreo_territorial_muestra_rural_avance(.mtr_rural(), x$audit, x$data)
  expect_true(r$disponible)
  d <- r$distritos[[1]]
  expect_length(d$centros, 3L)  # solo los elegidos; el reemplazo va dentro de su elegido
  c1 <- d$centros[[1]]
  expect_equal(c(c1$meta, c1$efectivas, c1$cuenta, c1$falta, c1$exceso), c(16L, 18L, 16L, 0L, 2L))
  expect_equal(c1$estado, "completo")
  c2 <- d$centros[[2]]
  expect_equal(c(c2$en_titular, c2$en_reemplazo, c2$efectivas, c2$falta), c(2L, 2L, 4L, 4L))
  expect_true(c2$usa_reemplazo)
  expect_true(c2$en_ambos)
  expect_equal(c2$estado, "en_curso")
  c4 <- d$centros[[3]]
  expect_equal(c(c4$efectivas, c4$falta), c(0L, 8L))
  expect_equal(c4$estado, "sin_iniciar")
  # El exceso del centro 1 no tapa lo que falta en los otros.
  expect_equal(d$falta, 12L)
  expect_equal(d$cuenta, 20L)
  expect_equal(d$fuera_de_muestra, 1L)
  codigos <- vapply(r$avisos, `[[`, "", "code")
  expect_true("W_MONITOREO_RURAL_TITULAR_Y_REEMPLAZO" %in% codigos)
  expect_true("W_MONITOREO_RURAL_FUERA_DE_MUESTRA" %in% codigos)
  expect_equal(r$total$meta, 32L)
})

test_that("la base es la del avance: no cuentan las no válidas ni las fuera del filtro de edad", {
  x <- .mtr_casos(rep("0101010004", 4), valida = c(TRUE, FALSE, TRUE, TRUE), edad = c(30, 30, 15, NA))
  sin_filtro <- monitoreo_territorial_muestra_rural_avance(.mtr_rural(), x$audit, x$data)
  expect_equal(sin_filtro$distritos[[1]]$centros[[3]]$efectivas, 3L)
  con_filtro <- monitoreo_territorial_muestra_rural_avance(.mtr_rural(), x$audit, x$data, list(min = 18, max = 70))
  expect_equal(con_filtro$distritos[[1]]$centros[[3]]$efectivas, 1L)
})

test_that("un código que perdió el cero inicial se completa; un nombre no se cruza", {
  x <- .mtr_casos(c("101010004", "101010004.0", "Centro 4"))
  r <- monitoreo_territorial_muestra_rural_avance(.mtr_rural(), x$audit, x$data)
  expect_equal(r$distritos[[1]]$centros[[3]]$efectivas, 2L)
})

test_that("sin la columna del centro no hay cifras ni ceros, y se avisa", {
  x <- .mtr_casos(rep("0101010004", 3))
  r <- monitoreo_territorial_muestra_rural_avance(.mtr_rural(columna = ""), x$audit, x$data)
  expect_false(r$disponible)
  expect_true(is.na(r$distritos[[1]]$centros[[3]]$efectivas))
  expect_true(is.na(r$total$efectivas))
  expect_equal(r$distritos[[1]]$centros[[3]]$estado, "sin_variable")
  expect_equal(r$avisos[[1]]$code, "W_MONITOREO_RURAL_SIN_CENTRO")
  ausente <- monitoreo_territorial_muestra_rural_avance(.mtr_rural(columna = "otra"), x$audit, x$data)
  expect_equal(ausente$motivo, "columna_ausente")
})

test_that("sin muestra rural el tablero no publica nada", {
  x <- .mtr_casos("0101010001")
  expect_null(monitoreo_territorial_muestra_rural_tablero(list(), x$audit, x$data))
  expect_null(monitoreo_territorial_muestra_rural_tablero(list(muestra_rural = list()), x$audit, x$data))
  r <- monitoreo_territorial_muestra_rural_tablero(list(muestra_rural = .mtr_rural()), x$audit, x$data)
  expect_equal(r$schema, MONITOREO_TERRITORIAL_MUESTRA_RURAL_SCHEMA)
})

test_that("el contexto lee la muestra guardada y la columna del mapeo de la fase", {
  s <- list(
    hojas_ruta_muestra_rural = list(schema = HOJAS_RUTA_MUESTRA_RURAL_SCHEMA, distritos = list(`010101` = list(
      centros = list(list(upm = "0101010001", centros = list("0101010001"), nombres = list("CENTRO UNO"), encuestas = 8L,
                          titular = TRUE, cierto = FALSE, reemplazo = NULL, reemplaza_a = NULL))))),
    monitoreo_territorial_dimensiones = list(schema = "monitoreo_territorial_dimensiones_v1",
                                             pilot = list(`_centro_poblado` = "cp"), field = list())
  )
  ctx <- monitoreo_territorial_muestra_rural_contexto(s, "pilot")
  expect_equal(ctx$columna, "cp")
  expect_equal(ctx$distritos[[1]]$centros[[1]]$centros, "0101010001")
  expect_equal(ctx$distritos[[1]]$centros[[1]]$reemplazo, "")
  expect_length(monitoreo_territorial_muestra_rural_contexto(list(), "pilot"), 0L)
})

test_that("con muestra rural el centro poblado aplica en el mapeo de dimensiones", {
  p <- monitoreo_territorial_dimensiones_payload(NULL, hay_rural = TRUE)
  cp <- Filter(function(e) identical(e$clave, "_centro_poblado"), p$especiales)[[1]]
  expect_true(cp$aplica)
  p0 <- monitoreo_territorial_dimensiones_payload(NULL)
  expect_false(Filter(function(e) identical(e$clave, "_centro_poblado"), p0$especiales)[[1]]$aplica)
})

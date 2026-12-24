# Lotes de supervisión (ADR 0125, anexo A3): Monitoreo decide a quién y cuándo
# supervisar; Material arma la campaña con la forma congelada.

ronda_de <- function(numero, porcentaje = NA_real_, origen = c("sorteo", "sorteo", "analista")) {
  list(
    numero = numero, generada_el = "2026-11-02T08:00:00-05:00", semilla = 7L,
    porcentaje = porcentaje, cantidad = length(origen), universo = 40L,
    casos = data.frame(
      N = seq_along(origen), CodPulso = sprintf("P%03d", seq_along(origen) + numero * 10),
      proGres = "", Enumerador = c("Ana", "Beto", "Ana")[seq_along(origen)], `Categoría` = "",
      `Fecha Kobo` = "2026-10-30", `Response ID` = "", Origen = origen,
      check.names = FALSE, stringsAsFactors = FALSE
    ),
    reparto = data.frame()
  )
}

test_that("cada ronda guardada es un lote con la forma del anexo A3", {
  rondas <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(ronda_de(1, 10), ronda_de(2))))
  lotes <- monitoreo_supervision_lotes(rondas)
  expect_length(lotes, 2L)
  l1 <- lotes[[1]]
  # Etapa 6 (ADR 0155 §2): el lote suma su corte; una ronda sin corte publica corte_id en NA y las fechas de sus casos.
  expect_setequal(names(l1), c("lote_id", "creado_en", "campana_origen", "criterio", "corte_id", "desde", "hasta", "casos"))
  expect_true(is.na(l1$corte_id))
  expect_identical(c(l1$desde, l1$hasta), c("2026-10-30", "2026-10-30"))
  expect_identical(l1$lote_id, "ronda-1")
  expect_identical(l1$campana_origen, "telefonica.principal")
  expect_length(l1$casos, 3L)
  expect_setequal(names(l1$casos[[1]]), c("llave", "responsable", "fecha_llamada", "motivo", "detalle"))
  # Una ronda vieja sin motivo guardado se lee de su Origen: sorteo y analista.
  expect_identical(vapply(l1$casos, `[[`, "", "motivo"), c("sorteo", "sorteo", "marcado"))
  expect_identical(vapply(l1$casos, `[[`, "", "detalle"), c("", "", "marcado en Monitoreo"))
  expect_identical(l1$casos[[1]]$llave, "P011")
  expect_identical(l1$casos[[2]]$responsable, "Beto")
  expect_match(l1$criterio, "10 % de 40 efectivas nuevas")
  expect_match(l1$criterio, "1 agregado por el analista")
  expect_match(lotes[[2]]$criterio, "2 casos seleccionados sobre 40 efectivas")
})

test_that("sin rondas guardadas no hay lotes: la ronda virtual no la decidió nadie", {
  expect_length(monitoreo_supervision_lotes(list()), 0L)
  virtual <- ronda_de(1)
  virtual$guardada <- FALSE
  expect_length(monitoreo_supervision_lotes(list(virtual)), 0L)
})

test_that("el lote de una ronda por corte publica su corte, su campaña y el motivo de cada caso", {
  r <- ronda_de(3, 30, origen = c("sospecha", "sospecha", "sorteo"))
  r$seleccion <- "dirigida"
  r$casos$motivo_seleccion <- c("corta", "efectiva_sin_envio", "aleatorio")
  r$casos$motivos <- c("corta|marcado", "efectiva_sin_envio", "aleatorio")
  r$corte_id <- "corte-2026-11-26"; r$corte_campana <- "telefonica.principal"
  r$corte_desde <- "2026-11-26"; r$corte_hasta <- "2026-11-28"
  l <- monitoreo_supervision_lotes(.monitoreo_supervision_rondas_normalizar(list(rondas = list(r))))[[1]]
  expect_identical(l[c("corte_id", "desde", "hasta", "campana_origen")],
                   list(corte_id = "corte-2026-11-26", desde = "2026-11-26", hasta = "2026-11-28", campana_origen = "telefonica.principal"))
  expect_identical(vapply(l$casos, `[[`, "", "motivo"), c("sospecha", "sospecha", "sorteo"))
  expect_identical(vapply(l$casos, `[[`, "", "detalle"),
                   c("entrevista corta, marcado en Monitoreo", "efectiva sin envío en la plataforma", ""))
})

test_that("los motivos del lote cubren todos los motivos de selección y son los que Material sabe leer", {
  expect_setequal(names(.MONITOREO_SUPERVISION_MOTIVO_LOTE), .MONITOREO_SUPERVISION_MOTIVOS)
  expect_setequal(names(.MONITOREO_SUPERVISION_MOTIVO_DETALLE), .MONITOREO_SUPERVISION_MOTIVOS)
  expect_setequal(unique(unname(.MONITOREO_SUPERVISION_MOTIVO_LOTE)), .MTS_MOTIVOS)
  # Un motivo sin entrada hace fallar el lote en vez de publicarlo sin motivo.
  casos <- data.frame(Origen = "sorteo", motivo_seleccion = "aleatorio", motivos = "aleatorio", stringsAsFactors = FALSE)
  local_mocked_bindings(.monitoreo_supervision_motivo_de_caso = function(casos) "nuevo")
  expect_error(.monitoreo_supervision_lote_motivos(casos), "nuevo")
})

test_that("una ronda sin corte toma desde y hasta de sus casos; sin fechas legibles quedan en NA", {
  r <- ronda_de(1, 10)
  r$casos$`Fecha Kobo` <- c("2026-10-28 09:10:00", "30/10/2026", "2026-10-29")
  l <- monitoreo_supervision_lotes(.monitoreo_supervision_rondas_normalizar(list(rondas = list(r))))[[1]]
  expect_identical(c(l$desde, l$hasta), c("2026-10-28", "2026-10-30"))
  r$casos$`Fecha Kobo` <- ""
  l <- monitoreo_supervision_lotes(.monitoreo_supervision_rondas_normalizar(list(rondas = list(r))))[[1]]
  expect_true(is.na(l$desde) && is.na(l$hasta))
})

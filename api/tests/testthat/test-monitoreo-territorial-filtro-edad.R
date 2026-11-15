# ADR 0147 §10 en el avance general (checklist de zonas, Z21). Con `filtro_edad` 18-25 en el envío, Resumen ›
# Distritos decía San Juan de Miraflores "225 / 200" y Faltante "35 de 200": el tablero de cuotas excluía a los de
# fuera del filtro y el avance general no. Los dos leen ahora la misma máscara
# (monitoreo_territorial_mascara_validas.R y monitoreo_territorial_filtro_edad.R) y dan el mismo número para la misma
# zona. Z23 (precisiones de Gonzalo al ADR 0147): el sin edad no cuenta y manda el filtro sobre la regla de 18.

.fe_envio <- function(filtro = list(min = 18L, max = 25L)) {
  catalogo <- list(schema = "cuotas_dimensiones_v1",
                   dimensiones = list(list(clave = "sexo", etiqueta = "Sexo", tipo = "sexo", reparto = "igual")))
  if (!is.null(filtro)) catalogo$filtro_edad <- filtro
  list(kind = "cuotas", sample_fingerprint = "sha256:fe", n_zonas = 1L, n_entrevistas = 200L, dimensiones = catalogo,
       zonas = list(list(id_zona = "150133", ubigeo = "150133", nombre = "SAN JUAN DE MIRAFLORES", n = 200L,
                         dimensiones = list("sexo"),
                         cuotas = list(list(celda = list(sexo = "hombre"), n = 100L), list(celda = list(sexo = "mujer"), n = 100L)))))
}

# 225 efectivas en SJM: 35 de 18 a 25 años y 190 de 30.
.fe_data <- function(edades = c(rep(20, 35L), rep(30, 190L)), con_edad = TRUE) {
  n <- length(edades)
  end_time <- as.POSIXct("2026-06-13 15:00:00", tz = "UTC") + seq_len(n) * 60
  data <- data.frame(
    `Core/M5_district` = rep("sjm", n), `_geolocation` = rep("-12.1 -77.0", n), consent = rep("1", n),
    `Core/E1_age` = edades, `Core/E2_sex` = rep(c("1", "2"), length.out = n),
    `_status` = rep("submitted_via_web", n), `_uuid` = sprintf("c-%03d", seq_len(n)), `_submitted_by` = rep("enc1", n),
    start = format(end_time - 600, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"), end = format(end_time, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  if (!con_edad) data$`Core/E1_age` <- NULL
  data
}

.fe_reporte <- function(envio, data) {
  cfg <- monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial", status = "active")), data)
  canon <- hojas_ruta_cuotas_canonicas(envio)
  context <- list(phase = "pilot", blocks = list(), envio_kind = "cuotas", zonas = envio$zonas,
                  cuotas_canonicas = list(fase = "pilot", envio = envio, canonico = canon, mapeo = list()))
  monitoreo_territorial_reportes(data, cfg, context, report_scope = "advance_summary")
}

.fe_sjm <- function(lista) Filter(function(d) identical(d$ubigeo, "150133"), lista)[[1]]

test_that("Z21: con filtro 18-25, la zona con 225 efectivas y 190 fuera del filtro avanza 35 en el avance general y en el tablero", {
  r <- .fe_reporte(.fe_envio(), .fe_data())
  zona_tablero <- r$cuotas$unidades[[1]]
  expect_identical(zona_tablero$efectivas, 35L)
  # El avance general (Resumen › Distritos) da el mismo número para la misma zona.
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 35L)
  expect_identical(as.integer(.fe_sjm(r$district_progress)$validas), 35L)
  expect_identical(as.integer(.fe_sjm(r$district_progress)$brecha), 165L)
  # Cabecera y Home.
  expect_identical(as.integer(r$advance$validas), 35L)
  expect_identical(as.integer(r$kpis$validas), 35L)
  expect_identical(as.integer(r$advance$brecha), 165L)
  # Cuántas no cuentan y por qué: el mismo conteo en el avance, por distrito y en el tablero.
  expect_identical(r$advance$fuera_del_filtro$n, 190L)
  expect_identical(r$cuotas$fuera_del_filtro$n, 190L)
  expect_identical(.fe_sjm(r$advance$district_progress)$fuera_del_filtro, 190L)
  expect_identical(.fe_sjm(r$district_progress)$fuera_del_filtro, 190L)
  expect_match(r$advance$fuera_del_filtro$message, "190 encuestas quedan fuera del filtro de edad (no elegibles): no cuentan en ninguna celda ni en su zona.", fixed = TRUE)
  expect_identical(r$advance$fuera_del_filtro$rotulo, "Fuera del filtro de edad (no elegible)")
  # Igual que el menor de edad: dejan de ser efectivas, con su causa en la incidencia.
  expect_identical(as.integer(r$advance$validas + r$advance$no_validas), 225L)
})

test_that("Z21 y Z23 c: el caso fuera del filtro queda con estado propio y su causa; el sin edad tampoco cuenta", {
  ctx <- list(cuotas_canonicas = list(canonico = hojas_ruta_cuotas_canonicas(.fe_envio())))
  data <- data.frame(`Core/E1_age` = c(20, 30, NA, 15), `_uuid` = c("a", "b", "c", "d"), check.names = FALSE)
  tcfg <- monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial")), data)$territorial
  audit <- data.frame(age = c(20, 30, NA, 15), ubigeo = rep("150133", 4L), advance_valid = c(TRUE, TRUE, TRUE, FALSE),
                      advance_status = c("validada", "validada", "validada", "no_defendible"),
                      validation_status = c("validada", "revision", "validada", "no_defendible"),
                      observation_status = c("sin_observacion", "en_observacion", "sin_observacion", "no_valida"),
                      issues = c("", "gps_revision", "", "menor_edad"), stringsAsFactors = FALSE)
  out <- monitoreo_territorial_validas_aplicar(audit, data, tcfg, ctx)
  expect_identical(out$fuera_filtro_edad, c(FALSE, TRUE, FALSE, FALSE))
  expect_identical(out$sin_edad_filtro, c(FALSE, FALSE, TRUE, FALSE))
  expect_identical(out$advance_valid, c(TRUE, FALSE, FALSE, FALSE))
  expect_identical(out$issues[[2]], "gps_revision;fuera_filtro_edad")
  expect_identical(out$issues[[3]], "sin_edad_filtro")
  expect_identical(out$validation_status, c("validada", "no_elegible", "sin_edad", "no_defendible"))
  expect_identical(out$observation_status[[2]], "no_valida")
  # El de 15 ya no era efectiva antes del filtro: no se cuenta como fuera del filtro.
  casos <- monitoreo_territorial_filtro_edad_casos(out, ctx$cuotas_canonicas$canonico$filtro_edad)
  expect_identical(casos$fuera, c(FALSE, TRUE, FALSE, FALSE))
  expect_identical(casos$cuenta, c(TRUE, FALSE, FALSE, FALSE))
  expect_identical(casos$sin_edad, c(FALSE, FALSE, TRUE, FALSE))
})

test_that("Z23 d: con filtro declarado manda el filtro sobre la regla fija de 18 años", {
  envio <- .fe_envio(filtro = list(min = 15L, max = 19L))
  ctx <- list(cuotas_canonicas = list(canonico = hojas_ruta_cuotas_canonicas(envio)))
  expect_identical(monitoreo_territorial_validas_menor(c(15, 17, 20), ctx), c(FALSE, FALSE, FALSE))
  expect_identical(monitoreo_territorial_validas_menor(c(15, 17, 20), list()), c(TRUE, TRUE, FALSE))
  # Un estudio de 15 a 19: los de 15 a 17 cuentan; el de 20 queda fuera del filtro, no es menor.
  r <- .fe_reporte(envio, .fe_data(edades = c(15, 16, 17, 18, 19, 20)))
  expect_identical(as.integer(r$advance$validas), 5L)
  expect_identical(r$advance$fuera_del_filtro$n, 1L)
  # Sin filtro declarado rige la regla fija: los menores de 18 no cuentan.
  r0 <- .fe_reporte(.fe_envio(filtro = NULL), .fe_data(edades = c(15, 16, 17, 18, 19, 20)))
  expect_identical(as.integer(r0$advance$validas), 3L)
})

test_that("Z21: sin filtro de edad en el envío, 225 en el avance general y en el tablero (nada cambia)", {
  r <- .fe_reporte(.fe_envio(filtro = NULL), .fe_data())
  expect_identical(r$cuotas$unidades[[1]]$efectivas, 225L)
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 225L)
  expect_identical(as.integer(r$kpis$validas), 225L)
  expect_null(r$advance$fuera_del_filtro)
  expect_null(.fe_sjm(r$district_progress)$fuera_del_filtro)
  # El audit sin filtro no gana columna.
  sin_filtro <- monitoreo_territorial_validas_aplicar(data.frame(age = 30, ubigeo = "150133", advance_valid = TRUE),
                                                      data.frame(`Core/E1_age` = 30, check.names = FALSE), list(), list())
  expect_identical(sin_filtro, data.frame(age = 30, ubigeo = "150133", advance_valid = TRUE))
})

test_that("Z21: si la base no trae la columna de edad, el filtro no se aplica: cuentan y se avisa", {
  r <- .fe_reporte(.fe_envio(), .fe_data(con_edad = FALSE))
  expect_identical(r$cuotas$unidades[[1]]$efectivas, 225L)
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 225L)
  expect_identical(r$advance$fuera_del_filtro$n, 0L)
  expect_identical(r$advance$fuera_del_filtro$sin_edad, 0L)
  codigos <- vapply(r$cuotas$avisos, function(a) a$code, "")
  expect_true("W_MONITOREO_CUOTA_FILTRO_SIN_EDAD" %in% codigos)
})

test_that("Z23 d: con la edad en la base y algunas vacías, no cuentan y se avisan por unidad", {
  r <- .fe_reporte(.fe_envio(), .fe_data(edades = c(rep(20, 30L), rep(NA, 5L), rep(30, 190L))))
  expect_identical(r$cuotas$unidades[[1]]$efectivas, 30L)
  expect_identical(r$cuotas$unidades[[1]]$sin_edad, 5L)
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 30L)
  expect_identical(.fe_sjm(r$advance$district_progress)$sin_edad, 5L)
  expect_identical(r$advance$fuera_del_filtro$sin_edad, 5L)
  # `sin_edad` es clave hermana de `fuera_del_filtro`, con su conteo por unidad.
  expect_identical(r$advance$sin_edad$n, 5L)
  expect_identical(r$advance$sin_edad$por_unidad[[1]]$id, "150133")
  expect_identical(r$cuotas$sin_edad$por_unidad[[1]]$n, 5L)
  avisos <- Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_FILTRO_EDAD_SIN_DATO"), r$cuotas$avisos)
  expect_length(avisos, 1L)
  expect_identical(avisos[[1]]$n, 5L)
  expect_identical(avisos[[1]]$por_unidad[[1]]$id, "150133")
  expect_match(avisos[[1]]$message, "5 encuestas efectivas sin edad: no cuentan en su zona hasta que se corrija la edad, porque sin ella no se puede aplicar el filtro de 18 a 25 años.", fixed = TRUE)
})

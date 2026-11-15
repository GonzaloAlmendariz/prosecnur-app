# ADR 0147 §10 en el avance general (checklist de zonas, Z21). Con `filtro_edad` 18-25 en el envío, Resumen ›
# Distritos decía San Juan de Miraflores "225 / 200" y Faltante "35 de 200": el tablero de cuotas excluía a los de
# fuera del filtro y el avance general no. Los dos leen ahora la misma máscara
# (monitoreo_territorial_filtro_edad.R) y dan el mismo número para la misma zona.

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
  expect_match(r$advance$fuera_del_filtro$message, "190 encuestas quedan fuera del filtro de edad")
  # Igual que el menor de edad: dejan de ser efectivas, con su causa en la incidencia.
  expect_identical(as.integer(r$advance$validas + r$advance$no_validas), 225L)
})

test_that("Z21: la causa del caso fuera del filtro queda en el audit y el ritmo diario no lo cuenta", {
  ctx <- list(cuotas_canonicas = list(canonico = hojas_ruta_cuotas_canonicas(.fe_envio())))
  audit <- data.frame(age = c(20, 30, NA, 15), advance_valid = c(TRUE, TRUE, TRUE, FALSE),
                      advance_status = c("validada", "validada", "validada", "no_defendible"),
                      validation_status = c("validada", "revision", "validada", "no_defendible"),
                      observation_status = c("sin_observacion", "en_observacion", "sin_observacion", "no_valida"),
                      issues = c("", "gps_revision", "", "menor_edad"), stringsAsFactors = FALSE)
  out <- monitoreo_territorial_filtro_edad_aplicar(audit, ctx)
  expect_identical(out$fuera_filtro_edad, c(FALSE, TRUE, FALSE, FALSE))
  expect_identical(out$advance_valid, c(TRUE, FALSE, TRUE, FALSE))
  expect_identical(out$issues[[2]], "gps_revision;fuera_filtro_edad")
  expect_identical(out$observation_status[[2]], "no_valida")
  # El menor de edad ya no era efectiva: no se cuenta como fuera del filtro.
  casos <- monitoreo_territorial_filtro_edad_casos(out, ctx$cuotas_canonicas$canonico$filtro_edad)
  expect_identical(casos$fuera, c(FALSE, TRUE, FALSE, FALSE))
  expect_identical(casos$cuenta, c(TRUE, FALSE, TRUE, FALSE))
  expect_identical(casos$sin_edad, c(FALSE, FALSE, TRUE, FALSE))
})

test_that("Z21: sin filtro de edad en el envío, 225 en el avance general y en el tablero (nada cambia)", {
  r <- .fe_reporte(.fe_envio(filtro = NULL), .fe_data())
  expect_identical(r$cuotas$unidades[[1]]$efectivas, 225L)
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 225L)
  expect_identical(as.integer(r$kpis$validas), 225L)
  expect_null(r$advance$fuera_del_filtro)
  expect_null(.fe_sjm(r$district_progress)$fuera_del_filtro)
  # El audit sin filtro no gana columna.
  expect_identical(monitoreo_territorial_filtro_edad_aplicar(data.frame(age = 30, advance_valid = TRUE), list()),
                   data.frame(age = 30, advance_valid = TRUE))
})

test_that("Z21: sin la edad no se descarta a nadie en silencio: cuentan y se avisa con su conteo", {
  r <- .fe_reporte(.fe_envio(), .fe_data(con_edad = FALSE))
  expect_identical(r$cuotas$unidades[[1]]$efectivas, 225L)
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 225L)
  expect_identical(r$advance$fuera_del_filtro$n, 0L)
  expect_identical(r$advance$fuera_del_filtro$sin_edad, 225L)
  expect_match(r$advance$fuera_del_filtro$aviso_sin_edad, "225 encuestas efectivas sin edad: cuentan en su zona")
  expect_identical(r$cuotas$fuera_del_filtro$sin_edad, 225L)
  codigos <- vapply(r$cuotas$avisos, function(a) a$code, "")
  expect_true("W_MONITOREO_CUOTA_FILTRO_SIN_EDAD" %in% codigos)
})

test_that("Z21: con la edad en la base y algunas vacías, cuentan y el tablero avisa cuántas", {
  r <- .fe_reporte(.fe_envio(), .fe_data(edades = c(rep(20, 30L), rep(NA, 5L), rep(30, 190L))))
  expect_identical(r$cuotas$unidades[[1]]$efectivas, 35L)
  expect_identical(as.integer(.fe_sjm(r$advance$district_progress)$validas), 35L)
  expect_identical(r$advance$fuera_del_filtro$sin_edad, 5L)
  avisos <- Filter(function(a) identical(a$code, "W_MONITOREO_CUOTA_FILTRO_EDAD_SIN_DATO"), r$cuotas$avisos)
  expect_length(avisos, 1L)
  expect_identical(avisos[[1]]$n, 5L)
  expect_match(avisos[[1]]$message, "5 encuestas efectivas sin edad: cuentan en su zona porque sin la edad no se puede aplicar el filtro de 18 a 25 años.", fixed = TRUE)
})

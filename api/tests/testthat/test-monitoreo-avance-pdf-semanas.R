# La hoja "Avance por semana" de los PDF de avance al cliente (telefónico y Multiactor).

.mavst_serie <- function(desde = "2026-11-25", hasta = "2026-12-09") {
  fechas <- seq(as.Date(desde), as.Date(hasta), by = "day")
  completas <- seq_along(fechas)
  data.frame(fecha = fechas, completas = completas, acumulado = cumsum(completas))
}

test_that("las semanas van de lunes a domingo, recortadas al campo, y la última en curso no baja su promedio", {
  s <- .mavs_semanas(.mavst_serie(), en_curso = TRUE)
  expect_identical(nrow(s), 3L)
  expect_identical(format(s$desde), c("2026-11-25", "2026-11-30", "2026-12-07"))
  expect_identical(format(s$hasta), c("2026-11-29", "2026-12-06", "2026-12-09"))
  expect_identical(s$dias, c(5L, 7L, 3L))
  expect_identical(s$validas, c(sum(1:5), sum(6:12), sum(13:15)))
  expect_identical(s$acumulado, cumsum(s$validas))
  expect_identical(s$en_curso, c(FALSE, FALSE, TRUE))
  # El 9 dic va en curso: el promedio de esa semana es el de 7 y 8 dic.
  expect_identical(s$promedio[[3]], (13 + 14) / 2)
  expect_identical(.mavs_semanas(.mavst_serie(), en_curso = FALSE)$promedio[[3]], 14)
  expect_identical(nrow(.mavs_semanas(.mavst_serie()[0, ])), 0L)
})

test_that("el rango de una semana se escribe como en la app", {
  expect_identical(.mavs_rango(as.Date("2026-12-07"), as.Date("2026-12-13")), "7 al 13 dic")
  expect_identical(.mavs_rango(as.Date("2026-11-30"), as.Date("2026-12-06")), "30 nov al 6 dic")
  expect_identical(.mavs_rango(as.Date("2026-12-09"), as.Date("2026-12-09")), "9 dic")
})

.mavst_texto <- function(path) {
  if (!nzchar(Sys.which("pdftotext"))) skip("pdftotext no está disponible")
  txt <- tempfile(fileext = ".txt")
  expect_identical(system2("pdftotext", c("-layout", path, txt)), 0L)
  paste(readLines(txt, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
}

test_that("el PDF telefónico trae la hoja por semana cuando el campo pasa de una semana", {
  fechas <- seq(as.Date("2026-11-25"), as.Date("2026-12-09"), by = "day")
  model <- list(
    schema = "monitoreo_telefonico_advance_report_v1", report_kind = "telefonico_advance_pdf", family = "telefonico",
    generated_at = "2026-12-09 10:00 -05", synced_at = "2026-12-09T15:00:00Z",
    metrics = list(total = 400L, swept = 200L, not_swept = 200L, kobo_effective = 120L),
    daily = data.frame(Fecha = fechas, `Efectivas Kobo` = seq_along(fechas), check.names = FALSE),
    quotas = data.frame(Variable = "Sexo", Valor = c("Mujer", "Hombre"), Efectivas = c(60L, 60L), Meta = c(100L, 100L)),
    quota_labels = list(Sexo = "Sexo"), universe_filter = list(applied = FALSE))
  path <- tempfile(fileext = ".pdf")
  monitoreo_telefonico_advance_report_pdf(model, path, include_targets = TRUE)
  texto <- .mavst_texto(path)
  compacto <- toupper(gsub("\\s+", "", texto))
  expect_match(compacto, "AVANCEPORSEMANA", fixed = TRUE)
  expect_match(compacto, "SEMANAENCURSO*", fixed = TRUE)
  expect_match(compacto, "30NOVAL6DIC", fixed = TRUE)
  expect_match(compacto, "AVANCESOBRELOPREVISTO", fixed = TRUE)
  expect_match(texto, "Semana en curso: encuestas registradas hasta las 10:00", fixed = TRUE)

  # Con tres días de campo no hay hoja por semana: repetiría el ritmo diario.
  model$daily <- model$daily[13:15, ]
  path2 <- tempfile(fileext = ".pdf")
  monitoreo_telefonico_advance_report_pdf(model, path2, include_targets = TRUE)
  expect_false(grepl("AVANCEPORSEMANA", toupper(gsub("\\s+", "", .mavst_texto(path2))), fixed = TRUE))
})

test_that("el PDF de Multiactor trae la hoja por semana con completas y el avance sobre el universo", {
  fechas <- format(seq(as.Date("2026-11-25"), as.Date("2026-12-08"), by = "day"))
  model <- list(
    actors = list(list(Actor = "Docentes", Universo = 300, Efectivas = 70, Parciales = 5, Meta = 120),
                  list(Actor = "Estudiantes", Universo = 900, Efectivas = 35, Parciales = 9, Meta = 300)),
    daily_general = lapply(seq_along(fechas), function(i) list(Fecha = fechas[[i]], Efectivas = 7 + (i %% 2) * 1)),
    daily_actor = list(),
    sources = list(),
    synced_at = "2026-12-09T15:00:00Z")
  path <- tempfile(fileext = ".pdf")
  monitoreo_acreditacion_client_report_pdf(model, path)
  compacto <- toupper(gsub("\\s+", "", .mavst_texto(path)))
  expect_match(compacto, "AVANCEPORSEMANA", fixed = TRUE)
  expect_match(compacto, "ENCUESTASCOMPLETASPORSEMANA", fixed = TRUE)
  expect_match(compacto, "AVANCESOBREELUNIVERSO", fixed = TRUE)
  expect_match(compacto, "ÚLTIMASEMANA", fixed = TRUE)
})

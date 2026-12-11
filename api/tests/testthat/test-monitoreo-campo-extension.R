# Extensión del campo por público (`monitoreo_campo_extension.R`): el cierre
# previsto queda como marca y los públicos extendidos siguen hasta su fecha.

.ext_cfg <- function(extensions = list()) {
  list(strategy_phases = list(list(id = "acreditacion-campo", stratum = "Multiactor",
                                   start_date = "2026-10-28", end_date = "2026-12-04",
                                   extensions = extensions)))
}

test_that("las extensiones se normalizan, sobreviven al plan y llegan al modelo del reporte", {
  ext <- .monitoreo_fase_extensiones(list(
    list(actors = list("Docentes Campus", "Administrativos", "Docentes Campus"), end_date = "2026-12-11"),
    list(actors = list(), end_date = "2026-12-11"),            # sin públicos
    list(actors = list("Egresados"), end_date = "11/12/2026"), # fecha no ISO
    list(actors = list("Docentes CENTRUM"), end_date = "2026-12-18")
  ))
  expect_length(ext, 2L)
  expect_equal(unlist(ext[[1]]$actors), c("Docentes Campus", "Administrativos"))
  expect_equal(ext[[2]]$end_date, "2026-12-18")
  # El normalizador del plan de campo las conserva al guardar la configuración.
  fases <- .monitoreo_strategy_phases(.ext_cfg(list(list(actors = list("Docentes Campus"), end_date = "2026-12-11")))$strategy_phases)
  expect_equal(unlist(fases[[1]]$extensions[[1]]$actors), "Docentes Campus")
  marcado <- .monitoreo_acreditacion_marcar_reporte(list(), .ext_cfg(list(list(actors = list("Docentes Campus"), end_date = "2026-12-11"))))
  expect_equal(marcado$cierre_previsto, "2026-12-04")
  expect_equal(marcado$extensiones_campo[[1]]$end_date, "2026-12-11")
  expect_length(.monitoreo_acreditacion_marcar_reporte(list(), .ext_cfg())$extensiones_campo, 0L)
})

test_that("con corte posterior al cierre previsto, cada público cierra en su fecha y nadie queda con Cierra hoy vencido", {
  publicos <- c("Estudiantes", "Docentes Campus", "Administrativos")
  ext <- .monitoreo_fase_extensiones(list(list(actors = list("Docentes Campus", "Administrativos"), end_date = "2026-12-11")))
  cierre <- as.Date("2026-12-04")

  el_10 <- .monitoreo_campo_cierres(publicos, cierre, ext, as.Date("2026-12-10"))
  expect_equal(el_10$estado, c("cerrado", "abierto", "abierto"))
  expect_equal(as.character(el_10$cierre), c("2026-12-04", "2026-12-11", "2026-12-11"))
  expect_equal(el_10$extendido, c(FALSE, TRUE, TRUE))

  el_11 <- .monitoreo_campo_cierres(publicos, cierre, ext, as.Date("2026-12-11"))
  expect_equal(el_11$estado, c("cerrado", "cierra_hoy", "cierra_hoy"))
  expect_equal(.monitoreo_campo_cierres(publicos, cierre, ext, as.Date("2026-12-12"))$estado, rep("cerrado", 3L))

  # La tarjeta del cierre previsto no cuenta días ni dice "Cierra hoy": dice para cuántos se extendió.
  cal <- .monitoreo_campo_calendario(el_10, cierre)
  tarjetas <- .acav_tarjetas_cierre(cal, as.Date("2026-12-10"))
  expect_equal(tarjetas[[1]][[3]], "Extendido para 2 públicos")
  expect_equal(tarjetas[[2]][[1]], "Cierre extendido")
  expect_equal(tarjetas[[2]][[3]], "Queda 1 día de campo")
  expect_false(any(grepl("Cierra hoy|Fecha ya cumplida", tarjetas[[1]])))
  # Sin extensión, la tarjeta de siempre.
  sin <- .monitoreo_campo_calendario(.monitoreo_campo_cierres(publicos, cierre, list(), cierre), cierre)
  expect_equal(.acav_tarjetas_cierre(sin, cierre)[[1]][[3]], "Cierra hoy")
})

test_that("una extensión no acorta el campo y un público que el reporte no tiene se avisa", {
  ext <- .monitoreo_fase_extensiones(list(list(actors = list("Docentes", "Renombrado"), end_date = "2026-12-01")))
  cierres <- .monitoreo_campo_cierres(c("Docentes", "Estudiantes"), as.Date("2026-12-04"), ext, as.Date("2026-12-02"))
  expect_equal(as.character(cierres$cierre), c("2026-12-04", "2026-12-04"))
  expect_false(any(cierres$extendido))
  expect_equal(attr(cierres, "no_encontrados"), "Renombrado")
})

test_that("la frase declara la extensión en el tiempo que toca y agrupa por fecha", {
  publicos <- c("Estudiantes", "Egresados", "Docentes Campus", "Docentes CENTRUM", "Administrativos")
  ext <- .monitoreo_fase_extensiones(list(
    list(actors = list("Docentes Campus", "Docentes CENTRUM"), end_date = "2026-12-11"),
    list(actors = list("Administrativos"), end_date = "2026-12-18")
  ))
  cierre <- as.Date("2026-12-04")
  cal <- .monitoreo_campo_calendario(.monitoreo_campo_cierres(publicos, cierre, ext, as.Date("2026-12-11")), cierre)
  expect_equal(as.character(cal$vigente), "2026-12-18")
  expect_equal(.monitoreo_campo_frase_extension(cal, as.Date("2026-12-11")),
               "El campo sigue hasta el 11/12 para Docentes Campus y Docentes CENTRUM; hasta el 18/12 para Administrativos; los demás públicos cerraron el 04/12, en la fecha prevista.")
  expect_match(.monitoreo_campo_frase_extension(cal, as.Date("2026-12-20")), "^El campo siguió hasta el 11/12")
  expect_match(.monitoreo_campo_frase_extension(cal, as.Date("2026-12-03")), "los demás públicos cierran el 04/12")
  # Todos extendidos: la frase recuerda el cierre previsto.
  todos <- .monitoreo_fase_extensiones(list(list(actors = as.list(publicos), end_date = "2026-12-11")))
  cal_todos <- .monitoreo_campo_calendario(.monitoreo_campo_cierres(publicos, cierre, todos, as.Date("2026-12-08")), cierre)
  expect_match(.monitoreo_campo_frase_extension(cal_todos, as.Date("2026-12-08")), "El cierre previsto era el 04/12\\.$")
  expect_equal(.monitoreo_campo_frase_extension(.monitoreo_campo_calendario(
    .monitoreo_campo_cierres(publicos, cierre, list(), cierre), cierre), cierre), "")
})

test_that("el eje llega al cierre más tardío y marca el previsto y el extendido", {
  serie <- data.frame(fecha = as.Date(c("2026-12-03", "2026-12-04", "2026-12-05")), completas = c(5, 4, 3),
                      acumulado = c(5, 9, 12))
  eje <- .acav_eje_hasta_cierre(serie, c("a", "b", "c"), as.Date("2026-12-04"), as.Date("2026-12-07"))
  expect_length(eje$diarias, 5L)
  expect_true(is.na(eje$acumulado[[5]]))
  expect_equal(vapply(eje$marca, function(mk) mk$indice, integer(1)), c(2L, 5L))
  expect_equal(eje$marca[[2]]$rotulo, "Cierre extendido 07/12")
  expect_equal(.acav_periodo(as.Date("2026-10-29"), as.Date("2026-12-04"), as.Date("2026-12-11")),
               "Del 29 de octubre al 11 de diciembre de 2026 (campo extendido)")
})

test_that("el PDF con extensión la declara en portada, resumen y ritmo sin Cierra hoy en el previsto", {
  testthat::skip_if_not(nzchar(Sys.which("pdftotext")), "sin pdftotext")
  modelo <- list(
    actors = list(
      list(Actor = "Profesores", Universo = 2665, Efectivas = 61, Parciales = 8, Meta = 843),
      list(Actor = "Estudiantes de pregrado", Universo = 22820, Efectivas = 709, Parciales = 139, Meta = 4542)
    ),
    daily_general = list(list(Fecha = "2026-10-29", Efectivas = 717), list(Fecha = "2026-11-02", Efectivas = 53)),
    daily_actor = list(
      list(Actor = "Profesores", Fecha = "2026-10-29", Efectivas = 56),
      list(Actor = "Profesores", Fecha = "2026-11-02", Efectivas = 5),
      list(Actor = "Estudiantes de pregrado", Fecha = "2026-10-29", Efectivas = 661),
      list(Actor = "Estudiantes de pregrado", Fecha = "2026-11-02", Efectivas = 48)
    ),
    sources = list(list(Actor = "Profesores", Fuente = "Estudio de prueba - Profesores")),
    synced_at = "2026-11-02T15:00:00Z"
  )
  modelo$cierre_previsto <- "2026-10-30"
  modelo$extensiones_campo <- .monitoreo_fase_extensiones(list(list(actors = list("Profesores"), end_date = "2026-11-06")))
  pdf <- tempfile(fileext = ".pdf")
  on.exit(unlink(pdf), add = TRUE)
  monitoreo_acreditacion_client_report_pdf(modelo, pdf, include_targets = TRUE)
  txt <- paste(system2("pdftotext", c("-raw", pdf, "-"), stdout = TRUE), collapse = " ")
  expect_match(txt, "al 6 de noviembre de 2026 (campo extendido)", fixed = TRUE)
  expect_match(txt, "El campo sigue hasta el 6 de noviembre para Profesores", fixed = TRUE)
  expect_match(txt, "Campo cerrado el 30/10", fixed = TRUE)
  expect_match(txt, "Campo hasta el 06/11", fixed = TRUE)
  expect_match(txt, "Extendido para 1 público", fixed = TRUE)
  expect_match(txt, "Cierre extendido 06/11", fixed = TRUE)
  expect_false(grepl("Fecha ya cumplida", txt, fixed = TRUE))
})

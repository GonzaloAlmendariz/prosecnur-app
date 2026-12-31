source("setup-load-all.R")

# En un estudio de una sola base la app guarda las preguntas sin su base. Los gráficos que miden por público se dibujan
# y se cuentan igual que con la base escrita.

.bu_inst <- list(
  survey = data.frame(name = paste0("q", 1:4), type = "select_one lk", list_name = "lk",
                      label = c("Aulas", "Biblioteca", "Docentes", "Salud"), stringsAsFactors = FALSE),
  choices = data.frame(list_name = "lk", name = as.character(1:5),
                       label = c("Muy en desacuerdo", "En desacuerdo", "Ni uno ni otro", "De acuerdo", "Muy de acuerdo"),
                       stringsAsFactors = FALSE),
  orders_list = NULL)
.bu_datos <- function() {
  d <- data.frame(q1 = rep(1:5, c(2, 3, 5, 15, 15)), q2 = rep(1:5, c(6, 7, 7, 10, 10)),
                  q3 = rep(1:5, c(1, 1, 2, 18, 18)), q4 = rep(1:5, c(10, 10, 10, 5, 5)))
  d[] <- lapply(d, as.character); d
}
.bu_src <- function(bases = "default") list(
  data_sources = stats::setNames(rep(list(.bu_datos()), length(bases)), bases),
  inst_sources = stats::setNames(rep(list(.bu_inst), length(bases)), bases))
.bu_espec <- function(el, src = .bu_src()) {
  plan <- p_plan(slides = list(p_slide_1_grafico(el, titulo = "Lámina")))
  salida <- suppressWarnings(reporte_ppt_plan(data = src$data_sources, instrumento = src$inst_sources, plan = plan,
                                              solo_lista = TRUE, mensajes_progreso = FALSE))
  attr(salida$rendered[[1]], "pulso_espec")
}
.bu_vars <- paste0("q", 1:4)

test_that("Puntajes extremos, Panorama y Síntesis dan lo mismo con la pregunta escrita sin su base", {
  skip_if_not_installed("ggplot2")
  formas <- list(p_fortalezas = p_fortalezas, p_panorama = p_panorama, p_sintesis_premisas = p_sintesis_premisas,
                 p_sintesis_calor = p_sintesis_calor, p_sintesis_puntos = p_sintesis_puntos)
  for (f in names(formas)) {
    sin <- .bu_espec(formas[[f]](vars = .bu_vars, corte = "4,5"))
    con <- .bu_espec(formas[[f]](vars = paste0("default$", .bu_vars), corte = "4,5"))
    expect_false(is.null(sin), info = f)
    expect_equal(sin, con, info = f)
  }
})

test_that("la pendiente con la medición anterior escrita acepta la pregunta sin su base", {
  skip_if_not_installed("ggplot2")
  pend <- function(vars) .bu_espec(p_sintesis_pendiente(vars = vars, corte = "4,5", anterior = list(q1 = 60, q2 = 40, q3 = 70, q4 = 30)))
  expect_equal(pend(.bu_vars), pend(paste0("default$", .bu_vars)))
})

test_that("la regla cuenta las preguntas escritas sin su base", {
  for (g in c("p_fortalezas", "p_panorama")) {
    r <- .regla_preguntas_conteo(g, list(vars = .bu_vars, corte = "4,5", regla = list(tipo = "todas")), .bu_src())
    expect_identical(as.integer(r$total), 4L, info = g)
    # Con una sola base la lista no escribe el nombre interno de la base.
    expect_setequal(vapply(r$candidatas, `[[`, "", "etiqueta"), c("Aulas", "Biblioteca", "Docentes", "Salud"))
  }
})

test_that("con varias bases no se adivina: el aviso nombra la pregunta", {
  r <- tryCatch(.refs_con_su_base(c("docentes$q1", "q2"), .bu_src(c("docentes", "estudiantes"))), api_error = function(e) e)
  expect_identical(r$code, "E_REF_SIN_BASE")
  expect_match(conditionMessage(r), "Falta indicar de qué base es la pregunta: q2.", fixed = TRUE)
})

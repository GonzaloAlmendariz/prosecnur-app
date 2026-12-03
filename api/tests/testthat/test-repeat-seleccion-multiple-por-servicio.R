source("setup-load-all.R")

# ADR 0157, 4a.2: una selección múltiple del grupo que llega solo con sus columnas de opción (`srv_temas.legal`,
# como en ACNUR) también se abre por servicio en Frecuencias. Antes quedaba "fuera del archivo".

.rsm <- function() {
  data <- data.frame(
    `srv_temas.legal` = c(1, 0, 1, 0, 1),
    `srv_temas.salud` = c(0, 1, 1, 0, 0),
    srv_trato = c("1", "2", "1", "1", NA),
    `_parent_index` = c(1L, 1L, 2L, 3L, 3L),
    check.names = FALSE
  )
  inst <- list(survey = data.frame(type = c("select_multiple tm", "select_one tr"), name = c("srv_temas", "srv_trato"),
                                   label = c("Temas", "Trato"), stringsAsFactors = FALSE))
  list(data = data, inst = inst)
}

test_that("la selección múltiple con columnas de opción entra a las preguntas que se abren por servicio", {
  f <- .rsm()
  expect_false("srv_temas" %in% .repeat_native_tabulable_vars(f$data, f$inst))
  expect_true("srv_temas" %in% .repeat_native_tabulable_vars(f$data, f$inst, con_opciones = TRUE))
})

test_that("cada servicio recibe sus columnas de opción y su base son los registros que marcaron alguna", {
  f <- .rsm()
  svc <- c("ACNUR", "ACNUR", "ACNUR", "Otra", "Otra")
  r <- .repeat_build_service_sections(f$data, f$inst, svc, c("srv_temas", "srv_trato"))
  acnur <- .repeat_service_syn_name("srv_temas", 1)
  otra <- .repeat_service_syn_name("srv_temas", 2)
  expect_true(all(paste0(acnur, c(".legal", ".salud")) %in% names(r$data)))
  # Las filas de otro servicio quedan vacías en las columnas de ACNUR.
  expect_identical(as.numeric(r$data[[paste0(acnur, ".legal")]]), c(1, 0, 1, NA, NA))
  # Otra: el registro 4 no marcó ningún tema; solo el 5 cuenta.
  expect_match(r$bases_por_variable[[otra]], "1 registro", fixed = TRUE)
  # El registro 4 (Otra, sin ningún tema) queda vacío en la apertura, no en 0: no entra a ningún denominador.
  expect_identical(as.numeric(r$data[[paste0(otra, ".legal")]]), c(NA, NA, NA, NA, 1))
  expect_identical(as.numeric(r$data[[paste0(otra, ".salud")]]), c(NA, NA, NA, NA, 0))
  expect_match(r$bases_por_variable[[acnur]], "3 registros", fixed = TRUE)
  expect_true(acnur %in% r$secciones[["ACNUR"]])
})

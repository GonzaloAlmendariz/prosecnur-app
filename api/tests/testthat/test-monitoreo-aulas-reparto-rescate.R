# Ninguna cita queda sin aplicador si el equipo podía cubrirla
# (monitoreo_aulas_reparto_rescate.R). Casos resueltos a mano.

.mrr_cita <- function(i, fecha, hora) list(
  operational_code = sprintf("CH %d", i), classroom_id = sprintf("a%d", i),
  sample_status = "agendada", operational_status = "agendada",
  scheduled_date = fecha, scheduled_time = hora
)

.mrr_apl <- function(nombre, inicio, fin, dia = "martes") {
  list(nombre = nombre, dias = stats::setNames(list(list(list(inicio = inicio, fin = fin))), dia))
}

.mrr_quien <- function(r) {
  out <- character(0)
  for (d in r$dias) for (a in d$asignaciones) out[[a$codigo]] <- a$aplicador
  out
}

.mrr_sin <- function(r) unlist(lapply(r$dias, function(d) unlist(d$no_cubiertos)))

test_that("la elección por carga no deja sin aplicador una cita que el equipo cubría", {
  # Martes 08/09. Ana puede de 06:30 a 16:30 y ya lleva dos citas en la
  # mañana; Beto puede de 15:30 a 18:00.
  # CH 13 a las 16:00 ocupa de 15:30 a 16:30: la pueden los dos y, por carga,
  # el reparto se la daba a Beto. CH 14 a las 16:30 ocupa de 16:00 a 17:00 y
  # solo la puede Beto, que quedaba ocupado: salía "sin aplicador".
  # A mano: CH 13 a Ana, CH 14 a Beto, y el día queda cubierto.
  plan <- list(
    .mrr_cita(1, "2026-09-08", "08:30"),
    .mrr_cita(2, "2026-09-08", "10:00"),
    .mrr_cita(13, "2026-09-08", "16:00"),
    .mrr_cita(14, "2026-09-08", "16:30")
  )
  disp <- list(.mrr_apl("Ana Uno", "06:30", "16:30"), .mrr_apl("Beto Dos", "15:30", "18:00"))
  for (conc in c(FALSE, TRUE)) {
    r <- monitoreo_aulas_reparto(plan, disp, concentrado = conc)
    quien <- .mrr_quien(r)
    expect_length(.mrr_sin(r), 0L)
    expect_equal(unname(quien[["CH 13"]]), "Ana Uno")
    expect_equal(unname(quien[["CH 14"]]), "Beto Dos")
    eq <- vapply(r$equidad, function(e) e$asignadas, integer(1))
    expect_equal(sum(eq), 4L)
  }
})

test_that("si nadie puede, la cita sigue sin aplicador y no se inventa nada", {
  plan <- list(.mrr_cita(1, "2026-09-08", "16:00"), .mrr_cita(2, "2026-09-08", "16:00"))
  disp <- list(.mrr_apl("Ana Uno", "06:30", "18:00"))
  r <- monitoreo_aulas_reparto(plan, disp, concentrado = TRUE)
  expect_equal(.mrr_sin(r), "CH 2")
  expect_equal(unname(.mrr_quien(r)[["CH 1"]]), "Ana Uno")
})

test_that("el rescate no mueve una fijada para cubrir otra cita", {
  # CH 13 fijada a Beto: CH 14 solo la puede Beto y se solapa. Queda sin
  # aplicador; la fijada no se toca.
  plan <- list(.mrr_cita(13, "2026-09-08", "16:00"), .mrr_cita(14, "2026-09-08", "16:30"))
  disp <- list(.mrr_apl("Ana Uno", "06:30", "16:30"), .mrr_apl("Beto Dos", "15:30", "18:00"))
  r <- monitoreo_aulas_reparto(plan, disp, fijadas = list("CH 13" = "Beto Dos"), concentrado = TRUE)
  expect_equal(unname(.mrr_quien(r)[["CH 13"]]), "Beto Dos")
  expect_equal(.mrr_sin(r), "CH 14")
})

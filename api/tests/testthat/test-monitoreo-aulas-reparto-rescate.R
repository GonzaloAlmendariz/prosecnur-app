# Ninguna cita queda sin aplicador si el equipo podía cubrirla
# (monitoreo_aulas_reparto_rescate.R). Casos resueltos a mano.

.mrr_cita <- function(i, fecha, hora, sede = NULL) {
  out <- list(
    operational_code = sprintf("CH %d", i), classroom_id = sprintf("a%d", i),
    sample_status = "agendada", operational_status = "agendada",
    scheduled_date = fecha, scheduled_time = hora
  )
  if (!is.null(sede)) out$sede <- sede
  out
}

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

test_that("el rescate no pone a nadie en dos citas que se pisan por la tarde", {
  # Martes 08/09. Carla es la única y puede de 15:30 a 19:00. CH 1 a las 16:30
  # ocupa de 16:00 al fin de la aplicación; CH 2 a las 17:00 ocupa desde las
  # 16:30 y se pisa con CH 1. A mano: CH 1 a Carla y CH 2 sin aplicador.
  # Los minutos de la tarde cruzan de tres a cuatro cifras (16:30 = 990,
  # 17:15 = 1035): el rescate guarda los bloques junto al código (texto) y
  # debe compararlos como números.
  plan <- list(.mrr_cita(1, "2026-09-08", "16:30"), .mrr_cita(2, "2026-09-08", "17:00"))
  disp <- list(.mrr_apl("Carla Tres", "15:30", "19:00"))
  for (conc in c(FALSE, TRUE)) {
    r <- monitoreo_aulas_reparto(plan, disp, concentrado = conc)
    expect_equal(unname(.mrr_quien(r)[["CH 1"]]), "Carla Tres")
    expect_equal(.mrr_sin(r), "CH 2")
  }
})

test_that("el reparto no junta en un día clases de sedes distintas si el plan declara sede", {
  # Martes 08/09. Ana y Beto pueden de 07:00 a 18:00. CH 1 (08:30) y CH 2
  # (14:00) son de la sede Centro; CH 3 (11:00) es de la sede Norte. Las horas
  # no se pisan, así que sin sede una sola persona podría llevar las tres.
  # A mano, con sede: quien lleva CH 3 no lleva ni CH 1 ni CH 2 ese día, y
  # las tres quedan cubiertas.
  plan <- list(
    .mrr_cita(1, "2026-09-08", "08:30", "Sede Centro"),
    .mrr_cita(2, "2026-09-08", "14:00", "sede centro "),
    .mrr_cita(3, "2026-09-08", "11:00", "Sede Norte")
  )
  disp <- list(.mrr_apl("Ana Uno", "07:00", "18:00"), .mrr_apl("Beto Dos", "07:00", "18:00"))
  for (conc in c(FALSE, TRUE)) {
    r <- monitoreo_aulas_reparto(plan, disp, concentrado = conc)
    quien <- .mrr_quien(r)
    expect_length(.mrr_sin(r), 0L)
    expect_false(quien[["CH 3"]] %in% c(quien[["CH 1"]], quien[["CH 2"]]))
    # "Sede Centro" y "sede centro " son la misma sede.
    expect_equal(unname(quien[["CH 1"]]), unname(quien[["CH 2"]]))
  }
  # Con una sola persona, la clase de la otra sede queda sin aplicador.
  r1 <- monitoreo_aulas_reparto(plan, disp[1], concentrado = TRUE)
  expect_length(.mrr_sin(r1), 1L)
  # Sin sede declarada nada cambia: concentrado, una persona lleva las tres.
  sin_sede <- lapply(plan, function(c0) { c0$sede <- NULL; c0 })
  r2 <- monitoreo_aulas_reparto(sin_sede, disp[1], concentrado = TRUE)
  expect_length(.mrr_sin(r2), 0L)
})

test_that("el rescate no junta sedes al pasarle a otro la cita que estorba", {
  # Martes 08/09. Ana puede de 12:00 a 19:00; Beto de 07:00 a 18:00.
  # CH 2 (Norte, 08:30) solo la puede Beto. CH 3 (Centro, 12:00, ocupa desde
  # las 11:30) también solo Beto. CH 1 (Norte, 12:30) la pueden los dos.
  # Beto no puede llevar CH 2 y CH 3: son de sedes distintas. A mano, una de
  # las dos queda sin aplicador, y nadie lleva dos sedes el mismo día.
  # Antes, el rescate le pasaba CH 1 a Ana (lo único que se pisaba en horas)
  # y le daba CH 3 a Beto, que ya tenía CH 2 en Norte.
  plan <- list(
    .mrr_cita(1, "2026-09-08", "12:30", "Norte"),
    .mrr_cita(2, "2026-09-08", "08:30", "Norte"),
    .mrr_cita(3, "2026-09-08", "12:00", "Centro")
  )
  sede <- c("CH 1" = "Norte", "CH 2" = "Norte", "CH 3" = "Centro")
  disp <- list(.mrr_apl("Ana Uno", "12:00", "19:00"), .mrr_apl("Beto Dos", "07:00", "18:00"))
  for (conc in c(FALSE, TRUE)) {
    r <- monitoreo_aulas_reparto(plan, disp, concentrado = conc)
    quien <- .mrr_quien(r)
    expect_length(.mrr_sin(r), 1L)
    for (p in unique(quien)) expect_length(unique(sede[names(quien)[quien == p]]), 1L)
  }
})

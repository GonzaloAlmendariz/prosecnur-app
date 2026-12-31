# Material de campo › Campañas: las cinco piezas de cada campaña (collection_campaigns_preparacion.R, ADR 0169).
# Fixtures sintéticos.

.cpp_de <- function(r, id) Filter(function(c) identical(c$id, id), r$campanas)[[1]]$piezas
.cpp_claves <- function(piezas) vapply(piezas, function(p) paste(p$estado, p$clave), "")

test_that("un proyecto sin campañas no inventa piezas", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_campaigns_preparacion(sid, as.Date("2026-11-10"))
  expect_true(r$ok)
  expect_equal(r$schema, "material_preparacion/v1")
  expect_equal(r$hoy, "2026-11-10")
  expect_length(r$campanas, 0L)
})

test_that("correo: contactos, aprobación y el primer envío con la fecha pasada", {
  sid <- session_create(); on.exit(session_delete(sid), add = TRUE)
  rev <- function() collection_mail_campaigns_get(sid)$state_revision
  collection_mail_campaign_create(sid, rev(), name = "Pregrado", actor = "Estudiantes")
  collection_mail_template_put(sid, NULL, rev(), campaign_id = "pregrado", sends = list(
    list(date = "2026-10-29"), list(date = "2026-11-18", audience = "sin_respuesta")))

  p <- .cpp_de(collection_campaigns_preparacion(sid, as.Date("2026-11-10")), "correo.pregrado")
  expect_named(p, c("muestra", "material", "responsable", "fecha", "entrega"))
  expect_equal(.cpp_claves(p)[["muestra"]], "falta sin_contactos")
  expect_equal(p$responsable$estado, "no_aplica")
  expect_equal(.cpp_claves(p)[["fecha"]], "cambio fecha_pasada")
  expect_equal(p$fecha$fecha, "2026-10-29")
  expect_true(nzchar(p$fecha$id))
  expect_equal(p$entrega$total, 2L)

  # Antes de la fecha no hay nada vencido.
  antes <- .cpp_de(collection_campaigns_preparacion(sid, as.Date("2026-10-20")), "correo.pregrado")
  expect_equal(.cpp_claves(antes)[["fecha"]], "listo proximo_envio")
})

test_that("la fecha de un correo: enviado, sin fecha, exportado y con rondas fuera de la app", {
  e <- function(estado, fecha, id = "invitacion") list(estado = estado, fecha = fecha, label = "Invitación", send_id = id, enviado_at = "2026-11-01")
  fecha <- function(envios, ...) .mprep_fecha_de_correo(envios, vapply(envios, function(x) x$estado == "enviado", NA), "2026-11-10", ...)
  expect_equal(fecha(list(e("enviado", "2026-11-01")))$clave, "todos_enviados")
  expect_equal(fecha(list(e("previsto", "")))$clave, "sin_fecha")
  expect_equal(fecha(list(e("previsto", "2026-11-05")))$clave, "fecha_pasada")
  # Exportado a otra plataforma: no se afirma que se venció.
  expect_equal(fecha(list(e("exportado", "2026-11-05")))$clave, "proximo_envio")
  # Enviado en parte fuera de la app: primero se concilia.
  con_rondas <- fecha(list(e("previsto", "2026-11-05")), con_rondas = TRUE)
  expect_equal(con_rondas[c("estado", "clave")], list(estado = "sin_dato", clave = "sin_conciliar"))
})

test_that("supervisión telefónica: manda el corte por generar y todos van al calendario", {
  k <- function(id, estado, hasta) list(id = id, nombre = toupper(id), estado = estado, hasta = hasta)
  cortes <- list(k("c1", "generada", "2026-11-01"), k("c2", "lista", "2026-11-08"), k("c3", "en_curso", "2026-11-15"))
  p <- .mprep_corte(cortes)
  expect_equal(p[c("estado", "clave", "id", "fecha")], list(estado = "parcial", clave = "corte_por_generar", id = "c2", fecha = "2026-11-08"))
  expect_equal(.mprep_corte(cortes[c(1, 3)])$clave, "corte_en_plan")
  expect_equal(.mprep_corte(cortes[1])$clave, "cortes_generados")
  expect_equal(.mprep_corte(list())$estado, "no_aplica")
  fechas <- .mprep_fechas_de_cortes(c(cortes, list(k("c4", "proximo", ""))))
  expect_equal(vapply(fechas, `[[`, "", "id"), c("c1", "c2", "c3"))
})

test_that("telefónica: los casos que trabaja otro operador en la hoja cuentan hasta que se decide conservar el reparto", {
  casos <- function(...) {
    testthat::local_mocked_bindings(collection_telefonica_casos_revision = function(...) list(reparto_de_la_hoja = r))
    .mprep_casos_de_otro_operador("sid", list(id = "telefonica.principal"))
  }
  r <- list(disponible = TRUE, casos = 535L, conservado = FALSE)
  expect_identical(casos(), 535L)
  r$conservado <- TRUE
  expect_identical(casos(), 0L)
  r <- list(disponible = FALSE, casos = 0L)
  expect_identical(casos(), 0L)
  r <- NULL
  expect_identical(casos(), 0L)
})

test_that("aulas: la reserva no cuenta las aulas agregadas fuera de la muestra", {
  roles <- c("titular", "titular", "chain_reserve", "extra_reserve_pool", "fuera_de_muestra")
  unidades <- lapply(seq_along(roles), function(i) list(unit_id = paste0("u", i), role = roles[i]))
  state <- list(plan = list(units = unidades), deployment = NULL)
  estado <- .mcamp_aulas_estado(list(), state)
  expect_identical(estado$fuera_de_muestra, 1L)
  p <- .mprep_aulas(list(), state, list(estado = estado))$muestra
  expect_identical(p[c("total", "extra")], list(total = 2L, extra = 2L))
})

test_that("territorial: sin asignar, cada titular está pendiente y su reemplazo no se cuenta", {
  sid <- .hre_session(); on.exit(session_delete(sid), add = TRUE)
  hojas_ruta_enviar(sid)
  collection_campaign_create(sid, "territorial", "UMP Lima")
  p <- .cpp_de(collection_campaigns_preparacion(sid), "territorial.principal")
  expect_equal(p$muestra$estado, "listo")
  expect_equal(p$muestra$clave, "ump")
  expect_equal(p$responsable$estado, "falta")
  expect_equal(p$responsable$total, p$muestra$total)
  expect_equal(p$material$total, p$muestra$total + p$muestra$extra)
})

test_that("una lectura que falla se dice y no se da por lista", {
  expect_equal(.mprep_segura(stop("x"))[c("estado", "clave")], list(estado = "sin_dato", clave = "sin_leer"))
})

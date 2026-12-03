source("setup-load-all.R")

# ADR 0157, fase 5: los nombres de los entregables siguen el rol de cada base. La tabla de un grupo que se repite se
# nombra con el rótulo del grupo; una encuesta con sus tablas es un solo público.

.ent_fixture <- function() {
  sid <- session_create()
  s <- session_get(sid)
  s$estudio <- list(
    nombre = "PDM",
    bases = list(
      default = list(nombre = "default"),
      rep_servicios = list(nombre = "rep_servicios", parent_base = "default", repeat_group = "rep_servicios")
    )
  )
  .session_env[[sid]] <- s
  sid
}

test_that("con una encuesta y su tabla, la encuesta no lleva nombre de base y la tabla lleva el de su grupo", {
  sid <- .ent_fixture()
  on.exit(session_delete(sid), add = TRUE)
  local_mocked_bindings(.limpieza_cascada_nombre = function(sid, meta, tabla) "Evaluación de la atención")
  s <- session_get(sid)
  expect_identical(.entregable_base_en_el_nombre(sid, s, "default"), "")
  expect_identical(.entregable_base_en_el_nombre(sid, s, "rep_servicios"), "Evaluación de la atención")
  n_encuesta <- entregable_nombre(sid, "Frecuencias", "xlsx", base = "default", fecha = as.Date("2026-12-03"))
  n_tabla <- entregable_nombre(sid, "Frecuencias", "xlsx", base = "rep_servicios", fecha = as.Date("2026-12-03"))
  expect_false(grepl("default", n_encuesta, fixed = TRUE))
  expect_false(grepl("rep_servicios", n_tabla, fixed = TRUE))
  expect_match(n_tabla, "Evaluacion", ignore.case = TRUE)
})

test_that("con dos encuestas, cada una lleva su nombre de base", {
  sid <- .ent_fixture()
  on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$estudio$bases$`2026` <- list(nombre = "2026")
  .session_env[[sid]] <- s
  expect_identical(.entregable_base_en_el_nombre(sid, session_get(sid), "default"), "default")
  expect_identical(.entregable_base_en_el_nombre(sid, session_get(sid), "2026"), "2026")
})

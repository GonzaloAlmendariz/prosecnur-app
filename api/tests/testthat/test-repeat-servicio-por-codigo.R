source("setup-load-all.R")

# ADR 0157 / ADR 0030: el servicio de un roster se identifica por su código y se
# rotula con la etiqueta de la lista. Antes las aperturas iban por el rótulo por
# fila: en ACNUR, 28 aperturas en vez de 9, y "otra organización" partida en
# veinte tablas de 1 registro.

.rsc_inst_madre <- function() {
  list(
    survey = data.frame(
      type = c("select_one yesno", "select_multiple orgs", "calculate"),
      name = c("recuerda", "services", "orgs_loop"),
      calculation = c("", "", "if(${recuerda} = 'Yes', ${services}, '')"),
      stringsAsFactors = FALSE
    ),
    choices = data.frame(
      list_name = c("yesno", "yesno", "orgs", "orgs", "orgs"),
      name = c("Yes", "No", "acnur", "snm", "other"),
      label = c("Sí", "No", "ACNUR", "Migraciones (SNM)", "Otra organización o institución"),
      stringsAsFactors = FALSE
    )
  )
}

test_that("el conductor del roster sigue los calculate y elige la lista que cubre los códigos", {
  im <- .rsc_inst_madre()
  # `recuerda` es la primera referencia y también es de selección, pero su lista no tiene los códigos.
  expect_identical(.repeat_conductor_de_seleccion(im, "orgs_loop", c("acnur", "other")), "services")
  expect_identical(.repeat_conductor_de_seleccion(im, "services"), "services")
  expect_identical(.repeat_conductor_de_seleccion(NULL, "x"), "x")
  # Si ninguna lista alcanzable tiene los códigos, no se elige ninguna.
  expect_identical(.repeat_conductor_de_seleccion(im, "orgs_loop", c("1", "2")), "orgs_loop")
})

test_that("el título de una apertura nombra su servicio", {
  inst <- list(survey = data.frame(name = "p__svc01", label = "¿Qué tan satisfecho quedó con ${current_label}?",
                                   stringsAsFactors = FALSE))
  out <- .repeat_rotular_servicio(inst, "p__svc01", "ACNUR")
  expect_identical(out$survey$label, "¿Qué tan satisfecho quedó con ACNUR?")
})

test_that("el servicio se agrupa por código y toma la etiqueta de la lista", {
  im <- .rsc_inst_madre()
  local_mocked_bindings(
    .repeat_service_labels_from_raw = function(sid, base_name, data, service_col = "current_label") {
      if (identical(service_col, "current_code")) c("acnur", "other", "other", "other", "snm")
      else c("ACNUR", "Abogada de una ONG", "OIM", "OIM", "Migraciones (SNM)")
    },
    estudio_inst_sources = function(sid) list(default = im),
    estudio_encuesta_de = function(x, clave) "default"
  )
  inst_tabla <- list(survey = data.frame(
    type = "calculate", name = "current_code",
    calculation = "selected-at(${orgs_loop}, position(..) - 1)", stringsAsFactors = FALSE
  ))
  svc <- .repeat_servicio_por_codigo("sid", "rep", data.frame(x = 1:5), inst_tabla, list(parent_base = "default"))
  expect_identical(svc, c("ACNUR", rep("Otra organización o institución", 3), "Migraciones (SNM)"))
})

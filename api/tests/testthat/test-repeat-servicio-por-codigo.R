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

test_that("la base de una apertura dice los registros de su servicio, con concordancia", {
  expect_identical(.repeat_base_de_servicio("Socios en Salud (SES)", 106, 101),
                   "Socios en Salud (SES), 106 registros de 101 encuestados")
  expect_identical(.repeat_base_de_servicio("CEM", 1, 1), "CEM, 1 registro de 1 encuestado")
  expect_identical(.repeat_base_de_servicio("X", 1200, NA_integer_), "X, 1,200 registros")
})

test_that("la base por servicio no pisa un texto que el estudio escribió para esa pregunta", {
  notas <- list(base_por_pregunta = c(p__svc01 = "Texto del estudio"))
  out <- .frecuencias_notas_por_servicio(notas, c(p__svc01 = "ACNUR, 3 registros", p__svc02 = "SNM, 2 registros"))
  expect_identical(out$base_por_pregunta$p__svc01, "Texto del estudio")
  expect_identical(out$base_por_pregunta$p__svc02, "SNM, 2 registros")
})

test_that("dos códigos con el mismo rótulo no se juntan y una 'otra' escrita a mano se rotula con su código", {
  local_mocked_bindings(
    .repeat_service_labels_from_raw = function(sid, base_name, data, service_col = "current_label") {
      if (identical(service_col, "current_code")) c("a", "b", "x", "x")
      else c("Mismo", "Mismo", "OIM", "Abogada")
    },
    estudio_inst_sources = function(sid) list(),
    estudio_encuesta_de = function(x, clave) NULL
  )
  svc <- .repeat_servicio_por_codigo("sid", "rep", data.frame(x = 1:4), list(survey = data.frame()), list())
  expect_identical(svc, c("Mismo (a)", "Mismo (b)", "x", "x"))
})

test_that("la base de cada pregunta son los registros del servicio que la respondieron", {
  data <- data.frame(
    p = c("1", "0", NA, "1"),
    q = c("1", NA, NA, NA),
    `_submission__id` = c("s1", "s1", "s2", "s3"),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  inst <- list(survey = data.frame(type = c("select_one yn", "select_one yn"), name = c("p", "q"),
                                   label = c("P", "Q"), stringsAsFactors = FALSE),
               choices = data.frame(list_name = "yn", name = c("1", "0"), label = c("Sí", "No"), stringsAsFactors = FALSE))
  plan <- .repeat_build_service_sections(data, inst, c("A", "A", "A", "B"), c("p", "q"))
  b <- plan$bases_por_variable
  # p en A: 2 registros respondieron, de 1 encuestado (s1); q en A: 1 registro.
  expect_identical(unname(b[["p__svc01"]]), "A, 2 registros de 1 encuestado")
  expect_identical(unname(b[["q__svc01"]]), "A, 1 registro de 1 encuestado")
  expect_identical(unname(b[["p__svc02"]]), "B, 1 registro de 1 encuestado")
})

test_that("el explorador de Validación rotula el roster con la lista aunque el calculate lea otro calculate", {
  im <- .rsc_inst_madre()
  inst_tabla <- list(survey = data.frame(
    type = c("calculate", "calculate", "select_one yesno"),
    name = c("current_code", "current_label", "p"),
    calculation = c("selected-at(${orgs_loop}, position(..) - 1)", "", ""),
    relevant = c("", "", ""),
    stringsAsFactors = FALSE
  ))
  data <- data.frame(current_code = c("acnur", "other", "other"), current_label = c("ACNUR", "OIM", "Abogada"),
                     p = c("Yes", "No", "Yes"), `_parent_index` = c(1L, 2L, 3L),
                     stringsAsFactors = FALSE, check.names = FALSE)
  meta <- list(parent_base = "default", repeat_group = "rep", link_key = "_parent_index")
  b <- .explorar_repeat_build(data, inst_tabla, list(secciones = list()), meta, im)
  expect_identical(b$repeat_context$conductor_var, "services")
  etiquetas <- vapply(b$repeat_context$options, function(o) as.character(o$label %||% o$etiqueta), "")
  expect_true("Otra organización o institución" %in% etiquetas)
  expect_false("OIM" %in% etiquetas)
})

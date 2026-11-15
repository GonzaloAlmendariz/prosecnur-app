# Etiqueta de secciones, preguntas y opciones cuando el XLSForm deja `label`
# vacía y trae las etiquetas en `label::<idioma>` (XLSForm multilingüe).
# Instrumento sintético; no usa datos de cliente.

.eti_xlsform <- function(survey, choices) {
  path <- tempfile("eti_xlsform_", fileext = ".xlsx")
  wb <- openxlsx::createWorkbook()
  for (nm in c("survey", "choices", "settings")) openxlsx::addWorksheet(wb, nm)
  openxlsx::writeData(wb, "survey", survey)
  openxlsx::writeData(wb, "choices", choices)
  openxlsx::writeData(wb, "settings", data.frame(form_id = "eti", stringsAsFactors = FALSE))
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  path
}

.eti_survey <- function() {
  data.frame(
    type = c("begin_group", "begin_repeat", "text", "select_one si_no", "end_repeat", "end_group"),
    name = c("S1", "rpt_miembros", "nombre_miembro", "trabaja", "rpt_miembros", "S1"),
    label = c("", "", "", "", "", ""),
    `label::English (en)` = c("Household roster", "List of household members", "Name", "Works?", "", ""),
    `label::Español (es)` = c("", "Lista de los miembros del hogar", "Nombre", "", "", ""),
    stringsAsFactors = FALSE, check.names = FALSE
  )
}

.eti_choices <- function() {
  data.frame(
    list_name = c("si_no", "si_no"), name = c("1", "2"), label = c("", ""),
    `label::English (en)` = c("Yes", "No"),
    `label::Español (es)` = c("Sí", ""),
    stringsAsFactors = FALSE, check.names = FALSE
  )
}

test_that("helper: label con texto manda; vacía toma español; sin español toma el primer idioma con texto", {
  df <- data.frame(
    label = c("Etiqueta de siempre", NA, "", "   "),
    `label::English (en)` = c("Always", "Roster", "Members", NA),
    `label::Español (es)` = c("Siempre", "", "Miembros", NA),
    stringsAsFactors = FALSE, check.names = FALSE
  )
  expect_identical(
    .instrumento_etiqueta_por_fila(df),
    c("Etiqueta de siempre", "Roster", "Miembros", NA_character_)
  )
  # Sin `label` a secas: igual resuelve por idioma; nunca inventa.
  solo_en <- data.frame(`label::English (en)` = c("Roster", ""), check.names = FALSE)
  expect_identical(.instrumento_etiqueta_por_fila(solo_en), c("Roster", NA_character_))
  expect_identical(.instrumento_etiqueta_por_fila(data.frame(name = "x")), NA_character_)
  expect_identical(.instrumento_etiqueta_por_fila(NULL), character(0))
})

test_that("lector: la sección y el grupo repetido toman la etiqueta por idioma", {
  path <- .eti_xlsform(.eti_survey(), .eti_choices())
  inst <- leer_xlsform_limpieza(path, verbose = FALSE)
  sm <- inst$meta$section_map
  lab <- stats::setNames(as.character(sm$group_label), sm$group_name)
  expect_identical(unname(lab["rpt_miembros"]), "Lista de los miembros del hogar")
  expect_identical(unname(lab["S1"]), "Household roster")
})

test_that("estructura?base=: secciones, preguntas y opciones con etiqueta por idioma", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  path <- .eti_xlsform(.eti_survey(), .eti_choices())
  meta <- save_upload(sid, "xlsform", "eti.xlsx", readBin(path, "raw", n = file.info(path)$size))
  s <- session_get(sid)
  s$estudio <- list(active_base = "default", bases = list(
    default = list(nombre = "default", xlsform_file_id = meta$file_id)
  ))
  .session_env[[sid]] <- s

  out <- .carga_estructura_instrumento_endpoint(list(HTTP_X_PULSO_SESSION = sid), list(), base = "default")
  sec <- stats::setNames(vapply(out$secciones, `[[`, character(1), "label"),
                         vapply(out$secciones, `[[`, character(1), "name"))
  expect_identical(unname(sec[c("S1", "rpt_miembros")]),
                   c("Household roster", "Lista de los miembros del hogar"))
  preg <- stats::setNames(out$preguntas, vapply(out$preguntas, `[[`, character(1), "name"))
  expect_identical(preg$nombre_miembro$label, "Nombre")
  expect_identical(preg$trabaja$label, "Works?")
  expect_identical(vapply(preg$trabaja$choices, `[[`, character(1), "label"), c("Sí", "No"))
})

test_that("estructura?base=: con `label` llena la etiqueta es la de siempre", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  sv <- .eti_survey()
  sv$label <- c("Hogar", "Miembros", "Nombre propio", "¿Trabaja?", "", "")
  path <- .eti_xlsform(sv, .eti_choices())
  meta <- save_upload(sid, "xlsform", "eti.xlsx", readBin(path, "raw", n = file.info(path)$size))
  s <- session_get(sid)
  s$estudio <- list(active_base = "default", bases = list(
    default = list(nombre = "default", xlsform_file_id = meta$file_id)
  ))
  .session_env[[sid]] <- s

  out <- .carga_estructura_instrumento_endpoint(list(HTTP_X_PULSO_SESSION = sid), list(), base = "default")
  sec <- vapply(out$secciones, `[[`, character(1), "label")
  expect_identical(sec, c("Hogar", "Miembros"))
  preg <- stats::setNames(out$preguntas, vapply(out$preguntas, `[[`, character(1), "name"))
  expect_identical(preg$nombre_miembro$label, "Nombre propio")
})

test_that("un cache de estructura de la versión anterior se descarta y se relee", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  path <- .eti_xlsform(.eti_survey(), .eti_choices())
  meta <- save_upload(sid, "xlsform", "eti.xlsx", readBin(path, "raw", n = file.info(path)$size))
  s <- session_get(sid)
  s$estudio <- list(active_base = "default", bases = list(
    default = list(nombre = "default", xlsform_file_id = meta$file_id)
  ))
  # Cache como lo dejaba un `.pulso` guardado antes: sin versión y con la
  # etiqueta igual al name.
  viejo <- leer_xlsform_limpieza(path, verbose = FALSE)
  viejo$meta$section_map$group_label <- viejo$meta$section_map$group_name
  viejo$meta$carga_estructura_version <- NULL
  s$inst_estructura_por_base <- list(default = viejo)
  .session_env[[sid]] <- s

  out <- .carga_estructura_instrumento_endpoint(list(HTTP_X_PULSO_SESSION = sid), list(), base = "default")
  sec <- stats::setNames(vapply(out$secciones, `[[`, character(1), "label"),
                         vapply(out$secciones, `[[`, character(1), "name"))
  expect_identical(unname(sec["rpt_miembros"]), "Lista de los miembros del hogar")
  cache <- session_get(sid)$inst_estructura_por_base$default
  expect_identical(cache$meta$carga_estructura_version, .CARGA_ESTRUCTURA_VERSION)
})

# `s$inst_limpieza` también viaja en el `.pulso`. Un proyecto guardado antes de
# la versión 2 lo trae sin versión y con `group_label` NA en las secciones cuya
# `label` estaba vacía. Ni la estructura sin `?base=` ni Validación deben
# servirlo: se relee del XLSForm.
.eti_sesion_inst_limpieza_vieja <- function() {
  sid <- session_create()
  path <- .eti_xlsform(.eti_survey(), .eti_choices())
  save_upload(sid, "xlsform", "eti.xlsx", readBin(path, "raw", n = file.info(path)$size))
  viejo <- leer_xlsform_limpieza(path, verbose = FALSE)
  viejo$meta$section_map$group_label <- NA_character_
  viejo$meta$carga_estructura_version <- NULL
  s <- session_get(sid)
  s$inst_limpieza <- viejo
  .session_env[[sid]] <- s
  sid
}

test_that("estructura sin base: un inst_limpieza persistido sin versión se relee", {
  sid <- .eti_sesion_inst_limpieza_vieja()
  on.exit(session_delete(sid), add = TRUE)

  out <- .carga_estructura_instrumento_endpoint(list(HTTP_X_PULSO_SESSION = sid), list())
  sec <- stats::setNames(vapply(out$secciones, `[[`, character(1), "label"),
                         vapply(out$secciones, `[[`, character(1), "name"))
  expect_identical(unname(sec[c("S1", "rpt_miembros")]),
                   c("Household roster", "Lista de los miembros del hogar"))
  cache <- session_get(sid)$inst_limpieza
  expect_identical(cache$meta$carga_estructura_version, .CARGA_ESTRUCTURA_VERSION)
})

test_that("Validación: .ensure_inst_limpieza no devuelve un inst_limpieza sin versión", {
  sid <- .eti_sesion_inst_limpieza_vieja()
  on.exit(session_delete(sid), add = TRUE)

  inst <- .ensure_inst_limpieza(sid)
  sm <- inst$meta$section_map
  lab <- stats::setNames(as.character(sm$group_label), sm$group_name)
  expect_identical(unname(lab["rpt_miembros"]), "Lista de los miembros del hogar")
  expect_identical(inst$meta$carga_estructura_version, .CARGA_ESTRUCTURA_VERSION)
  # Vigente: la segunda llamada devuelve el mismo objeto sin releer.
  expect_identical(.ensure_inst_limpieza(sid), inst)
})

test_that("estructura_instrumento: group_label NA o vacío cae al nombre, nunca sale NA", {
  inst <- list(
    meta = list(section_map = data.frame(
      group_name = c("g1", "g2", "g3"), group_label = c(NA, "  ", "Hogar"),
      is_repeat = FALSE, is_conditional = FALSE, group_relevant = NA_character_,
      prefix = "", stringsAsFactors = FALSE
    )),
    survey = data.frame(type = character(0), name = character(0), stringsAsFactors = FALSE),
    choices = data.frame()
  )
  sec <- vapply(estructura_instrumento(inst)$secciones, `[[`, character(1), "label")
  expect_identical(sec, c("g1", "g2", "Hogar"))
})

# Qué opción de una múltiple es su "Otro", y qué se desmarca al aplicar.
#
# La sugerencia tomaba la primera opción con "otro", "otros" o "especific" en el
# rótulo, o un código 70, 95, 98 o 99. Con "Verduras, frutas, entre otros" antes
# de "Otro", el texto quedaba enlazado a la opción equivocada y al aplicar se
# borraba una respuesta válida. Datos inventados.

source("setup-load-all.R")

.eo_codes <- c("1", "2", "3", "4", "99")
.eo_labels <- c("Verduras, frutas, entre otros", "Pan", "Otro familiar", "Otro, especifique", "No sabe")

test_that("se sugiere la opción que es el Otro y no la que solo lo menciona", {
  sug <- .codif_codigo_otro_sugerido
  expect_identical(sug(.eo_codes, .eo_labels), "4")
  # Aunque la que lo menciona pida especificar y vaya antes.
  expect_identical(sug(c("1", "2"), c("Lácteos, entre otros (especificar)", "Otros")), "2")
  expect_identical(sug(c("a", "other"), c("Pan, entre otros", "Algo distinto")), "other")
  expect_identical(sug(c("1", "96"), c("Pan", "Otro motivo")), "96")
  expect_identical(sug(c("1", "96"), c("Pan", "Otros Other")), "96")
  expect_identical(sug(c("1", "96"), c("Pan", "96. Otro")), "96")
})

test_that("sin un Otro claro no se sugiere ninguna", {
  sug <- .codif_codigo_otro_sugerido
  expect_identical(sug(c("1", "98", "99"), c("Pan", "No sabe", "No responde")), "")
  expect_identical(sug(c("1", "2"), c("Sí, especificar", "No")), "")
  expect_identical(sug(c("1", "2"), c("Otro familiar", "Otro vecino")), "")
  expect_identical(sug(character(0), character(0)), "")
})

.eo_inst <- function(relevant = NA_character_) {
  list(
    survey = data.frame(type = c("select_multiple lst_compra", "text"), name = c("compra", "compra_texto"),
                        relevant = c(NA_character_, relevant), stringsAsFactors = FALSE),
    choices = data.frame(list_name = "lst_compra", list_norm = "lst_compra", name = .eo_codes, label = .eo_labels,
                         stringsAsFactors = FALSE)
  )
}
.eo_data <- function() {
  data.frame(`_uuid` = c("u1", "u2", "u3"), compra = c("1 3 4", "1 4", "2"),
             compra_texto = c("queso", "arroz", NA), stringsAsFactors = FALSE, check.names = FALSE)
}

test_that("el selector recibe a lo más una opción sugerida", {
  ops <- .opciones_sm("compra", "lst_compra", .eo_inst(), .eo_data())
  marca <- vapply(ops, `[[`, logical(1), "es_otros_sugerido")
  expect_identical(.eo_codes[marca], "4")
})

.eo_sesion <- function(fila, inst = .eo_inst()) {
  sid <- session_create()
  base <- list(tipo = "select_multiple", parent = "compra", parent_col = "compra", list_norm = "lst_compra",
               text_col = "compra_texto", use = TRUE)
  codif_set(sid, "familias_draft", list(rows = list(utils::modifyList(base, fila))))
  codif_set(sid, "inst", inst)
  codif_set(sid, "data", .eo_data())
  sid
}
.eo_revisar <- function(sid) {
  .codif_normalize_legacy_select_one_modes(sid, codif_get(sid, "familias_draft"), .eo_data())$rows[[1]]
}

test_that("un proyecto guardado con el enlace equivocado se corrige y lo dice", {
  sid <- .eo_sesion(list(other_dummy_col = "compra/1"))
  on.exit(session_delete(sid), add = TRUE)
  fila <- .eo_revisar(sid)
  expect_identical(fila$other_dummy_col, "compra/4")
  expect_identical(fila$other_dummy_aviso,
                   list(tipo = "corregido", antes = .eo_labels[1], ahora = "Otro, especifique"))
  # Queda guardado y no se vuelve a tocar.
  expect_identical(codif_get(sid, "familias_draft")$rows[[1]]$other_dummy_col, "compra/4")
  expect_identical(.eo_revisar(sid), fila)
})

test_that("no se toca un enlace bueno, uno elegido por el analista ni el que abre el texto en el formulario", {
  casos <- list(
    list(fila = list(other_dummy_col = "compra/4"), inst = .eo_inst()),
    list(fila = list(other_dummy_col = "compra/1", other_dummy_explicit = TRUE), inst = .eo_inst()),
    list(fila = list(other_dummy_col = "compra/1"), inst = .eo_inst("selected(${compra}, '1')"))
  )
  for (caso in casos) {
    sid <- .eo_sesion(caso$fila, caso$inst)
    fila <- .eo_revisar(sid)
    expect_identical(fila$other_dummy_col, caso$fila$other_dummy_col)
    expect_null(fila$other_dummy_aviso)
    session_delete(sid)
  }
})

test_that("si ninguna opción es el Otro, el enlace no cambia y se pide revisarlo", {
  inst <- .eo_inst()
  inst$choices$label <- c("Verduras", "Pan", "Leche", "Huevos", "No sabe")
  sid <- .eo_sesion(list(other_dummy_col = "compra/99"), inst)
  on.exit(session_delete(sid), add = TRUE)
  fila <- .eo_revisar(sid)
  expect_identical(fila$other_dummy_col, "compra/99")
  expect_identical(fila$other_dummy_aviso$tipo, "por_revisar")
})

test_that("al aplicar solo se desmarca la opción enlazada y el resto de respuestas se conserva", {
  td <- withr::local_tempdir()
  ruta <- function(x) file.path(td, x)
  openxlsx::write.xlsx(list(
    survey = data.frame(type = c("select_multiple lst_compra", "text"), name = c("compra", "compra_texto"), label = c("Compra", "Otro")),
    choices = data.frame(list_name = "lst_compra", name = .eo_codes, label = .eo_labels)
  ), ruta("inst.xlsx"))
  datos <- .eo_data()
  openxlsx::write.xlsx(datos, ruta("data.xlsx"))
  openxlsx::write.xlsx(data.frame(parent = "compra", text_col = "compra_texto", other_dummy_col = "compra/4"), ruta("fam.xlsx"))

  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "compra")
  hoja <- rbind(c("_uuid", paste0("compra/", .eo_codes, "_recod")), c("UUID", .eo_labels),
                cbind(datos$`_uuid`, matrix("", 3, 5)))
  openxlsx::writeData(wb, "compra", as.data.frame(hoja), colNames = FALSE)
  grupos <- list(list(codigo = "5", etiqueta = "Queso", respuestas = list("queso"), origen = "nuevo"),
                 list(codigo = "2", etiqueta = "Pan", respuestas = list("arroz"), origen = "existente"))
  expect_true(.patch_sm_sheet(wb, "compra", "compra", "compra_texto", grupos, datos, other_dummy_col = "compra/4"))
  openxlsx::saveWorkbook(wb, ruta("tpl.xlsx"))

  out <- ppra_adaptar_data(path_instrumento = ruta("inst.xlsx"), path_datos = ruta("data.xlsx"),
                           path_plantilla = ruta("tpl.xlsx"), sm_vars = "compra", path_familias = ruta("fam.xlsx"))
  # "Verduras, frutas, entre otros" (1) y "Otro familiar" (3) siguen; "Otro, especifique" (4) sale.
  expect_identical(as.character(out$compra_recod), c("1 3 5", "1 2", "2"))
})

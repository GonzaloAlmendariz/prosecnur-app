# Nombres de pregunta que rompían la aplicación: más de 31 caracteres (tope del
# nombre de una hoja de Excel) y con W mayúscula. Datos inventados.

source("setup-load-all.R")

largo_a <- "satisfaccion_con_el_servicio_de_reparto"
largo_b <- "satisfaccion_con_el_servicio_de_cocina"
largo_sm <- "productos_que_compra_en_la_feria_semanal"
con_w <- "WifiW_uso"

.np_g <- function(codigo, etiqueta, texto) list(codigo = codigo, etiqueta = etiqueta, respuestas = list(texto), origen = "nuevo")

# De la plantilla real de Codificación hasta la base y el formulario adaptados.
.np_aplicar <- function(td) {
  ruta <- function(x) file.path(td, x)
  survey <- data.frame(
    type = c("text", "text", "select_multiple lst_f", "text", "select_multiple lst_w", "text"),
    name = c(largo_a, largo_b, largo_sm, "feria_texto", con_w, "wifi_texto"),
    label = c("Reparto", "Cocina", "Productos", "Otro", "Uso", "Otro"), stringsAsFactors = FALSE)
  choices <- data.frame(list_name = rep(c("lst_f", "lst_w"), each = 2), name = c("1", "2", "1", "2"),
                        label = c("Papa", "Otro", "Tareas", "Otro"), stringsAsFactors = FALSE)
  openxlsx::write.xlsx(list(survey = survey, choices = choices), ruta("inst.xlsx"))
  datos <- data.frame(`_uuid` = c("u1", "u2"), stringsAsFactors = FALSE, check.names = FALSE)
  datos[[largo_a]] <- c("rapido", "lento")
  datos[[largo_b]] <- c("sabroso", "frio")
  datos[[largo_sm]] <- c("1 2", "1")
  datos$feria_texto <- c("queso", NA)
  datos[[con_w]] <- c("1 2", "1")
  datos$wifi_texto <- c("clases", NA)
  openxlsx::write.xlsx(datos, ruta("data.xlsx"))

  fila <- function(parent, tipo, texto = "", dummy = "", lista = "") {
    list(use = TRUE, q_order = 1L, tipo = tipo, modo_so = "", parent = parent, parent_label = parent,
         list_norm = lista, parent_col = parent,
         other_dummy_col = dummy, text_col = if (nzchar(texto)) texto else parent)
  }
  draft <- list(rows = list(
    fila(largo_a, "text"), fila(largo_b, "text"),
    fila(largo_sm, "select_multiple", "feria_texto", paste0(largo_sm, "/2"), "lst_f"),
    fila(con_w, "select_multiple", "wifi_texto", paste0(con_w, "/2"), "lst_w")
  ))
  .familias_draft_to_xlsx(draft, ruta("fam.xlsx"))
  inst <- leer_instrumento_xlsform(ruta("inst.xlsx"))
  split <- leer_familias_clasificar(ruta("fam.xlsx"), inst = inst, dat = list(raw = datos), verbose = FALSE)
  plantilla <- construir_plantilla_desde_familias(inst = inst, dat = list(raw = datos), split = split)
  exportar_plantilla_codificacion_xlsx(plantilla, path_xlsx = ruta("tpl.xlsx"), inst = inst)

  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  meta <- .register_output_file(sid, "plantilla_codif_template", ruta("tpl.xlsx"), copiar = FALSE)
  codif_set(sid, "plantilla_codigos_file_id", meta$file_id)
  codif_set(sid, "familias_draft", draft)
  codif_set(sid, "inst", inst)
  codif_set(sid, "data", datos)
  grupos <- list(list(.np_g("1", "Rapidez", "rapido")), list(.np_g("7", "Sabor", "sabroso")),
                 list(.np_g("3", "Queso", "queso")), list(.np_g("3", "Clases en línea", "clases")))
  codif_set(sid, "grupos_recod", stats::setNames(grupos, c(largo_a, largo_b, largo_sm, con_w)))
  puente <- .bridge_grupos_to_plantilla(sid, datos)

  out <- ppra_adaptar_data(path_instrumento = ruta("inst.xlsx"), path_datos = ruta("data.xlsx"), path_plantilla = meta$path,
                           sm_vars = c(largo_sm, con_w), text_vars = c(largo_a, largo_b),
                           out_path = ruta("out.xlsx"), path_familias = ruta("fam.xlsx"))
  ppra_adaptar_instrumento(path_instrumento_in = ruta("inst.xlsx"), path_data_adaptada = ruta("out.xlsx"),
                           path_instrumento_out = ruta("inst_out.xlsx"), path_plantilla = meta$path,
                           sm_vars = c(largo_sm, con_w), text_vars = c(largo_a, largo_b))
  list(puente = puente, out = out, plantilla = meta$path, choices = readxl::read_excel(ruta("inst_out.xlsx"), sheet = "choices"))
}

test_that("las preguntas de nombre largo o con W se aplican con sus códigos y sus etiquetas", {
  r <- suppressMessages(.np_aplicar(withr::local_tempdir()))
  expect_setequal(r$puente$patched, c(largo_a, largo_b, largo_sm, con_w))
  expect_length(r$puente$skipped, 0L)
  col <- function(v) as.character(r$out[[paste0(v, "_recod")]])
  # Los dos primeros nombres se recortan igual: cada uno recibe lo suyo.
  expect_identical(col(largo_a), c("1", NA))
  expect_identical(col(largo_b), c("7", NA))
  expect_identical(col(largo_sm), c("1 3", "1"))
  expect_identical(col(con_w), c("1 3", "1"))
  expect_identical(setdiff(c("Rapidez", "Sabor", "Queso", "Clases en línea"), r$choices$label), character(0))
})

test_that("cada variable encuentra su hoja aunque el nombre se recorte igual", {
  treinta_y_uno <- substr(largo_a, 1, 31)
  hojas <- character(0)
  for (v in c(largo_a, largo_b, treinta_y_uno, "P1", "p1")) hojas <- c(hojas, safe_sheet_name(v, hojas))
  expect_true(all(nchar(hojas) <= 31))
  expect_identical(anyDuplicated(tolower(hojas)), 0L)
  cab <- stats::setNames(c(largo_a, largo_b, treinta_y_uno, "P1", "p1"), hojas)
  for (v in cab) expect_identical(unname(cab[[.codif_hoja_de_variable(v, hojas, function(h) c("_uuid", cab[[h]]))]]), unname(v))
  expect_identical(.codif_hoja_de_variable("P10", hojas, function(h) cab[[h]]), NA_character_)
  # Los enlaces de NAVEGACION llevan a esas mismas hojas.
  vars <- unname(cab)
  expect_identical(.codif_hojas_destino(vars, stats::setNames(rep(list(data.frame(x = 1)), 5), vars), character(0)), hojas)
})

test_that("ningún escape de nombres para expresiones regulares omite perl = TRUE", {
  # Sin PCRE, "[\\W]" es la barra o la letra W: escapa la W como "\W" y no escapa el punto.
  archivos <- list.files(test_path("..", "..", "R"), pattern = "[.]R$", full.names = TRUE)
  skip_if(!length(archivos))
  malos <- unlist(lapply(archivos, function(f) {
    l <- readLines(f, warn = FALSE, encoding = "UTF-8")
    i <- grep('gsub("([\\\\W])"', l, fixed = TRUE)
    i <- i[!grepl("perl = TRUE", l[i], fixed = TRUE)]
    if (length(i)) paste0(basename(f), ":", i)
  }))
  expect_identical(malos, NULL)
})

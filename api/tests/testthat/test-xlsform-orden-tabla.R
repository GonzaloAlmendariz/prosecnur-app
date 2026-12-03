# Motor de la pregunta de orden con tabla de lugares (xlsform_orden_tabla.R).
# Contrato: docs/qa/checklist-orden-tabla-lugares-2026-11-24.md. Caso compartido
# con el editor: fixtures/orden_tabla_caso.json.

.ot_caso <- function() {
  jsonlite::fromJSON(test_path("fixtures", "orden_tabla_caso.json"), simplifyVector = FALSE)
}

.ot_caso_df <- function(hoja) .ot_hoja_df(.ot_caso()[[hoja]])

.ot_expandido <- function() xlsform_orden_tabla_expandir(.ot_caso_df("survey"), .ot_caso_df("choices"))

.ot_esperado <- function(x) {
  e <- .ot_caso()$esperado[[x]]
  for (k in c("nombres", "ordenables", "analizables", "auxiliares")) e[[k]] <- unlist(e[[k]])
  e
}

.ot_fila <- function(survey, nombre, tipo = NULL) {
  r <- which(survey$name == nombre)
  if (!is.null(tipo)) r <- r[startsWith(survey$type[r], tipo)]
  survey[r[[1]], , drop = FALSE]
}

.ot_espera_error <- function(expr, patron) {
  e <- tryCatch(expr, api_error = function(e) e)
  expect_s3_class(e, "api_error")
  expect_identical(e$code, "E_XLSFORM_SURVEY_INVALIDO")
  expect_identical(as.integer(e$status), 400L)
  expect_match(conditionMessage(e), patron)
  invisible(e)
}

test_that("expande el caso compartido con las filas del contrato, en orden", {
  exp <- .ot_expandido()
  s <- exp$survey
  for (x in c("p2", "p9")) {
    e <- .ot_esperado(x)
    desde <- which(s$name == x)
    expect_identical(s$name[seq(desde, length.out = length(e$nombres))], e$nombres)
    expect_identical(.ot_fila(s, x)$constraint, e$constraint)
    expect_identical(exp$bloques[[x]]$lista_lugares, e$lista_lugares)
    expect_identical(exp$bloques[[x]]$n, as.integer(e$maximo))
    expect_identical(exp$bloques[[x]]$ordenables, e$ordenables)
  }
  # El resto del formulario queda igual y en su sitio.
  expect_identical(s$name[1], "acepta")
  expect_identical(s$name[nrow(s)], "p10")
  expect_false(any(grepl("^pulso_", names(s))))
  # `origen` apunta a la fila compacta que produjo cada fila.
  expect_identical(exp$origen[s$name == "p2_3ra"], 2L)
  expect_identical(exp$origen[s$name == "p10"], 4L)
})

test_that("las filas generadas llevan tipos, filtros y cálculos del contrato", {
  s <- .ot_expandido()$survey
  n <- "count-selected(${p2})"
  otro <- .ot_fila(s, "p2_otro")
  expect_identical(otro$type, "text")
  expect_identical(otro$required, "yes")
  expect_identical(otro$relevant, "selected(${p2}, '5')")
  expect_identical(otro$label, "¿Qué otro canal?")

  expect_identical(.ot_fila(s, "p2_m1")$calculation, paste0(
    "if(", n, " >= 1, concat('• ', if(selected-at(${p2}, 0) = '5', concat('Otro: ', ${p2_otro}), ",
    "jr:choice-name(selected-at(${p2}, 0), '${p2}'))), '')"))
  expect_identical(.ot_fila(s, "p2_nota")$relevant, paste0(n, " > 1"))
  expect_identical(.ot_fila(s, "p2_nota")$label,
                   "Por favor, ordena los canales que marcaste, del que más usas al que menos:")
  expect_identical(.ot_fila(s, "p2_v2")$label, "${p2_m2}")
  expect_identical(.ot_fila(s, "p2_v2")$relevant, paste0(n, " > 1 and ", n, " >= 2"))

  grupo <- .ot_fila(s, "p2_orden", "begin_group")
  expect_identical(grupo$appearance, "field-list")
  expect_identical(grupo$label, "")
  expect_identical(nrow(s[s$name == "p2_orden" & s$type == "end_group", ]), 1L)

  cab <- .ot_fila(s, "p2_cab")
  expect_identical(cab$type, "select_one lugares3")
  expect_identical(cab$label, " ")
  expect_identical(cab$appearance, "label")
  expect_identical(cab$choice_filter, paste0("name <= ", n))

  l1 <- .ot_fila(s, "p2_l1")
  expect_identical(l1$label, "Correo electrónico")
  expect_identical(l1$required, "yes")
  expect_identical(l1$relevant, "selected(${p2}, '1')")
  expect_identical(l1$appearance, "list-nolabel")
  expect_identical(l1$constraint, paste0(". <= ", n, " and . != ${p2_l2} and . != ${p2_l3} and . != ${p2_l4} and . != ${p2_l5}"))
  expect_identical(l1$constraint_message, "Ese lugar ya lo tiene otra opción. Elige uno distinto para cada una.")
  expect_identical(.ot_fila(s, "p2_l5")$label, "Otro: ${p2_otro}")
  # La que se marca sola no entra a la tabla.
  expect_false("p2_l6" %in% s$name)

  expect_identical(.ot_fila(s, "p2_pie")$label, "Usa cada lugar una sola vez.")
  primero <- .ot_fila(s, "p2_1ra")$calculation
  expect_true(startsWith(primero, paste0("if(", n, " = 1, selected-at(${p2}, 0), concat(")))
  expect_match(primero, "if(${p2_l5} != '' and (1 + if(${p2_l1} != '' and ${p2_l1} < ${p2_l5}, 1, 0)", fixed = TRUE)
  expect_true(startsWith(.ot_fila(s, "p2_3ra")$calculation, paste0("if(", n, " >= 3, concat(")))
  expect_identical(.ot_fila(s, "p2")$constraint_message,
                   "Solo puedes marcar hasta 3 opciones. Si marcas \"No uso ninguno\", no marques ninguna otra.")
})

test_that("el trato de usted cambia todos los textos generados", {
  s <- .ot_expandido()$survey
  expect_identical(.ot_fila(s, "p9_nota")$label, "Por favor, ordene las opciones que marcó:")
  expect_identical(.ot_fila(s, "p9_pie")$label, "Use cada lugar una sola vez.")
  expect_identical(.ot_fila(s, "p9_l1")$constraint_message,
                   "Ese lugar ya lo tiene otra opción. Elija uno distinto para cada una.")
  # N igual al número de ordenables y sin opción que se marca sola: sin restricción.
  expect_identical(.ot_fila(s, "p9")$constraint, "")
  expect_identical(.ot_fila(s, "p9")$constraint_message, "")
})

test_that("agrega las listas de lugares y reusa una idéntica; una distinta pasa a pulso_lugaresN", {
  exp <- .ot_expandido()
  ch <- exp$choices
  expect_identical(ch$name[ch$list_name == "lugares3"], c("1", "2", "3"))
  expect_identical(ch$label[ch$list_name == "lugares4"], c("1.º", "2.º", "3.º", "4.º"))

  # Con lugares3 ya presente e igual, no se duplica.
  otra <- xlsform_orden_tabla_expandir(.ot_caso_df("survey"), ch)
  expect_identical(sum(otra$choices$list_name == "lugares3"), 3L)

  # Con una lugares3 distinta, se usa pulso_lugares3 y la otra no se toca.
  ajena <- rbind(.ot_caso_df("choices"),
                 data.frame(list_name = "lugares3", name = c("a", "b", "c"), label = c("A", "B", "C")))
  exp2 <- xlsform_orden_tabla_expandir(.ot_caso_df("survey"), ajena)
  expect_identical(.ot_fila(exp2$survey, "p2_cab")$type, "select_one pulso_lugares3")
  expect_identical(exp2$choices$name[exp2$choices$list_name == "lugares3"], c("a", "b", "c"))
  expect_identical(exp2$choices$name[exp2$choices$list_name == "pulso_lugares3"], c("1", "2", "3"))
})

test_that("respeta la restricción que ya trae la fila compacta", {
  s <- .ot_caso_df("survey")
  s$constraint[s$name == "p2"] <- "count-selected(.) <= 2"
  s$constraint_message[s$name == "p2"] <- "Máximo dos."
  out <- xlsform_orden_tabla_expandir(s, .ot_caso_df("choices"))$survey
  expect_identical(.ot_fila(out, "p2")$constraint, "count-selected(.) <= 2")
  expect_identical(.ot_fila(out, "p2")$constraint_message, "Máximo dos.")
})

test_that("con columnas por idioma, los textos van a todas las label:: y constraint_message::", {
  s <- .ot_caso_df("survey")
  names(s)[names(s) == "label"] <- "label::Español (es)"
  s$`label::English (en)` <- s$`label::Español (es)`
  s$constraint_message <- NULL
  ch <- .ot_caso_df("choices")
  names(ch)[names(ch) == "label"] <- "label::Español (es)"
  ch$`label::English (en)` <- paste(ch$`label::Español (es)`, "EN")
  out <- xlsform_orden_tabla_expandir(s, ch)
  sv <- out$survey
  expect_true(all(c("constraint_message::Español (es)", "constraint_message::English (en)") %in% names(sv)))
  expect_false("label" %in% names(sv))
  pie <- .ot_fila(sv, "p2_pie")
  expect_identical(pie$`label::Español (es)`, "Usa cada lugar una sola vez.")
  expect_identical(pie$`label::English (en)`, "Usa cada lugar una sola vez.")
  l2 <- .ot_fila(sv, "p2_l2")
  expect_identical(l2$`label::Español (es)`, "Página web")
  expect_identical(l2$`label::English (en)`, "Página web EN")
  # El paréntesis final se quita del rótulo de "Otro" en cada idioma.
  expect_identical(.ot_fila(sv, "p2_l5")$`label::Español (es)`, "Otro: ${p2_otro}")
  expect_identical(.ot_fila(sv, "p2_l5")$`label::English (en)`, "Otro (especificar) EN: ${p2_otro}")
  expect_match(.ot_fila(sv, "p2")$`constraint_message::English (en)`, "\"No uso ninguno EN\"", fixed = TRUE)
  expect_identical(out$choices$`label::English (en)`[out$choices$list_name == "lugares3"],
                   c("1.º", "2.º", "3.º"))
})

test_that("valida máximo, opciones declaradas, códigos, trato y nombres repetidos", {
  base <- .ot_caso_df("survey")
  ch <- .ot_caso_df("choices")
  con <- function(col, valor, x = "p2") { s <- base; s[[col]][s$name == x] <- valor; s }
  .ot_espera_error(xlsform_orden_tabla_expandir(con("pulso_orden_max", "11"), ch), "de 1 a 10")
  .ot_espera_error(xlsform_orden_tabla_expandir(con("pulso_orden_max", "dos"), ch), "de 1 a 10")
  .ot_espera_error(xlsform_orden_tabla_expandir(con("pulso_orden_max", "6"), ch), "mayor que el número")
  .ot_espera_error(xlsform_orden_tabla_expandir(con("pulso_orden_otro", "9"), ch), "no está en la lista")
  .ot_espera_error(xlsform_orden_tabla_expandir(con("pulso_orden_sola", "9"), ch), "no está en la lista")
  .ot_espera_error(xlsform_orden_tabla_expandir(con("pulso_orden_trato", "vos"), ch), "trato")
  .ot_espera_error(xlsform_orden_tabla_expandir(con("type", "select_one canales"), ch), "selección múltiple")
  e <- .ot_espera_error(xlsform_orden_tabla_expandir(con("name", "p2_otro", x = "p10"), ch), "ya existe")
  expect_identical(e$details$fila, 1L)

  ch_mala <- ch
  ch_mala$name[ch_mala$list_name == "rasgos"][1] <- "a b"
  .ot_espera_error(xlsform_orden_tabla_expandir(base, ch_mala), "letras sin tilde")

  muchas <- rbind(ch, data.frame(list_name = "rasgos", name = as.character(5:11), label = paste("Rasgo", 5:11)))
  .ot_espera_error(xlsform_orden_tabla_expandir(base, muchas), "Fija un máximo de 10")
})

test_that("sin filas compactas devuelve el survey igual", {
  s <- .ot_caso_df("survey")
  s$pulso_orden <- ""
  out <- xlsform_orden_tabla_expandir(s, .ot_caso_df("choices"))
  expect_identical(out$survey$name, s$name)
  expect_false(any(grepl("^pulso_", names(out$survey))))
  expect_identical(out$choices, .ot_caso_df("choices"))
})

test_that("reconoce los bloques expandidos con sus variables analizables y auxiliares", {
  exp <- .ot_expandido()
  r <- xlsform_orden_tabla_reconocer(exp$survey, exp$choices)
  expect_identical(names(r), c("p2", "p9"))
  for (x in names(r)) {
    e <- .ot_esperado(x)
    expect_identical(r[[x]]$analizables, e$analizables)
    expect_identical(r[[x]]$auxiliares, e$auxiliares)
    expect_identical(r[[x]]$ordenables, e$ordenables)
    expect_identical(r[[x]]$n, as.integer(e$maximo))
    expect_identical(r[[x]]$lista_lugares, e$lista_lugares)
  }
  expect_identical(r$p2$otro, "5")
  expect_identical(r$p2$sola, "6")
  expect_identical(r$p2$trato, "tu")
  expect_identical(r$p9$trato, "usted")
  expect_identical(r$p9$otro, "")
  # Sin choices, N sale de los puestos y la sola de la restricción.
  r2 <- xlsform_orden_tabla_reconocer(exp$survey)
  expect_identical(r2$p2$n, 3L)
  expect_identical(r2$p2$sola, "6")
})

test_that("una tabla sin la cabecera de la plantilla no se reconoce", {
  s <- .ot_expandido()$survey
  s$appearance[s$name == "p2_cab"] <- "minimal"
  expect_identical(names(xlsform_orden_tabla_reconocer(s)), "p9")
})

test_that("contraer devuelve la fila compacta del caso y quita las listas de lugares", {
  exp <- .ot_expandido()
  c2 <- xlsform_orden_tabla_contraer(exp$survey, exp$choices)
  expect_identical(c2$contraidos, c("p2", "p9"))
  expect_identical(c2$survey$name, c("acepta", "p2", "p9", "p10"))
  original <- .ot_caso_df("survey")
  for (col in c("type", "name", "label", "constraint", "pulso_orden", "pulso_orden_max", "pulso_orden_otro", "pulso_orden_sola")) {
    expect_identical(c2$survey[[col]], original[[col]], label = col)
  }
  # Desde 2026-12-03 los textos leídos quedan explícitos en sus columnas, sin trato (decisión de Gonzalo).
  expect_identical(c2$survey$pulso_orden_msg_repetido[c2$survey$name == "p9"], "Ese lugar ya lo tiene otra opción. Elija uno distinto para cada una.")
  expect_identical(unique(c2$survey$pulso_orden_trato), "")
  expect_false(any(c2$choices$list_name %in% c("lugares3", "lugares4")))
  # Ida y vuelta: expandir lo contraído da lo mismo.
  again <- xlsform_orden_tabla_expandir(c2$survey, c2$choices)
  expect_identical(again$survey, exp$survey)
})

test_that("un bloque editado a mano no se contrae y dice por qué", {
  exp <- .ot_expandido()
  s <- exp$survey
  s$relevant[s$name == "p2_l1"] <- "true()"
  c2 <- xlsform_orden_tabla_contraer(s, exp$choices)
  expect_identical(c2$contraidos, "p9")
  expect_match(c2$no_contraidos$p2, "\"p2_l1\" difiere en la columna \"relevant\"", fixed = TRUE)
  expect_true("p2_l1" %in% c2$survey$name)
  # La lista que sigue en uso se queda; la que quedó sin uso se va.
  expect_true(any(c2$choices$list_name == "lugares3"))
  expect_false(any(c2$choices$list_name == "lugares4"))
})

test_that("una restricción propia de la selección se conserva al contraer", {
  s <- .ot_caso_df("survey")
  s$constraint[s$name == "p9"] <- "count-selected(.) >= 1"
  s$constraint_message[s$name == "p9"] <- "Marque al menos una."
  exp <- xlsform_orden_tabla_expandir(s, .ot_caso_df("choices"))
  c2 <- xlsform_orden_tabla_contraer(exp$survey, exp$choices)
  expect_identical(c2$survey$constraint[c2$survey$name == "p9"], "count-selected(.) >= 1")
  expect_identical(c2$survey$constraint[c2$survey$name == "p2"], "")
})

test_that("el adaptador de hojas expande el payload del editor", {
  caso <- .ot_caso()
  wb <- xlsform_orden_tabla_expandir_hojas(list(survey = caso$survey, choices = caso$choices, settings = caso$settings))
  cols <- unlist(wb$survey$columns)
  nombres <- vapply(wb$survey$rows, function(r) r[[which(cols == "name")]], character(1))
  expect_identical(nombres, .ot_expandido()$survey$name)
  expect_false(any(grepl("^pulso_", cols)))
  expect_identical(wb$settings, caso$settings)
  # Sin compactas, el workbook vuelve tal cual.
  sin <- list(survey = list(columns = list("type", "name"), rows = list(list("text", "a"))))
  expect_identical(xlsform_orden_tabla_expandir_hojas(sin), sin)
})

test_that("la revisión materializada sale expandida y el hash sigue siendo el de la forma compacta", {
  caso <- .ot_caso()
  wb <- list(survey = caso$survey, choices = caso$choices, settings = caso$settings)
  bytes <- .xlsform_revision_materialize(wb)
  ruta <- tempfile(fileext = ".xlsx")
  on.exit(unlink(ruta), add = TRUE)
  writeBin(bytes, ruta)
  sv <- .ot_df(readxl::read_excel(ruta, "survey", col_types = "text"))
  expect_identical(sv$name, .ot_expandido()$survey$name)
  expect_false(any(grepl("^pulso_", names(sv))))
  ch <- .ot_df(readxl::read_excel(ruta, "choices", col_types = "text"))
  expect_true(all(c("lugares3", "lugares4") %in% ch$list_name))
  # El hash es de lo que guarda el editor: cambia si cambia el método.
  wb2 <- wb
  wb2$survey$rows[[2]][[which(unlist(caso$survey$columns) == "pulso_orden_max")]] <- "2"
  expect_false(identical(.xlsform_revision_hash(wb), .xlsform_revision_hash(wb2)))
})

test_that("validar sobre el expandido: ${p2_otro} y ${p2_1ra} existen y rowIndex es la fila del editor", {
  s <- .ot_caso_df("survey")
  ch <- .ot_caso_df("choices")
  st <- .ot_caso_df("settings")
  # El validador revisa las expresiones, no los rótulos: la referencia va en `relevant`.
  s$relevant[s$name == "p10"] <- "${p2_1ra} = '1' or ${p2_otro} != ''"
  faltan <- function(diags) Filter(function(d) grepl("p2_otro|p2_1ra", paste(d$title, d$detail)), diags)
  # Rojo: el validador de siempre, sobre la forma compacta, no las encuentra.
  expect_gt(length(faltan(xlsform_editor_validate(.ot_quitar_columnas_orden(s), ch, st))), 0L)
  # Verde: sobre el expandido no hay aviso de variable inexistente.
  diags <- xlsform_orden_tabla_validar(s, ch, st)
  expect_length(faltan(diags), 0L)
  # Las filas que genera el motor no aportan avisos propios.
  expect_length(Filter(function(d) startsWith(d$id, "ast-unparseable"), diags), 0L)
  # Un error real después del bloque apunta a su fila del editor (p10, índice 3).
  s$name[s$name == "p10"] <- "10 mal"
  diags <- xlsform_orden_tabla_validar(s, ch, st)
  filas <- vapply(Filter(function(d) !is.null(d$rowIndex), diags), function(d) d$rowIndex, integer(1))
  expect_true(3L %in% filas)
  expect_true(all(filas <= 3L))
})

test_that("validar convierte un fallo de la expansión en un diagnóstico de su fila", {
  s <- .ot_caso_df("survey")
  s$pulso_orden_max[s$name == "p9"] <- "12"
  diags <- xlsform_orden_tabla_validar(s, .ot_caso_df("choices"), .ot_caso_df("settings"))
  d <- Filter(function(d) startsWith(d$id, "orden-tabla-"), diags)
  expect_length(d, 1L)
  expect_identical(d[[1]]$level, "error")
  expect_identical(d[[1]]$rowIndex, 2L)
  expect_match(d[[1]]$detail, "de 1 a 10")
})

test_that("las columnas pulso_ son propias de la app y no salen en el export limpio", {
  expect_identical(.xlsform_editor_app_only_cols(c("type", "pulso_orden", "paper_number", "label")),
                   c(FALSE, TRUE, TRUE, FALSE))
})

# ---- Por el wire: /export, /validate e /import -------------------------------

.ot_wire_workbook <- function() {
  caso <- .ot_caso()
  list(survey = caso$survey, choices = caso$choices, settings = caso$settings)
}

test_that("export, validate e import por el wire: sale expandido, valida sin avisos y vuelve compacto", {
  srv <- http_contract_server()
  sid <- http_post_json(srv, "/api/session", body = list(fresh = TRUE))$json$session_id

  r <- http_post_json(srv, "/api/xlsform-editor/export", sid = sid,
                      body = list(workbook = .ot_wire_workbook(), filename = "caso_orden"))
  expect_identical(r$status, 200L)
  d <- http_get(srv, sprintf("/api/files/%s/download", r$json$file_id), sid = sid)
  expect_identical(d$status, 200L)
  ruta <- tempfile(fileext = ".xlsx")
  on.exit(unlink(ruta), add = TRUE)
  writeBin(d$raw, ruta)
  sv <- .ot_df(readxl::read_excel(ruta, "survey", col_types = "text"))
  expect_identical(sv$name, .ot_expandido()$survey$name)
  expect_false(any(grepl("^pulso_", names(sv))))

  wb_v <- .ot_wire_workbook()
  cols_v <- unlist(wb_v$survey$columns)
  wb_v$survey$rows[[4]][[which(cols_v == "relevant")]] <- "${p2_1ra} = '1'"
  v <- http_post_json(srv, "/api/xlsform-editor/validate", sid = sid, body = list(workbook = wb_v))
  expect_identical(v$status, 200L)
  textos <- vapply(v$json$diagnostics, function(x) paste(x$title, x$detail), character(1))
  expect_false(any(grepl("p2_otro|p2_1ra", textos)))

  up <- http_post_multipart(srv, "/api/files/upload?kind=xlsform", sid = sid,
                            fields = list(file = curl::form_file(ruta)))
  expect_identical(up$status, 201L)
  imp <- http_post_json(srv, "/api/xlsform-editor/import", sid = sid, body = list(file_id = up$json$file_id))
  expect_identical(imp$status, 200L)
  cols <- unlist(imp$json$workbook$survey$columns)
  celda <- function(col) vapply(imp$json$workbook$survey$rows, function(row) as.character(row[[which(cols == col)]]), character(1))
  expect_identical(celda("name"), c("acepta", "p2", "p9", "p10"))
  expect_identical(celda("pulso_orden"), c("", "tabla", "tabla", ""))
  expect_identical(celda("pulso_orden_max"), c("", "3", "", ""))
})

# ---- pyxform -----------------------------------------------------------------

.ot_xls2xform <- function() {
  env <- Sys.getenv("PULSO_XLS2XFORM", "")
  if (nzchar(env) && file.exists(env)) return(env)
  enc <- Sys.which("xls2xform")
  if (nzchar(enc)) unname(enc) else ""
}

# openxlsx 4.2.8.1 escribe `<dimension ref="A1"/>` en toda hoja, y pyxform 4.5.0
# lee con openpyxl en modo `read_only`, que se fía de esa dimensión: lee solo A1
# y produce un formulario vacío. Pasa con cualquier XLSForm que escribe la app,
# con o sin tabla de lugares (defecto aparte, reportado el 2026-11-24). Aquí se
# corrige la dimensión para que pyxform juzgue las filas que genera el motor.
.ot_corregir_dimension <- function(xlsx) {
  dir <- tempfile("ot_dim_")
  dir.create(dir)
  on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  entradas <- zip::zip_list(xlsx)$filename
  zip::unzip(xlsx, exdir = dir)
  for (hoja in entradas[grepl("^xl/worksheets/sheet[0-9]+\\.xml$", entradas)]) {
    ruta <- file.path(dir, hoja)
    xml <- paste(readLines(ruta, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    refs <- regmatches(xml, gregexpr("<c r=\"[A-Z]+[0-9]+\"", xml))[[1]]
    if (!length(refs)) next
    refs <- sub("^<c r=\"([A-Z]+[0-9]+)\"$", "\\1", refs)
    col_num <- function(l) Reduce(function(a, ch) a * 26L + utf8ToInt(ch) - 64L, strsplit(l, "")[[1]], 0L)
    letras <- sub("[0-9]+$", "", refs)
    ultima <- letras[which.max(vapply(letras, col_num, integer(1)))]
    fila <- max(as.integer(sub("^[A-Z]+", "", refs)))
    xml <- sub("<dimension ref=\"[^\"]*\"/>", sprintf("<dimension ref=\"A1:%s%d\"/>", ultima, fila), xml)
    writeLines(enc2utf8(xml), ruta, useBytes = TRUE)
  }
  unlink(xlsx)
  zip::zip(xlsx, files = entradas, root = dir)
  invisible(xlsx)
}

test_that("el XLSForm expandido pasa pyxform", {
  bin <- .ot_xls2xform()
  skip_if_not(nzchar(bin), "pyxform (xls2xform) no está instalado; define PULSO_XLS2XFORM para correrlo")
  caso <- .ot_caso()
  bytes <- .xlsform_revision_materialize(list(survey = caso$survey, choices = caso$choices, settings = caso$settings))
  dir <- tempfile("ot_pyxform_")
  dir.create(dir)
  on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  xlsx <- file.path(dir, "caso.xlsx")
  writeBin(bytes, xlsx)
  .ot_corregir_dimension(xlsx)
  salida <- suppressWarnings(system2(bin, c(shQuote(xlsx), shQuote(file.path(dir, "caso.xml"))),
                                     stdout = TRUE, stderr = TRUE))
  estado <- attr(salida, "status") %||% 0L
  message(paste(c("pyxform:", salida), collapse = "\n"))
  expect_identical(as.integer(estado), 0L, info = paste(salida, collapse = "\n"))
  expect_true(file.exists(file.path(dir, "caso.xml")))
  xml <- paste(readLines(file.path(dir, "caso.xml"), warn = FALSE, encoding = "UTF-8"), collapse = "\n")
  expect_match(xml, "p2_1ra", fixed = TRUE)
  expect_match(xml, "lugares3", fixed = TRUE)
  expect_match(xml, "p9_4ta", fixed = TRUE)
  expect_match(xml, "appearance=\"list-nolabel\"", fixed = TRUE)
})

# Capacitación (2026-12-03): un ranking recién agregado, aún sin opciones, mostraba dos errores rojos ("Orden con tabla
# de lugares" y "Catálogo no existe") con jerga del motor. Ahora es un solo aviso con el nombre de la pieza.
test_that("un ranking sin opciones es un aviso, no dos errores", {
  s <- data.frame(type = c("text", "select_multiple lista_pregunta_4"), name = c("p1", "pregunta_4"),
                  label = c("Uno", "Ordene"), pulso_orden = c("", "tabla"), pulso_orden_max = c("", "3"),
                  stringsAsFactors = FALSE)
  ch <- data.frame(list_name = character(0), name = character(0), label = character(0), stringsAsFactors = FALSE)
  diags <- xlsform_orden_tabla_validar(s, ch, data.frame(form_title = "x", form_id = "x", stringsAsFactors = FALSE))
  de_la_fila <- Filter(function(d) identical(d$rowIndex, 1L), diags)
  expect_length(de_la_fila, 1L)
  expect_identical(de_la_fila[[1]]$level, "warn")
  expect_identical(de_la_fila[[1]]$title, "Ranking sin opciones")
  expect_no_match(de_la_fila[[1]]$detail, "choices")
})

# ---- Textos del analista (decisión de Gonzalo, 2026-12-03) --------------------
# Mata: un motor que redacta la instrucción y los mensajes por su cuenta, un interruptor de trato, y un ranking
# importado que al reexportarse cambia sus textos.

.ot_nuevo <- function(textos = list()) {
  s <- data.frame(type = c("text", "select_multiple medios"), name = c("p1", "p2"), label = c("Uno", "¿Qué medios usa?"),
                  pulso_orden = c("", "tabla"), pulso_orden_max = c("", "2"), pulso_orden_otro = c("", ""),
                  pulso_orden_sola = c("", "9"), stringsAsFactors = FALSE)
  for (col in .OT_COLUMNAS_TEXTO) s[[col]] <- c("", textos[[col]] %||% "")
  s$pulso_orden_texto <- c("", textos$pulso_orden_texto %||% "")
  ch <- data.frame(list_name = "medios", name = c("1", "2", "3", "9"),
                   label = c("Radio", "Televisión", "Prensa", "Ninguno"), stringsAsFactors = FALSE)
  list(survey = s, choices = ch)
}

test_that("sin textos del analista no se redacta ninguno y la validación avisa cada uno", {
  caso <- .ot_nuevo()
  exp <- xlsform_orden_tabla_expandir(caso$survey, caso$choices)
  s <- exp$survey
  expect_false(any(c("p2_nota", "p2_pie") %in% s$name))
  expect_true(nzchar(s$constraint[s$name == "p2"]))
  expect_identical(s$constraint_message[s$name == "p2"], "")
  expect_true(all(s$constraint_message[grepl("^p2_l", s$name)] == ""))
  diags <- xlsform_orden_tabla_validar(caso$survey, caso$choices, data.frame(form_title = "x", form_id = "x"),
                                       validar = function(...) list())
  titulos <- vapply(diags, `[[`, "", "title")
  expect_true("El ranking p2 no tiene el mensaje que ve el encuestado si repite un lugar" %in% titulos)
  expect_true(all(vapply(diags, `[[`, "", "level") == "warn"))
  expect_length(diags, 5L)
})

test_that("con los textos del analista salen tal cual, sin trato", {
  caso <- .ot_nuevo(list(pulso_orden_texto = "Ordene del que más usa al que menos:", pulso_orden_msg_max = "Hasta 2.",
                         pulso_orden_msg_sola = "Ninguno va solo.", pulso_orden_msg_repetido = "Lugar repetido.",
                         pulso_orden_pie = "Un lugar por medio."))
  s <- xlsform_orden_tabla_expandir(caso$survey, caso$choices)$survey
  expect_identical(s$label[s$name == "p2_nota"], "Ordene del que más usa al que menos:")
  expect_identical(s$constraint_message[s$name == "p2"], "Hasta 2. Ninguno va solo.")
  expect_identical(unique(s$constraint_message[grepl("^p2_l", s$name)]), "Lugar repetido.")
  expect_identical(s$label[s$name == "p2_pie"], "Un lugar por medio.")
})

test_that("un ranking importado en tú con textos propios se reexporta idéntico", {
  caso <- .ot_nuevo(list(pulso_orden_texto = "Ordena tus medios, del que más usas:", pulso_orden_msg_max = "Marca hasta dos, porfa.",
                         pulso_orden_msg_sola = "Si no usas ninguno, marca solo esa.", pulso_orden_msg_repetido = "Ese puesto ya lo usaste.",
                         pulso_orden_pie = "Cada puesto una vez."))
  original <- xlsform_orden_tabla_expandir(caso$survey, caso$choices)
  c2 <- xlsform_orden_tabla_contraer(original$survey, original$choices)
  expect_identical(c2$contraidos, "p2")
  again <- xlsform_orden_tabla_expandir(c2$survey, c2$choices)
  expect_identical(again$survey, original$survey)
})

test_that("un formulario anterior, sin columnas de texto, conserva los textos de su trato", {
  caso <- .ot_nuevo()
  caso$survey <- caso$survey[, setdiff(names(caso$survey), c(.OT_COLUMNAS_TEXTO, "pulso_orden_texto")), drop = FALSE]
  caso$survey$pulso_orden_trato <- c("", "usted")
  s <- xlsform_orden_tabla_expandir(caso$survey, caso$choices)$survey
  expect_identical(s$label[s$name == "p2_nota"], "Por favor, ordene las opciones que marcó:")
  expect_identical(s$label[s$name == "p2_pie"], "Use cada lugar una sola vez.")
  expect_match(s$constraint_message[s$name == "p2"], "^Solo puede marcar hasta 2 opciones\\.")
})

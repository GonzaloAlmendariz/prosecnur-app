test_that("el libro de códigos lista variables con sección, opciones y reglas", {
  survey <- data.frame(
    type = c("begin_group", "select_one sn", "integer", "note", "end_group",
             "begin_repeat", "text", "end_repeat", "calculate", "start"),
    name = c("datos", "acepta", "edad", "aviso", "", "miembros", "nombre", "", "mayor", "inicio"),
    label = c("Datos generales", "¿Acepta?", "Edad", "Gracias", "", "Miembros", "Nombre", "", "", ""),
    required = c("", "yes", "true", "", "", "", "", "", "", ""),
    relevant = c("", "", "${acepta} = '1'", "", "", "", "", "", "", ""),
    constraint = c("", "", ". >= 18", "", "", "", "", "", "", ""),
    constraint_message = c("", "", "Debe ser mayor de edad", "", "", "", "", "", "", ""),
    calculation = c("", "", "", "", "", "", "", "", "${edad} >= 60", ""),
    stringsAsFactors = FALSE
  )
  choices <- data.frame(list_name = c("sn", "sn", "suelta"), name = c("1", "2", "x"),
                        label = c("Sí", "No", "X"), stringsAsFactors = FALSE)
  settings <- data.frame(form_title = "Encuesta", version = "3", stringsAsFactors = FALSE)

  m <- xlsform_libro_codigos_modelo(survey, choices, settings)
  v <- m$variables
  expect_equal(v$Variable, c("acepta", "edad", "nombre", "mayor", "inicio"))
  expect_equal(v$`Sección`, c("Datos generales", "Datos generales", "Miembros (se repite)", "", ""))
  expect_equal(v$Opciones[1], "1 = Sí; 2 = No")
  expect_equal(v$Obligatoria[1:2], c("Sí", "Sí"))
  expect_equal(v$`Cuándo aparece`[2], "${acepta} = '1'")
  expect_equal(v$`Restricción`[2], ". >= 18")
  expect_equal(v$`Mensaje si no se cumple`[2], "Debe ser mayor de edad")
  expect_equal(v$Tipo[c(4, 5)], c("Cálculo", "Automático: inicio"))
  # Solo las listas que usa alguna variable.
  expect_equal(unique(m$opciones$Lista), "sn")
  expect_equal(m$version, "3")
})

test_that("el libro de códigos se escribe en XLSX y Word", {
  survey <- data.frame(type = c("text", "select_multiple c"), name = c("a", "b"),
                       `label::Español (es)` = c("A", "B"), check.names = FALSE, stringsAsFactors = FALSE)
  choices <- data.frame(list_name = "c", name = "1", `label::Español (es)` = "Uno",
                        check.names = FALSE, stringsAsFactors = FALSE)
  m <- xlsform_libro_codigos_modelo(survey, choices)
  expect_equal(m$variables$Pregunta, c("A", "B"))
  expect_equal(m$variables$Opciones[2], "1 = Uno")

  xlsx <- tempfile(fileext = ".xlsx")
  xlsform_libro_codigos_xlsx(m, xlsx)
  # Ninguna relación apunta a un dibujo que no está en el archivo: openpyxl no lo abría.
  expect_identical(xlsx_quitar_relaciones_huerfanas(xlsx), 0L)
  hoja <- openxlsx::read.xlsx(xlsx, sheet = "Variables", startRow = 3, check.names = FALSE)
  expect_equal(hoja$Variable, c("a", "b"))
  expect_equal(openxlsx::getSheetNames(xlsx), c("Variables", "Opciones"))

  docx <- tempfile(fileext = ".docx")
  xlsform_libro_codigos_word(m, docx)
  texto <- officer::docx_summary(officer::read_docx(docx))$text
  expect_true(any(grepl("Libro de códigos", texto)))
  expect_true(any(texto == "B"))
})

test_that("un formulario sin variables no da libro de códigos", {
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  wb <- list(survey = list(columns = list("type", "name", "label"), rows = list(list("note", "n", "Hola"))))
  expect_error(.xlsform_libro_codigos_generar(sid, list(workbook = wb, formato = "xlsx")),
               class = "api_error")
  wb$survey$rows <- list(list("text", "t", "Texto"))
  expect_error(.xlsform_libro_codigos_generar(sid, list(workbook = wb, formato = "pdf")),
               class = "api_error")
  r <- .xlsform_libro_codigos_generar(sid, list(workbook = wb, formato = "xlsx"))
  expect_true(isTRUE(r$ok))
  expect_equal(r$n_variables, 1L)
  expect_match(r$original_name, "\\.xlsx$")
  r2 <- .xlsform_libro_codigos_generar(sid, list(workbook = wb, formato = "docx"))
  expect_match(r2$original_name, "\\.docx$")
  # Los dos archivos siguen donde el registro los declara: la cabecera no dice que falten.
  expect_identical(.pulso_archivos_faltantes(session_get(sid)), character(0))
})

test_that("una variable dentro de un grupo condicionado hereda su condición", {
  survey <- data.frame(
    type = c("select_one sn", "begin_group", "integer", "text", "end_group", "text"),
    name = c("consiente", "g", "edad", "obs", "", "fuera"),
    label = c("¿Acepta?", "Datos", "Edad", "Obs", "", "Fuera"),
    relevant = c("", "${consiente} = '1'", "", "${edad} > 18", "", ""),
    stringsAsFactors = FALSE
  )
  v <- xlsform_libro_codigos_modelo(survey, data.frame(list_name = "sn", name = "1", label = "Sí"))$variables
  expect_equal(v$`Cuándo aparece`, c("", "${consiente} = '1'", "(${consiente} = '1') and (${edad} > 18)", ""))
})

# Exportador de la solicitud de la base (calc_muestra_solicitud_dti.R):
# hoja de criterios + tres hojas de estructura (estudiantes, cursos-horario,
# docentes), agrupación por el campo `hoja` del payload, formato de la casa
# (encabezado fijo, ajuste de texto, anchos y altos medidos), ningún texto que
# nombre a una institución, validación con error API limpio y contrato de
# artefactos por la ruta real.

.dti_payload <- function() {
  list(
    variables = list(
      list(rol = "student_id", label = "Código de estudiante", hoja = "Estudiantes",
           requerida = TRUE, descripcion = "Identifica al estudiante en cada fila."),
      list(rol = "faculty", label = "Facultad", hoja = "Estudiantes",
           requerida = TRUE, descripcion = "Facultad a la que pertenece el estudiante."),
      list(rol = "schedule", label = "Horario", hoja = "Cursos-horario",
           requerida = TRUE, descripcion = "Día y hora de las sesiones del curso-horario."),
      list(rol = "session_type", label = "Tipo de curso", hoja = "Cursos-horario",
           requerida = FALSE,
           descripcion = "Tipo de curso o sesión, desagregado (teórico, teórico-práctico, teórico-laboratorio, laboratorio, taller, seminario)."),
      list(rol = "teacher", label = "Docente", hoja = "Docentes", requerida = FALSE,
           descripcion = "Nombre o código del docente a cargo del curso-horario."),
      list(rol = "teacher_email", label = "Correo del docente", hoja = "Docentes", requerida = FALSE,
           descripcion = "Correo de contacto del docente."),
      list(rol = "teacher_phone", label = "Teléfono del docente", hoja = "Docentes", requerida = FALSE,
           descripcion = "Teléfono o celular del docente."),
      list(rol = "teacher_type", label = "Tipo de docente", hoja = "Docentes", requerida = FALSE,
           descripcion = "Categoría del docente.")
    ),
    notas = list("Las hojas de estudiantes y de cursos-horario usan el mismo código de curso-horario.")
  )
}

.dti_generar <- function(payload = .dti_payload(), envir = parent.frame()) {
  path <- tempfile("solicitud_base_", fileext = ".xlsx")
  withr::defer(unlink(path), envir = envir)
  calc_muestra_solicitud_dti_workbook(payload, path)
  path
}

.dti_textos <- function(path) {
  unlist(lapply(openxlsx::getSheetNames(path), function(h) {
    unlist(openxlsx::read.xlsx(path, sheet = h, colNames = FALSE, skipEmptyRows = FALSE))
  }), use.names = FALSE)
}

test_that("el workbook trae criterios y las tres hojas de estructura, con el grano de cada una", {
  skip_if_not_installed("openxlsx")
  path <- .dti_generar()
  expect_gt(file.info(path)$size, 0)
  expect_equal(openxlsx::getSheetNames(path),
               c("Criterios de entrega", "Estudiantes", "Cursos-horario", "Docentes"))

  # Título en A1, grano en A2, encabezado en la fila 4.
  est_raw <- openxlsx::read.xlsx(path, sheet = "Estudiantes", colNames = FALSE, rows = 1:2)
  expect_equal(est_raw[[1]], c("Estudiantes", "Una fila por estudiante en cada curso-horario en que está matriculado."))

  est <- openxlsx::read.xlsx(path, sheet = "Estudiantes", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_equal(names(est), c("Columna", "Contenido", "Obligatoria"))
  expect_equal(est$Columna, c("Código de estudiante", "Facultad"))
  expect_equal(est$Obligatoria, c("Sí", "Sí"))

  ch <- openxlsx::read.xlsx(path, sheet = "Cursos-horario", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_equal(ch$Columna, c("Horario", "Tipo de curso"))
  expect_equal(ch$Obligatoria, c("Sí", "No"))
})

test_that("la llave del curso-horario se pide en Estudiantes y en Cursos-horario sin deduplicarse entre hojas", {
  skip_if_not_installed("openxlsx")
  llave <- function(hoja) list(
    list(rol = "course_schedule_id", label = "Código de curso-horario", hoja = hoja, requerida = FALSE, descripcion = "c"),
    list(rol = "course_id", label = "Código de curso", hoja = hoja, requerida = TRUE, descripcion = "c"),
    list(rol = "schedule", label = "Horario", hoja = hoja, requerida = TRUE, descripcion = "h")
  )
  p <- list(variables = c(llave("Estudiantes"), llave("Cursos-horario"),
                          list(list(rol = "campus", label = "Sede o campus", hoja = "Cursos-horario",
                                    requerida = FALSE, descripcion = "Sede donde se dicta el curso-horario."))))
  path <- .dti_generar(p)
  est <- openxlsx::read.xlsx(path, sheet = "Estudiantes", startRow = 4)
  ch <- openxlsx::read.xlsx(path, sheet = "Cursos-horario", startRow = 4)
  esperada <- c("Código de curso-horario", "Código de curso", "Horario")
  expect_equal(est$Columna, esperada)
  expect_equal(ch$Columna[1:3], esperada)
  expect_equal(ch$Obligatoria[1:3], c("No", "Sí", "Sí"))
  expect_true("Sede o campus" %in% ch$Columna)
  expect_false("Sede o campus" %in% est$Columna)
})

test_that("la hoja Docentes pide nombre o código, contacto y tipo, y dice dónde van esas columnas", {
  skip_if_not_installed("openxlsx")
  path <- .dti_generar()
  linea <- openxlsx::read.xlsx(path, sheet = "Docentes", colNames = FALSE, rows = 2)[[1]]
  expect_match(linea, "hoja de cursos-horario")
  doc <- openxlsx::read.xlsx(path, sheet = "Docentes", startRow = 4, check.names = FALSE, sep.names = " ")
  expect_equal(doc$Columna, c("Docente", "Correo del docente", "Teléfono del docente", "Tipo de docente"))
  expect_true(all(nzchar(doc[["Contenido"]])))
})

test_that("criterios: los fijos primero, luego las notas del payload, numerados y sin repetir", {
  skip_if_not_installed("openxlsx")
  fijos <- .cm_dti_bullets_fijos()
  path <- .dti_generar()
  cri <- openxlsx::read.xlsx(path, sheet = "Criterios de entrega", startRow = 4, check.names = FALSE)
  expect_equal(names(cri), c("N.°", "Criterio"))
  expect_equal(cri$Criterio[seq_along(fijos)], fijos)
  expect_equal(cri$Criterio[length(fijos) + 1L], .dti_payload()$notas[[1]])
  expect_equal(as.integer(cri[["N.°"]]), seq_len(length(fijos) + 1L))

  # Una nota idéntica a un fijo no se repite; sin notas quedan solo los fijos.
  p <- .dti_payload(); p$notas <- list(fijos[[1]], "  ")
  cri2 <- openxlsx::read.xlsx(.dti_generar(p), sheet = "Criterios de entrega", startRow = 4)$Criterio
  expect_equal(cri2, fijos)
})

test_that("ningún texto del entregable nombra a una institución ni usa raya o mayúsculas de grito", {
  skip_if_not_installed("openxlsx")
  textos <- .dti_textos(.dti_generar())
  textos <- textos[!is.na(textos)]
  expect_false(any(grepl("\\bDTI\\b", textos)))
  expect_false(any(grepl("PUCP", textos)))
  expect_false(any(grepl("—|·|«|»", textos)))
  expect_false(any(grepl("\\b[A-ZÁÉÍÓÚÑ]{4,}\\b", textos)))
})

test_that("formato: encabezado fijo, ajuste de texto, anchos medidos y altos de fila por líneas", {
  skip_if_not_installed("openxlsx")
  path <- .dti_generar()
  wb <- openxlsx::loadWorkbook(path)
  for (h in c("Estudiantes", "Cursos-horario", "Docentes", "Criterios de entrega")) {
    xml <- paste(wb$worksheets[[match(h, names(wb))]]$sheetViews, collapse = "")
    expect_match(xml, 'topLeftCell="A5"', info = h)
    expect_match(xml, 'state="frozen"', info = h)
  }
  # La columna descriptiva envuelve y la fila crece con el texto: el tipo de
  # curso (texto largo) pide más alto que el horario (texto corto).
  ch <- match("Cursos-horario", names(wb))
  altos <- wb$rowHeights[[ch]]
  expect_gt(as.numeric(altos[["6"]]), as.numeric(altos[["5"]]))
  # Los anchos se fijan por columna (no quedan en el ancho por defecto) y la
  # primera columna alcanza para su texto más largo medido con la fuente.
  anchos <- as.numeric(wb$colWidths[[ch]])
  expect_length(anchos, 3L)
  pide <- .cm_dti_unidades_col(max(.cm_dti_ancho_in(c("Horario", "Tipo de curso")),
                                   .cm_dti_ancho_in("Columna", bold = TRUE)))
  expect_gte(anchos[[1]], pide)
  styles <- vapply(wb$styleObjects, function(s) isTRUE(s$style$wrapText == "1" || isTRUE(s$style$wrapText)), logical(1))
  expect_true(any(styles))
})

test_that("las líneas se cuentan por palabras con la fuente real", {
  expect_equal(.cm_dti_lineas("Sexo", 62), 1L)
  largo <- paste(rep("Tipo de curso o sesión desagregado", 6), collapse = " ")
  expect_gt(.cm_dti_lineas(largo, 62), 1L)
  expect_gt(.cm_dti_lineas(largo, 30), .cm_dti_lineas(largo, 62))
})

test_that("hoja no reconocida cae a Cursos-horario, matrícula va a Estudiantes y la hoja vacía lo dice", {
  skip_if_not_installed("openxlsx")
  path <- .dti_generar(list(variables = list(
    list(label = "Campo suelto", hoja = "otra_cosa", requerida = TRUE, descripcion = "d"),
    list(label = "Sede", hoja = "Hoja de matrícula", requerida = FALSE, descripcion = "s"),
    # Sin label: cae al rol como nombre de campo; repetido en la misma hoja, una sola vez.
    list(rol = "modality", hoja = "Docente titular", requerida = FALSE, descripcion = ""),
    list(rol = "modality", hoja = "docentes", requerida = FALSE, descripcion = "")
  )))
  ch <- openxlsx::read.xlsx(path, sheet = "Cursos-horario", startRow = 4)
  expect_equal(ch$Columna, "Campo suelto")
  est <- openxlsx::read.xlsx(path, sheet = "Estudiantes", startRow = 4)
  expect_equal(est$Columna, "Sede")
  doc <- openxlsx::read.xlsx(path, sheet = "Docentes", startRow = 4)
  expect_equal(doc$Columna, "modality")

  path2 <- .dti_generar(list(variables = list(list(label = "Sede", hoja = "Estudiantes"))))
  doc_raw <- openxlsx::read.xlsx(path2, sheet = "Docentes", startRow = 4, colNames = FALSE)
  expect_true(any(grepl("Esta hoja no tiene columnas solicitadas", unlist(doc_raw))))
})

test_that("payload inválido produce error API limpio (E_CALC_MUESTRA_DTI_INPUT) sin nombrar instituciones", {
  path <- tempfile("solicitud_base_", fileext = ".xlsx")
  on.exit(unlink(path), add = TRUE)

  esperado <- function(payload) {
    err <- tryCatch(
      calc_muestra_solicitud_dti_workbook(payload, path),
      api_error = function(e) e
    )
    expect_s3_class(err, "api_error")
    expect_equal(err$status, 400L)
    expect_equal(err$code, "E_CALC_MUESTRA_DTI_INPUT")
    expect_false(grepl("DTI", conditionMessage(err), fixed = TRUE))
    expect_false(file.exists(path))
  }

  esperado(list())                                    # sin variables
  esperado(list(variables = list()))                  # lista vacía
  esperado(list(variables = "no-es-lista"))           # tipo inválido
  esperado(list(variables = list(list(hoja = "x"))))  # sin label ni rol
})

test_that("contrato de artefactos: la ruta real registra el archivo con nombre general y hash", {
  skip_if_not_installed("openxlsx")
  withr::local_envvar(PULSO_PUBLIC_MODE = "")
  sid <- session_create()
  withr::defer(session_delete(sid))
  .planner_declarar(sid, "estudio", list(nombre = "Estudio de prueba", codigo = "EST2026"), 0L)

  resp <- .bv_call(mount_calc_muestra, "POST", "/api/calc-muestra/solicitud-dti", sid, .dti_payload())
  exp <- resp$export
  expect_true(is.character(exp$file_id) && nzchar(exp$file_id))
  expect_identical(exp$rotulo, "Solicitud de la base")
  expect_identical(exp$modulo, "Cálculo de muestra")
  expect_match(exp$filename, "^EST2026_Solicitud_de_la_base_.*\\.xlsx$")
  expect_false(grepl("DTI", exp$filename, fixed = TRUE))
  expect_false("path" %in% names(exp))
  meta <- get_file(sid, exp$file_id)
  expect_false(is.null(meta))
  expect_gt(exp$size, 0)
  expect_true(file.exists(meta$path))
  expect_identical(openxlsx::getSheetNames(meta$path),
                   c("Criterios de entrega", "Estudiantes", "Cursos-horario", "Docentes"))
  if (!is.null(meta$sha256)) expect_match(meta$sha256, "^[0-9a-f]{64}$")
})

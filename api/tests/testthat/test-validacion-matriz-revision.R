# Matriz de hallazgos por caso para revisar las fichas en papel
# (validacion_matriz_casos_revision.R y su Excel).
#
# Una fila por encuesta y una columna por regla con lo que se digitó; las
# obligatorias juntas y en tramos; los saltos de sección juntos; las columnas por
# tipo (inconsistencias, formulario, casos a revisar).

.vmr_inst <- function() {
  list(
    survey = data.frame(
      type = c("integer", "select_one si_no", "integer", "select_one acuerdo", "select_one acuerdo",
               "text", "text", "text", "date", "begin_group", "integer", "end_group", "select_one ocup"),
      name = c("p0", "cons", "edad", "a1", "a2", "q1", "q2", "q3", "fecha", "sec_a", "s1", "", "ocup"),
      label = c("Número", "Consentimiento", "Edad", "Ítem A", "Ítem B", "Q1", "Q2", "Q3", "Fecha",
                "Sección A", "S1", "", "Ocupación"),
      stringsAsFactors = FALSE),
    choices = data.frame(
      list_name = c("si_no", "si_no", "acuerdo", "acuerdo", "ocup", "ocup", "ocup"),
      name = c("1", "2", "1", "7", "4", "5", "6"),
      label = c("Sí", "No", "Desacuerdo", "Acuerdo", "Policía", "Medio tiempo", "Tiempo completo"),
      stringsAsFactors = FALSE)
  )
}

.vmr_ev <- function() {
  # Números de encuesta desordenados: la matriz va de menor a mayor como número.
  df <- data.frame(p0 = c(10, 9, 2, 100), cons = c(1, 1, 1, 2), edad = c(15, 20, 21, 22),
                   a1 = c(7, 7, 1, 1), a2 = c(7, 7, 1, 1), q1 = c(NA, "x", "x", "x"),
                   q2 = c(NA, "x", "x", "x"), q3 = c(NA, "x", "x", "x"), fecha = as.Date(c("2026-10-01", NA, "2026-10-02", "2026-10-03")),
                   s1 = c(NA, NA, NA, 5), ocup = c(5, 6, 4, NA), stringsAsFactors = FALSE)
  df$f_q1 <- c(TRUE, FALSE, FALSE, FALSE)
  df$f_q2 <- c(TRUE, FALSE, FALSE, FALSE)
  df$f_q3 <- c(TRUE, FALSE, FALSE, FALSE)
  df$f_fecha <- c(FALSE, TRUE, FALSE, FALSE)
  df$f_edad <- c(TRUE, FALSE, FALSE, FALSE)
  df$f_sec <- c(FALSE, FALSE, FALSE, TRUE)
  df$f_fija <- c(TRUE, TRUE, FALSE, FALSE)
  df$f_var <- c(TRUE, TRUE, FALSE, FALSE)
  roles <- function(target, gate = character(0), all = c(target, gate)) list(target = target, gate = gate, all = all)
  res <- data.frame(
    id_regla = c("OB_q1", "OB_q2", "OB_q3", "OB_fecha", "CO_edad", "SA_sec", "RC_FIJA", "RC_INC"),
    tabla = "principal",
    flag = c("f_q1", "f_q2", "f_q3", "f_fecha", "f_edad", "f_sec", "f_fija", "f_var"),
    nombre_regla = c("Respuesta obligatoria en \"Q1\"", "Respuesta obligatoria en \"Q2\"", "Respuesta obligatoria en \"Q3\"",
                     "Respuesta obligatoria en \"Fecha\"", "\"Edad\" entre 16 y 25", "Sección A respondida cuando no correspondía",
                     "Ítem A e ítem B en Acuerdo", "Trabaja y estudia"),
    variable_1 = c("q1", "q2", "q3", "fecha", "edad", "sec_a", "a1", "ocup"),
    stringsAsFactors = FALSE)
  res$variable_roles <- list(roles("q1", "cons"), roles("q2", "cons"), roles("q3", "cons"), roles("fecha", "cons"),
                             roles("edad", "cons"), roles("sec_a", "cons"), roles("a1", all = c("a1", "a2")),
                             roles("ocup", all = c("cons", "ocup")))
  list(datos = df, datos_tablas = list(principal = df), resumen = res)
}

.vmr_narrativa <- function() {
  e <- function(familia, nombre, origen) list(familia = familia, familia_nombre = nombre, origen = origen, nombre = NULL)
  list(por_id = list(
    OB_q1 = e("obligatoria", "Obligatorias", "formulario"), OB_q2 = e("obligatoria", "Obligatorias", "formulario"),
    OB_q3 = e("obligatoria", "Obligatorias", "formulario"), OB_fecha = e("obligatoria", "Obligatorias", "formulario"),
    CO_edad = e("restriccion", "Restricciones", "formulario"), SA_sec = e("salto", "Saltos", "formulario"),
    RC_FIJA = e("condiciones", "Condiciones combinadas", "propia"),
    RC_INC = e("condiciones", "Condiciones combinadas", "propia")
  ), por_id_tabla = list())
}

.vmr_propias <- function() {
  list(list(id = "RC_FIJA", severidad = "advertencia", hallazgo_kind = "caso_validar"),
       list(id = "RC_INC", severidad = "error", hallazgo_kind = "inconsistencia_usuario"))
}

.vmr_modelo <- function() {
  ev <- .vmr_ev()
  m <- .validacion_matriz_casos_de_scope(list(evaluacion = ev), .vmr_narrativa(), "p0")
  # La fecha de la encuesta 9 venía con un año imposible: la lectura la dejó vacía.
  crudos <- list(fecha = c("46296", "-683445", "46297", "46298"))
  list(m = m, r = validacion_matriz_revision(m, ev, .vmr_inst(), crudos, reglas_custom = .vmr_propias()))
}

test_that("una fila por encuesta en el orden del número y una columna por regla, por tipo", {
  x <- .vmr_modelo(); r <- x$r
  expect_identical(r$filas$nombre, c("9", "10", "100"))
  enc <- vapply(r$columnas, `[[`, "", "encabezado")
  tipos <- vapply(r$columnas, `[[`, "", "tipo")
  # Inconsistencias primero, luego el formulario y al final los casos a revisar.
  expect_identical(tipos, c("inconsistencia", "formulario", "formulario", "formulario", "revisar"))
  expect_identical(enc, c("Trabaja y estudia (ocup)", "Preguntas obligatorias sin respuesta", "\"Edad\" entre 16 y 25 (edad)",
                          "Secciones respondidas cuando no correspondía", "Ítem A e ítem B en Acuerdo"))
})

test_that("las obligatorias van juntas, en tramos, y una fecha ilegible se nombra", {
  r <- .vmr_modelo()$r
  ob <- r$columnas[[2]]
  ids <- r$filas$id_caso
  expect_identical(unname(ob$celdas[ids[2]]), "3 preguntas: q1 a q3")
  expect_identical(unname(ob$celdas[ids[1]]), "fecha (fecha que no se pudo leer: 14/10/0028)")
  expect_false(ids[3] %in% names(ob$celdas))
})

test_that("la celda lleva lo que cambia; si nada cambia, una X y lo común va aparte", {
  r <- .vmr_modelo()$r
  ids <- r$filas$id_caso
  fija <- r$columnas[[5]]
  expect_identical(unname(fija$celdas[ids[1:2]]), c("X", "X"))
  expect_identical(fija$comun, "a1: Acuerdo (7), a2: Acuerdo (7)")
  inc <- r$columnas[[1]]
  # cons vale 1 en los dos casos: no se repite; ocup cambia.
  expect_identical(unname(inc$celdas[ids[1:2]]), c("Tiempo completo (6)", "Medio tiempo (5)"))
  expect_identical(inc$comun, "cons: Sí (1)")
  # Un solo caso: su valor, sin la pregunta que abre la regla.
  edad <- r$columnas[[3]]
  expect_identical(unname(edad$celdas[ids[2]]), "15")
  # La sección: cuántas y con qué respuesta se abrió.
  sec <- r$columnas[[4]]
  expect_identical(unname(sec$celdas[ids[3]]), "1 sección (cons: No (2))")
})

test_that("el detalle tiene un hallazgo por fila con lo digitado de cada pregunta", {
  r <- .vmr_modelo()$r
  expect_identical(nrow(r$detalle), 10L)
  d10 <- r$detalle[r$detalle$id_caso == r$filas$id_caso[2], ]
  expect_true("q2: Vacía" %in% d10$digitado)
  expect_true("a1: Acuerdo (7)\na2: Acuerdo (7)" %in% d10$digitado)
  expect_setequal(unique(r$detalle$tipo), c("Inconsistencias", "Reglas del formulario", "Casos a revisar"))
})

test_that("los tramos no unen códigos anotados ni saltan preguntas", {
  orden <- c("a", "b", "c", "d", "e")
  expect_identical(.vmcr_tramos(c("a", "b", "c", "e"), orden), "a a c, e")
  expect_identical(.vmcr_tramos(c("a", "b"), orden), "a, b")
  expect_identical(.vmcr_tramos(c("a", "b", "c"), orden, c("a", "b (x)", "c")), "a, b (x), c")
})

test_that("el Excel trae por encuesta, detalle y reglas con el color de cada tipo", {
  x <- .vmr_modelo()
  m <- x$m
  m$base_nombre <- "default"; m$auditada_en <- "2026-11-18T10:00:00"
  m$numero_encuesta <- list(variable = "p0")
  path <- withr::local_tempfile(fileext = ".xlsx")
  validacion_matriz_casos_xlsx(m, path, x$r)
  expect_identical(openxlsx::getSheetNames(path), c("Por encuesta", "Detalle", "Reglas"))
  h <- openxlsx::read.xlsx(path, "Por encuesta", colNames = FALSE, skipEmptyRows = FALSE)
  expect_identical(h[1, 1], "Hallazgos por encuesta y regla")
  expect_identical(h[4, 3], "Inconsistencias")
  expect_identical(h[4, 4], "Reglas del formulario")
  expect_identical(h[4, 7], "Casos a revisar")
  expect_identical(unname(unlist(h[5, c(1:3, 8:10)])), c("N.º de encuesta", "Total de hallazgos", "Trabaja y estudia (ocup)",
                                                      "Revisada", "Origen", "Observación"))
  # Bajo cada regla, cuántas encuestas marca.
  expect_identical(h[6, 3], "2 encuestas")
  expect_identical(h[6, 5], "1 encuesta")
  # El número de encuesta va como número: 9, 10, 100.
  expect_identical(as.numeric(h[7:9, 1]), c(9, 10, 100))
  expect_identical(h[8, 4], "3 preguntas: q1 a q3")
  expect_identical(h[7, 7], "X")
  # Cada tipo con su tono en el encabezado de su columna.
  wb <- openxlsx::loadWorkbook(path)
  relleno <- function(fila, col) {
    for (s in wb$styleObjects) {
      if (identical(s$sheet, "Por encuesta") && any(s$rows == fila & s$cols == col)) {
        f <- s$style$fill$fillFg
        if (!is.null(f)) return(toupper(unname(unlist(f))[1]))
      }
    }
    NA_character_
  }
  tonos <- c(relleno(5, 3), relleno(5, 4), relleno(5, 7))
  expect_false(anyNA(tonos))
  expect_identical(length(unique(tonos)), 3L)
  d <- openxlsx::read.xlsx(path, "Detalle", startRow = 4)
  expect_identical(nrow(d), 10L)
  reg <- openxlsx::read.xlsx(path, "Reglas", startRow = 4)
  expect_identical(names(reg)[1:6], c("Tipo", "Familia", "Regla", "Preguntas", "Casos", "Común.a.todos.sus.casos"))
})

test_that("una regla del formulario se nombra con la frase del catálogo, sin la condición de revisión", {
  frase <- list(list(texto = "Se marca cuando "), list(pregunta = "p3", etiqueta = "Edad", tipo = "numerica"),
                list(texto = " está fuera del rango de "), list(valor = "16"), list(texto = " a "), list(valor = "25"),
                list(texto = ". Solo se revisa cuando "), list(pregunta = "cons", etiqueta = "Consentimiento"),
                list(texto = " es "), list(valor = "Sí", codigo = "1"), list(texto = "."))
  expect_identical(.vmcr_frase_texto(frase), "Edad (p3) está fuera del rango de 16 a 25")
  multiple <- list(list(texto = "Se marca cuando "), list(pregunta = "p10", etiqueta = "¿Con quiénes vives?"),
                   list(texto = " incluye "), list(valor = "Vivo solo/a", codigo = "8"),
                   list(texto = " y la cantidad de opciones marcadas en "), list(pregunta = "p10", etiqueta = "¿Con quiénes vives?"),
                   list(texto = " es mayor que "), list(valor = "1"), list(texto = "."))
  expect_identical(.vmcr_frase_texto(multiple),
                   "¿Con quiénes vives? (p10) incluye \"Vivo solo/a\" y la cantidad de opciones marcadas en p10 es mayor que 1")
  expect_true(is.na(.vmcr_frase_texto(NULL)))
})

test_that("una regla de ítems opuestos muestra solo las preguntas que chocan, con lo marcado", {
  regla <- list(id = "RC_OP", tipo = "items_opuestos", variables = list("a", "b", "c"),
                params = list(tramo = 1, no_cuentan = list("88"),
                              escalas = list(a = list(min = 1, max = 4), b = list(min = 1, max = 4), c = list(min = 1, max = 7))))
  df <- data.frame(a = c(4, 1, 4, 2), b = c(4, 1, 1, 4), c = c(7, 3, 88, 7))
  valor_de <- function(v, i) as.character(df[[v]][i])
  # Fila 1: a con b y c arriba; fila 2: a con b abajo (c no choca y no va);
  # fila 3: c es 88 y b no está arriba.
  expect_identical(.vmcr_celdas_opuestos(regla, df, 1:3, valor_de),
                   c("a: 4\nb: 4\nc: 7", "a: 1\nb: 1", "X"))
  expect_null(.vmcr_celdas_opuestos(list(tipo = "condiciones"), df, 1:3, valor_de))
})

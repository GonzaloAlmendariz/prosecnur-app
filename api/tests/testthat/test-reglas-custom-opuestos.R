# Regla propia "Ítems de sentido opuesto" (tipo `items_opuestos`,
# validacion_regla_opuestos.R).
#
# Grano: fila de la tabla principal (el caso). La cifra es la del motor: casos
# marcados sobre las filas que evalúa la auditoría. Los casos se cruzan por el
# id del motor (respondent_id), nunca por posición: la base de prueba no está
# ordenada por id.
#
# Referencia p8_4 (1 a 7) frente a p13_1 (1 a 7) y p16_7 (1 a 4); 88 = No aplica.
#   id    p8_4  p13_1  p16_7   tramo 1            tramo 2
#   u01   7     7      1       marca (alto, p13_1) marca
#   u02   1     1      1       marca (bajo, ambas) marca
#   u03   7     1      1       no (alto contra bajo)
#   u04   NA    7      4       no (referencia vacía)
#   u05   7     88     88      no (88 no cuenta)
#   u06   7     4      4       marca (alto, p16_7: escala 1 a 4)
#   u07   6     6      3       no                  marca (alto, ambas)
#   u08   4     7      4       no                  no
#   u09   88    7      4       no (88 en la referencia)
#   u10   2     2      2       no                  marca (bajo, ambas)

.op_vars <- c("p8_4", "p13_1", "p16_7")
.op_escalas <- list(p8_4 = list(min = 1, max = 7), p13_1 = list(min = 1, max = 7),
                    p16_7 = list(min = 1, max = 4))

.op_datos <- function() {
  d <- data.frame(
    respondent_id = sprintf("u%02d", 1:10),
    p8_4  = c(7, 1, 7, NA, 7, 7, 6, 4, 88, 2),
    p13_1 = c(7, 1, 1, 7, 88, 4, 6, 7, 7, 2),
    p16_7 = c(1, 1, 1, 4, 88, 4, 3, 4, 4, 2),
    stringsAsFactors = FALSE
  )
  # Desordenada: la marca se cruza por id, no por posición.
  d[c(7, 2, 10, 4, 1, 9, 5, 3, 8, 6), , drop = FALSE]
}

# Reemplaza cada parámetro entero (modifyList fundiría las escalas).
.op_params <- function(...) {
  p <- list(tramo = 1, no_cuentan = list("88"), escalas = .op_escalas)
  cambios <- list(...)
  for (nm in names(cambios)) p[[nm]] <- cambios[[nm]]
  p
}

.op_regla <- function(params = .op_params(), variables = .op_vars, id = "RC_OPU", ...) {
  c(list(id = id, activa = TRUE, nombre = "Hablar con la familia", tipo = "items_opuestos",
         variables = as.list(variables), params = params,
         severidad = "advertencia", hallazgo_kind = "caso_validar"), list(...))
}

# Ids marcados por el evaluador de la auditoría.
.op_marca <- function(regla, datos = .op_datos()) {
  rule <- bridge_regla_custom(regla)
  ev <- evaluate_validation_bundle(list(rules = list(rule)), datos, strict = FALSE)
  flag <- ev$datos[[rule$flag_name]]
  flag[is.na(flag)] <- FALSE
  sort(datos$respondent_id[flag])
}

# Ids marcados por el texto del plan (y del script de limpieza), fuera del
# motor, después de la normalización del plan.
.op_marca_texto <- function(regla, datos = .op_datos()) {
  proc <- .normalizar_procesamiento(.compilar_regla_custom(regla)$Procesamiento)
  expr <- sub("^[A-Za-z0-9_.]+ <- ", "", proc)
  env <- list2env(as.list(datos), parent = baseenv())
  flag <- eval(parse(text = expr), envir = env)
  flag[is.na(flag)] <- FALSE
  sort(datos$respondent_id[flag])
}

.op_ambos <- function(regla, esperado) {
  expect_identical(.op_marca(regla), sort(esperado))
  expect_identical(.op_marca_texto(regla), sort(esperado))
}

# --- La medida ----------------------------------------------------------------

test_that("la medida marca los dos extremos iguales y no los cruzados ni los vacíos", {
  m <- .regla_opuestos_medir(
    list(c(7, 1, 7, NA, 7, 6), c(7, 1, 1, 7, 88, 7)),
    c(1, 1), c(7, 7), 1L, "88"
  )
  # alto-alto, bajo-bajo, alto-bajo, vacío, 88, 6 con tramo 1.
  expect_identical(m$marca, c(TRUE, TRUE, FALSE, FALSE, FALSE, FALSE))
  expect_identical(m$extremo, c("alto", "bajo", NA, NA, NA, NA))
  expect_identical(dim(m$choca), c(6L, 1L))
})

test_that("cada pregunta se mide con su propia escala y el tramo amplía el extremo", {
  # 1 a 7 contra 1 a 4: el 4 es el extremo alto de la segunda.
  m <- .regla_opuestos_medir(list(c(7, 7, 6, 2), c(4, 3, 3, 2)), c(1, 1), c(7, 4), 1L, character(0))
  expect_identical(m$marca, c(TRUE, FALSE, FALSE, FALSE))
  m2 <- .regla_opuestos_medir(list(c(7, 7, 6, 2), c(4, 3, 3, 2)), c(1, 1), c(7, 4), 2L, character(0))
  expect_identical(m2$marca, c(TRUE, TRUE, TRUE, TRUE))
  expect_identical(m2$extremo, c("alto", "alto", "alto", "bajo"))
  # Un valor fuera de la escala no es extremo aunque supere el máximo.
  m4 <- .regla_opuestos_medir(list(c(88, 0), c(7, 1)), c(1, 1), c(7, 7), 1L, character(0))
  expect_identical(m4$marca, c(FALSE, FALSE))
  # Valores que llegan como texto ("7.0") o como factor son el mismo número.
  m3 <- .regla_opuestos_medir(list(c("7.0", "1"), factor(c("7", "1"))), c(1, 1), c(7, 7), 1L, "88")
  expect_identical(m3$marca, c(TRUE, TRUE))
})

test_that("de punta a punta: el motor y el texto del plan marcan los mismos casos", {
  regla <- .op_regla()
  expect_silent(.validar_regla_custom(regla))
  .op_ambos(regla, c("u01", "u02", "u06"))
  .op_ambos(.op_regla(.op_params(tramo = 2)), c("u01", "u02", "u06", "u07", "u10"))
  # Sin 88 en no_cuentan, un valor fuera de la escala (88 en 1 a 7) tampoco es
  # extremo: u05 y u09 siguen sin marcar.
  .op_ambos(.op_regla(.op_params(no_cuentan = list())), c("u01", "u02", "u06"))
  # Una sola opuesta.
  .op_ambos(.op_regla(.op_params(escalas = .op_escalas[1:2]), variables = .op_vars[1:2]), c("u01", "u02"))
})

test_that("el filtro previo se aplica", {
  regla <- .op_regla(gate_conditions = list(list(variable = "p16_7", op = "==", value = "1")))
  expect_identical(.op_marca(regla), c("u01", "u02"))
})

test_that("una opuesta que falta en la base se dice, no se descarta", {
  d <- .op_datos()
  d$p16_7 <- NULL
  rule <- bridge_regla_custom(.op_regla())
  ev <- evaluate_validation_bundle(list(rules = list(rule)), d, strict = FALSE)
  fila <- ev$resumen[ev$resumen$id_regla == rule$id, ]
  expect_false(identical(fila$estado_dinamico, "correcta"))
  expect_match(fila$detalle, "p16_7")
})

test_that("el puente la declara como coherencia con subtipo items_opuestos", {
  rule <- bridge_regla_custom(.op_regla())
  expect_identical(rule$tipo_regla, "coherence")
  expect_identical(rule$presentation$subtipo_semantico, "items_opuestos")
  expect_identical(rule$variable_roles$target, "p8_4")
  expect_identical(rule$variable_roles$compare, c("p13_1", "p16_7"))
})

# --- Esquema ------------------------------------------------------------------

test_that("el esquema rechaza reglas mal formadas con su código", {
  err <- function(regla) {
    e <- tryCatch(.validar_regla_custom(regla), api_error = function(e) e)
    if (inherits(e, "api_error")) e$code else NA_character_
  }
  expect_identical(err(.op_regla(variables = "p8_4")), "E_REGLA_OPUESTOS_PREGUNTAS")
  expect_identical(err(.op_regla(variables = list())), "E_REGLA_OPUESTOS_PREGUNTAS")
  expect_identical(err(.op_regla(variables = c("p8_4", "p13_1", "p8_4"))), "E_REGLA_OPUESTOS_REPETIDAS")
  expect_identical(err(.op_regla(.op_params(escalas = .op_escalas[1:2]))), "E_REGLA_OPUESTOS_ESCALA")
  expect_identical(err(.op_regla(list(tramo = 1))), "E_REGLA_OPUESTOS_ESCALA")
  sin_max <- .op_escalas; sin_max$p13_1 <- list(min = 1)
  expect_identical(err(.op_regla(.op_params(escalas = sin_max))), "E_REGLA_OPUESTOS_ESCALA")
  texto <- .op_escalas; texto$p13_1 <- list(min = "uno", max = 7)
  expect_identical(err(.op_regla(.op_params(escalas = texto))), "E_REGLA_OPUESTOS_ESCALA")
  invertida <- .op_escalas; invertida$p13_1 <- list(min = 7, max = 1)
  expect_identical(err(.op_regla(.op_params(escalas = invertida))), "E_REGLA_OPUESTOS_ESCALA")
  igual <- .op_escalas; igual$p13_1 <- list(min = 3, max = 3)
  expect_identical(err(.op_regla(.op_params(escalas = igual))), "E_REGLA_OPUESTOS_ESCALA")
  # El tramo se limita por la escala más corta (1 a 4: hasta 2).
  expect_identical(err(.op_regla(.op_params(tramo = 3))), "E_REGLA_OPUESTOS_TRAMO")
  expect_identical(err(.op_regla(.op_params(tramo = 0))), "E_REGLA_OPUESTOS_TRAMO")
  expect_identical(err(.op_regla(.op_params(tramo = 1.5))), "E_REGLA_OPUESTOS_TRAMO")
  expect_identical(err(.op_regla(.op_params(tramo = "dos"))), "E_REGLA_OPUESTOS_TRAMO")
  # Sin la escala de 1 a 4, el tramo 3 cabe en 1 a 7.
  expect_true(is.na(err(.op_regla(.op_params(tramo = 3, escalas = .op_escalas[1:2]),
                                  variables = .op_vars[1:2]))))
  # Tramo omitido: vale 1.
  p <- .op_params(); p$tramo <- NULL
  expect_true(is.na(err(.op_regla(p))))
  expect_true(all(c("E_REGLA_OPUESTOS_PREGUNTAS", "E_REGLA_OPUESTOS_REPETIDAS", "E_REGLA_OPUESTOS_ESCALA",
                    "E_REGLA_OPUESTOS_TRAMO") %in% errores_registrados()$codigo))
})

# --- Frase y enunciado --------------------------------------------------------

test_that("la frase del catálogo nombra la referencia, las opuestas, el tramo y lo que no cuenta", {
  ctx <- .vrf_contexto(NULL)
  frase <- function(regla) .vrf_texto_plano(.vrf_frase_opuestos(list(propia = regla), ctx))
  expect_identical(frase(.op_regla()),
                   paste("Se marca cuando p8_4 y alguna de p13_1 o p16_7 están en el mismo extremo de su escala:",
                         "las dos en el alto o las dos en el bajo.",
                         "Cuenta como extremo solo el valor de la punta. 88 no cuenta como respuesta."))
  expect_identical(frase(.op_regla(.op_params(tramo = 2, no_cuentan = list(), escalas = .op_escalas[1:2]),
                                   variables = .op_vars[1:2])),
                   paste("Se marca cuando p8_4 y p13_1 están en el mismo extremo de su escala:",
                         "las dos en el alto o las dos en el bajo.",
                         "Cuentan como extremo los dos valores de cada punta."))
  expect_identical(.vrf_nombre_familia("propia", "items_opuestos"), "Ítems de sentido opuesto")
})

test_that("el enunciado del caso sale de la misma medida que la marca", {
  ctx <- .regla_opuestos_contexto(.op_regla())
  d <- .op_datos()
  valores <- function(id) as.list(d[d$respondent_id == id, .op_vars])
  et <- list(p8_4 = list("7" = "Muy de acuerdo"))
  roles <- list(target = "p8_4", labels = list(p8_4 = "Hablo con mi familia", p13_1 = "No hablo con mi mamá"))
  e <- validacion_enunciado_hallazgo(NA_character_, roles, "u01", valores = valores("u01"),
                                     etiquetas_valor = et, regla = list(opuestos = ctx))
  expect_identical(e$subtipo, "items_opuestos")
  expect_identical(e$texto, paste0("u01: respondió \"Muy de acuerdo\" (7) en Hablo con mi familia y \"7\" en ",
                                   "No hablo con mi mamá, que son de sentido opuesto y están en el extremo alto ",
                                   "de su escala. Revisar y corregir en Limpieza."))
  e <- validacion_enunciado_hallazgo(NA_character_, roles, "u02", valores = valores("u02"),
                                     regla = list(opuestos = ctx))
  expect_identical(e$hecho, "respondió \"1\" en Hablo con mi familia, \"1\" en No hablo con mi mamá y \"1\" en p16_7")
  expect_identical(e$choque, "que son de sentido opuesto y están en el extremo bajo de su escala")
})

# --- Conteo previo por HTTP, con ids del motor y la base pedida ---------------

.op_sesion <- function(dir) {
  survey <- data.frame(
    type = c("text", "select_one acuerdo7", "select_one acuerdo7", "select_one acuerdo4"),
    name = c("caso", .op_vars),
    label = c("Código del caso", "P8_4. Puedo hablar de cualquier tema con mi familia",
              "P13_1. No puedo hablar con mi mamá de temas difíciles", "P16_7. Ítem"),
    required = "", relevant = "", constraint = "",
    stringsAsFactors = FALSE
  )
  choices <- data.frame(list_name = c(rep("acuerdo7", 8), rep("acuerdo4", 5)),
                        name = c(as.character(1:7), "88", as.character(1:4), "88"),
                        label = c(sprintf("Grado %d", 1:7), "No aplica", sprintf("Nivel %d", 1:4), "No aplica"),
                        stringsAsFactors = FALSE)
  xls <- file.path(dir, "formulario.xlsx")
  openxlsx::write.xlsx(list(survey = survey, choices = choices), xls)
  sube <- function(datos, nombre) {
    datos$caso <- sprintf("C-%s", datos$respondent_id)
    csv <- file.path(dir, nombre)
    utils::write.csv(datos, csv, row.names = FALSE)
    list(datos = datos, csv = csv)
  }
  sid <- session_create()
  xm <- save_upload(sid, "xlsform", basename(xls), readBin(xls, "raw", n = file.info(xls)$size))
  inst <- reporte_instrumento(path = xm$path)
  # "Otra" (la activa) tiene solo 3 casos: si el conteo cayera en ella, n_base
  # sería 3 y no 10.
  bases <- list(Otra = sube(.op_datos()[1:3, ], "otra.csv"), Opuestos = sube(.op_datos(), "opuestos.csv"))
  for (nombre in names(bases)) {
    b <- bases[[nombre]]
    dm <- save_upload(sid, "data", basename(b$csv), readBin(b$csv, "raw", n = file.info(b$csv)$size))
    estudio_add_base(
      sid = sid, nombre = nombre, xlsform_file_id = xm$file_id,
      data_file_id = dm$file_id, data_ext = "csv",
      rp_data = reporte_data(b$datos, instrumento = inst), rp_inst = inst,
      n_filas = nrow(b$datos), n_columnas = ncol(b$datos)
    )
  }
  s <- session_get(sid)
  s$estudio$active_base <- "Otra"
  .session_env[[sid]] <- s
  sid
}

.op_probar <- function(sid, regla, query = "base_nombre=Opuestos") {
  .m1_http(.m1_router(), sid, "POST", "/api/validacion/v2/reglas_custom/probar",
           body = as.character(jsonlite::toJSON(regla, auto_unbox = TRUE, null = "null")),
           query = query)
}

test_that("el conteo previo cuenta sobre la base pedida y explica cada ejemplo", {
  dir <- withr::local_tempdir()
  sid <- .op_sesion(dir)
  withr::defer(session_delete(sid))
  r <- .op_probar(sid, .op_regla(id = ""))
  expect_identical(r$status, 200L)
  b <- r$body
  expect_identical(b$base_nombre, "Opuestos")
  expect_identical(b$tipo, "items_opuestos")
  expect_identical(b$n_base, 10L)
  expect_identical(b$n_casos, 3L)
  expect_identical(b$opuestos$tramo, 1L)
  expect_identical(b$opuestos$escalas$p16_7$max, 4L)
  ids <- vapply(b$ejemplos, function(e) e$id_caso, character(1))
  expect_setequal(ids, c("u01", "u02", "u06"))

  u02 <- b$ejemplos[[match("u02", ids)]]
  expect_identical(u02$opuestos$extremo, "bajo")
  expect_identical(unlist(u02$opuestos$choca_con), c("p13_1", "p16_7"))
  papeles <- vapply(u02$valores, function(v) v$papel, character(1))
  expect_identical(unname(papeles), c("revisada", "comparada", "comparada"))

  u01 <- b$ejemplos[[match("u01", ids)]]
  expect_identical(u01$opuestos$extremo, "alto")
  # Una sola opuesta sigue siendo una lista (arreglo en el JSON).
  expect_type(u01$opuestos$choca_con, "list")
  expect_identical(unlist(u01$opuestos$choca_con), "p13_1")
  falla <- vapply(u01$valores, function(v) isTRUE(v$falla), logical(1))
  vars <- vapply(u01$valores, function(v) v$variable, character(1))
  expect_identical(vars[falla], c("p8_4", "p13_1"))
})

test_that("el conteo previo rechaza una regla sin escalas con su código", {
  dir <- withr::local_tempdir()
  sid <- .op_sesion(dir)
  withr::defer(session_delete(sid))
  r <- .op_probar(sid, .op_regla(list(tramo = 1), id = ""))
  expect_identical(r$status, 400L)
  expect_identical(r$body$error$code, "E_REGLA_OPUESTOS_ESCALA")
})

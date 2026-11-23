# La codificación se aplica aunque la base no traiga identificador de fila.
#
# Medido el 2026-11-23 con una encuesta en papel digitada a Excel con formato de
# plataforma: la base trae `_uuid`, `_id` e `_index`, pero vacías. `/aplicar`
# devolvía las preguntas en `omitidas` con el motivo genérico y aun así
# entregaba la base codificada, con `<pregunta>_recod` vacía en los casos que
# marcaron "Otro".
#
# La causa: la plantilla y el job leen la base preparada por
# `.codif_prepare_data_for_adapt()`, que numera las filas en `_index` cuando no
# hay llave, y el puente leía otra copia de la base, sin esa numeración. Los
# cinco volcados (`.patch_*_sheet`) comparten esa llave, así que el defecto
# alcanzaba a texto, opción única (padre e hijo), entero y opción múltiple.
#
# La base de este archivo es sintética.

source("setup-load-all.R")

.sif_escribir_xlsform <- function(path) {
  survey <- data.frame(
    type = c("text", "select_one lst_p6", "text", "select_one lst_p7", "text",
             "select_multiple lst_p8", "text", "text", "integer"),
    name = c("id_caso", "p6", "p6_1", "p7", "p7_77", "p8", "p8_77", "p9", "edad"),
    label = c("Caso", "Con quién vive", "Otro, especifique", "Medio de transporte",
              "Otro, especifique", "Actividades", "Otra, especifique", "Comentario", "Edad"),
    stringsAsFactors = FALSE
  )
  choices <- data.frame(
    list_name = c(rep("lst_p6", 3), rep("lst_p7", 3), rep("lst_p8", 3)),
    name = rep(c("1", "2", "77"), 3),
    label = c("Padres", "Abuelos", "Otro", "Bus", "A pie", "Otro", "Deporte", "Música", "Otra"),
    stringsAsFactors = FALSE
  )
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, "survey")
  openxlsx::writeData(wb, "survey", survey)
  openxlsx::addWorksheet(wb, "choices")
  openxlsx::writeData(wb, "choices", choices)
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  path
}

# Seis casos. `llaves` son las columnas de identificador tal como llegan.
.sif_data <- function(llaves) {
  cbind(
    llaves,
    data.frame(
      id_caso = sprintf("C%03d", 11:16),
      p6 = c("1", "77", "2", "77", "77", "1"),
      p6_1 = c(NA, "con mis tíos", NA, "Con mis tios", "con una vecina", NA),
      p7 = c("77", "1", "77", "2", "1", "77"),
      p7_77 = c("en mototaxi", NA, "Mototaxi", NA, NA, "en bicicleta"),
      p8 = c("1 77", "2", "77", "1 2", "1", "2 77"),
      `p8/1` = c(1, 0, 0, 1, 1, 0),
      `p8/2` = c(0, 1, 0, 1, 0, 1),
      `p8/77` = c(1, 0, 1, 0, 0, 1),
      p8_77 = c("ajedrez", NA, "Ajedrez", NA, NA, "teatro"),
      p9 = c("todo bien", NA, "falta agua", "Todo bien", NA, NA),
      edad = c(12, 13, 15, 17, 14, 16),
      stringsAsFactors = FALSE, check.names = FALSE
    ),
    stringsAsFactors = FALSE
  )
}

# Las tres columnas de plataforma, presentes y vacías.
.sif_llaves_vacias <- function() {
  data.frame(`_uuid` = rep(NA_character_, 6), `_id` = rep(NA_character_, 6),
             `_index` = rep(NA_character_, 6), stringsAsFactors = FALSE, check.names = FALSE)
}

.sif_grupo <- function(codigo, etiqueta, respuestas = character(0), regla = NULL) {
  out <- list(codigo = codigo, etiqueta = etiqueta, origen = "nuevo", respuestas = as.list(respuestas))
  if (!is.null(regla)) out$regla <- regla
  out
}

.sif_sesion <- function(data_df) {
  td <- tempfile("codif-sin-llave-")
  dir.create(td)
  inst_path <- .sif_escribir_xlsform(file.path(td, "inst.xlsx"))
  data_path <- file.path(td, "data.xlsx")
  openxlsx::write.xlsx(data_df, data_path, overwrite = TRUE)
  sid <- session_create()
  save_upload(sid, "xlsform", "inst.xlsx", readBin(inst_path, "raw", n = file.info(inst_path)$size))
  save_upload(sid, "data", "data.xlsx", readBin(data_path, "raw", n = file.info(data_path)$size))

  rows <- .familias_rows_from_df(.familias_suggest_tibble(sid))
  for (i in seq_along(rows)) {
    p <- rows[[i]]$parent
    if (identical(p, "p6")) { rows[[i]]$modo_so <- "padre"; rows[[i]]$text_col <- "p6_1" }
    if (identical(p, "p7")) { rows[[i]]$modo_so <- "hijo"; rows[[i]]$text_col <- "p7_77" }
    if (identical(p, "p8")) { rows[[i]]$text_col <- "p8_77"; rows[[i]]$other_dummy_col <- "p8/77" }
    if (p %in% c("id_caso", "p6_1", "p7_77", "p8_77")) rows[[i]]$use <- FALSE
  }
  codif_set(sid, "familias_draft", list(rows = rows, source = "test"))
  codif_set(sid, "grupos_recod", list(
    p6 = list(.sif_grupo("3", "Tíos", c("con mis tíos", "Con mis tios"))),
    p7 = list(.sif_grupo("1", "Mototaxi", c("en mototaxi", "Mototaxi"))),
    p8 = list(.sif_grupo("3", "Ajedrez", c("ajedrez", "Ajedrez"))),
    p9 = list(.sif_grupo("1", "Conforme", c("todo bien", "Todo bien"))),
    edad = list(
      .sif_grupo("1", "12 a 14", regla = list(tipo = "between", min = 12, max = 14)),
      .sif_grupo("2", "15 a más", regla = list(tipo = "gte", value = 15))
    )
  ))
  sid
}

# `/aplicar` con el job capturado, y el runner corrido en proceso como al
# terminar el worker. Devuelve la respuesta y la base codificada.
.sif_aplicar <- function(sid, correr_job = TRUE) {
  cap <- new.env()
  testthat::local_mocked_bindings(
    job_submit = function(sid, kind, func, args, on_complete, ...) {
      cap$func <- func
      cap$args <- args
      "job-falso"
    }
  )
  respuesta <- .bv_call(mount_codificacion, "POST", "/api/codificacion/aplicar", sid)
  if (!isTRUE(respuesta$ok) || !correr_job) return(list(respuesta = respuesta, base = NULL))
  salida <- suppressMessages(do.call(cap$func, cap$args))
  base <- as.data.frame(suppressMessages(readxl::read_excel(salida$data_out, col_types = "text")),
                        stringsAsFactors = FALSE, check.names = FALSE)
  list(respuesta = respuesta, base = base)
}

.sif_motivos <- function(omitidas) {
  stats::setNames(vapply(omitidas, function(o) as.character(o$motivo), ""),
                  vapply(omitidas, function(o) as.character(o$pregunta), ""))
}

test_that("con `_uuid`, `_id` e `_index` vacías, la codificación se aplica a los cinco tipos de pregunta", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")
  sid <- .sif_sesion(.sif_data(.sif_llaves_vacias()))
  on.exit(session_delete(sid), add = TRUE)

  out <- .sif_aplicar(sid)
  expect_true(isTRUE(out$respuesta$ok), info = paste(unlist(out$respuesta$error), collapse = " "))
  expect_identical(unname(.sif_motivos(out$respuesta$omitidas)), character(0),
                   info = paste(names(.sif_motivos(out$respuesta$omitidas)), collapse = ", "))

  base <- out$base
  # Opción única integrada a la variable original: los dos "Otro" que caen en el
  # grupo reciben su código, el "Otro" sin grupo conserva el 77 y nadie queda vacío.
  expect_identical(base$p6_recod, c("1", "3", "2", "3", "77", "1"))
  # Opción única en variable aparte.
  expect_identical(base$p7_77_recod[c(1, 3)], c("1", "1"))
  # Texto.
  expect_identical(base$p9_recod[c(1, 4)], c("1", "1"))
  # Entero por rangos.
  expect_identical(base$edad_recod, c("1", "1", "2", "2", "1", "2"))
  # Opción múltiple: el código nuevo entra en los dos casos que escribieron "ajedrez".
  expect_identical(base$p8_recod[c(1, 3)], c("1 3", "3"))

  # El "Otro" que no entró a ningún grupo se avisa aparte, como siempre.
  sin_codigo <- vapply(out$respuesta$textos_sin_codigo, function(t) as.character(t$pregunta), "")
  expect_true("p6" %in% sin_codigo)
})

test_that("sin identificador de plataforma la llave es la posición de la fila, no otra variable de la base", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")
  sid <- .sif_sesion(.sif_data(.sif_llaves_vacias()))
  on.exit(session_delete(sid), add = TRUE)

  base <- .sif_aplicar(sid)$base
  expect_identical(base[["_index"]], as.character(1:6))
  # El identificador propio del estudio sale intacto y cada código en su caso.
  expect_identical(base$id_caso, sprintf("C%03d", 11:16))
  expect_identical(base$p6_recod[base$id_caso == "C014"], "3")
})

test_that("una base con su identificador de plataforma se sigue emparejando por él", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")
  llaves <- data.frame(`_uuid` = sprintf("u-%02d", 6:1), stringsAsFactors = FALSE, check.names = FALSE)
  sid <- .sif_sesion(.sif_data(llaves))
  on.exit(session_delete(sid), add = TRUE)

  out <- .sif_aplicar(sid)
  expect_length(out$respuesta$omitidas, 0L)
  expect_false("_index" %in% names(out$base))
  expect_identical(out$base$p6_recod, c("1", "3", "2", "3", "77", "1"))

  # Y la misma base sin identificador sale codificada igual, variable por variable.
  sid2 <- .sif_sesion(.sif_data(.sif_llaves_vacias()))
  on.exit(session_delete(sid2), add = TRUE)
  sin_llave <- .sif_aplicar(sid2)$base
  recod <- grep("_recod$", names(out$base), value = TRUE)
  expect_setequal(recod, c("p6_recod", "p7_77_recod", "p8_recod", "p9_recod", "edad_recod"))
  expect_identical(sin_llave[recod], out$base[recod])
})

test_that("si la plantilla no puede llevar la llave de la base, la omisión dice que falta el identificador de fila", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")
  # `_index` con valores que no son números de fila: es una llave para la base,
  # pero la plantilla sólo lleva `_index` como entero y la deja vacía.
  llaves <- data.frame(`_index` = sprintf("F-%s", letters[1:6]), stringsAsFactors = FALSE, check.names = FALSE)
  sid <- .sif_sesion(.sif_data(llaves))
  on.exit(session_delete(sid), add = TRUE)

  out <- .sif_aplicar(sid, correr_job = FALSE)
  motivos <- .sif_motivos(out$respuesta$omitidas)
  expect_setequal(names(motivos), c("p6", "p7", "p8", "p9", "edad"))
  expect_true(all(motivos == "sin_identificador_de_fila"), info = paste(motivos, collapse = ", "))
  expect_match(out$respuesta$omitidas[[1]]$mensaje, "identificador de fila", fixed = TRUE)
  # Una omitida no se cuenta además como texto sin código.
  expect_length(out$respuesta$textos_sin_codigo, 0L)
})

test_that("`.codif_omitidas()` reserva el motivo propio para las que el puente no pudo emparejar", {
  rows <- list(
    list(parent = "p6", tipo = "select_one", modo_so = "padre", text_col = "p6_1", parent_col = ""),
    list(parent = "p8", tipo = "select_multiple", modo_so = "", text_col = "p8_77", parent_col = "")
  )
  grupos <- list(p6 = list(.sif_grupo("3", "Tíos", "con mis tíos")),
                 p8 = list(.sif_grupo("3", "Ajedrez", "ajedrez")))
  # p8 no tiene su columna de texto: esa causa manda sobre la de la llave.
  out <- .codif_omitidas(c("p6", "p8"), grupos, rows, c("p6", "p6_1", "p8"), sin_llave = c("p6", "p8"))
  motivos <- .sif_motivos(out)
  expect_identical(motivos[["p6"]], "sin_identificador_de_fila")
  expect_identical(motivos[["p8"]], "sin_columna_texto")
  # Sin esa señal del puente, la omisión no reconocida sigue sin inventar motivo.
  generico <- .codif_omitidas("p6", grupos, rows, c("p6", "p6_1"))
  expect_identical(generico[[1]]$motivo, "no_se_pudo_aplicar")
})

# ---- Identificador incompleto ------------------------------------------------
#
# Medido el 2026-11-23 con la misma base: con `_uuid` en unas filas y vacío en
# otras, las filas sin `_uuid` salían con todas sus `_recod` vacías, también
# cuando `_index` venía completo. Cada paso tomaba la primera llave con algún
# valor, y una fila sin valor en ella no se empareja con nada.

.sif_recod <- function(base) base[grep("_recod$", names(base), value = TRUE)]

.sif_base_de_referencia <- function() {
  llaves <- data.frame(`_uuid` = sprintf("u-%02d", 1:6), stringsAsFactors = FALSE, check.names = FALSE)
  sid <- .sif_sesion(.sif_data(llaves))
  on.exit(session_delete(sid), add = TRUE)
  .sif_aplicar(sid)$base
}

.sif_uuid_incompleto <- c("u1", "u2", NA, NA, "u5", "u6")

test_that("con `_uuid` incompleto ninguna fila pierde su código y los identificadores de plataforma no se tocan", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")
  referencia <- .sif_recod(.sif_base_de_referencia())
  variantes <- list(
    "sin `_index`" = list(
      llaves = data.frame(`_uuid` = .sif_uuid_incompleto, stringsAsFactors = FALSE, check.names = FALSE),
      index = as.character(1:6)
    ),
    "con `_index` completo" = list(
      llaves = data.frame(`_uuid` = .sif_uuid_incompleto, `_index` = 21:26,
                          stringsAsFactors = FALSE, check.names = FALSE),
      index = as.character(21:26)
    ),
    # Las dos filas sin `_index` toman su posición (3 y 4), que está libre.
    "con `_index` incompleto" = list(
      llaves = data.frame(`_uuid` = .sif_uuid_incompleto, `_index` = c(21, 22, NA, NA, 25, 26),
                          stringsAsFactors = FALSE, check.names = FALSE),
      index = c("21", "22", "3", "4", "25", "26")
    )
  )
  for (nombre in names(variantes)) {
    v <- variantes[[nombre]]
    sid <- .sif_sesion(.sif_data(v$llaves))
    out <- .sif_aplicar(sid)
    session_delete(sid)
    expect_length(out$respuesta$omitidas, 0L)
    expect_identical(.sif_recod(out$base), referencia, info = nombre)
    expect_identical(out$base[["_uuid"]], .sif_uuid_incompleto, info = nombre)
    expect_identical(out$base[["_index"]], v$index, info = nombre)
  }
})

test_that("un identificador que la plantilla no lleva con su nombre ya no deja el job sin llave común", {
  skip_if_not_installed("openxlsx")
  skip_if_not_installed("readxl")
  referencia <- .sif_recod(.sif_base_de_referencia())
  variantes <- list(
    "`_id`" = data.frame(`_id` = 101:106, stringsAsFactors = FALSE, check.names = FALSE),
    "`Codigo pulso`" = data.frame(`Codigo pulso` = sprintf("P%02d", 1:6), stringsAsFactors = FALSE, check.names = FALSE)
  )
  for (nombre in names(variantes)) {
    sid <- .sif_sesion(.sif_data(variantes[[nombre]]))
    out <- .sif_aplicar(sid)
    session_delete(sid)
    expect_length(out$respuesta$omitidas, 0L)
    expect_identical(.sif_recod(out$base), referencia, info = nombre)
    # El identificador del estudio sale como llegó.
    columna <- names(variantes[[nombre]])
    expect_identical(out$base[[columna]], as.character(variantes[[nombre]][[columna]]), info = nombre)
  }
})

test_that("`_index` se completa sólo donde falta y sin repetir un valor que ya existe", {
  completar <- function(...) .codif_prepare_data_for_adapt(data.frame(..., stringsAsFactors = FALSE, check.names = FALSE))

  # Ninguna llave cubre todas las filas y no hay `_index`: se numera entero y va primero.
  sin_index <- completar(`_uuid` = c("u1", NA, "u3"), x = 1:3)
  expect_identical(names(sin_index)[1], "_index")
  expect_identical(sin_index[["_index"]], 1:3)
  expect_identical(sin_index[["_uuid"]], c("u1", NA, "u3"))

  # `_index` con huecos: cada hueco toma su posición si está libre...
  libre <- completar(`_uuid` = c("u1", NA, NA, "u4"), `_index` = c(11, NA, NA, 14))
  expect_identical(libre[["_index"]], c(11L, 2L, 3L, 14L))
  expect_identical(names(libre), c("_uuid", "_index"))
  # ...y si su posición ya es el `_index` de otra fila, el siguiente número sin usar.
  ocupada <- completar(`_uuid` = c("u1", "u2", NA, NA), `_index` = c(3, 4, NA, NA))
  expect_identical(ocupada[["_index"]], c(3L, 4L, 5L, 6L))
  expect_false(anyDuplicated(ocupada[["_index"]]) > 0L)

  # Una llave que ya cubre todas las filas no añade ni cambia nada.
  completa <- completar(`_uuid` = c("u1", "u2"), `_index` = c(NA, 7))
  expect_identical(completa[["_index"]], c(NA, 7))
  respondent <- completar(respondent_id = c("r1", "r2"), x = 1:2)
  expect_false("_index" %in% names(respondent))

  # Un `_index` que no es número de fila es del estudio: no se pisa.
  propio <- completar(`_index` = c("F-a", "F-b"), x = 1:2)
  expect_identical(propio[["_index"]], c("F-a", "F-b"))
})

test_that("el puente y el motor prefieren la llave que cubre todas las filas", {
  base <- data.frame(`_uuid` = c("u1", NA, "u3"), `_index` = 1:3, stringsAsFactors = FALSE, check.names = FALSE)
  hoja <- data.frame(`_uuid` = c("u1", "u3"), `_index` = c(1L, 3L), stringsAsFactors = FALSE, check.names = FALSE)
  # La hoja como la lee el puente: nombres técnicos, rótulos y las filas.
  nombres <- c("_uuid", "_index")
  cruda <- data.frame(V1 = c("_uuid", "UUID", "u1", "u3"), V2 = c("_index", "Índice", "1", "3"),
                      stringsAsFactors = FALSE)
  par <- function(data_df) .codif_llave_de_hoja(cruda, nombres, data_df)

  # La hoja sola engaña: en sus filas `_uuid` está completo.
  expect_identical(par(NULL)$idx, 1L)
  expect_identical(par(base), list(idx = 2L, col = "_index"))
  expect_identical(pick_join_key_pair(base, hoja), "_index")

  # Con `_uuid` completo no cambia nada.
  completa <- base
  completa[["_uuid"]] <- c("u1", "u2", "u3")
  expect_identical(par(completa), list(idx = 1L, col = "_uuid"))
  expect_identical(pick_join_key_pair(completa, hoja), "_uuid")

  # Si ninguna cubre todas las filas, la primera con algún valor, como antes.
  huecos <- data.frame(`_uuid` = c("u1", NA, "u3"), `_index` = c(1, NA, 3), stringsAsFactors = FALSE, check.names = FALSE)
  expect_identical(par(huecos), list(idx = 1L, col = "_uuid"))
  expect_identical(pick_join_key_pair(huecos, hoja), "_uuid")
})

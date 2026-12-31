# La base del cliente de una campaña telefónica y sus rondas (ADR 0156, collection_telefonica_base_cliente.R):
# lectura con sus problemas, persistencia en files/base_cliente/ del .pulso (nunca en state.rds), quitar, rondas,
# base de barrido desde la base del cliente con reparto por cuota, anonimizador y contrato HTTP. Bases sintéticas.

.tbc_base <- function(n = 12L) {
  data.frame(
    `Código de usuario` = sprintf("C-%03d", seq_len(n)),
    Origen = rep(c("Muestra", "muestra", "Backup", "BACKUP"), length.out = n),
    Nombre = paste("Sintético", LETTERS[(seq_len(n) - 1L) %% 26L + 1L]),
    `Teléfono 1` = sprintf("+51 987-%03d-%03d", seq_len(n), seq_len(n)),
    `Teléfono 2` = rep("", n),
    Región = rep(c("Norte", "Sur", "Centro"), length.out = n),
    Sexo = rep(c("Mujer", "Hombre"), length.out = n),
    `Dato extra` = sprintf("extra %d", seq_len(n)),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

.tbc_sesion <- function(responsables = sprintf("Operador %d", 1:3), reemplazo = TRUE, estratos = list("Región", "Sexo")) {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  collection_telefonica_config_put(sid, llave = "Código de usuario", estratos = estratos, telefonos = 2L,
                                   reemplazo = reemplazo, responsables = as.list(responsables), expected_revision = 0L)
  sid
}

.tbc_subir_archivo <- function(sid, df, nombre = "Base ronda 1.xlsx") {
  path <- tempfile(fileext = ".xlsx"); on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(list(`Base del cliente` = df), path)
  save_upload(sid, "telefonica_base_cliente", nombre, readBin(path, "raw", file.size(path)))$file_id
}

.tbc_subir <- function(sid, df = .tbc_base(), ronda = NULL, nombre = "Base ronda 1.xlsx") {
  collection_telefonica_base_cliente_subir(sid, ronda = ronda, file_id = .tbc_subir_archivo(sid, df, nombre))
}

.tbc_codigo <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)

.tbc_problema <- function(r, tipo) Find(function(p) identical(p$tipo, tipo), r$problemas)

test_that("lee el Excel por nombre de columna y cuenta muestra y respaldo sin descartar filas", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_base()
  # Las columnas en otro orden: se emparejan por nombre, nunca por posición.
  r <- .tbc_subir(sid, df[, rev(names(df))])
  expect_true(r$disponible)
  expect_identical(r$ronda, 1L)
  expect_identical(r$archivo, "Base ronda 1.xlsx")
  expect_match(r$huella, "^sha256:[0-9a-f]{64}$")
  expect_identical(c(r$filas, r$muestra, r$respaldo), c(12L, 6L, 6L))
  expect_identical(r$llave, "Código de usuario")
  expect_identical(unlist(r$telefonos), c("Teléfono 1", "Teléfono 2"))
  expect_identical(unlist(r$estratos), c("Región", "Sexo"))
  expect_identical(unlist(r$otras_columnas), "Dato extra")
  # +51, espacios y guiones no son un problema; Teléfono 2 vacío tampoco si Teléfono 1 trae número.
  expect_length(r$problemas, 0L)
  expect_length(r$vista_previa, 5L)
  v <- r$vista_previa[[1]]
  expect_identical(names(v), c("Código de usuario", "Origen", "Nombre", "Teléfono 1", "Teléfono 2", "Región", "Sexo"))
  expect_identical(v[["Código de usuario"]], "C-001")
  expect_identical(v[["Origen"]], "Muestra")
  expect_identical(r$vista_previa[[3]][["Origen"]], "Respaldo")
  expect_false("Dato extra" %in% names(v))
  # El Excel subido sale del file store: sus filas quedan solo en la base del cliente.
  expect_false(any(vapply(session_get(sid)$files, function(m) identical(m$kind, "telefonica_base_cliente"), NA)))
})

test_that("las cantidades salen de la base; las que el analista declara a mano no se pisan", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  cantidades <- function() { cfg <- collection_telefonica_config_get(sid); c(cfg$muestra, cfg$backup) }
  expect_identical(cantidades(), c(0L, 0L))
  expect_true(.tbc_subir(sid)$declarados_desde_base)
  expect_identical(cantidades(), c(6L, 6L))
  # Otra base con más casos: las cantidades anteriores eran de la base, así que la siguen.
  expect_true(.tbc_subir(sid, .tbc_base(20L), nombre = "Base corregida.xlsx")$declarados_desde_base)
  expect_identical(cantidades(), c(10L, 10L))
  # Declaradas a mano: quedan, y la pantalla muestra la diferencia.
  collection_telefonica_config_put(sid, muestra = 15L)
  expect_false(.tbc_subir(sid)$declarados_desde_base)
  expect_identical(cantidades(), c(15L, 10L))
})

test_that("cada problema de lectura se lista con su tipo y sus filas del Excel", {
  sid <- .tbc_sesion(estratos = list("Región", "Sexo", "Distrito")); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_base(8L)
  df[["Código de usuario"]][2] <- ""             # fila 3 del Excel
  df[["Código de usuario"]][5] <- "C-004"        # filas 5 y 6 repiten la llave
  df$Origen[7] <- "Titular"                      # fila 8
  df[["Teléfono 1"]][8] <- ""                    # fila 9: sin ningún teléfono
  df[["Teléfono 2"]][1] <- "98765432a"           # fila 2: caracteres que no son dígitos
  r <- .tbc_subir(sid, df)
  expect_identical(r$filas, 8L)
  expect_identical(vapply(r$problemas, `[[`, "", "tipo"),
                   c("llave_vacia", "llave_repetida", "origen_desconocido", "sin_telefono", "telefono_no_numerico",
                     "estrato_faltante"))
  expect_identical(unlist(.tbc_problema(r, "llave_vacia")$filas), 3L)
  expect_identical(unlist(.tbc_problema(r, "llave_repetida")$filas), c(5L, 6L))
  expect_identical(unlist(.tbc_problema(r, "origen_desconocido")$filas), 8L)
  expect_identical(unlist(.tbc_problema(r, "sin_telefono")$filas), 9L)
  expect_identical(unlist(.tbc_problema(r, "telefono_no_numerico")$filas), 2L)
  expect_length(.tbc_problema(r, "estrato_faltante")$filas, 0L)
  expect_match(.tbc_problema(r, "estrato_faltante")$detalle, "Distrito", fixed = TRUE)
  # Con filas que no pueden ir al libro, la base de barrido lo dice con la causa y no vuelve a la selección.
  expect_identical(.tbc_codigo(collection_telefonica_base_barrido(sid)), "E_COLLECTION_BARRIDO_BASE_CLIENTE_PROBLEMAS")
  res <- collection_telefonica_base_barrido_resumen(sid)
  expect_false(res$disponible)
  expect_identical(res$codigo, "E_COLLECTION_BARRIDO_BASE_CLIENTE_PROBLEMAS")
  expect_match(res$motivo, "fila 3", fixed = TRUE)
})

test_that("un teléfono en dos casos se avisa sin bloquear; repetido en la misma fila no cuenta", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_base()
  df[["Teléfono 2"]][2] <- df[["Teléfono 1"]][5]          # filas 3 y 6 del Excel comparten número, con otro formato
  df[["Teléfono 2"]][7] <- gsub("[ -]", "", df[["Teléfono 1"]][7])   # mismo número dos veces en la fila 8
  r <- .tbc_subir(sid, df)
  p <- .tbc_problema(r, "telefono_repetido")
  expect_identical(unlist(p$filas), c(3L, 6L))
  expect_identical(p$detalle, "El mismo teléfono está en más de un caso.")
  expect_false("telefono_repetido" %in% .MTBC_PROBLEMAS_BLOQUEAN)
  expect_null(.tbc_problema(.tbc_subir(sid), "telefono_repetido"))
})

test_that("lo que no se puede leer es 422 con la causa: sin llave, sin Origen, sin teléfono, no Excel, demasiadas filas", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_base(3L)
  for (quitar in c("Código de usuario", "Origen")) {
    e <- tryCatch(.tbc_subir(sid, df[, setdiff(names(df), quitar)]), api_error = function(e) e)
    expect_identical(e$code, "E_COLLECTION_TELEFONICA_BASE_CLIENTE_ILEGIBLE")
    expect_match(conditionMessage(e), quitar, fixed = TRUE)
  }
  # Con la llave declarada distinta de la columna del Excel, el aviso nombra la columna que parece llave.
  e <- tryCatch(.tbc_subir(sid, stats::setNames(df, sub("^Código de usuario$", "ID cliente", names(df)))), api_error = function(e) e)
  expect_match(conditionMessage(e), "Si el código es \"ID cliente\", se elige al subir el Excel", fixed = TRUE)
  expect_identical(.mtbc_llave_candidata(c("Origen", "Nombre")), NA_character_)
  e <- tryCatch(.tbc_subir(sid, df[, setdiff(names(df), c("Teléfono 1", "Teléfono 2"))]), api_error = function(e) e)
  expect_match(conditionMessage(e), "Teléfono 1", fixed = TRUE)
  csv <- save_upload(sid, "telefonica_base_cliente", "base.csv", charToRaw("a,b\n1,2\n"))$file_id
  expect_identical(.tbc_codigo(collection_telefonica_base_cliente_subir(sid, file_id = csv)),
                   "E_COLLECTION_TELEFONICA_BASE_CLIENTE_ILEGIBLE")
  # El archivo de otra cosa no se lee como base del cliente (ni se borra).
  otro <- save_upload(sid, "data", "otra.xlsx", as.raw(1:10))$file_id
  expect_identical(.tbc_codigo(collection_telefonica_base_cliente_subir(sid, file_id = otro)),
                   "E_COLLECTION_TELEFONICA_BASE_CLIENTE_ILEGIBLE")
  expect_false(is.null(session_get(sid)$files[[otro]]))
  grande <- data.frame(`Código de usuario` = sprintf("C-%05d", seq_len(.MTBC_MAX_FILAS + 1L)), Origen = "Muestra",
                       `Teléfono 1` = "987654321", check.names = FALSE)
  e <- tryCatch(.tbc_subir(sid, grande), api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_TELEFONICA_BASE_CLIENTE_ILEGIBLE")
  expect_match(conditionMessage(e), "50,000", fixed = TRUE)
  # Ninguno de los intentos dejó una base ni un Excel en el file store.
  expect_false(collection_telefonica_base_cliente_get(sid)$disponible)
  expect_false(any(vapply(session_get(sid)$files, function(m) identical(m$kind, "telefonica_base_cliente"), NA)))
})

test_that("sin respaldo no se pide Origen: el Excel sin esa columna se lee entero como muestra", {
  sid <- .tbc_sesion(reemplazo = FALSE); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_base(6L)
  r <- .tbc_subir(sid, df[, setdiff(names(df), "Origen")])
  expect_true(r$disponible)
  expect_true(r$origen_supuesto)
  expect_identical(c(r$filas, r$muestra, r$respaldo), c(6L, 6L, 0L))
  expect_length(Filter(function(p) identical(p$tipo, "origen_desconocido"), r$problemas), 0L)
  # El libro de barrido sale de esa base sin tropezar con la columna que no venía.
  res <- collection_telefonica_base_barrido_resumen(sid)
  expect_true(res$disponible)
  expect_identical(c(res$muestra, res$respaldo), c(6L, 0L))
  # Con Origen, se lee igual que siempre: el respaldo se cuenta y queda fuera del libro.
  r2 <- .tbc_subir(sid, df)
  expect_false(r2$origen_supuesto)
  expect_identical(c(r2$muestra, r2$respaldo), c(4L, 2L))
  # El formato sin respaldo no lleva Origen; con respaldo, sí.
  expect_false("Origen" %in% unlist(collection_telefonica_base_cliente_formato(sid)$columnas))
  sid2 <- .tbc_sesion(reemplazo = TRUE); on.exit(session_delete(sid2), add = TRUE)
  expect_true("Origen" %in% unlist(collection_telefonica_base_cliente_formato(sid2)$columnas))
  e <- tryCatch(.tbc_subir(sid2, df[, setdiff(names(df), "Origen")]), api_error = function(e) e)
  expect_match(conditionMessage(e), "elige Solo muestra", fixed = TRUE)
})

test_that("las columnas se emparejan antes de leer: otro nombre se elige, nunca por posición", {
  sid <- .tbc_sesion(reemplazo = FALSE); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_base(4L)
  df$Origen <- NULL
  names(df)[names(df) == "Código de usuario"] <- "ID cliente"
  names(df)[names(df) == "Teléfono 1"] <- "Celular"
  names(df)[names(df) == "Nombre"] <- "Nombres"
  # Solo encabezados: no guarda nada y suelta el Excel.
  em <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbc_subir_archivo(sid, df))
  expect_false(em$completo)
  expect_false(em$usa_respaldo)
  expect_identical(em$filas, 4L)
  por <- stats::setNames(em$pedidas, vapply(em$pedidas, `[[`, "", "columna"))
  expect_false("Origen" %in% names(por))
  expect_identical(por[["Código de usuario"]]$sugerida, "ID cliente")
  expect_identical(por[["Teléfono 1"]]$sugerida, "Celular")
  expect_identical(por[["Teléfono 2"]]$encontrada, "Teléfono 2")
  # Una columna sugerida para una pedida no se vuelve a sugerir para otra.
  sid3 <- .tbc_sesion(reemplazo = FALSE); on.exit(session_delete(sid3), add = TRUE)
  cfg3 <- collection_telefonica_config_get(sid3)
  collection_telefonica_config_put(sid3, telefonos = 3L, expected_revision = cfg3$revision)
  em3 <- .mtbc_emparejar(names(df), .mtel_config(session_get(sid3), "telefonica.principal"))
  por3 <- stats::setNames(em3, vapply(em3, `[[`, "", "columna"))
  expect_identical(por3[["Teléfono 1"]]$sugerida, "Celular")
  expect_null(por3[["Teléfono 3"]]$sugerida)
  expect_identical(por[["Nombre"]]$sugerida, "Nombres")
  expect_true(por[["Código de usuario"]]$obligatoria)
  expect_false(collection_telefonica_base_cliente_get(sid)$disponible)
  expect_false(any(vapply(session_get(sid)$files, function(m) identical(m$kind, "telefonica_base_cliente"), NA)))
  # Sin emparejar falla con la causa; emparejado, se lee y la base queda con los nombres de la campaña.
  expect_identical(.tbc_codigo(.tbc_subir(sid, df)), "E_COLLECTION_TELEFONICA_BASE_CLIENTE_ILEGIBLE")
  columnas <- list(`Código de usuario` = "ID cliente", `Teléfono 1` = "Celular", Nombre = "Nombres")
  r <- collection_telefonica_base_cliente_subir(sid, file_id = .tbc_subir_archivo(sid, df), columnas = columnas)
  expect_identical(r$llave, "Código de usuario")
  expect_identical(c(r$filas, r$muestra), c(4L, 4L))
  expect_identical(names(r$vista_previa[[1]])[1:4], c("Código de usuario", "Origen", "Nombre", "Teléfono 1"))
  expect_identical(r$vista_previa[[1]][["Código de usuario"]], "C-001")
  expect_identical(vapply(r$columnas_emparejadas, `[[`, "", "del_excel"), c("ID cliente", "Celular", "Nombres"))
  # Lo que no se puede aplicar es 422 con la causa.
  mal <- function(cols) .tbc_codigo(collection_telefonica_base_cliente_subir(sid, file_id = .tbc_subir_archivo(sid, df), columnas = cols))
  expect_identical(mal(list(`Teléfono 1` = "No existe", `Código de usuario` = "ID cliente")), "E_COLLECTION_TELEFONICA_BASE_CLIENTE_COLUMNAS")
  expect_identical(mal(list(`Código de usuario` = "ID cliente", `Teléfono 1` = "ID cliente")), "E_COLLECTION_TELEFONICA_BASE_CLIENTE_COLUMNAS")
  expect_identical(mal(list(Ciudad = "Región")), "E_COLLECTION_TELEFONICA_BASE_CLIENTE_COLUMNAS")
  expect_identical(mal(list(`Código de usuario` = "ID cliente", `Teléfono 2` = "Celular")), "E_COLLECTION_TELEFONICA_BASE_CLIENTE_COLUMNAS")
})

test_that("GET sin base dice la causa; quitar la saca de la ronda y del estado", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  g <- collection_telefonica_base_cliente_get(sid)
  expect_false(g$disponible)
  expect_identical(g$ronda, 1L)
  expect_match(g$motivo, "no tiene una base del cliente", fixed = TRUE)
  .tbc_subir(sid)
  expect_true(collection_telefonica_base_cliente_get(sid, ronda = 1)$disponible)
  expect_identical(.tbc_codigo(collection_telefonica_base_cliente_get(sid, ronda = 7)), "E_COLLECTION_TELEFONICA_RONDA_NO_EXISTE")
  q <- collection_telefonica_base_cliente_quitar(sid, ronda = 1)
  expect_false(q$disponible)
  expect_false(collection_telefonica_base_cliente_get(sid)$disponible)
  expect_false(file.exists(.mtbc_path(session_get(sid), "telefonica.principal", 1L)))
  expect_null(.mtbc_rondas(session_get(sid), "telefonica.principal")[[1]]$base)
})

test_that("subir y quitar marcan el proyecto sin guardar; el PUT de la configuración conserva las rondas", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  limpia <- function() { s <- session_get(sid); s$project_path <- "/tmp/x.pulso"; s$project_dirty <- FALSE; .session_env[[sid]] <- s }
  limpia(); .tbc_subir(sid)
  expect_true(isTRUE(session_get(sid)$project_dirty))
  cfg <- collection_telefonica_config_get(sid)
  collection_telefonica_config_put(sid, muestra = 5L, expected_revision = cfg$revision)
  expect_identical(.mtbc_rondas(session_get(sid), "telefonica.principal")[[1]]$base$filas, 12L)
  limpia(); collection_telefonica_base_cliente_quitar(sid, ronda = 1)
  expect_true(isTRUE(session_get(sid)$project_dirty))
})

test_that("una ronda nueva cierra la anterior, sigue con la configuración y no copia la base", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Región", semilla = 99L,
                                                          operadores_por_cuota = list(Norte = list("Operador 1")),
                                                          carga = list(`Operador 1` = 1.5)), expected_revision = 1L)
  antes <- collection_telefonica_config_get(sid)
  expect_identical(antes$ronda_actual, 1L)
  expect_identical(antes$rondas, list(list(numero = 1L, estado = "en_curso", creada = "", con_base = FALSE)))
  .tbc_subir(sid)
  despues <- collection_telefonica_rondas_nueva(sid)
  expect_identical(despues$ronda_actual, 2L)
  expect_identical(vapply(despues$rondas, `[[`, "", "estado"), c("cerrada", "en_curso"))
  expect_match(despues$rondas[[2]]$creada, "^\\d{4}-\\d{2}-\\d{2}T")
  for (k in c("llave", "estratos", "telefonos", "reemplazo", "responsables", "status", "columnas", "opciones", "asignacion")) {
    expect_identical(despues[[k]], antes[[k]], info = k)
  }
  # La base de la ronda 1 sigue en la ronda 1; la ronda 2 empieza sin base.
  expect_true(collection_telefonica_base_cliente_get(sid, ronda = 1)$disponible)
  expect_false(collection_telefonica_base_cliente_get(sid)$disponible)
  expect_identical(collection_telefonica_base_cliente_get(sid)$ronda, 2L)
  # La ronda cerrada no recibe otra base.
  expect_identical(.tbc_codigo(.tbc_subir(sid, ronda = 1)), "E_COLLECTION_TELEFONICA_RONDA_CERRADA")
  r2 <- .tbc_subir(sid, .tbc_base(4L), nombre = "Base ronda 2.xlsx")
  expect_identical(c(r2$ronda, r2$filas), c(2L, 4L))
})

test_that("la base de barrido sale de la base del cliente de la ronda en curso, con el reparto por cuota", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  # Sin base del cliente ni selección de Cálculo, la causa de siempre.
  expect_identical(.tbc_codigo(collection_telefonica_base_barrido(sid)), "E_COLLECTION_BARRIDO_SIN_SELECCION")
  collection_telefonica_config_put(sid, asignacion = list(variable_cuota = "Región", semilla = 5L,
    operadores_por_cuota = list(Norte = list("Operador 1"), Sur = list("Operador 2", "Operador 3"), Centro = list("Operador 3")),
    carga = list()), expected_revision = 1L)
  df <- .tbc_base(12L)
  .tbc_subir(sid, df)
  res <- collection_telefonica_base_barrido_resumen(sid)
  expect_true(res$disponible)
  expect_identical(res$origen_casos, "base_cliente")
  expect_identical(c(res$casos, res$muestra, res$respaldo, res$respaldo_fuera), c(12L, 6L, 6L, 0L))
  r <- collection_telefonica_base_barrido(sid)
  expect_identical(r$origen_casos, "base_cliente")
  b <- openxlsx::read.xlsx(session_get(sid)$files[[r$file_id]]$path, sheet = "Barrido", check.names = FALSE, sep.names = " ")
  expect_identical(nrow(b), 12L)
  # Cada caso con su identidad, cruzado por la llave (no por posición).
  fila <- match(b[["Código de usuario"]], df[["Código de usuario"]])
  expect_false(anyNA(fila))
  expect_identical(b$Región, df$Región[fila])
  expect_identical(b[["Teléfono 1"]], df[["Teléfono 1"]][fila])
  expect_identical(b$Nombre, df$Nombre[fila])
  # Al libro van nombre y teléfonos, nunca las columnas extra del cliente.
  expect_false("Dato extra" %in% names(b))
  expect_false(any(grepl("extra", unlist(b), fixed = TRUE)))
  # Origen: muestra y respaldo según la base; el respaldo sin Responsable.
  muestra <- tolower(df$Origen[fila]) == "muestra"
  expect_identical(b$Origen, ifelse(muestra, "Muestra", "Respaldo"))
  expect_true(all(is.na(b$Responsable[!muestra])))
  # Responsable del reparto por cuota: cada operador solo en su región.
  reg <- b$Región[muestra]; resp <- b$Responsable[muestra]
  expect_true(all(resp[reg == "Norte"] == "Operador 1"))
  expect_true(all(resp[reg == "Sur"] %in% c("Operador 2", "Operador 3")))
  expect_true(all(resp[reg == "Centro"] == "Operador 3"))
  expect_identical(r$reparto$sin_asignar, 0L)
  # El reparto que muestra la configuración es el mismo que el del libro.
  cfg <- collection_telefonica_config_get(sid)
  expect_true(cfg$reparto$disponible)
  expect_identical(sum(vapply(cfg$reparto$por_operador, `[[`, 0L, "total")), 6L)
  control <- openxlsx::read.xlsx(session_get(sid)$files[[r$file_id]]$path, sheet = "Control", colNames = FALSE)
  control <- stats::setNames(control[[2]], control[[1]])
  expect_identical(unname(control[["origen_casos"]]), "base_cliente")
  expect_identical(unname(control[["ronda"]]), "1")
  # Sin reemplazo, el respaldo queda fuera y se cuenta.
  collection_telefonica_config_put(sid, reemplazo = FALSE, expected_revision = cfg$revision)
  sr <- collection_telefonica_base_barrido(sid)
  expect_identical(c(sr$casos, sr$respaldo, sr$respaldo_fuera), c(6L, 0L, 6L))
  # Una variable de cuota que la base del cliente no tiene se dice con la columna.
  df2 <- df[, setdiff(names(df), "Región")]
  collection_telefonica_base_cliente_quitar(sid, ronda = 1)
  .tbc_subir(sid, df2)
  e <- tryCatch(collection_telefonica_base_barrido(sid), api_error = function(e) e)
  expect_identical(e$code, "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE")
  expect_match(conditionMessage(e), "base del cliente", fixed = TRUE)
})

test_that("una base declarada en el estado y ausente del proyecto no cae en la selección en silencio", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tbc_subir(sid)
  unlink(.mtbc_path(session_get(sid), "telefonica.principal", 1L))
  expect_identical(.tbc_codigo(collection_telefonica_base_barrido(sid)), "E_COLLECTION_BARRIDO_BASE_CLIENTE_AUSENTE")
  g <- collection_telefonica_base_cliente_get(sid)
  expect_false(g$disponible)
  expect_match(g$motivo, "Base ronda 1.xlsx", fixed = TRUE)
})

test_that("ida y vuelta: la base viaja solo en files/base_cliente/ con personal_data; state.rds sin nombres ni teléfonos", {
  skip_if_not_installed("zip")
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  antes <- .tbc_subir(sid)
  expect_identical(project_status(sid)$base_cliente_rondas, 1L)
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  saved <- build_pulso(sid, tmp, project_name = "Base del cliente")
  expect_identical(saved$base_cliente_rondas, 1L)
  ex <- tempfile("pulso-scan-"); on.exit(unlink(ex, recursive = TRUE, force = TRUE), add = TRUE)
  utils::unzip(tmp, exdir = ex)
  manifest <- jsonlite::fromJSON(file.path(ex, "manifest.json"), simplifyVector = FALSE)
  expect_identical(manifest$base_cliente[[1]]$path, "files/base_cliente/telefonica.principal/1.rds")
  expect_identical(manifest$base_cliente[[1]]$sensitivity, "personal_data")
  expect_identical(manifest$base_cliente[[1]]$rows, 12L)
  scan <- function(f) {
    if (grepl("\\.rds$", f)) paste(utils::capture.output(str(readRDS(f), list.len = 1e5, nchar.max = 1e5)), collapse = "\n")
    else { b <- readBin(f, "raw", file.info(f)$size); rawToChar(b[b != as.raw(0)]) }
  }
  con_datos <- character(0)
  for (f in list.files(ex, recursive = TRUE, full.names = TRUE)) {
    if (grepl("Sintético|987-0", scan(f), useBytes = TRUE)) con_datos <- c(con_datos, sub(paste0(ex, "/"), "", f, fixed = TRUE))
  }
  expect_identical(con_datos, "files/base_cliente/telefonica.principal/1.rds")

  loaded <- load_pulso(tmp); on.exit(session_delete(loaded$session_id), add = TRUE)
  lsid <- loaded$session_id
  despues <- collection_telefonica_base_cliente_get(lsid)
  for (k in c("archivo", "huella", "filas", "muestra", "respaldo", "problemas", "vista_previa")) {
    expect_identical(despues[[k]], antes[[k]], info = k)
  }
  expect_false(isTRUE(session_get(lsid)$project_dirty))
  expect_identical(collection_telefonica_base_barrido_resumen(lsid)$origen_casos, "base_cliente")
  # Quitarla la saca del próximo .pulso.
  collection_telefonica_base_cliente_quitar(lsid, ronda = 1)
  tmp2 <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp2, force = TRUE), add = TRUE)
  expect_identical(build_pulso(lsid, tmp2)$base_cliente_rondas, 0L)
  expect_false(any(grepl("^files/base_cliente/", zip::zip_list(tmp2)$filename)))
})

test_that("el anonimizador vacía files/base_cliente/ y el detector de PII lo exige", {
  skip_if_not_installed("zip")
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tbc_subir(sid)
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  build_pulso(sid, tmp, project_name = "Anon")
  expect_true("base_cliente" %in% pulso_detectar_pii(tmp)$tipo)
  out <- tempfile(fileext = ".pulso"); on.exit(unlink(out, force = TRUE), add = TRUE)
  rep <- pulso_anonimizar_archivo(tmp, out, sal = "sal-de-prueba", slug = "anon")
  expect_identical(rep$base_cliente_retirada, 1L)
  expect_false(any(grepl("base_cliente", zip::zip_list(out)$filename)))
  expect_false("base_cliente" %in% pulso_detectar_pii(out)$tipo)
  ex <- tempfile("anon-"); on.exit(unlink(ex, recursive = TRUE, force = TRUE), add = TRUE)
  utils::unzip(out, exdir = ex)
  expect_null(jsonlite::fromJSON(file.path(ex, "manifest.json"), simplifyVector = FALSE)$base_cliente)
})

test_that("anonimizado y reabierto, la ronda queda sin base: ni archivo del cliente en state.rds ni barrido bloqueado", {
  skip_if_not_installed("zip")
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tbc_subir(sid, nombre = "Cliente Real Ronda 4.xlsx")
  collection_telefonica_rondas_nueva(sid)
  .tbc_subir(sid, nombre = "Cliente Real Ronda 5.xlsx")
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  build_pulso(sid, tmp, project_name = "Anon")
  out <- tempfile(fileext = ".pulso"); on.exit(unlink(out, force = TRUE), add = TRUE)
  pulso_anonimizar_archivo(tmp, out, sal = "sal-de-prueba", slug = "anon")
  ex <- tempfile("anon-"); on.exit(unlink(ex, recursive = TRUE, force = TRUE), add = TRUE)
  utils::unzip(out, exdir = ex)
  estado <- paste(utils::capture.output(str(readRDS(file.path(ex, "state.rds")), list.len = 1e5, nchar.max = 1e5)),
                  collapse = "\n")
  expect_false(grepl("Cliente Real", estado, fixed = TRUE))
  loaded <- load_pulso(out); on.exit(session_delete(loaded$session_id), add = TRUE)
  lsid <- loaded$session_id
  # Las rondas siguen (número y estado); ninguna tiene base.
  cfg <- collection_telefonica_config_get(lsid)
  expect_identical(vapply(cfg$rondas, `[[`, "", "estado"), c("cerrada", "en_curso"))
  for (n in 1:2) {
    g <- collection_telefonica_base_cliente_get(lsid, ronda = n)
    expect_false(g$disponible)
    expect_match(g$motivo, "no tiene una base del cliente", fixed = TRUE)
  }
  # El barrido vuelve a la selección de Cálculo: sin ella, la causa de siempre, no la base ausente.
  expect_identical(.tbc_codigo(collection_telefonica_base_barrido(lsid)), "E_COLLECTION_BARRIDO_SIN_SELECCION")
})

test_that("el formato trae las columnas que pide el barrido, sin filas, y se registra como entregable", {
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  f <- collection_telefonica_base_cliente_formato(sid)
  expect_true(nzchar(f$file_id))
  expect_match(f$filename, "Formato_de_la_base_del_cliente", fixed = TRUE)
  expect_identical(unlist(f$columnas), c("Código de usuario", "Origen", "Nombre", "Teléfono 1", "Teléfono 2", "Región", "Sexo"))
  hoja <- openxlsx::read.xlsx(session_get(sid)$files[[f$file_id]]$path, sheet = "Base del cliente", check.names = FALSE,
                              sep.names = " ")
  expect_identical(names(hoja), unlist(f$columnas))
  expect_identical(nrow(hoja), 0L)
  # El rango declarado cubre la cabecera (openxlsx escribía "A1" y un lector en solo lectura veía la hoja vacía).
  dim <- regmatches(paste(readLines(unz(session_get(sid)$files[[f$file_id]]$path, "xl/worksheets/sheet1.xml"), warn = FALSE), collapse = ""),
                    regexpr('<dimension ref="[^"]+"', paste(readLines(unz(session_get(sid)$files[[f$file_id]]$path, "xl/worksheets/sheet1.xml"), warn = FALSE), collapse = "")))
  expect_identical(dim, '<dimension ref="A1:G1"')
  # openpyxl sigue cada relación interna: una que apunta a un dibujo que no existe deja el archivo sin abrir.
  ruta <- session_get(sid)$files[[f$file_id]]$path
  entradas <- zip::zip_list(ruta)$filename
  dir <- tempfile("tbc_rels_"); zip::unzip(ruta, exdir = dir); on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  destinos <- unlist(lapply(entradas[grepl("^xl/worksheets/_rels/", entradas)], function(rel) {
    xml <- paste(readLines(file.path(dir, rel), warn = FALSE), collapse = "")
    sub(".*Target=\"\\.\\./([^\"]+)\".*", "xl/\\1", regmatches(xml, gregexpr("<Relationship\\b[^>]*/>", xml))[[1]])
  }))
  expect_true(all(destinos %in% entradas))
  hoja1 <- paste(readLines(file.path(dir, "xl/worksheets/sheet1.xml"), warn = FALSE), collapse = "")
  expect_false(grepl("<dimension ref=\"A1\"/>", hoja1, fixed = TRUE))
})

# El Excel tal como lo manda un cliente: otros nombres, el nombre partido, un documento y una columna de texto libre.
.tbc_excel_del_cliente <- function(n = 40L) {
  data.frame(
    `N° expediente` = sprintf("EXP-%04d", seq_len(n)),
    `Apellido paterno` = paste0("Paterno", seq_len(n)), Nombres = paste0("Persona", seq_len(n)),
    DNI = sprintf("%08d", 40000000L + seq_len(n)),
    Celular = sprintf("9%08d", seq_len(n)), `Otro contacto` = c(sprintf("9%08d", 500L + seq_len(n - 5L)), rep("", 5L)),
    Tipo = rep(c("Muestra", "Muestra", "Respaldo", "Muestra"), length.out = n),
    Sede = rep(c("Norte", "Sur", "Centro"), length.out = n),
    Edad = as.character(18L + seq_len(n)),
    Comentario = paste("Nota", seq_len(n)), Lote = rep("A", n),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}
.tbc_sin_configurar <- function() {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido de prueba")
  sid
}
.tbc_usos <- function(r) stats::setNames(vapply(r$propuesta, `[[`, "", "uso"), vapply(r$propuesta, `[[`, "", "columna"))

test_that("el Excel del cliente propone el uso de cada columna por su nombre y sus valores", {
  sid <- .tbc_sin_configurar(); on.exit(session_delete(sid), add = TRUE)
  r <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbc_subir_archivo(sid, .tbc_excel_del_cliente()))
  expect_true(r$preguntar)
  expect_identical(.tbc_usos(r), c(
    `N° expediente` = "llave", `Apellido paterno` = "nombre", Nombres = "nombre", DNI = "ninguno", Celular = "telefono",
    `Otro contacto` = "telefono", Tipo = "origen", Sede = "estrato", Edad = "ninguno", Comentario = "ninguno", Lote = "ninguno"))
  por <- stats::setNames(r$propuesta, names(.tbc_usos(r)))
  expect_match(por$DNI$motivo, "Dato personal", fixed = TRUE)
  expect_identical(por$Sede$motivo, "3 categorías")
  expect_identical(por$Lote$motivo, "1 valor distinto")
  expect_identical(unlist(por$Sede$ejemplos), c("Norte", "Sur", "Centro"))
  # Un código con repetidos no identifica al caso; sin otra columna única, se numeran las filas y el documento no se
  # toma de código.
  df <- .tbc_excel_del_cliente(40L)[, c("N° expediente", "DNI", "Celular", "Sede")]
  df[["N° expediente"]][40] <- "EXP-0001"
  r <- collection_telefonica_base_cliente_columnas(sid, file_id = .tbc_subir_archivo(sid, df))
  expect_identical(names(which(.tbc_usos(r) == "llave")), "Código numerado")
  expect_identical(r$propuesta[[2]]$motivo, "No identifica al caso: 1 valor repetido")
})

test_that("los usos configuran la campaña y leen la base en un paso", {
  sid <- .tbc_sin_configurar(); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_excel_del_cliente()
  usos <- as.list(.tbc_usos(collection_telefonica_base_cliente_columnas(sid, file_id = .tbc_subir_archivo(sid, df))))
  r <- collection_telefonica_base_cliente_subir(sid, file_id = .tbc_subir_archivo(sid, df), usos = usos)
  expect_length(r$problemas, 0L)
  expect_identical(c(r$filas, r$muestra, r$respaldo), c(40L, 30L, 10L))
  cfg <- collection_telefonica_config_get(sid)
  expect_identical(cfg$llave, "N° expediente")
  expect_identical(unlist(cfg$estratos), "Sede")
  expect_identical(c(cfg$telefonos, cfg$muestra, cfg$backup), c(2L, 30L, 10L))
  expect_true(cfg$reemplazo)
  expect_identical(r$vista_previa[[1]][["Nombre"]], "Paterno1 Persona1")
  expect_true(all(c("DNI", "Edad") %in% unlist(r$otras_columnas)))
  # El libro sale de esta base, sin el documento ni lo que quedó sin uso.
  libro <- collection_telefonica_base_barrido(sid)
  hoja <- openxlsx::read.xlsx(session_get(sid)$files[[libro$file_id]]$path, sheet = "Barrido", check.names = FALSE, sep.names = " ")
  expect_true(all(c("N° expediente", "Nombre", "Teléfono 1", "Teléfono 2", "Sede") %in% names(hoja)))
  expect_false(any(c("DNI", "Edad", "Comentario") %in% names(hoja)))
  # La misma forma en la ronda siguiente se lee sin preguntar por los usos ya decididos.
  expect_identical(collection_telefonica_base_cliente_get(sid)$filas, 40L)
})

test_that("los usos se corrigen sobre la base leída, sin volver a subir el Excel", {
  sid <- .tbc_sin_configurar(); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_excel_del_cliente()
  usos <- as.list(.tbc_usos(collection_telefonica_base_cliente_columnas(sid, file_id = .tbc_subir_archivo(sid, df))))
  collection_telefonica_base_cliente_subir(sid, file_id = .tbc_subir_archivo(sid, df), usos = usos)
  collection_telefonica_config_put(sid, sensibles = list("Sede"))
  r <- collection_telefonica_base_cliente_columnas(sid)
  expect_true(r$preguntar)
  actuales <- .tbc_usos(r)
  expect_identical(actuales[c("N° expediente", "Nombre", "Teléfono 1", "Teléfono 2", "Origen", "Sede", "Nombres")],
                   c(`N° expediente` = "llave", Nombre = "nombre", `Teléfono 1` = "telefono", `Teléfono 2` = "telefono",
                     Origen = "origen", Sede = "estrato", Nombres = "ninguno"))
  # Sale Sede (marcada sensible) y entra Lote; Teléfono 2 deja de usarse y no se lee como teléfono.
  actuales[c("Sede", "Lote", "Teléfono 2")] <- c("ninguno", "estrato", "ninguno")
  r <- collection_telefonica_base_cliente_subir(sid, usos = as.list(actuales))
  cfg <- collection_telefonica_config_get(sid)
  expect_identical(unlist(cfg$estratos), "Lote")
  expect_length(cfg$sensibles, 0L)
  expect_identical(cfg$telefonos, 1L)
  expect_identical(unlist(r$telefonos), "Teléfono 1")
  expect_identical(r$archivo, "Base ronda 1.xlsx")
  por <- stats::setNames(vapply(r$columnas_emparejadas, `[[`, "", "del_excel"), vapply(r$columnas_emparejadas, `[[`, "", "columna"))
  expect_identical(por[["Teléfono 1"]], "Celular")
  expect_identical(por[["Nombre"]], "Apellido paterno + Nombres")
})

test_that("un uso que no arma el barrido es 422 y no guarda ni la base ni la configuración", {
  sid <- .tbc_sin_configurar(); on.exit(session_delete(sid), add = TRUE)
  df <- .tbc_excel_del_cliente()
  names(df)[names(df) == "Sede"] <- "Status"
  antes <- collection_telefonica_config_get(sid)
  mal <- function(usos) .tbc_codigo(collection_telefonica_base_cliente_subir(sid, file_id = .tbc_subir_archivo(sid, df), usos = usos))
  invalido <- "E_COLLECTION_TELEFONICA_BASE_CLIENTE_COLUMNAS"
  expect_identical(mal(list(Celular = "telefono")), invalido)
  expect_identical(mal(list(DNI = "llave", Comentario = "llave", Celular = "telefono")), invalido)
  expect_identical(mal(list(DNI = "llave")), invalido)
  expect_identical(mal(list(DNI = "llave", Celular = "whatsapp")), invalido)
  expect_identical(mal(list(DNI = "llave", Movil = "telefono")), invalido)
  # "Status" es una columna del libro: no puede ser estrato.
  expect_identical(mal(list(DNI = "llave", Celular = "telefono", Status = "estrato")), "E_COLLECTION_TELEFONICA_CONFIG_INVALIDA")
  expect_false(collection_telefonica_base_cliente_get(sid)$disponible)
  expect_identical(collection_telefonica_config_get(sid)$revision, antes$revision)
})

test_that("HTTP: las seis rutas con el serializador de producción", {
  testthat::skip_if_not_installed("plumber")
  sid <- .tbc_sesion(); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_telefonica_base_cliente(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  pr <- mount_recopiladores(pr)
  B <- "/api/recopiladores/campaigns/telefonica/base-cliente"
  g <- .hre_call(pr, sid, "GET", B, query = "id=telefonica.principal&ronda=1")
  expect_identical(g$status, 200L)
  expect_false(g$body$disponible)
  expect_true(nzchar(g$body$motivo))
  fid <- .tbc_subir_archivo(sid, .tbc_base())
  p <- .hre_call(pr, sid, "POST", B, body = .hre_json(list(id = "telefonica.principal", ronda = 1L, file_id = fid)))
  expect_identical(p$status, 200L)
  expect_identical(p$body$filas, 12L)
  expect_identical(unlist(p$body$telefonos), c("Teléfono 1", "Teléfono 2"))
  expect_true(is.list(p$body$vista_previa[[1]]) && !is.null(names(p$body$vista_previa[[1]])))
  expect_identical(.hre_call(pr, sid, "GET", B, query = "id=telefonica.principal&ronda=1")$body$huella, p$body$huella)
  em <- .hre_call(pr, sid, "POST", paste0(B, "/columnas"),
                  body = .hre_json(list(id = "telefonica.principal", file_id = .tbc_subir_archivo(sid, .tbc_base()))))
  expect_identical(em$status, 200L)
  expect_true(em$body$completo)
  # Con todo por nombre no hay nada que confirmar; sin archivo se corrige la base de la ronda y sí.
  expect_false(em$body$preguntar)
  em <- .hre_call(pr, sid, "POST", paste0(B, "/columnas"), body = .hre_json(list(id = "telefonica.principal", ronda = 1L)))
  expect_true(em$body$preguntar)
  usos <- stats::setNames(lapply(em$body$propuesta, `[[`, "uso"), vapply(em$body$propuesta, function(x) x$columna, ""))
  usos[["Sexo"]] <- "ninguno"
  u <- .hre_call(pr, sid, "POST", B, body = .hre_json(list(id = "telefonica.principal", ronda = 1L, usos = usos)))
  expect_identical(u$status, 200L)
  expect_identical(unlist(u$body$estratos), "Región")
  f <- .hre_call(pr, sid, "POST", paste0(B, "/formato"), body = .hre_json(list(id = "telefonica.principal")))
  expect_identical(f$status, 200L)
  expect_true(nzchar(f$body$file_id))
  n <- .hre_call(pr, sid, "POST", "/api/recopiladores/campaigns/telefonica/rondas", body = .hre_json(list(id = "telefonica.principal")))
  expect_identical(n$status, 200L)
  expect_identical(n$body$ronda_actual, 2L)
  c1 <- .hre_call(pr, sid, "GET", "/api/recopiladores/campaigns/telefonica/config", query = "id=telefonica.principal")
  expect_identical(vapply(c1$body$rondas, function(r) r$estado, ""), c("cerrada", "en_curso"))
  d <- .hre_call(pr, sid, "DELETE", B, body = .hre_json(list(id = "telefonica.principal", ronda = 1L)))
  expect_identical(d$status, 200L)
  expect_false(d$body$disponible)
  x <- .hre_call(pr, sid, "GET", B, query = "id=telefonica.principal&ronda=9")
  expect_identical(x$status, 404L)
  expect_identical(x$body$error$code %||% x$body$code, "E_COLLECTION_TELEFONICA_RONDA_NO_EXISTE")
})

# Telefónica › Supervisión (ADR 0155 §2, etapa 6): Material define cortes fechados, Monitoreo elige los casos de cada
# corte y aquí se arma la base del supervisor. Fixture sintético (códigos T0xx, operadores Op-0N inventados). Sin red:
# Google se reemplaza por un doble que registra cada pedido.

.tsup_hoy <- as.Date("2026-11-27")
.tsup_tel <- "telefonica.principal"

.tsup_code <- function(expr) tryCatch({ force(expr); NA_character_ }, api_error = function(e) e$code)
.tsup_err <- function(expr) tryCatch({ force(expr); NULL }, api_error = function(e) e)

.tsup_sesion <- function(rondas = list(), barrido = TRUE) {
  sid <- session_create()
  collection_campaign_create(sid, "telefonica", "Barrido RMS")
  s <- session_get(sid)
  s$monitoreo_supervision_rondas <- list(rondas = rondas)
  if (barrido) s$material_telefonica_sheets <- list(campaign_id = .tsup_tel, spreadsheet_id = "BARRIDO1")
  .session_env[[sid]] <- s
  sid
}

.tsup_put <- function(sid, cortes = NULL, rev = collection_telefonica_supervision_get(sid, .tsup_tel)$revision, ...) {
  collection_telefonica_supervision_put(sid, .tsup_tel, expected_revision = rev, cortes = cortes, hoy = .tsup_hoy, ...)
}

.tsup_corte <- function(desde, hasta) list(desde = desde, hasta = hasta)

# Cuatro cortes pedidos fuera de orden: el nombre sale del orden de las fechas.
.tsup_cuatro <- function() list(.tsup_corte("2026-11-26", "2026-11-28"), .tsup_corte("2026-11-23", "2026-11-25"),
                                .tsup_corte("2026-11-29", "2026-12-01"), .tsup_corte("2026-12-02", "2026-12-04"))

# Una ronda guardada de Monitoreo para un corte: un caso al azar, uno corto y uno marcado.
.tsup_ronda <- function(numero = 1L, corte_id = "corte-2026-11-23", desde = "2026-11-23", hasta = "2026-11-25") list(
  numero = numero, generada_el = "2026-11-26T08:00:00-05:00", semilla = 7L, porcentaje = 30, cantidad = 3L, universo = 9L,
  seleccion = "dirigida", corte_id = corte_id, corte_campana = .tsup_tel, corte_desde = desde, corte_hasta = hasta,
  casos = data.frame(N = 1:3, CodPulso = c("T001", "T002", "T003"), proGres = "", Enumerador = c("Op-01", "Op-02", "Op-03"),
                     `Categoría` = "", `Fecha Kobo` = c("2026-11-23", "2026-11-24", "2026-11-25"), `Response ID` = "",
                     Origen = c("sorteo", "sospecha", "analista"), motivo_seleccion = c("aleatorio", "corta", "marcado"),
                     motivos = c("aleatorio", "corta", "marcado"), check.names = FALSE, stringsAsFactors = FALSE),
  reparto = data.frame())

test_that("crear cortes: revisión, id por fecha, nombre romano por orden y fechas visibles", {
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  g0 <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(g0$revision, 0L)
  expect_length(g0$cortes, 0L)
  expect_identical(g0$libro, "aparte")
  r <- .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  expect_identical(r$revision, 1L)
  expect_identical(vapply(r$cortes, `[[`, "", "nombre"), c("Corte I", "Corte II", "Corte III", "Corte IV"))
  expect_identical(vapply(r$cortes, `[[`, "", "id"), c("corte-2026-11-23", "corte-2026-11-26", "corte-2026-11-29", "corte-2026-12-02"))
  expect_identical(r$cortes[[3]]$fechas, "del 29-11 al 01-12")
  # Nunca "Ronda N" en lo nuevo.
  expect_false(any(grepl("Ronda", unlist(r$cortes))))
  # Un corte nuevo antes de todos renombra por orden; el creado_en de los demás se conserva.
  creado <- r$cortes[[1]]$creado_en
  r2 <- .tsup_put(sid, c(.tsup_cuatro(), list(.tsup_corte("2026-11-20", "2026-11-22"))))
  expect_identical(r2$cortes[[1]]$id, "corte-2026-11-20")
  expect_identical(r2$cortes[[2]]$nombre, "Corte II")
  expect_identical(r2$cortes[[2]]$creado_en, creado)
})

test_that("cortes cruzados o al revés: 422 con los problemas; revisión vieja: 409; nada se guarda", {
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  cruzado <- .tsup_err(.tsup_put(sid, c(.tsup_cuatro(), list(.tsup_corte("2026-11-27", "2026-11-27")))))
  expect_identical(cruzado$code, "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  expect_equal(cruzado$status, 422)
  expect_identical(cruzado$details$problemas[[1]]$problema, "cruce")
  expect_identical(cruzado$details$problemas[[1]]$mensaje, "Esas fechas se cruzan con el Corte II: cada encuesta va en un solo corte")
  expect_identical(cruzado$details$problemas[[1]]$indice, 5L)
  reves <- .tsup_err(.tsup_put(sid, list(.tsup_corte("2026-11-28", "2026-11-26"))))
  expect_identical(reves$code, "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  expect_identical(reves$message, "La fecha final va después de la inicial")
  expect_identical(.tsup_code(.tsup_put(sid, list(.tsup_corte("2026-11-31", "2026-12-01")))), "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  expect_identical(.tsup_code(.tsup_put(sid, libro = "otro")), "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  expect_identical(.tsup_code(.tsup_put(sid, formulario = "no es enlace")), "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  vieja <- .tsup_err(.tsup_put(sid, .tsup_cuatro(), rev = 0L))
  expect_identical(vieja$code, "E_COLLECTION_TELEFONICA_SUPERVISION_STALE")
  expect_equal(vieja$status, 409)
  expect_identical(.tsup_code(.tsup_put(sid, .tsup_cuatro(), rev = NULL)), "E_COLLECTION_TELEFONICA_SUPERVISION_STALE")
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(g$revision, 1L)
  expect_length(g$cortes, 4L)
  expect_identical(.tsup_code(collection_telefonica_supervision_get(sid, "telefonica.otra")), "E_COLLECTION_CAMPAIGN_NOT_FOUND")
})

test_that("el estado se calcula con la fecha de hoy y la selección de Monitoreo", {
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(vapply(g$cortes, `[[`, "", "estado"), c("esperando_monitoreo", "en_curso", "proximo", "proximo"))
  expect_identical(g$cortes[[1]]$estado_texto, "Esperando la selección de Monitoreo")
  expect_true(is.na(g$cortes[[1]]$casos))
  # Monitoreo eligió los casos del Corte I: lista para generar, con sus casos por motivo.
  s <- session_get(sid); s$monitoreo_supervision_rondas <- list(rondas = list(.tsup_ronda())); .session_env[[sid]] <- s
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(g$cortes[[1]]$estado, "lista")
  expect_identical(g$cortes[[1]]$estado_texto, "Lista para generar")
  expect_identical(g$cortes[[1]]$casos, 3L)
  expect_identical(g$cortes[[1]]$por_motivo, list(sorteo = 1L, sospecha = 1L, marcado = 1L))
  # El último día del corte todavía está en curso; el día antes de empezar, próximo.
  expect_identical(collection_telefonica_supervision_get(sid, .tsup_tel, hoy = as.Date("2026-11-28"))$cortes[[2]]$estado, "en_curso")
  expect_identical(collection_telefonica_supervision_get(sid, .tsup_tel, hoy = as.Date("2026-11-25"))$cortes[[2]]$estado, "proximo")
  # Un corte con selección no se borra ni cambia de fechas.
  expect_identical(.tsup_code(.tsup_put(sid, .tsup_cuatro()[-2])), "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_EN_USO")
  expect_identical(.tsup_code(.tsup_put(sid, c(list(.tsup_corte("2026-11-23", "2026-11-24")), .tsup_cuatro()[-2]))),
                   "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_EN_USO")
})

test_that("los casos del corte llegan con su motivo; un lote viejo sin corte no se cuela en ningún corte", {
  vieja <- .tsup_ronda(numero = 1L, corte_id = "", desde = "", hasta = "")
  vieja$corte_campana <- ""
  sid <- .tsup_sesion(rondas = list(vieja, .tsup_ronda(numero = 2L))); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  c1 <- collection_telefonica_supervision_casos(sid, .tsup_tel, "corte-2026-11-23")
  expect_identical(c1$lote_id, "ronda-2")
  expect_identical(vapply(c1$casos, `[[`, "", "llave"), c("T001", "T002", "T003"))
  expect_identical(vapply(c1$casos, `[[`, "", "motivo"), c("sorteo", "sospecha", "marcado"))
  expect_true(is.na(c1$casos[[1]]$detalle))
  expect_identical(c1$casos[[2]]$detalle, "entrevista corta")
  c2 <- collection_telefonica_supervision_casos(sid, .tsup_tel, "corte-2026-11-26")
  expect_false(c2$seleccionado)
  expect_length(c2$casos, 0L)
  expect_identical(.tsup_code(collection_telefonica_supervision_casos(sid, .tsup_tel, "corte-2030-01-01")),
                   "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_NO_EXISTE")
  # El lote viejo sigue en los lotes de Monitoreo y en su campaña de supervisión de siempre.
  lotes <- monitoreo_supervision_lotes(.monitoreo_supervision_rondas_normalizar(session_get(sid)$monitoreo_supervision_rondas))
  expect_identical(vapply(lotes, `[[`, "", "lote_id"), c("ronda-1", "ronda-2"))
  expect_true(is.na(lotes[[1]]$corte_id))
  expect_identical(.mcamp_supervision_create(sid, "Sup R1", "ronda-1", list(), collection_campaigns_get(sid)$registry_revision)$campaign$estado$casos, 3L)
})

# ---- Monitoreo elige sobre las encuestas del corte ------------------------------------------------------

.tsup_base <- function() {
  ef <- data.frame(CodPulso = sprintf("T%03d", 1:12), Actor = "Norte",
                   `Responsable plataforma` = rep(c("Op-01", "Op-02", "Op-03"), 4),
                   `Fecha Kobo` = c(rep("2026-11-23", 3), rep("2026-11-24", 3), rep("2026-11-27", 3), "27/11/2026", "2026-11-25", ""),
                   `Duración segundos` = c(900, 240, rep(900, 10)), `Estado duración` = c("esperada", "corto", rep("esperada", 10)),
                   `Response ID` = sprintf("V%03d", 1:12), check.names = FALSE, stringsAsFactors = FALSE)
  .monitoreo_supervision_base(ef, list(monitoreo_profile = list()))
}

.tsup_externos <- function(base) .monitoreo_supervision_externos(data.frame(
  Sentido = c("hoja_sin_kobo", "hoja_sin_kobo"), CodPulso = c("T901", "T902"), proGres = "", Responsable = c("Op-02", "Op-03"),
  `Fecha Kobo` = c("", "2026-11-27"), `Enumerador Kobo` = "", `Response ID` = "", check.names = FALSE, stringsAsFactors = FALSE), base)

test_that("la selección de Monitoreo se limita a las encuestas del corte y guarda el corte en la ronda", {
  base <- .tsup_base()
  corte <- list(id = "corte-2026-11-23", campana = .tsup_tel, desde = "2026-11-23", hasta = "2026-11-25")
  r <- .monitoreo_supervision_ronda_nueva(base, list(), list(supervision_seed = 1L), porcentaje = 30, semilla = 5L,
                                          ahora = "2026-11-26T09:00:00Z", externos = .tsup_externos(base),
                                          marcados = c("T008"), corte = corte)
  # Siete efectivas en el corte (23, 24 y 25 de noviembre); la del 27 y la sin fecha quedan fuera.
  expect_identical(r$universo, 7L)
  fechas <- .monitoreo_supervision_fechas(r$casos$`Fecha Kobo`[nzchar(r$casos$`Fecha Kobo`)])
  expect_true(all(fechas >= as.Date("2026-11-23") & fechas <= as.Date("2026-11-25")))
  # La corta del 23 entra siempre; la efectiva sin envío sin fecha entra con aviso; la del 27 no.
  expect_true("T002" %in% r$casos$CodPulso)
  expect_true("T901" %in% r$casos$CodPulso)
  expect_false("T902" %in% r$casos$CodPulso)
  # El marcado de otra fecha no entra y sigue marcado para su corte.
  expect_false("T008" %in% r$casos$CodPulso)
  expect_true(any(grepl("T008 está marcado, pero su encuesta no es de este corte", r$avisos)))
  expect_true(any(grepl("1 efectiva sin fecha legible", r$avisos)))
  expect_true(any(grepl("1 caso de la hoja sin fecha de encuesta entra en este corte", r$avisos)))
  expect_identical(r[c("corte_id", "corte_campana", "corte_desde", "corte_hasta")],
                   list(corte_id = "corte-2026-11-23", corte_campana = .tsup_tel, corte_desde = "2026-11-23", corte_hasta = "2026-11-25"))
  # Un corte se elige una vez.
  r$avisos <- NULL
  guardadas <- .monitoreo_supervision_rondas_normalizar(list(rondas = list(r)))
  expect_identical(guardadas[[1]]$corte_id, "corte-2026-11-23")
  expect_identical(.tsup_code(.monitoreo_supervision_ronda_nueva(base, guardadas, list(), porcentaje = 30, corte = corte)),
                   "E_MONITOREO_SUPERVISION_CORTE_ELEGIDO")
  # El corte siguiente parte de sus propias encuestas: el 27, con dd/mm/aaaa incluido.
  r2 <- .monitoreo_supervision_ronda_nueva(base, guardadas, list(), porcentaje = 100, semilla = 5L, externos = .tsup_externos(base),
                                           corte = list(id = "corte-2026-11-26", campana = .tsup_tel, desde = "2026-11-26", hasta = "2026-11-28"))
  # El 100 % de 4 efectivas nuevas: la efectiva sin envío del 27 entra siempre y completa el tamaño con 3 al azar.
  expect_length(r2$casos$CodPulso, 4L)
  expect_true("T902" %in% r2$casos$CodPulso)
  expect_true(all(setdiff(r2$casos$CodPulso, "T902") %in% c("T007", "T008", "T009", "T010")))
  expect_false(any(grepl("sin fecha de encuesta", r2$avisos)))  # T901 ya salió en el Corte I
})

test_that("el corte pedido a Monitoreo se resuelve en Material por id, nunca por fechas sueltas", {
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  s <- session_get(sid)
  expect_null(.monitoreo_supervision_corte_pedido(s))
  k <- .monitoreo_supervision_corte_pedido(s, corte_id = "corte-2026-11-26")
  expect_identical(k, list(campana = .tsup_tel, id = "corte-2026-11-26", desde = "2026-11-26", hasta = "2026-11-28"))
  expect_identical(.tsup_code(.monitoreo_supervision_corte_pedido(s, corte_id = "corte-2030-01-01")), "E_MONITOREO_SUPERVISION_CORTE_NO_EXISTE")
  expect_identical(.tsup_code(.monitoreo_supervision_corte_pedido(s, corte_id = "corte-2026-11-26", hasta = "2026-11-29")),
                   "E_MONITOREO_SUPERVISION_CORTE_INVALIDO")
  expect_identical(.tsup_code(.monitoreo_supervision_corte_pedido(s, desde = "2026-11-28", hasta = "2026-11-26")),
                   "E_MONITOREO_SUPERVISION_CORTE_INVALIDO")
  expect_identical(.monitoreo_supervision_corte_pedido(s, desde = "2026-11-26", hasta = "2026-11-28")$id, "")
})

# ---- Base del supervisor ----------------------------------------------------------------------------------

.tsup_con_seleccion <- function() {
  sid <- .tsup_sesion(rondas = list(.tsup_ronda()))
  .tsup_put(sid, .tsup_cuatro(), rev = 0L, formulario = "https://ee.example.org/x/sup", encuesta = "https://ee.example.org/x/enc")
  collection_supervision_columnas_put(sid, .tsup_tel, barrido = list("Nombre", "Teléfono 1", "Status"))
  sid
}

test_that("el Excel del corte: las siete columnas del supervisor al final, en orden, la hoja Links y la base marcada generada", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  col <- collection_supervision_columnas_get(sid, .tsup_tel)
  expect_identical(unlist(col$fijas), MATERIAL_SUPERVISION_COLUMNAS_SUPERVISOR)
  expect_true("Efectivo" %in% unlist(col$status))
  r <- collection_telefonica_supervision_excel(sid, .tsup_tel, "corte-2026-11-23")
  expect_match(r$filename, "_Base_de_supervision_Corte_I_[0-9]{2}_[0-9]{2}_[0-9]{2}[.]xlsx$")
  path <- session_get(sid)$files[[r$file_id]]$path
  expect_identical(openxlsx::getSheetNames(path), c("Supervisión Corte I", "Léeme", "Links", "Listas", "Control"))
  t <- openxlsx::read.xlsx(path, sheet = "Supervisión Corte I", check.names = FALSE, sep.names = " ")
  expect_identical(names(t), c("Código", "Enumerador", "Fecha de la llamada", "Nombre", "Teléfono 1", "Status",
                               "¿Entra en supervisión?", "Responsable de la supervisión", "Status de la supervisión",
                               "Intentos de supervisión", "Fecha de supervisión", "Observaciones de supervisión", "Status final"))
  expect_identical(t[["Código"]], c("T001", "T002", "T003"))
  expect_identical(t[["¿Entra en supervisión?"]], rep("Sí", 3))
  links <- openxlsx::read.xlsx(path, sheet = "Links")
  expect_identical(links[[2]], c("https://ee.example.org/x/sup", "https://ee.example.org/x/enc"))
  control <- openxlsx::read.xlsx(path, sheet = "Control", colNames = FALSE)
  expect_identical(control[[2]][control[[1]] == "corte_id"], "corte-2026-11-23")
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(g$cortes[[1]]$estado, "generada")
  expect_identical(g$cortes[[1]]$generada$file_id, r$file_id)
  # Sin la selección de Monitoreo no se arma.
  expect_identical(.tsup_code(collection_telefonica_supervision_excel(sid, .tsup_tel, "corte-2026-11-26")),
                   "E_COLLECTION_TELEFONICA_SUPERVISION_SIN_SELECCION")
  # Las campañas de supervisión de antes siguen con sus tres columnas.
  expect_identical(MATERIAL_SUPERVISION_COLUMNAS_FIJAS, c("Observaciones del supervisor", "Estatus de la llamada de supervisión", "Veredicto"))
  expect_true(all(names(MATERIAL_SUPERVISION_LECTURA) %in% MATERIAL_SUPERVISION_COLUMNAS_SUPERVISOR))
  expect_setequal(unname(MATERIAL_SUPERVISION_LECTURA), MATERIAL_SUPERVISION_COLUMNAS_FIJAS)
})

.tsup_doble <- function(env = parent.frame()) {
  e <- new.env()
  e$tabs <- list(BARRIDO1 = c("Barrido", "Información"), SUP1 = character(0))
  e$escrituras <- list()
  doc <- function(url) regmatches(url, regexpr("(BARRIDO1|SUP1)", url))
  local_mocked_bindings(
    .monitoreo_sheets_metadata = function(id) list(sheets = lapply(seq_along(e$tabs[[id]]), function(i) {
      list(properties = list(sheetId = 100L + i, title = e$tabs[[id]][[i]]))
    })),
    .monitoreo_sheets_batch_update = function(id, requests) {
      e$escrituras[[length(e$escrituras) + 1L]] <- list(id = id, tipo = "batch", requests = requests)
      for (r in requests) if (!is.null(r$addSheet)) e$tabs[[id]] <- c(e$tabs[[id]], r$addSheet$properties$title)
      list()
    },
    .monitoreo_google_api = function(url, method = "GET", body = NULL, ...) {
      if (identical(method, "GET") && grepl("1%3A1|!1:1", url)) {
        return(list(values = list(list("Cod pulso", "Código", "Nombre", "Teléfono 1", "Teléfono 2", "Responsable", "Status"))))
      }
      if (identical(method, "GET")) return(list(values = list(list(2))))
      e$escrituras[[length(e$escrituras) + 1L]] <- list(id = doc(url), tipo = "values", body = body)
      list()
    },
    .env = env
  )
  e
}

.tsup_valores <- function(e, pestana) {
  w <- Filter(function(x) identical(x$tipo, "values") && identical(x$body$valueInputOption, "USER_ENTERED") &&
                identical(x$body$data[[1]]$range, paste0("'", pestana, "'")), e$escrituras)
  if (length(w)) list(id = w[[1]]$id, valores = w[[1]]$body$data[[1]]$values) else NULL
}

test_that("libro dentro: la pestaña del corte va en el Sheets del barrido y cita el Barrido directo", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, libro = "dentro")
  e <- .tsup_doble()
  r <- collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23")
  expect_identical(r$spreadsheet_id, "BARRIDO1")
  expect_identical(r$pestana, "Supervisión Corte I")
  v <- .tsup_valores(e, "Supervisión Corte I")
  expect_identical(v$id, "BARRIDO1")
  expect_identical(tail(unlist(v$valores[[1]]), 7), MATERIAL_SUPERVISION_COLUMNAS_SUPERVISOR)
  fila <- unlist(v$valores[[2]])
  expect_identical(fila[4], "=IFERROR(XLOOKUP($A2;'Barrido'!B:B;'Barrido'!C:C;\"\");\"\")")
  expect_identical(fila[7], "Sí")
  expect_false("Acceso al barrido" %in% e$tabs$BARRIDO1)
  expect_true(all(c("Supervisión Corte I", "Links") %in% e$tabs$BARRIDO1))
  expect_length(e$tabs$SUP1, 0L)
  # Las listas cerradas: Status de la supervisión (columna 9) y Status final (columna 13).
  val <- unlist(lapply(Filter(function(x) identical(x$tipo, "batch"), e$escrituras), function(x) {
    lapply(Filter(function(q) !is.null(q$setDataValidation), x$requests), function(q) q$setDataValidation$range$startColumnIndex)
  }))
  expect_identical(sort(val), c(8L, 12L))
  # Un enlace a otro documento con el libro dentro se rechaza en vez de ignorarse.
  expect_identical(.tsup_code(collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23", enlace = "SUP1")),
                   "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
})

test_that("libro aparte: la pestaña va en el documento propio, nunca en el del barrido, y Monitoreo la encuentra por su lote", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  e <- .tsup_doble()
  expect_identical(.tsup_code(collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23")),
                   "E_COLLECTION_SUPERVISION_SHEETS_SIN_ENLACE")
  expect_identical(.tsup_code(collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23", enlace = "BARRIDO1")),
                   "E_COLLECTION_SUPERVISION_SHEETS_ES_BARRIDO")
  r <- collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23",
                                                enlace = "https://docs.google.com/spreadsheets/d/SUP1/edit")
  expect_identical(r$spreadsheet_id, "SUP1")
  v <- .tsup_valores(e, "Supervisión Corte I")
  expect_identical(v$id, "SUP1")
  expect_match(unlist(v$valores[[2]])[4], "IMPORTRANGE(\"https://docs.google.com/spreadsheets/d/BARRIDO1/edit\";\"'Barrido'!B:B\")", fixed = TRUE)
  expect_true(all(c("Supervisión Corte I", "Acceso al barrido", "Links") %in% e$tabs$SUP1))
  expect_false("Supervisión Corte I" %in% e$tabs$BARRIDO1)
  # El documento queda guardado para el corte siguiente y Monitoreo lo lee por lote_id.
  expect_identical(collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)$spreadsheet_id, "SUP1")
  d <- Filter(function(x) identical(x$corte_id, "corte-2026-11-23"), collection_supervision_documentos(session_get(sid)))
  expect_identical(d[[1]][c("lote_id", "spreadsheet_id", "pestana")],
                   list(lote_id = "ronda-1", spreadsheet_id = "SUP1", pestana = "Supervisión Corte I"))
  # Segunda vez: la pestaña existe y es del supervisor; no recibe pedidos.
  n <- length(e$escrituras)
  r2 <- collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23")
  expect_identical(r2$hojas[[1]]$accion, "respetada")
  expect_identical(r2$hojas[[2]]$accion, "respetada")
  expect_length(e$escrituras, n)
})

test_that("los cortes viajan en el .pulso y vuelven iguales", {
  skip_if_not_installed("zip")
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  antes <- .tsup_put(sid, .tsup_cuatro(), rev = 0L, libro = "dentro", formulario = "https://ee.example.org/x/sup")
  tmp <- tempfile(fileext = ".pulso"); on.exit(unlink(tmp, force = TRUE), add = TRUE)
  build_pulso(sid, tmp, project_name = "Supervisión por cortes")
  loaded <- load_pulso(tmp); on.exit(session_delete(loaded$session_id), add = TRUE)
  despues <- collection_telefonica_supervision_get(loaded$session_id, .tsup_tel, hoy = .tsup_hoy)
  for (k in c("revision", "cortes", "libro", "formulario", "encuesta")) expect_identical(despues[[k]], antes[[k]], info = k)
})

# ---- Contrato HTTP ----------------------------------------------------------------------------------------

.tsup_call <- function(pr, sid, method, path, query = "", body = "") {
  raw_body <- charToRaw(enc2utf8(body))
  input <- list(read = function(...) raw_body, rewind = function() invisible(0), read_lines = function(...) body)
  req <- as.environment(list(REQUEST_METHOD = method, PATH_INFO = path, QUERY_STRING = query, CONTENT_TYPE = "application/json",
                             HTTP_X_PULSO_SESSION = sid, HEADERS = c(`x-pulso-session` = sid), rook.input = input))
  r <- pr$call(req)
  list(status = as.integer(r$status), raw = as.character(r$body), body = jsonlite::fromJSON(as.character(r$body), simplifyVector = FALSE))
}

test_that("HTTP: GET de cortes y de casos, PUT con 422 y 409", {
  sid <- .tsup_sesion(rondas = list(.tsup_ronda())); on.exit(session_delete(sid), add = TRUE)
  pr <- mount_telefonica_supervision(plumber::pr() |> plumber::pr_set_serializer(.api_serializer()))
  B <- "/api/recopiladores/campaigns/telefonica/supervision"
  json <- function(x) as.character(jsonlite::toJSON(x, auto_unbox = TRUE, null = "null"))
  p <- .tsup_call(pr, sid, "PUT", B, body = json(list(id = .tsup_tel, expected_revision = 0L, cortes = .tsup_cuatro())))
  expect_identical(p$status, 200L)
  g <- .tsup_call(pr, sid, "GET", B, query = "id=telefonica.principal")
  expect_identical(g$status, 200L)
  expect_identical(g$body$cortes[[1]]$nombre, "Corte I")
  expect_identical(g$body$cortes[[1]]$casos, 3L)
  expect_null(g$body$cortes[[4]]$casos)          # null en el JSON, no {} ni "NA"
  expect_null(g$body$cortes[[4]]$generada)
  c1 <- .tsup_call(pr, sid, "GET", paste0(B, "/casos"), query = "id=telefonica.principal&corte=corte-2026-11-23")
  expect_identical(c1$status, 200L)
  expect_identical(c1$body$casos[[3]]$motivo, "marcado")
  cruce <- .tsup_call(pr, sid, "PUT", B, body = json(list(id = .tsup_tel, expected_revision = 1L,
                                                          cortes = c(.tsup_cuatro(), list(.tsup_corte("2026-11-24", "2026-11-24"))))))
  expect_identical(cruce$status, 422L)
  expect_identical(cruce$body$error$code, "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  expect_identical(cruce$body$error$details$problemas[[1]]$problema, "cruce")
  vieja <- .tsup_call(pr, sid, "PUT", B, body = json(list(id = .tsup_tel, expected_revision = 0L, libro = "dentro")))
  expect_equal(vieja$status, 409)
  expect_identical(vieja$body$error$code, "E_COLLECTION_TELEFONICA_SUPERVISION_STALE")
})

test_that("libro aparte sin documento: generar crea el Sheets de supervisión en la carpeta del estudio y lo siembra", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "planner", list(schema = PLANNER_SCHEMA, revision = 1L, declarado_en = list(estudio = "2026-12-01T09:00:00Z"),
                                   estudio = list(nombre = "DCI de prueba")))
  e <- .tsup_doble()
  llamadas <- list()
  local_mocked_bindings(
    .cdr_token = function() "token-prueba",
    .monitoreo_google_api_once = function(url, method = "GET", body = NULL, token = NULL) {
      llamadas[[length(llamadas) + 1L]] <<- list(url = url, method = method, body = body)
      if (startsWith(url, "https://www.googleapis.com/drive/v3/files?q=")) return(list(status_code = 200L, parsed = list(files = list(list(id = "CARPETA1")))))
      if (identical(url, "https://sheets.googleapis.com/v4/spreadsheets")) {
        return(list(status_code = 200L, parsed = list(spreadsheetId = "SUP1", sheets = list(list(properties = list(sheetId = 0L))))))
      }
      if (grepl("fields=parents$", url)) return(list(status_code = 200L, parsed = list(parents = list("RAIZ0"))))
      list(status_code = 200L, parsed = list(id = "SUP1"))
    }
  )
  r <- collection_telefonica_supervision_sheets_generar(sid, .tsup_tel, "corte-2026-11-23")
  expect_true(r$creado)
  expect_identical(r$spreadsheet_id, "SUP1")
  expect_identical(r$carpeta$id, "CARPETA1")  # la carpeta que ya existía, sin crear otra
  expect_identical(llamadas[[2]]$body$properties$title, "Base de supervisión de Barrido RMS (DCI de prueba)")
  expect_match(llamadas[[4]]$url, "addParents=CARPETA1&removeParents=RAIZ0", fixed = TRUE)
  expect_identical(llamadas[[4]]$method, "PATCH")
  expect_true(all(c("Supervisión Corte I", "Acceso al barrido", "Links") %in% e$tabs$SUP1))
  expect_identical(collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)$spreadsheet_id, "SUP1")
  # Segundo corte o segundo intento: el mismo documento, sin crear otro.
  n <- length(llamadas)
  r2 <- collection_telefonica_supervision_sheets_generar(sid, .tsup_tel, "corte-2026-11-23")
  expect_false(r2$creado)
  expect_identical(r2$spreadsheet_id, "SUP1")
  expect_length(llamadas, n)
})

test_that("libro aparte: si el traslado a la carpeta falla, el documento ya quedó guardado y el reintento no crea otro", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  session_set(sid, "planner", list(schema = PLANNER_SCHEMA, revision = 1L, declarado_en = list(estudio = "2026-12-01T09:00:00Z"),
                                   estudio = list(nombre = "DCI de prueba")))
  .tsup_doble()
  llamadas <- list(); falla <- TRUE
  local_mocked_bindings(
    .cdr_token = function() "token-prueba",
    .monitoreo_google_api_once = function(url, method = "GET", body = NULL, token = NULL) {
      llamadas[[length(llamadas) + 1L]] <<- list(url = url, method = method)
      if (startsWith(url, "https://www.googleapis.com/drive/v3/files?q=")) return(list(status_code = 200L, parsed = list(files = list(list(id = "CARPETA1")))))
      if (identical(url, "https://sheets.googleapis.com/v4/spreadsheets")) {
        return(list(status_code = 200L, parsed = list(spreadsheetId = "SUP1", sheets = list(list(properties = list(sheetId = 0L))))))
      }
      if (grepl("fields=parents$", url)) return(list(status_code = 200L, parsed = list(parents = list("RAIZ0"))))
      if (identical(method, "PATCH") && falla) return(list(status_code = 500L, parsed = list(error = list(message = "caído"))))
      list(status_code = 200L, parsed = list(id = "SUP1"))
    }
  )
  e <- tryCatch(collection_telefonica_supervision_sheets_generar(sid, .tsup_tel, "corte-2026-11-23"), error = function(e) e)
  expect_s3_class(e, "error")
  guardado <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(guardado$spreadsheet_id, "SUP1")
  creaciones <- function() sum(vapply(llamadas, function(l) identical(l$url, "https://sheets.googleapis.com/v4/spreadsheets") && identical(l$method, "POST"), TRUE))
  expect_identical(creaciones(), 1L)
  falla <- FALSE
  r <- collection_telefonica_supervision_sheets_generar(sid, .tsup_tel, "corte-2026-11-23")
  expect_identical(r$spreadsheet_id, "SUP1")
  expect_identical(creaciones(), 1L)
  expect_true(any(vapply(llamadas, function(l) identical(l$method, "PATCH") && grepl("addParents=CARPETA1", l$url, fixed = TRUE), TRUE)))
  expect_null(.mts_config(session_get(sid), .tsup_tel)$traslado_pendiente)
})

test_that("los días entre dos cortes que ninguno cubre se avisan; cortes seguidos no avisan", {
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_false(any(grepl("no entran en ningún corte", unlist(g$avisos))))
  # Rojo sin el aviso: entre el 25 y el 29 de noviembre quedan tres días sin corte, y entre el 1 y el 3 de diciembre, uno.
  sid2 <- .tsup_sesion(); on.exit(session_delete(sid2), add = TRUE)
  .tsup_put(sid2, list(.tsup_corte("2026-11-23", "2026-11-25"), .tsup_corte("2026-11-29", "2026-12-01"),
                       .tsup_corte("2026-12-03", "2026-12-04"), .tsup_corte("2026-12-10", "2026-12-11")), rev = 0L)
  g2 <- collection_telefonica_supervision_get(sid2, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(unlist(g2$avisos), c(
    "Las encuestas del 26 al 28 nov no entran en ningún corte: quedan entre el Corte I y el Corte II.",
    "Las encuestas del 2 dic no entran en ningún corte: quedan entre el Corte II y el Corte III.",
    "Las encuestas del 5 al 9 dic no entran en ningún corte: quedan entre el Corte III y el Corte IV."))
})

test_that("un lote que Monitoreo manda sin corte de Material es un corte más: se lista, se arma y queda generado", {
  # Decisión de Gonzalo (2026-12-09): Monitoreo manda los cortes; Material los toma de insumo. Rojo sin el cambio:
  # el lote sin corte_id no aparecía en la Supervisión de la telefónica.
  sin_corte <- .tsup_ronda(numero = 2L, corte_id = "", desde = "", hasta = "")
  sin_corte$casos$`Fecha Kobo` <- c("2026-12-02", "2026-12-01", "2026-12-03")
  sid <- .tsup_sesion(rondas = list(.tsup_ronda(), sin_corte)); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, list(.tsup_corte("2026-11-23", "2026-11-25")), rev = 0L)
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(vapply(g$cortes, `[[`, "", "id"), c("corte-2026-11-23", "lote-ronda-2"))
  expect_identical(vapply(g$cortes, `[[`, "", "origen"), c("material", "monitoreo"))
  expect_identical(vapply(g$cortes, `[[`, "", "nombre"), c("Corte I", "Corte II"))
  k <- g$cortes[[2]]
  expect_identical(c(k$desde, k$hasta), c("2026-12-01", "2026-12-03"))
  expect_identical(k$estado, "lista")
  expect_identical(k$casos, 3L)
  expect_identical(collection_telefonica_supervision_casos(sid, .tsup_tel, "lote-ronda-2")$lote_id, "ronda-2")
  collection_supervision_columnas_put(sid, .tsup_tel, barrido = list("Nombre"))
  r <- collection_telefonica_supervision_excel(sid, .tsup_tel, "lote-ronda-2")
  g2 <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(g2$cortes[[2]]$estado, "generada")
  expect_identical(g2$cortes[[2]]$generada$file_id, r$file_id)
  # Guardar los cortes de Material (la lista entera) no borra lo generado del lote de Monitoreo.
  .tsup_put(sid, list(.tsup_corte("2026-11-23", "2026-11-25"), .tsup_corte("2026-11-26", "2026-11-28")), rev = g2$revision)
  g3 <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(vapply(g3$cortes, `[[`, "", "nombre"), c("Corte I", "Corte II", "Corte III"))
  expect_identical(g3$cortes[[3]]$estado, "generada")
  # Con las fechas del lote, esas mandan sobre las de las llamadas.
  con_fechas <- .tsup_ronda(numero = 3L, corte_id = "", desde = "2026-12-05", hasta = "2026-12-07")
  sid2 <- .tsup_sesion(rondas = list(con_fechas)); on.exit(session_delete(sid2), add = TRUE)
  k2 <- collection_telefonica_supervision_get(sid2, .tsup_tel, hoy = .tsup_hoy)$cortes[[1]]
  expect_identical(c(k2$id, k2$desde, k2$hasta), c("lote-ronda-3", "2026-12-05", "2026-12-07"))
})

test_that("la base de una supervisión por lote de antes queda como la base del corte de su lote", {
  # Decisión de Gonzalo (2026-12-11): la supervisión por lote no es una campaña aparte; su lote es un corte de la
  # telefónica. Rojo sin el cambio: el corte del lote salía "Lista para generar" aunque la base ya existía.
  sin_corte <- .tsup_ronda(numero = 2L, corte_id = "", desde = "2026-12-01", hasta = "2026-12-03")
  sid <- .tsup_sesion(rondas = list(sin_corte)); on.exit(session_delete(sid), add = TRUE)
  .mss_documento_guardar(sid, "supervision.ronda-2", "SUPVIEJO")
  k <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)$cortes[[1]]
  expect_identical(k$id, "lote-ronda-2")
  expect_identical(k$estado, "generada")
  expect_identical(k$generada$spreadsheet_id, "SUPVIEJO")
  expect_identical(k$generada$pestana, "Supervisión ronda-2")
  # Solo se lee: no se guarda como base del corte, así Monitoreo no ve el documento dos veces.
  expect_null(.mts_config(session_get(sid), .tsup_tel)$generadas_lote[["ronda-2"]])
})

test_that("si un lote tiene base de su corte y de una supervisión de antes, Monitoreo lee la del corte", {
  # Rojo si collection_supervision_documentos vuelve a listar primero las supervisiones de antes.
  sin_corte <- .tsup_ronda(numero = 2L, corte_id = "", desde = "2026-12-01", hasta = "2026-12-03")
  sid <- .tsup_sesion(rondas = list(sin_corte)); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$material_campaigns$campaigns[[length(s$material_campaigns$campaigns) + 1L]] <- list(
    id = "supervision.ronda-2", tipo = "supervision", name = "Supervisión del lote 2", archived = FALSE,
    ref = list(store = "monitoreo_supervision_lotes", lote_id = "ronda-2"))
  .session_env[[sid]] <- s
  .mss_documento_guardar(sid, "supervision.ronda-2", "VIEJO")
  .mts_marcar_generada(sid, .tsup_tel, "lote-ronda-2", list(tipo = "sheets", spreadsheet_id = "DELCORTE",
                                                            pestana = "Supervisión Corte I", lote_id = "ronda-2", en = "2026-12-04T10:00:00Z"))
  docs <- .msdm_documentos(session_get(sid))
  expect_identical(docs[["ronda-2"]]$spreadsheet_id, "DELCORTE")
  expect_setequal(vapply(collection_supervision_documentos(session_get(sid)), `[[`, "", "spreadsheet_id"), c("DELCORTE", "VIEJO"))
  # El corte muestra su propia base, no la de antes.
  expect_identical(collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)$cortes[[1]]$generada$spreadsheet_id, "DELCORTE")
})

test_that("un corte de Material cuyo lote tenía la base de una supervisión de antes la muestra", {
  # Hallazgo de la revisión del PR 141: el lote con corte_id quedaba fuera y el corte ofrecía generar otra base.
  sid <- .tsup_sesion(rondas = list(.tsup_ronda())); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, list(.tsup_corte("2026-11-23", "2026-11-25")), rev = 0L)
  .mss_documento_guardar(sid, "supervision.ronda-1", "SUPVIEJO")
  k <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)$cortes[[1]]
  expect_identical(k$id, "corte-2026-11-23")
  expect_identical(k$estado, "generada")
  expect_identical(k$generada$spreadsheet_id, "SUPVIEJO")
  # Solo se lee: lo guardado del corte sigue sin base.
  expect_null(.mts_config(session_get(sid), .tsup_tel)$cortes[[1]]$generada)
})

test_that("los sospechosos se eligen por caso, la base sale sin los que quedan fuera y la selección aleatoria no se toca", {
  sid <- .tsup_sesion(list(.tsup_ronda())); on.exit(session_delete(sid), add = TRUE)
  .tsup_put(sid, .tsup_cuatro(), rev = 0L)
  corte <- "corte-2026-11-23"
  marca <- function(r) vapply(r$casos, `[[`, TRUE, "supervisar")
  expect_identical(marca(collection_telefonica_supervision_casos(sid, .tsup_tel, corte)), c(TRUE, TRUE, TRUE))
  r <- collection_telefonica_supervision_elegir(sid, .tsup_tel, corte, list("T002"), FALSE)
  expect_identical(marca(r), c(TRUE, FALSE, TRUE))
  g <- collection_telefonica_supervision_get(sid, .tsup_tel, hoy = .tsup_hoy)
  expect_identical(g$cortes[[1]]$casos, 3L)
  expect_identical(g$cortes[[1]]$fuera, 1L)
  # Guardar otra cosa de los cortes no borra la elección.
  .tsup_put(sid, libro = "dentro"); .tsup_put(sid, libro = "aparte")
  expect_identical(.mts_contexto_base(sid, .tsup_tel, corte)$lote$casos |> vapply(`[[`, "", "llave"), c("T001", "T003"))
  expect_identical(collection_telefonica_supervision_excel(sid, .tsup_tel, corte)$casos, 2L)
  # Ni la selección aleatoria, ni los marcados, ni un caso ajeno.
  for (ll in c("T001", "T003", "T999")) {
    expect_identical(.tsup_code(collection_telefonica_supervision_elegir(sid, .tsup_tel, corte, list(ll), FALSE)),
                     "E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA")
  }
  expect_identical(marca(collection_telefonica_supervision_elegir(sid, .tsup_tel, corte, list("T002"), TRUE)), c(TRUE, TRUE, TRUE))
  expect_identical(.tsup_code(collection_telefonica_supervision_elegir(sid, .tsup_tel, "corte-2026-11-26", list("T002"), FALSE)),
                   "E_COLLECTION_TELEFONICA_SUPERVISION_SIN_SELECCION")
  # Con la base ya en Sheets la elección no llegaría al supervisor.
  .mts_marcar_generada(sid, .tsup_tel, corte, list(tipo = "sheets", spreadsheet_id = "SUP1"))
  expect_identical(.tsup_code(collection_telefonica_supervision_elegir(sid, .tsup_tel, corte, list("T002"), FALSE)),
                   "E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_EN_USO")
})

test_that("la base en Excel sale con los datos del barrido, cruzados por código y no por posición", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  hoja <- list(df = data.frame(Nombre = c("", "Beto"), Status = c("Efectivo", ""), check.names = FALSE, stringsAsFactors = FALSE),
               llave = c("T003", "T001"))
  propios <- list(df = data.frame(Nombre = c("Dora", "Carla", "Otro"), `Teléfono 1` = c("900100002", "900100003", "900100001"),
                                  Status = "No barrido", check.names = FALSE, stringsAsFactors = FALSE),
                  llave = c("T002", "T003", "T001"))
  testthat::local_mocked_bindings(.mtsv_hoja = function(...) hoja, .mtca_casos = function(...) propios)
  r <- collection_telefonica_supervision_excel(sid, .tsup_tel, "corte-2026-11-23")
  path <- session_get(sid)$files[[r$file_id]]$path
  t <- openxlsx::read.xlsx(path, sheet = "Supervisión Corte I", check.names = FALSE, sep.names = " ")
  # Lo que el operador corrigió en la hoja manda; lo que falta sale de la base de la campaña.
  expect_identical(t$Nombre, c("Beto", "Dora", "Carla"))
  expect_identical(t[["Teléfono 1"]], c("900100001", "900100002", "900100003"))
  # El status lo pone el operador: sin lectura queda vacío, nunca el valor inicial de Material.
  expect_identical(t$Status, c(NA, NA, "Efectivo"))
  leeme <- openxlsx::read.xlsx(path, sheet = "Léeme", colNames = FALSE)[[1]]
  expect_true(any(grepl("Nombre, Teléfono 1, Status van con los datos del barrido", leeme, fixed = TRUE)))
  expect_false(any(grepl("en gris", leeme, fixed = TRUE)))
})

test_that("sin elección guardada, la base del corte lleva a quién se vuelve a llamar", {
  sid <- .tsup_sesion(); on.exit(session_delete(sid), add = TRUE)
  e <- unlist(collection_supervision_columnas_get(sid, .tsup_tel)$elegidas$barrido)
  expect_true(all(c("Nombre", "Teléfono 1", "Status") %in% e))
  expect_false("Responsable" %in% e)
})

test_that("si Monitoreo nombra los casos por el correlativo del libro, la base se encabeza y se busca por él", {
  sid <- .tsup_con_seleccion(); on.exit(session_delete(sid), add = TRUE)
  s <- session_get(sid)
  s$monitoreo_supervision_rondas$rondas[[1]]$casos$CodPulso <- c("7", "8", "9")
  .session_env[[sid]] <- s
  hoja <- list(df = data.frame(`Cod pulso` = c(9, 8, 7), Nombre = c("Carla", "", "Ana"), check.names = FALSE), llave = c("U-9", "U-8", "U-7"))
  propios <- list(df = data.frame(Nombre = "Beto"), llave = "U-8")
  testthat::local_mocked_bindings(.mtsv_hoja = function(...) hoja, .mtca_casos = function(...) propios)
  r <- collection_telefonica_supervision_excel(sid, .tsup_tel, "corte-2026-11-23")
  t <- openxlsx::read.xlsx(session_get(sid)$files[[r$file_id]]$path, sheet = "Supervisión Corte I", check.names = FALSE, sep.names = " ")
  expect_identical(names(t)[[1]], "Cod pulso")
  expect_identical(t$Nombre, c("Ana", "Beto", "Carla"))
  .tsup_put(sid, libro = "dentro")
  e <- .tsup_doble()
  collection_telefonica_supervision_sheets(sid, .tsup_tel, "corte-2026-11-23")
  fila <- unlist(.tsup_valores(e, "Supervisión Corte I")$valores[[2]])
  # Número, como en el libro, y buscado en la columna A del barrido.
  expect_identical(fila[1], "7")
  expect_identical(fila[4], "=IFERROR(XLOOKUP($A2;'Barrido'!A:A;'Barrido'!C:C;\"\");\"\")")
})

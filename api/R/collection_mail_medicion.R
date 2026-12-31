# =============================================================================
# Material de campo › Correo › Seguimiento: medición de los envíos.
#
# Una sola medición para tres lecturas: el flujo de respuesta (cualquier
# conjunto de campañas en series), la prueba de horarios por recordatorio y la
# prueba de canal (correo personal 80/20). El cálculo vive en
# collection_mail_medicion_calculo.R y la lectura en
# collection_mail_medicion_lectura.R.
#
# Dónde se guarda:
#   state.rds (mail_seguimiento$medicion): catálogo de campañas enviadas,
#     series, recordatorios con las campañas de cada brazo, prueba de canal,
#     encuestas, variable del enlace, dominios institucionales y corte.
#   files/contactos/seguimiento/medicion.rds (datos personales, ADR 0112):
#     asignación importada, destinatarios y clics por campaña y completas, todo
#     por token. Sin correos.
# =============================================================================

.MMED_SCHEMA <- 1L
.MMED_ZIP_SUBDIR <- "seguimiento"

.mmed_cfg_default <- function() {
  list(catalogo = list(), series = list(), recordatorios = list(),
       canal = list(desde = "", campanas = list()),
       encuestas = list(), variable = "", dominios = list(), corte = "",
       leido_en = "", importado = NULL)
}

.mmed_cfg <- function(cfg) {
  m <- cfg$medicion
  base <- .mmed_cfg_default()
  if (!is.list(m)) return(base)
  for (k in names(base)) if (is.null(m[[k]]) && !is.null(base[[k]])) m[[k]] <- base[[k]]
  m
}

.mmed_put_cfg <- function(sid, m) {
  cfg <- .mseg_get(sid)
  cfg$medicion <- m
  .mseg_put(sid, cfg)
  invisible(m)
}

# ---- almacén por persona -----------------------------------------------------------------

.mmed_store_path <- function(session) file.path(.cmail_recipients_root(session), "_seguimiento", "medicion.rds")

.mmed_store_vacio <- function() {
  list(schema = .MMED_SCHEMA, personas = NULL, campanas = list(),
       completas = data.frame(token = character(0), fin = numeric(0), stringsAsFactors = FALSE))
}

.mmed_store_load <- function(session) {
  p <- .mmed_store_path(session)
  if (is.null(session$dir) || !file.exists(p)) return(.mmed_store_vacio())
  s <- tryCatch(readRDS(p), error = function(e) NULL)
  if (!.mmed_store_ok(s)) return(.mmed_store_vacio())
  s
}

.mmed_store_save <- function(session, store) {
  p <- .mmed_store_path(session)
  dir.create(dirname(p), recursive = TRUE, showWarnings = FALSE)
  saveRDS(store, p)
  invisible(store)
}

.mmed_store_ok <- function(s) is.list(s) && identical(as.integer(s$schema %||% 0L), .MMED_SCHEMA) && is.list(s$campanas)

#' Empaca el almacén de la medición en el .pulso (lo llama .cmail_contactos_pack).
#' @keywords internal
.mmed_store_pack <- function(session, stage_dir, dir_contactos) {
  src <- .mmed_store_path(session)
  if (is.null(session$dir) || !file.exists(src)) return(NULL)
  s <- tryCatch(readRDS(src), error = function(e) NULL)
  if (!.mmed_store_ok(s)) return(NULL)
  dst_dir <- file.path(stage_dir, "files", dir_contactos, .MMED_ZIP_SUBDIR)
  dir.create(dst_dir, recursive = TRUE, showWarnings = FALSE)
  dst <- file.path(dst_dir, "medicion.rds")
  saveRDS(s, dst, version = 3, compress = "xz")
  list(path = paste0("files/", dir_contactos, "/", .MMED_ZIP_SUBDIR, "/medicion.rds"), campaign_id = "",
       sensitivity = "personal_data", rows = as.integer(NROW(s$personas)),
       sha256 = paste0("sha256:", tolower(digest::digest(file = dst, algo = "sha256"))))
}

#' Lo restaura al abrir un .pulso (lo llama .cmail_contactos_unpack).
#' @keywords internal
.mmed_store_unpack <- function(stage_dir, session, dir_contactos) {
  f <- file.path(stage_dir, "files", dir_contactos, .MMED_ZIP_SUBDIR, "medicion.rds")
  if (!file.exists(f) || is.null(session$dir) || isTRUE(is_public_mode())) return(FALSE)
  s <- tryCatch(readRDS(f), error = function(e) NULL)
  if (!.mmed_store_ok(s)) {
    message("[collection_mail] la medición de envíos del .pulso no se pudo leer: se omite")
    return(FALSE)
  }
  .mmed_store_save(session, s)
  TRUE
}

# ---- asignación importada ----------------------------------------------------------------

.mmed_norm_col <- function(x) gsub("[^a-z0-9]+", "_", tolower(stringi::stri_trans_general(trimws(x), "Latin-ASCII")))

.mmed_buscar_col <- function(nombres, candidatos) {
  n <- .mmed_norm_col(nombres)
  for (c in candidatos) { i <- match(c, n); if (!is.na(i)) return(nombres[[i]]) }
  NULL
}

# "Correo personal" / "personal" / "80" -> "personal"; "Control" -> "control".
.mmed_brazo_canal <- function(x) {
  v <- tolower(stringi::stri_trans_general(trimws(as.character(x)), "Latin-ASCII"))
  v[is.na(v)] <- ""
  ifelse(grepl("control", v), "control", ifelse(grepl("personal|tratamiento|^80", v), "personal", ""))
}

#' Normaliza una tabla de asignación. Puro.
#'
#' Columnas reconocidas (sin importar mayúsculas ni tildes): token o id
#' (obligatoria), publico, estrato, grupo, brazo. Un grupo vacío o que dice
#' "fuera" deja a la persona fuera de la prueba de horarios.
#' @keywords internal
.mmed_asignacion_normalizar <- function(df) {
  df <- as.data.frame(df, stringsAsFactors = FALSE)
  col_tk <- .mmed_buscar_col(names(df), c("token", "id", "t", "codigo", "id_enlace"))
  if (is.null(col_tk)) {
    stop_api(422, "E_MAIL_MEDICION_ASIGNACION", "La base necesita una columna \"token\" o \"id\" con el código del enlace personal.")
  }
  col_pu <- .mmed_buscar_col(names(df), c("publico", "actor", "audiencia"))
  col_es <- .mmed_buscar_col(names(df), c("estrato"))
  col_gr <- .mmed_buscar_col(names(df), c("grupo", "grupo_horario", "brazo_horario"))
  col_br <- .mmed_buscar_col(names(df), c("brazo", "brazo_canal", "canal"))
  tk <- trimws(as.character(df[[col_tk]]))
  pu <- if (is.null(col_pu)) rep("", nrow(df)) else trimws(as.character(df[[col_pu]]))
  gr <- if (is.null(col_gr)) rep(NA_character_, nrow(df)) else trimws(as.character(df[[col_gr]]))
  out <- data.frame(
    token = tk, publico = ifelse(is.na(pu) | !nzchar(pu), "Sin público", pu),
    estrato = if (is.null(col_es)) rep("", nrow(df)) else as.character(df[[col_es]]),
    grupo = gr,
    en_prueba = if (is.null(col_gr)) rep(NA, nrow(df)) else !is.na(gr) & nzchar(gr) & !grepl("fuera", gr, ignore.case = TRUE),
    brazo_canal = if (is.null(col_br)) rep("", nrow(df)) else .mmed_brazo_canal(df[[col_br]]),
    stringsAsFactors = FALSE
  )
  out <- out[!is.na(out$token) & nzchar(out$token), , drop = FALSE]
  dup <- duplicated(out$token)
  list(personas = out[!dup, , drop = FALSE], duplicados = sum(dup),
       columnas = list(token = col_tk, publico = col_pu %||% "", estrato = col_es %||% "", grupo = col_gr %||% "", brazo = col_br %||% ""))
}

# Une una asignación nueva con la guardada: la nueva manda en las columnas que trae.
.mmed_asignacion_unir <- function(vieja, nueva, columnas) {
  if (is.null(vieja) || !nrow(vieja)) return(nueva)
  todos <- unique(c(vieja$token, nueva$token))
  base <- vieja[match(todos, vieja$token), , drop = FALSE]
  base$token <- todos
  i <- match(todos, nueva$token)
  hay <- !is.na(i)
  for (col in c("publico", "estrato", "grupo", "en_prueba", "brazo_canal")) {
    trae <- switch(col, publico = nzchar(columnas$publico), estrato = nzchar(columnas$estrato),
                   grupo = nzchar(columnas$grupo), en_prueba = nzchar(columnas$grupo), brazo_canal = nzchar(columnas$brazo))
    if (trae) base[[col]][hay] <- nueva[[col]][i[hay]]
  }
  base$publico[is.na(base$publico)] <- "Sin público"
  base$brazo_canal[is.na(base$brazo_canal)] <- ""
  base
}

#' `POST /api/recopiladores/mail-seguimiento/medicion/importar`: asignación
#' hecha fuera de la app (CSV, XLSX o RDS), por token.
#' @keywords internal
collection_mail_medicion_importar <- function(sid, file_raw = NULL, file_name = NULL, content_base64 = NULL) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  if (is.null(file_raw) && nzchar(as.character(content_base64 %||% "")[1])) {
    file_raw <- tryCatch(jsonlite::base64_dec(as.character(content_base64)[1]),
                         error = function(e) stop_api(400, "E_MAIL_MEDICION_ASIGNACION", "El archivo no llegó bien codificado."))
  }
  if (!is.raw(file_raw) || !length(file_raw)) stop_api(400, "E_MAIL_MEDICION_ASIGNACION", "Falta el archivo de la asignación.")
  nombre <- as.character(file_name %||% "asignacion.csv")[1]
  ext <- tolower(tools::file_ext(nombre))
  df <- if (identical(ext, "rds")) {
    tmp <- tempfile(fileext = ".rds"); on.exit(unlink(tmp), add = TRUE); writeBin(file_raw, tmp)
    x <- tryCatch(readRDS(tmp), error = function(e) NULL)
    if (!is.data.frame(x)) stop_api(422, "E_MAIL_MEDICION_ASIGNACION", "El RDS no trae una tabla.")
    x
  } else {
    .cmail_read_table(file_raw, nombre)$df
  }
  norm <- .mmed_asignacion_normalizar(df)
  store <- .mmed_store_load(session)
  store$personas <- .mmed_asignacion_unir(store$personas, norm$personas, norm$columnas)
  .mmed_store_save(session, store)
  .cmail_contactos_touch(sid)
  m <- .mmed_cfg(.mseg_get(sid))
  m$importado <- list(archivo = basename(nombre), filas = nrow(norm$personas), duplicados = norm$duplicados,
                      columnas = norm$columnas, en = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))
  .mmed_put_cfg(sid, m)
  p <- norm$personas
  list(ok = TRUE, filas = nrow(p), duplicados = norm$duplicados, columnas = norm$columnas,
       publicos = as.list(table(p$publico)),
       en_prueba = sum(p$en_prueba %in% TRUE), brazo_personal = sum(p$brazo_canal == "personal"),
       brazo_control = sum(p$brazo_canal == "control"))
}

# ---- personas desde las campañas de la app ---------------------------------------------------

# Personas de las campañas de Mailchimp de la app: token, público, grupo de
# horario y brazo del correo personal.
.mmed_personas_app <- function(session) {
  filas <- lapply(.mseg_campanas_mc(session), function(c) {
    store <- .cmail_recipients_load(session, c$campaign_id)
    tokens <- store$tokens %||% character(0)
    if (!length(tokens)) return(NULL)
    gh <- store$grupo_horario %||% character(0)
    sc <- store$segundo_correo
    brazo <- if (is.data.frame(sc) && nrow(sc)) stats::setNames(sc$brazo, sc$clave) else character(0)
    claves <- names(tokens)
    data.frame(token = unname(tokens), publico = .mseg_publico(c), estrato = "",
               grupo = ifelse(claves %in% names(gh), unname(gh[claves]), NA_character_),
               en_prueba = ifelse(claves %in% names(gh), TRUE, NA),
               brazo_canal = ifelse(claves %in% names(brazo), .mmed_brazo_canal(brazo[claves]), ""),
               stringsAsFactors = FALSE)
  })
  d <- do.call(rbind, Filter(Negate(is.null), filas))
  if (is.null(d)) return(.mmed_vacias()$personas)
  d[!duplicated(d$token), c("token", "publico", "grupo", "en_prueba", "brazo_canal"), drop = FALSE]
}

# Completas guardadas por "Quién respondió" en las campañas de la app.
.mmed_completas_app <- function(session) {
  filas <- lapply(.mseg_campanas_mc(session), function(c) {
    store <- .cmail_recipients_load(session, c$campaign_id)
    ce <- store$completo_en %||% character(0); tokens <- store$tokens %||% character(0)
    if (!length(ce) || !length(tokens)) return(NULL)
    k <- intersect(names(ce), names(tokens))
    data.frame(token = unname(tokens[k]), fin = as.numeric(.mmed_tiempos(unname(ce[k]))), stringsAsFactors = FALSE)
  })
  d <- do.call(rbind, Filter(Negate(is.null), filas))
  if (is.null(d)) return(data.frame(token = character(0), fin = numeric(0)))
  d[!is.na(d$fin), , drop = FALSE]
}

# ---- las cinco tablas del cálculo --------------------------------------------------------

#' Arma las tablas del cálculo desde la sesión. La asignación importada manda
#' sobre la de la app; las completas leídas de SurveyMonkey se unen con las de
#' "Quién respondió" (vale la primera de cada persona).
#' @keywords internal
.mmed_datos <- function(session, m, store = .mmed_store_load(session)) {
  v <- .mmed_vacias()
  cat <- m$catalogo %||% list()
  v$envios <- data.frame(
    campana = vapply(cat, function(c) .mseg_chr(c$id), ""),
    titulo = vapply(cat, function(c) .mseg_chr(c$titulo), ""),
    enviado = .mmed_tiempos(vapply(cat, function(c) .mseg_chr(c$enviado), "")),
    stringsAsFactors = FALSE)
  if (!nrow(v$envios)) v$envios <- .mmed_vacias()$envios
  dominios_vistos <- unlist(lapply(store$campanas, function(x) x$recibidos$dominio))
  inst <- .mmed_dominios_inferir(dominios_vistos, m$dominios)
  via_de <- function(dom) ifelse(dom %in% inst, "institucional", "personal")
  rec <- lapply(names(store$campanas), function(id) {
    r <- store$campanas[[id]]$recibidos
    if (!NROW(r)) return(NULL)
    r <- r[nzchar(r$token), , drop = FALSE]
    data.frame(campana = rep(id, nrow(r)), token = r$token, via = via_de(r$dominio), stringsAsFactors = FALSE)
  })
  rec <- do.call(rbind, Filter(Negate(is.null), rec))
  if (!is.null(rec)) v$recibidos <- rec
  cl <- lapply(names(store$campanas), function(id) {
    r <- store$campanas[[id]]$clics
    if (!NROW(r)) return(NULL)
    r <- r[!is.na(r$token) & nzchar(r$token) & !is.na(r$t), , drop = FALSE]
    data.frame(campana = rep(id, nrow(r)), token = r$token, t = as.POSIXct(r$t, origin = "1970-01-01", tz = "UTC"),
               via = via_de(r$dominio), stringsAsFactors = FALSE)
  })
  cl <- do.call(rbind, Filter(Negate(is.null), cl))
  if (!is.null(cl)) v$clics <- cl
  cp <- rbind(store$completas[, c("token", "fin"), drop = FALSE], .mmed_completas_app(session))
  cp <- cp[!is.na(cp$fin) & nzchar(cp$token), , drop = FALSE]
  cp <- cp[order(cp$fin), , drop = FALSE]
  cp <- cp[!duplicated(cp$token), , drop = FALSE]
  v$completas <- data.frame(token = cp$token, fin = as.POSIXct(cp$fin, origin = "1970-01-01", tz = "UTC"), stringsAsFactors = FALSE)
  app <- .mmed_personas_app(session)
  imp <- store$personas
  if (!is.null(imp) && nrow(imp)) {
    imp <- imp[, c("token", "publico", "grupo", "en_prueba", "brazo_canal"), drop = FALSE]
    app <- app[!app$token %in% imp$token, , drop = FALSE]
    v$personas <- rbind(imp, app)
  } else {
    v$personas <- app
  }
  attr(v, "dominios") <- inst
  v
}

# ---- configuración -----------------------------------------------------------------------

.mmed_ids <- function(x) {
  v <- trimws(as.character(unlist(x %||% list())))
  unique(v[!is.na(v) & grepl("^[A-Za-z0-9]{6,20}$", v)])
}

.mmed_texto <- function(x, max = 80L) {
  v <- trimws(as.character(unlist(x %||% ""))[1]); if (is.na(v)) v <- ""
  substr(gsub("[\r\n\t]+", " ", v), 1L, max)
}

.mmed_series_normalizar <- function(series) {
  out <- lapply(series %||% list(), function(s) {
    if (!is.list(s)) return(NULL)
    nombre <- .mmed_texto(s$nombre)
    ids <- .mmed_ids(s$campanas)
    if (!nzchar(nombre) || !length(ids)) return(NULL)
    via <- .mmed_texto(s$via); if (!via %in% c("", "institucional", "personal")) via <- ""
    id <- .mmed_texto(s$id, 60L); if (!nzchar(id)) id <- paste0("s", substr(digest::digest(c(nombre, ids)), 1, 8))
    list(id = id, nombre = nombre, campanas = I(ids), via = via, publico = .mmed_texto(s$publico))
  })
  Filter(Negate(is.null), out)
}

.mmed_recordatorios_normalizar <- function(recs) {
  out <- lapply(recs %||% list(), function(r) {
    if (!is.list(r)) return(NULL)
    brazos <- lapply((r$brazos %||% list())[seq_len(min(2L, length(r$brazos %||% list())))], function(b) {
      list(nombre = .mmed_texto(b$nombre, 40L), campanas = I(.mmed_ids(b$campanas)))
    })
    while (length(brazos) < 2L) brazos[[length(brazos) + 1L]] <- list(nombre = "", campanas = I(character(0)))
    ronda <- suppressWarnings(as.integer(unlist(r$ronda %||% NA)[1]))
    list(ronda = ronda, etiqueta = .mmed_texto(r$etiqueta, 40L) %||% "", brazos = brazos, cruce = isTRUE(r$cruce))
  })
  out <- Filter(Negate(is.null), out)
  out[order(vapply(out, function(r) if (is.na(r$ronda)) 999L else r$ronda, 0L))]
}

#' `PUT /api/recopiladores/mail-seguimiento/medicion`: guarda lo que llega.
#' @keywords internal
collection_mail_medicion_config <- function(sid, series = NULL, recordatorios = NULL, canal = NULL, encuestas = NULL,
                                            variable = NULL, dominios = NULL, corte = NULL) {
  .cmail_contactos_assert_local()
  m <- .mmed_cfg(.mseg_get(sid))
  if (!is.null(series)) m$series <- .mmed_series_normalizar(series)
  if (!is.null(recordatorios)) m$recordatorios <- .mmed_recordatorios_normalizar(recordatorios)
  if (!is.null(canal)) {
    desde <- .mmed_texto(canal$desde, 40L)
    if (nzchar(desde) && is.na(.mph_programado_time(desde))) {
      stop_api(422, "E_MAIL_MEDICION_INPUT", "La fecha del primer envío al correo personal no se entiende (AAAA-MM-DDTHH:MM).")
    }
    m$canal <- list(desde = desde, campanas = I(.mmed_ids(canal$campanas)))
  }
  if (!is.null(encuestas)) m$encuestas <- I(unique(gsub("\\D", "", .mmed_ids(encuestas))))
  if (!is.null(variable)) {
    v <- .mmed_texto(variable, 30L)
    if (nzchar(v) && !grepl("^[A-Za-z][A-Za-z0-9_]{0,29}$", v)) stop_api(422, "E_MAIL_MEDICION_INPUT", "La variable del enlace es un nombre simple, como t o id.")
    m$variable <- v
  }
  if (!is.null(dominios)) {
    d <- tolower(trimws(as.character(unlist(dominios)))); d <- d[nzchar(d) & grepl("^[a-z0-9.-]+\\.[a-z]{2,}$", d)]
    m$dominios <- I(unique(d))
  }
  if (!is.null(corte)) {
    c <- .mmed_texto(corte, 40L)
    if (nzchar(c) && is.na(.mph_programado_time(c))) stop_api(422, "E_MAIL_MEDICION_INPUT", "El corte no se entiende (AAAA-MM-DDTHH:MM).")
    m$corte <- c
  }
  .mmed_put_cfg(sid, m)
  collection_mail_medicion_estado(sid)
}

#' `POST .../medicion/desde-plan`: recordatorios desde el plan de la prueba de
#' horarios (borradores creados aquí), un brazo por grupo.
#' @keywords internal
collection_mail_medicion_desde_plan <- function(sid) {
  .cmail_contactos_assert_local()
  h <- .mph_cfg(.mseg_get(sid))
  con <- Filter(function(f) nzchar(.mseg_chr(f$mailchimp_id)), h$plan)
  if (!length(con)) stop_api(409, "E_MAIL_MEDICION_SIN_PLAN", "El plan de la prueba de horarios no tiene campañas de Mailchimp todavía.")
  rondas <- sort(unique(vapply(con, function(f) as.integer(f$ronda), 0L)))
  recs <- lapply(rondas, function(k) {
    fs <- Filter(function(f) as.integer(f$ronda) == k, con)
    ids <- function(g) vapply(Filter(function(f) identical(f$grupo, g), fs), function(f) .mseg_chr(f$mailchimp_id), "")
    list(ronda = k, etiqueta = sprintf("R%d", k),
         brazos = list(list(nombre = "", campanas = ids("A")), list(nombre = "", campanas = ids("B"))))
  })
  m <- .mmed_cfg(.mseg_get(sid))
  m$recordatorios <- .mmed_recordatorios_normalizar(recs)
  .mmed_put_cfg(sid, m)
  collection_mail_medicion_estado(sid)
}

# ---- lectura (job) -----------------------------------------------------------------------

.mmed_referidas <- function(m) {
  unique(c(unlist(lapply(m$series, function(s) s$campanas)),
           unlist(lapply(m$recordatorios, function(r) lapply(r$brazos, function(b) b$campanas))),
           unlist(m$canal$campanas)))
}

#' `POST .../medicion/leer`: lanza la lectura. Lee las campañas usadas en
#' series, recordatorios o canal que todavía no se leyeron, más las enviadas en
#' los últimos días (siguen llegando clics); con `todas`, relee todas.
#' @keywords internal
collection_mail_medicion_leer_submit <- function(sid, todas = FALSE) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  cfg <- .mseg_get(sid)
  m <- .mmed_cfg(cfg)
  list_id <- .mseg_chr(cfg$list_id)
  if (!nzchar(list_id)) stop_api(409, "E_MAIL_MEDICION_SIN_AUDIENCIA", "Elige la audiencia de Mailchimp en Entrega, pestaña Audiencia.")
  key <- .connections_token_require("mailchimp", sid)
  store <- .mmed_store_load(session)
  ref <- .mmed_referidas(m)
  leidas <- names(store$campanas)
  recientes <- vapply(m$catalogo, function(c) {
    t <- .mmed_tiempos(.mseg_chr(c$enviado)); !is.na(t) && difftime(Sys.time(), t, units = "days") < .MMED_RELEER_DIAS
  }, TRUE)
  recientes <- vapply(m$catalogo, function(c) .mseg_chr(c$id), "")[recientes]
  pedir <- if (isTRUE(todas)) ref else unique(c(setdiff(ref, leidas), intersect(ref, recientes)))
  encuestas <- unlist(m$encuestas)
  if (!length(encuestas)) {
    encuestas <- unique(unlist(lapply(names(cfg$encuestas %||% list()), function(id) .mseg_chr(cfg$encuestas[[id]]))))
    encuestas <- encuestas[grepl("^[0-9]+$", encuestas)]
  }
  sm <- if (length(encuestas)) tryCatch(.connections_token_require("surveymonkey", sid), error = function(e) "") else ""
  input <- list(key = key, list_id = list_id, campanas = pedir, leidas = leidas, todas = isTRUE(todas),
                encuestas = encuestas, sm_token = sm,
                variable = .mseg_chr(m$variable, .CMAIL_ENLACE_VARIABLE_DEFAULT))
  out <- .mc_job_submit(sid, "recopiladores.mail_medicion_leer", "collection_mail_medicion_leer_job", input,
                        on_complete = .mmed_leer_hook(sid))
  out$campanas <- length(pedir)
  out$encuestas <- length(encuestas)
  out
}

.mmed_leer_hook <- function(sid) {
  function(j) {
    res <- j$result_data
    if (!is.list(res) || !isTRUE(res$ok)) return(res)
    .mmed_aplicar_lectura(sid, res)
    list(ok = TRUE, campanas = length(res$campanas), completas = NROW(res$completas), catalogo = length(res$catalogo),
         leido_en = res$leido_en)
  }
}

#' Guarda lo leído en el almacén y en el catálogo. @keywords internal
.mmed_aplicar_lectura <- function(sid, res) {
  session <- session_get(sid)
  store <- .mmed_store_load(session)
  for (id in names(res$campanas)) {
    store$campanas[[id]] <- list(recibidos = res$campanas[[id]]$recibidos, clics = res$campanas[[id]]$clics,
                                 leido_en = res$leido_en)
  }
  if (is.data.frame(res$completas)) store$completas <- res$completas
  .mmed_store_save(session, store)
  .cmail_contactos_touch(sid)
  m <- .mmed_cfg(.mseg_get(sid))
  if (length(res$catalogo)) m$catalogo <- res$catalogo
  m$leido_en <- res$leido_en
  .mmed_put_cfg(sid, m)
  invisible(TRUE)
}

# ---- estado ------------------------------------------------------------------------------

#' `GET .../medicion`: configuración y resumen de lo leído (sin datos personales).
#' @keywords internal
collection_mail_medicion_estado <- function(sid) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  m <- .mmed_cfg(.mseg_get(sid))
  store <- .mmed_store_load(session)
  cat <- lapply(m$catalogo, function(c) {
    id <- .mseg_chr(c$id); x <- store$campanas[[id]]
    t <- .mmed_tiempos(.mseg_chr(c$enviado))
    list(id = id, titulo = .mseg_chr(c$titulo), enviado = .mseg_chr(c$enviado),
         fecha = .mmed_fecha_txt(t), hora = .mmed_hora_txt(t), enviados = as.integer(c$enviados %||% NA),
         leida = !is.null(x), destinatarios = NROW(x$recibidos), clics = NROW(x$clics),
         ronda = .mmed_ronda_de_titulo(.mseg_chr(c$titulo)) %||% NA_character_)
  })
  p <- store$personas
  list(
    ok = TRUE,
    catalogo = rev(cat),
    series = m$series, recordatorios = m$recordatorios, canal = m$canal,
    encuestas = I(as.character(unlist(m$encuestas))), variable = .mseg_chr(m$variable, .CMAIL_ENLACE_VARIABLE_DEFAULT),
    dominios = I(as.character(unlist(m$dominios))), corte = .mseg_chr(m$corte), leido_en = .mseg_chr(m$leido_en),
    importado = m$importado,
    resumen = list(
      personas_importadas = NROW(p),
      # Para la cabecera cuando la asignación vino de fuera de la app (Importar asignación).
      personas_en_prueba = if (NROW(p)) sum(p$en_prueba %in% TRUE) else 0L,
      brazo_personal = if (NROW(p)) sum(p$brazo_canal %in% "personal") else 0L,
      brazo_control = if (NROW(p)) sum(p$brazo_canal %in% "control") else 0L,
      campanas_leidas = length(store$campanas),
      completas = NROW(store$completas),
      referidas = length(.mmed_referidas(m)),
      por_leer = length(setdiff(.mmed_referidas(m), names(store$campanas)))
    )
  )
}

# ---- resultados --------------------------------------------------------------------------

# Sin corte fijado, el corte es la última lectura: los datos no llegan más allá, y un recordatorio
# leído a las pocas horas no se puede dar por cumplido solo porque ya pasó un día.
.mmed_corte <- function(m, ahora = Sys.time()) {
  t <- .mph_programado_time(.mseg_chr(m$corte))
  if (!is.na(t)) return(t)
  leido <- .mmed_tiempos(.mseg_chr(m$leido_en))
  ahora <- as.POSIXct(ahora, tz = "UTC")
  if (length(leido) && !is.na(leido) && leido < ahora) leido else ahora
}

#' Todos los resultados: recordatorios, series, canal, hora del día y conclusiones.
#' @keywords internal
.mmed_resultados <- function(datos, m, corte) {
  at <- .mmed_atribuir(datos)
  recs <- lapply(m$recordatorios %||% list(), function(r) .mmed_recordatorio(r, datos, corte))
  series <- lapply(m$series %||% list(), function(s) .mmed_serie(s, datos, at, corte))
  desde <- .mph_programado_time(.mseg_chr(m$canal$desde))
  canal <- if (!is.na(desde)) .mmed_canal(datos, at, desde, corte) else list(hay = FALSE, motivo = "Falta la fecha del primer envío al correo personal.")
  hdd <- .mmed_hora_del_dia(datos, desde = NULL, corte = corte)
  analisis <- .mmed_analisis(recs, m$recordatorios %||% list(), datos, at, corte)
  comparaciones <- if (length(series) >= 2L) {
    lapply(seq_len(length(series) - 1L), function(i) .mmed_comparar_series(series[[i]], series[[length(series)]]))
  } else list()
  list(
    ok = TRUE, corte = format(corte, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    corte_txt = paste(.mmed_fecha_txt(corte), .mmed_hora_txt(corte), sep = ", "),
    recordatorios = recs, series = series, comparaciones = comparaciones, canal = canal, hora_del_dia = hdd,
    # Hasta el corte, como la hora del día: la lectura puede traer completas posteriores.
    atribucion = local({
      ac <- at[as.numeric(at$fin) <= as.numeric(corte), , drop = FALSE]
      list(completas = nrow(ac), por_clic = sum(ac$tipo == "clic"), sin_clic = sum(ac$tipo == "sin_clic"),
           sin_envio = sum(ac$tipo == "sin_envio"))
    }),
    dominios = I(attr(datos, "dominios") %||% character(0)),
    analisis = analisis,
    conclusiones = I(.mmed_conclusiones(recs, canal, series, hdd, analisis))
  )
}

#' `GET .../medicion/resultados`. @keywords internal
collection_mail_medicion_resultados <- function(sid, ahora = Sys.time()) {
  .cmail_contactos_assert_local()
  session <- session_get(sid)
  m <- .mmed_cfg(.mseg_get(sid))
  .mmed_resultados(.mmed_datos(session, m), m, .mmed_corte(m, ahora))
}

#' `POST .../medicion/series-rapidas`: propone series (no las guarda). @keywords internal
collection_mail_medicion_series_rapidas <- function(sid, campanas = NULL, por = NULL) {
  .cmail_contactos_assert_local()
  por <- .mmed_texto(por, 20L)
  if (!por %in% c("via", "publico", "recordatorio", "hora", "dia")) {
    stop_api(422, "E_MAIL_MEDICION_INPUT", "Agrupa por dirección, público, recordatorio, hora o día.")
  }
  session <- session_get(sid)
  m <- .mmed_cfg(.mseg_get(sid))
  datos <- .mmed_datos(session, m)
  rondas <- unlist(lapply(m$recordatorios, function(r) {
    ids <- unlist(lapply(r$brazos, function(b) b$campanas))
    stats::setNames(rep(r$etiqueta %||% sprintf("R%s", r$ronda), length(ids)), ids)
  }))
  list(ok = TRUE, series = .mmed_series_rapidas(.mmed_ids(campanas), por, datos, rondas %||% character(0)))
}

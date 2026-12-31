# =============================================================================
# router_monitoreo_mailchimp.R — Monitoreo › Avance › Correo
#
#   GET  /api/monitoreo/mailchimp/estado       reporte por público y por envío
#   GET  /api/monitoreo/mailchimp/bajas        códigos con baja del correo
#   GET  /api/monitoreo/mailchimp/audiencias   audiencias de la cuenta conectada
#   POST /api/monitoreo/mailchimp/config       {list_id}: la audiencia del estudio
#   POST /api/monitoreo/mailchimp/sync         lee Mailchimp en un job (solo GET)
#
# El snapshot vive en `s$monitoreo_mailchimp` y viaja en el `.pulso` sin
# correos: solo tokens y conteos. La lectura está en
# `monitoreo_mailchimp_lectura.R` y el cálculo en `monitoreo_mailchimp_modelo.R`.
# =============================================================================

.mcm_snapshot_vacio <- function(list_id = "") {
  list(schema = "monitoreo_mailchimp_v1", list_id = list_id, leido_at = "", envios = list(),
       personas = .mcm_personas_vacias(), bajas = NULL, quejas = NULL, limpiados = NULL)
}

.mcm_snapshot <- function(sid) {
  snap <- session_get(sid)$monitoreo_mailchimp
  if (!is.list(snap) || !identical(snap$schema, "monitoreo_mailchimp_v1")) .mcm_snapshot_vacio() else snap
}

# El universo de Monitoreo ya cruzado, del tablero de Consultas que deja el
# warmup en la sesión. Si todavía no está, devuelve NULL: recalcular el cruce
# aquí bloqueaba el hilo de la API minutos con 45 mil contactos, y la vista
# prefiere decir «preparando» y volver a pedir.
.mcm_case_rollup <- function(sid) {
  s <- session_get(sid)
  # Con el token de Mailchimp como llave cuando la base lo trae (monitoreo_mailchimp_universo.R).
  rollup <- .mcm_rollup_de_sesion(s)
  if (!is.null(rollup)) return(rollup)
  data <- s$monitoreo_snapshot$data
  # Sin corte no hay nada que esperar: universo vacío, no «preparando».
  if (!is.data.frame(data) || !nrow(data)) return(list())
  NULL
}

.mcm_preparando_aviso <- "Monitoreo está preparando el cruce del universo; en unos minutos aparecen los públicos."

monitoreo_mailchimp_estado <- function(sid) {
  snap <- .mcm_snapshot(sid)
  conectado <- nzchar(.connections_token_state("mailchimp", sid)$token)
  rollup <- .mcm_case_rollup(sid)
  base <- list(ok = TRUE, conectado = conectado, list_id = .mcm_chr(snap$list_id), leido_at = .mcm_chr(snap$leido_at),
               preparando = is.null(rollup))
  if (is.null(rollup)) {
    return(c(base, list(publicos = list(), envios = list(), invalidos = list(total = 0L, por_actor = list(), filas = list()),
                        umbrales = .MCM_UMBRALES, avisos = list(.mcm_preparando_aviso))))
  }
  # El grupo de control de Material se lee como segmento propio (collection_mail_reglas.R).
  control <- collection_mail_reglas_tokens_control(session_get(sid))
  # Qué envío del plan de Material de campo es cada campaña (collection_mail_mailchimp_envios.R).
  registro <- .mc_envios_registro(session_get(sid))
  m <- monitoreo_mailchimp_modelo(snap, rollup, control_tokens = control, registro = registro)
  m$avisos <- c(m$avisos, .mcm_aviso_sin_lista(m, session_get(sid)))
  c(base, m)
}

monitoreo_mailchimp_audiencias <- function(sid) {
  key <- .connections_token_state("mailchimp", sid)$token
  if (!nzchar(key)) return(list(ok = TRUE, conectado = FALSE, audiencias = list()))
  list(ok = TRUE, conectado = TRUE, audiencias = mailchimp_api_lists(key))
}

monitoreo_mailchimp_config <- function(sid, list_id) {
  list_id <- trimws(.mcm_chr(list_id))
  if (!grepl("^[A-Za-z0-9]{2,32}$", list_id)) {
    stop_api(400, "E_MONITOREO_MAILCHIMP_AUDIENCIA", "Elige una audiencia de Mailchimp válida.")
  }
  snap <- .mcm_snapshot(sid)
  # Otra audiencia es otro estudio: lo leído de la anterior ya no aplica.
  if (!identical(.mcm_chr(snap$list_id), list_id)) session_set(sid, "monitoreo_mailchimp", .mcm_snapshot_vacio(list_id))
  monitoreo_mailchimp_estado(sid)
}

monitoreo_mailchimp_sync_submit <- function(sid) {
  key <- .connections_token_require("mailchimp", sid)
  snap <- .mcm_snapshot(sid)
  if (!nzchar(.mcm_chr(snap$list_id))) {
    stop_api(400, "E_MONITOREO_MAILCHIMP_AUDIENCIA", "Elige primero la audiencia de Mailchimp del estudio.")
  }
  # Correo (MD5, como el email_id de Mailchimp) -> token del estudio, de las listas de contactos: la lectura
  # asigna a cada destinatario el token del estudio y no el que su ficha tiene hoy (monitoreo_mailchimp_estudio.R).
  s <- session_get(sid)
  mapa <- .mcm_tokens_por_correo(s)
  # La medición de envíos de Material de campo guarda quién recibió y quién hizo clic con los tokens del momento:
  # vale para los envíos que la relectura ya no puede atribuir.
  medicion <- tryCatch(lapply(.mmed_store_load(s)$campanas, function(x) x[intersect(names(x), c("recibidos", "clics", "leido_en"))]),
                       error = function(e) list())
  input <- list(mc_key = key, list_id = snap$list_id, previo = snap, tokens_por_correo = mapa,
                llaves_del_estudio = .mcm_llaves_del_estudio(s, mapa), medicion = medicion)
  .mc_job_submit(sid, "monitoreo.mailchimp_sync", "monitoreo_mailchimp_sync_job", input,
                 on_complete = .mcm_sync_hook(sid, snap$list_id))
}

# Al cosechar el job, en el proceso de la API: el resultado reemplaza el
# snapshot si la audiencia sigue siendo la misma.
.mcm_sync_hook <- function(sid, list_id) {
  function(j) {
    res <- j$result_data
    # En toda rama sale un resumen: si no, `result_public` conservaría el
    # snapshot completo del worker.
    if (!is.list(res) || !isTRUE(res$ok)) {
      return(list(ok = FALSE, error = if (is.list(res)) res$error else NULL))
    }
    if (!identical(.mcm_chr(.mcm_snapshot(sid)$list_id), list_id)) {
      return(list(ok = FALSE, error = list(code = "E_MONITOREO_MAILCHIMP_AUDIENCIA", status = 409L,
                                           message = "Cambió la audiencia mientras se leía: vuelve a actualizar.")))
    }
    res$ok <- NULL
    session_set(sid, "monitoreo_mailchimp", res)
    # Al navegador va un resumen, no el snapshot con cientos de miles de filas
    # de destinatarios: la vista vuelve a pedir /estado al terminar.
    list(ok = TRUE, envios = length(res$envios %||% list()), leido_at = .mcm_chr(res$leido_at))
  }
}

mount_monitoreo_mailchimp <- function(pr) {
  pr |>
    plumber::pr_get("/api/monitoreo/mailchimp/estado", wrap_endpoint(function(req, res, ...) {
      monitoreo_mailchimp_estado(.monitoreo_session(req, res))
    })) |>
    plumber::pr_get("/api/monitoreo/mailchimp/bajas", wrap_endpoint(function(req, res, ...) {
      monitoreo_mailchimp_bajas(.monitoreo_session(req, res))
    })) |>
    plumber::pr_get("/api/monitoreo/mailchimp/audiencias", wrap_endpoint(function(req, res, ...) {
      monitoreo_mailchimp_audiencias(.monitoreo_session(req, res))
    })) |>
    plumber::pr_post("/api/monitoreo/mailchimp/config", wrap_endpoint(function(req, res, ...) {
      sid <- .monitoreo_session(req, res)
      parsed <- .monitoreo_parse_body(req)
      monitoreo_mailchimp_config(sid, parsed$list_id %||% parsed$listId)
    })) |>
    plumber::pr_post("/api/monitoreo/mailchimp/sync", wrap_endpoint(function(req, res, ...) {
      monitoreo_mailchimp_sync_submit(.monitoreo_session(req, res))
    }))
}

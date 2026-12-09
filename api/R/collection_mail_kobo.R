# =============================================================================
# Material de campo › Correos: encuesta en Kobo (ADR 0150)
#
# Una campaña de correo puede llevar a un formulario de Kobo en lugar de un
# recopilador de SurveyMonkey. El resto del flujo no cambia: Mailchimp envía,
# la app lee quién respondió y le pone la etiqueta "Respondió".
#
#   - Enlace personal. Enketo llena un campo del formulario desde la URL con
#     `d[/<raíz>/<campo>]=<valor>`. La app lo escribe ya codificado
#     (`d%5B%2F<raíz>%2Ft%5D=<token>`), así no depende de cómo trate Mailchimp
#     los corchetes. La raíz es el nodo raíz de la instancia del XForm (en Kobo,
#     el uid del formulario) y se lee del XForm, no se supone.
#   - Revisión del formulario. El campo existe, es oculto o de texto, no está
#     dentro de un grupo (la ruta del enlace cambiaría), la raíz coincide con la
#     de la campaña y el formulario acepta envíos sin iniciar sesión (un
#     formulario nuevo de Kobo pide usuario y contraseña).
#   - Respuestas. Kobo guarda solo envíos terminados: todos cuentan como
#     completos y no hay parciales que contar.
#
# Comprobado el 2026-11-18 contra el servidor EU (ADR 0150, "Comprobación").
# =============================================================================

.CMAIL_KOBO_UID_RE <- "^a[A-Za-z0-9]{10,40}$"
.CMAIL_KOBO_ENKETO_RE <- "^https://(ee(-[a-z]+)?\\.kobotoolbox\\.org|[^/]*enketo[^/]*)/"
.CMAIL_KOBO_TIPOS_CAMPO <- c("hidden", "text")

# Parámetro de la URL que llena `variable` en el formulario de raíz `raiz`.
.cmail_kobo_param <- function(raiz, variable) {
  paste0("d%5B%2F", raiz, "%2F", variable, "%5D")
}

# Patrón del parámetro de Kobo para `variable`, con o sin codificar.
.cmail_kobo_param_re <- function(variable) {
  sprintf("[?&]d(\\[|%%5[Bb])(/|%%2[Ff])[A-Za-z_][A-Za-z0-9_.-]*(/|%%2[Ff])%s(\\]|%%5[Dd])=", variable)
}

# Token del parámetro de Kobo en un texto (o NA).
.cmail_kobo_token_of <- function(x, variable) {
  x <- as.character(x %||% "")[1]
  if (is.na(x)) return(NA_character_)
  m <- regmatches(x, regexpr(paste0(.cmail_kobo_param_re(variable), "[A-Za-z0-9_-]{4,}"), x))
  if (!length(m)) return(NA_character_)
  sub("^.*=", "", m[[1]])
}

.cmail_kobo_es_enketo <- function(url) {
  grepl(.CMAIL_KOBO_ENKETO_RE, as.character(url %||% "")[1], ignore.case = TRUE)
}

# ---- Lecturas puras ----------------------------------------------------------

# Nodo raíz de la instancia de un XForm ("" si no se encuentra).
.cmail_kobo_xml_raiz <- function(xml) {
  xml <- as.character(xml %||% "")[1]
  m <- regmatches(xml, regexec("<instance>\\s*<([A-Za-z_][A-Za-z0-9_.-]*)[\\s>/]", xml, perl = TRUE))[[1]]
  if (length(m) < 2L) "" else m[[2]]
}

# Campos de `content$survey` del formulario: nombre, tipo y si está dentro de
# un grupo o de un repeat.
.cmail_kobo_campos <- function(content) {
  filas <- content$survey %||% list()
  nombre <- character(0); tipo <- character(0); en_grupo <- logical(0)
  nivel <- 0L
  for (f in filas) {
    t <- tolower(trimws(as.character(f$type %||% "")[1]))
    if (t %in% c("begin_group", "begin_repeat", "begin group", "begin repeat")) { nivel <- nivel + 1L; next }
    if (t %in% c("end_group", "end_repeat", "end group", "end repeat")) { nivel <- max(0L, nivel - 1L); next }
    n <- as.character(f$name %||% f[["$autoname"]] %||% "")[1]
    if (is.na(n) || !nzchar(n)) next
    nombre <- c(nombre, n); tipo <- c(tipo, t); en_grupo <- c(en_grupo, nivel > 0L)
  }
  data.frame(nombre = nombre, tipo = tipo, en_grupo = en_grupo, stringsAsFactors = FALSE)
}

# ¿Acepta envíos sin iniciar sesión? (permiso add_submissions de AnonymousUser)
.cmail_kobo_anonimo <- function(permisos) {
  for (p in permisos %||% list()) {
    user <- as.character(p$user %||% "")[1]
    perm <- as.character(p$permission %||% "")[1]
    if (grepl("/users/AnonymousUser/?$", user) && grepl("/permissions/add_submissions/?$", perm)) return(TRUE)
  }
  FALSE
}

# Enlace para la campaña: el de "en línea, una vez por persona" si existe.
.cmail_kobo_url_de <- function(links) {
  for (k in c("single_url", "offline_url", "url")) {
    v <- as.character(links[[k]] %||% "")[1]
    if (!is.na(v) && nzchar(v)) return(v)
  }
  ""
}

#' Veredicto puro sobre el formulario de Kobo para la campaña. El mensaje dice
#' la causa y el arreglo; `ok = FALSE` con el primer problema encontrado.
#' @keywords internal
.cmail_kobo_veredicto <- function(variable, info, raiz_campana = NULL) {
  # `causa` dice a la UI qué arreglo ofrecer: "anonimo" se arregla desde la app
  # (`collection_mail_kobo_permitir_anonimo`); el resto, en el formulario.
  no <- function(msg, causa) list(ok = FALSE, mensaje = msg, causa = causa)
  if (!isTRUE(info$activo)) {
    return(no("El formulario no está publicado en Kobo, así que el enlace no abre. Publícalo en Kobo y vuelve a revisar.",
              "no_publicado"))
  }
  campos <- info$campos
  i <- match(variable, campos$nombre)
  if (is.na(i)) {
    return(no(sprintf(paste("El formulario no tiene el campo \"%s\", así que Kobo no guardaría a quién corresponde cada",
                            "respuesta y nadie quedaría como \"Respondió\". Agrégale un campo oculto (tipo hidden)",
                            "llamado \"%s\" y publícalo de nuevo."), variable, variable), "sin_campo"))
  }
  if (!campos$tipo[[i]] %in% .CMAIL_KOBO_TIPOS_CAMPO) {
    return(no(sprintf("El campo \"%s\" es de tipo \"%s\" y el enlace no puede llenarlo. Cámbialo a oculto (hidden) y publica de nuevo.",
                      variable, campos$tipo[[i]]), "tipo_campo"))
  }
  if (isTRUE(campos$en_grupo[[i]])) {
    return(no(sprintf("El campo \"%s\" está dentro de un grupo y el enlace no llega a él. Sácalo del grupo, al inicio del formulario, y publica de nuevo.",
                      variable), "en_grupo"))
  }
  raiz_campana <- as.character(raiz_campana %||% "")[1]
  if (!is.na(raiz_campana) && nzchar(raiz_campana) && !identical(raiz_campana, info$raiz)) {
    return(no(paste("Los enlaces de la campaña se generaron para otro formulario de Kobo. Vuelve a generarlos en",
                    "Contactos › Enlace personal con este formulario."), "otro_formulario"))
  }
  if (!isTRUE(info$anonimo)) {
    return(no(paste("El formulario pide usuario y contraseña de Kobo, y quien abre el correo no los tiene. En Kobo,",
                    "abre el formulario, entra a Configuración › Compartir y activa que se puedan enviar respuestas sin",
                    "iniciar sesión."), "anonimo"))
  }
  list(ok = TRUE, causa = "", mensaje = sprintf("El formulario tiene el campo \"%s\" y acepta respuestas sin iniciar sesión: se sabrá quién respondió.", variable))
}

# Hora de un envío en ISO con zona: `end` del formulario si existe (trae su
# zona); si no, `_submission_time`, que Kobo da en UTC sin zona.
.cmail_kobo_fecha <- function(fila) {
  norm <- function(x) {
    x <- as.character(x %||% "")[1]
    if (is.na(x) || !nzchar(x)) return("")
    x <- sub("\\.[0-9]+", "", x)
    if (!grepl("(Z|[+-][0-9]{2}:?[0-9]{2})$", x)) x <- paste0(x, "Z")
    x
  }
  e <- norm(fila[["end"]])
  if (nzchar(e)) e else norm(fila[["_submission_time"]])
}

# Token de un envío: el campo de la campaña si es un token conocido; si no,
# cualquier otro campo que lo sea; si ninguno, el del campo tal cual (cuenta
# como "de otra campaña"), o NA si viene vacío.
.cmail_kobo_token_fila <- function(fila, variable, known) {
  own <- as.character(fila[[variable]] %||% NA_character_)[1]
  if (!is.na(own) && own %in% known) return(own)
  for (v in fila) {
    if (is.character(v) && length(v) == 1L && !is.na(v) && v %in% known) return(v)
  }
  if (is.na(own) || !nzchar(own)) NA_character_ else own
}

#' Tabla común de respuestas a partir de los envíos de Kobo.
#' @return data.frame(token, estado, fecha).
#' @keywords internal
.cmail_kobo_tabla <- function(filas, variable, known) {
  n <- length(filas)
  data.frame(
    token = vapply(filas, function(f) .cmail_kobo_token_fila(f, variable, known), "", USE.NAMES = FALSE),
    estado = rep("completed", n),
    fecha = vapply(filas, .cmail_kobo_fecha, "", USE.NAMES = FALSE),
    stringsAsFactors = FALSE
  )
}

# ---- Red ---------------------------------------------------------------------

# Token y servidor de Kobo para la campaña (su perfil o el del servidor).
.cmail_kobo_conexion <- function(sid, perfil = NULL, base_url = NULL) {
  base <- .connections_profile_base_url("kobo", perfil, base_url = base_url)
  list(token = .connections_token_require("kobo", sid, profile_id = perfil, base_url = base),
       base_url = base, perfil = as.character(perfil %||% "")[1])
}

# El XForm pide su propio Accept: con el `application/json` del cliente
# común Kobo responde 406 (medido el 2026-11-18 en el servidor EU).
.cmail_kobo_xml_handle <- function(token) {
  h <- .kobo_api_new_handle()
  curl::handle_setheaders(h, "Authorization" = paste("Token", token), "Accept" = "application/xml, text/xml, */*")
  h
}

.cmail_kobo_xml <- function(uid, token, base_url) {
  url <- sprintf("%s/api/v2/assets/%s.xml", .kobo_api_trim_base_url(base_url), uid)
  res <- .kobo_api_fetch_with_retry(url, function() .cmail_kobo_xml_handle(token))
  if (as.integer(res$status_code) >= 400L) return("")
  txt <- rawToChar(res$content); Encoding(txt) <- "UTF-8"
  txt
}

#' Lo que la campaña necesita saber del formulario de Kobo.
#' @return list(uid, nombre, raiz, url, activo, campos, anonimo, envios).
#' @keywords internal
.cmail_kobo_formulario <- function(uid, token, base_url) {
  d <- .kobo_api_fetch_json(sprintf("%s/api/v2/assets/%s/", .kobo_api_trim_base_url(base_url), uid), token)
  list(
    uid = uid,
    nombre = as.character(d$name %||% uid)[1],
    raiz = .cmail_kobo_xml_raiz(.cmail_kobo_xml(uid, token, base_url)),
    url = .cmail_kobo_url_de(d$deployment__links %||% list()),
    activo = isTRUE(d$deployment__active),
    campos = .cmail_kobo_campos(d$content %||% list()),
    anonimo = .cmail_kobo_anonimo(d$permissions),
    envios = suppressWarnings(as.integer(d$deployment__submission_count %||% 0L))
  )
}

# Error de red de Kobo: los tipados (token rechazado, no encontrado) pasan.
.cmail_kobo_error <- function(code, status, prefijo) {
  function(e) {
    if (inherits(e, "api_error")) stop(e)
    stop_api(status, code, paste(prefijo, conditionMessage(e)))
  }
}

#' Respuestas de Kobo en la tabla común de "quién respondió". Corre en el
#' worker: no toca la sesión.
#' @keywords internal
.cmail_kobo_respuestas <- function(input, report = function(...) invisible(NULL)) {
  k <- input$kobo
  variable <- input$variable %||% .CMAIL_ENLACE_VARIABLE_DEFAULT
  report("kobo", percent = 2, message = "Revisando el formulario en Kobo...")
  info <- tryCatch(.cmail_kobo_formulario(input$survey_id, k$token, k$base_url),
                   error = .cmail_kobo_error("E_MAILCHIMP_SYNC_KOBO", 502, "No se pudo leer el formulario en Kobo:"))
  verdict <- .cmail_kobo_veredicto(variable, info, k$raiz)
  if (!verdict$ok) stop_api(409, "E_COLLECTION_MAIL_SYNC_VARIABLE", verdict$mensaje)
  report("kobo", percent = 5, message = "Leyendo las respuestas de Kobo...")
  datos <- tryCatch(kobo_api_fetch_all_asset_data(input$survey_id, k$token, k$base_url),
                    error = .cmail_kobo_error("E_MAILCHIMP_SYNC_KOBO", 502, "No se pudieron leer las respuestas de Kobo:"))
  # El cliente devuelve list(ok, count, total, results): los envíos van en `results`.
  .cmail_kobo_tabla(datos$results %||% list(), variable, names(input$index))
}

#' Formularios publicados de cada perfil de Kobo con token, para elegir.
#' @keywords internal
.cmail_kobo_formularios <- function(sid) {
  perfiles <- .connections_profiles_status("kobo")$profiles %||% list()
  if (!length(perfiles)) perfiles <- list(list(id = "", alias = "Kobo", base_url = kobo_api_default_base_url()))
  lapply(perfiles, function(p) {
    id <- as.character(p$id %||% "")[1]
    base <- .connections_profile_base_url("kobo", id)
    st <- .connections_token_state("kobo", sid, profile_id = id, base_url = base)
    forms <- NULL
    if (nzchar(st$token)) {
      forms <- tryCatch({
        url <- sprintf("%s/api/v2/assets/?format=json&asset_type=survey&limit=200", .kobo_api_trim_base_url(base))
        rows <- .kobo_api_fetch_json(url, st$token)$results %||% list()
        rows <- Filter(function(x) isTRUE(x$deployment__active), rows)
        lapply(rows, function(x) list(uid = as.character(x$uid)[1], nombre = as.character(x$name %||% x$uid)[1],
                                      url = .cmail_kobo_url_de(x$deployment__links %||% list()),
                                      envios = suppressWarnings(as.integer(x$deployment__submission_count %||% 0L))))
      }, error = function(e) NULL)
    }
    list(perfil = id, alias = as.character(p$alias %||% "")[1], base_url = base, connected = nzchar(st$token),
         error = nzchar(st$token) && is.null(forms), formularios = forms %||% list())
  })
}

# Busca entre los perfiles de Kobo el formulario cuyo enlace de Enketo es `url`
# (por su código final). NULL si no aparece.
.cmail_kobo_resolver <- function(sid, url) {
  codigo <- sub("^.*/", "", sub("[?#].*$", "", sub("/+$", "", as.character(url %||% "")[1])))
  if (is.na(codigo) || !nzchar(codigo)) return(NULL)
  for (p in .cmail_kobo_formularios(sid)) {
    for (f in p$formularios) {
      if (identical(sub("^.*/", "", sub("/+$", "", f$url)), codigo)) {
        return(list(formulario = f$uid, perfil = p$perfil, base_url = p$base_url))
      }
    }
  }
  NULL
}

#' Lee un formulario de Kobo por su uid con la conexión que lo lista: sin
#' perfil, el de la cuenta donde aparece (hay varias cuentas de Kobo, cada una
#' en su servidor, y el perfil por defecto puede ser otro).
#' @return list(conn, info) con `info` de `.cmail_kobo_formulario`.
#' @keywords internal
.cmail_kobo_leer <- function(sid, formulario, perfil = "", base_url = NULL) {
  bad <- function(msg) stop_api(422, "E_COLLECTION_MAIL_ENLACE_KOBO", msg)
  if (!grepl(.CMAIL_KOBO_UID_RE, formulario)) bad("El formulario de Kobo se identifica por su uid (empieza con \"a\").")
  if (!nzchar(perfil) && is.null(base_url)) {
    for (p in .cmail_kobo_formularios(sid)) {
      if (any(vapply(p$formularios, function(f) identical(f$uid, formulario), logical(1)))) {
        perfil <- p$perfil; base_url <- p$base_url; break
      }
    }
  }
  conn <- .cmail_kobo_conexion(sid, if (nzchar(perfil)) perfil else NULL, base_url)
  info <- tryCatch(.cmail_kobo_formulario(formulario, conn$token, conn$base_url),
                   error = .cmail_kobo_error("E_COLLECTION_MAIL_ENLACE_KOBO", 502, "No se pudo leer el formulario en Kobo:"))
  if (!nzchar(info$raiz)) bad("No pude leer la estructura del formulario en Kobo. Revisa que esté publicado.")
  list(conn = conn, info = info)
}

#' Resuelve el formulario de Kobo de la campaña al declarar el enlace: uid,
#' perfil, raíz del XForm, enlace (el pegado o el del formulario) y el aviso
#' del veredicto si algo impide saber quién respondió.
#' @keywords internal
.cmail_kobo_enlace <- function(sid, url = NULL, formulario = NULL, perfil = NULL, variable) {
  bad <- function(msg) stop_api(422, "E_COLLECTION_MAIL_ENLACE_KOBO", msg)
  formulario <- trimws(as.character(formulario %||% "")[1]); if (is.na(formulario)) formulario <- ""
  perfil <- trimws(as.character(perfil %||% "")[1]); if (is.na(perfil)) perfil <- ""
  base_url <- NULL
  if (!nzchar(formulario)) {
    if (is.null(url) || !nzchar(trimws(as.character(url)[1]))) bad("Elige el formulario de Kobo de la campaña.")
    hit <- .cmail_kobo_resolver(sid, url)
    if (is.null(hit)) {
      bad("No encontré ese enlace entre los formularios de Kobo conectados. Elige el formulario de la lista o revisa la conexión con Kobo.")
    }
    formulario <- hit$formulario; perfil <- hit$perfil; base_url <- hit$base_url
  }
  leido <- .cmail_kobo_leer(sid, formulario, perfil, base_url)
  conn <- leido$conn; info <- leido$info
  verdict <- .cmail_kobo_veredicto(variable, info)
  list(
    url = if (!is.null(url) && nzchar(trimws(as.character(url)[1]))) url else info$url,
    kobo = list(formulario = formulario, raiz = info$raiz, perfil = conn$perfil, base_url = conn$base_url,
                nombre = info$nombre),
    aviso = if (verdict$ok) NULL else verdict$mensaje
  )
}

#' `GET /api/recopiladores/mail-contacts/kobo-forms`: formularios publicados de
#' cada perfil de Kobo conectado, para elegir el de la campaña.
#' @keywords internal
collection_mail_kobo_forms <- function(sid) {
  .cmail_contactos_assert_local()
  list(ok = TRUE, perfiles = .cmail_kobo_formularios(sid))
}

#' `GET /api/recopiladores/mail-contacts/kobo-form-check`: revisa el formulario
#' de Kobo elegido en Contactos › Enlace personal antes de generar los enlaces.
#' Solo lee: no cambia la campaña ni el formulario.
#' @return list(ok, listo, mensaje, formulario, nombre); `listo = FALSE` trae la
#'   causa y el arreglo en `mensaje`.
#' @keywords internal
collection_mail_kobo_form_check <- function(sid, formulario = NULL, perfil = NULL, variable = NULL) {
  .cmail_contactos_assert_local()
  limpio <- function(x) { x <- trimws(as.character(x %||% "")[1]); if (is.na(x)) "" else x }
  formulario <- limpio(formulario); perfil <- limpio(perfil)
  variable <- limpio(variable); if (!nzchar(variable)) variable <- .CMAIL_ENLACE_VARIABLE_DEFAULT
  if (!nzchar(formulario)) stop_api(422, "E_COLLECTION_MAIL_ENLACE_KOBO", "Elige el formulario de Kobo de la campaña.")
  info <- .cmail_kobo_leer(sid, formulario, perfil)$info
  verdict <- .cmail_kobo_veredicto(variable, info)
  list(ok = TRUE, listo = isTRUE(verdict$ok), mensaje = verdict$mensaje, causa = verdict$causa %||% "",
       formulario = formulario, nombre = info$nombre)
}

# POST JSON a Kobo con el token. Aislada para reemplazarla en los tests.
.cmail_kobo_http_post <- function(url, token, body) {
  h <- .kobo_api_auth_handle(token)
  curl::handle_setheaders(h, "Authorization" = paste("Token", token), "Accept" = "application/json",
                          "Content-Type" = "application/json")
  curl::handle_setopt(h, customrequest = "POST", copypostfields = jsonlite::toJSON(body, auto_unbox = TRUE))
  res <- curl::curl_fetch_memory(url, handle = h)
  list(status = as.integer(res$status_code))
}

#' `POST /api/recopiladores/mail-contacts/kobo-anonimo`: deja que el formulario
#' reciba respuestas sin iniciar sesión, el permiso `add_submissions` del
#' usuario anónimo de Kobo (lo mismo que el interruptor de Compartir en Kobo).
#' Quien abre el correo no tiene cuenta de Kobo: sin esto el enlace pide
#' usuario y contraseña. Devuelve la revisión del formulario después del cambio.
#' @keywords internal
collection_mail_kobo_permitir_anonimo <- function(sid, formulario = NULL, perfil = NULL, variable = NULL) {
  .cmail_contactos_assert_local()
  limpio <- function(x) { x <- trimws(as.character(x %||% "")[1]); if (is.na(x)) "" else x }
  formulario <- limpio(formulario); perfil <- limpio(perfil)
  if (!nzchar(formulario)) stop_api(422, "E_COLLECTION_MAIL_ENLACE_KOBO", "Elige el formulario de Kobo de la campaña.")
  leido <- .cmail_kobo_leer(sid, formulario, perfil)
  if (!isTRUE(leido$info$anonimo)) {
    base <- .kobo_api_trim_base_url(leido$conn$base_url)
    res <- tryCatch(
      .cmail_kobo_http_post(sprintf("%s/api/v2/assets/%s/permission-assignments/", base, formulario), leido$conn$token,
                            list(user = sprintf("%s/api/v2/users/AnonymousUser/", base),
                                 permission = sprintf("%s/api/v2/permissions/add_submissions/", base))),
      error = .cmail_kobo_error("E_MAILCHIMP_SYNC_KOBO", 502, "No se pudo cambiar el permiso en Kobo:"))
    if (res$status %in% c(401L, 403L)) {
      stop_api(409, "E_COLLECTION_MAIL_KOBO_PERMISO",
               paste("Kobo no dejó cambiar el permiso: la cuenta conectada no es dueña del formulario o no puede",
                     "administrarlo. Pide a quien lo creó que active en Kobo, Configuración › Compartir, que se",
                     "puedan enviar respuestas sin iniciar sesión."))
    }
    if (res$status >= 400L) {
      stop_api(502, "E_MAILCHIMP_SYNC_KOBO", sprintf("Kobo no cambió el permiso (HTTP %d). Vuelve a intentarlo.", res$status))
    }
  }
  collection_mail_kobo_form_check(sid, formulario = formulario, perfil = perfil, variable = variable)
}

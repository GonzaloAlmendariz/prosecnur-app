# Enlace público del tablero en Cloudflare (ADR 0151 §12, contrato de publicación en Cloudflare).
#
# Publicar con enlace arma el paquete como `dashboard.tablero_paquete`
# (dashboard_tablero_publicar.R), lo sube con publicar_cloudflare_api.R y deja
# el Worker activo en `https://<nombre>.<subdominio de la cuenta>.workers.dev`.
#
# Contrato:
#   GET    /api/dashboard/tablero/enlace/nombre?propuesto=  {nombre, valido, motivo, ocupado_por, url}; sin red
#   POST   /api/dashboard/tablero/enlace {nombre, reemplazar}  -> {ok, job_id, kind = "dashboard.tablero_enlace"}
#   GET    /api/jobs/<job_id>: progress.phase base -> estados -> lista -> datos_personales -> comprimir
#          -> preparar -> subir (archivo i de n, lote j de m en step/steps) -> activar -> comprobar
#   GET    /api/dashboard/tablero/enlaces  -> {cuenta: {subdominio} o null, enlaces, avisos}
#   DELETE /api/dashboard/tablero/enlaces/<nombre>  -> {ok, retirado}; un 404 de Cloudflare es "ya retirado"
#
# Qué se guarda y dónde:
#   - En el proyecto (`s$tablero_enlaces`, viaja en el state.rds del .pulso): por
#     enlace, nombre, URL, subdominio, fecha, revisión publicada, archivos y peso.
#   - Fuera del proyecto (secretos de Conexiones): el token y la cuenta.
#   - Solo dentro del job: los JWT de la subida. El token llega al worker en un RDS
#     de jobs/inputs que el worker borra al leerlo y `on_cleanup` borra en cualquier final.
#
# El sufijo aleatorio del nombre lo pone R y no se edita: es lo único que impide
# adivinar un enlace no listado. Mientras el analista escribe, el sufijo de la
# sesión no cambia (`.tablero_enlace_sufijos`, en memoria y fuera del .pulso).

TABLERO_ENLACE_KIND <- "dashboard.tablero_enlace"
TABLERO_ENLACE_LEGIBLE_MIN <- 3L
TABLERO_ENLACE_LEGIBLE_MAX <- 40L
TABLERO_ENLACE_SUFIJO <- 6L
# Etiqueta DNS: hasta 63 caracteres, letras, dígitos y guiones, sin guion en los extremos.
TABLERO_ENLACE_NOMBRE_MAX <- 63L
# Tope de Workers por cuenta en el plan gratuito.
CF_MAX_WORKERS <- 100L

# Sufijo pendiente por sesión, hasta que una publicación lo usa. No es estado del proyecto.
.tablero_enlace_sufijos <- new.env(parent = emptyenv())

# --- Nombre --------------------------------------------------------------------------

#' Parte legible del nombre: minúsculas, sin tildes, guiones entre palabras
#' @keywords internal
.tablero_enlace_legible <- function(x) {
  x <- as.character(x %||% "")[1]
  if (is.na(x)) return("")
  x <- tolower(stringi::stri_trans_general(x, "Latin-ASCII"))
  x <- gsub("[^a-z0-9]+", "-", x)
  gsub("^-+|-+$", "", x)
}

#' Seis caracteres aleatorios en [a-z0-9], del generador criptográfico (no del RNG de R)
#' @keywords internal
.tablero_enlace_sufijo_nuevo <- function() {
  alfabeto <- c(letters, 0:9)
  paste(alfabeto[(as.integer(openssl::rand_bytes(TABLERO_ENLACE_SUFIJO)) %% length(alfabeto)) + 1L], collapse = "")
}

.tablero_enlace_sufijo_pendiente <- function(sid) {
  actual <- .tablero_enlace_sufijos[[sid]]
  if (is.null(actual)) {
    actual <- .tablero_enlace_sufijo_nuevo()
    .tablero_enlace_sufijos[[sid]] <- actual
  }
  actual
}

# Una publicación usó el sufijo pendiente: el próximo nombre nuevo lleva otro.
.tablero_enlace_sufijo_consumir <- function(sid, nombre) {
  actual <- .tablero_enlace_sufijos[[sid]]
  if (!is.null(actual) && endsWith(as.character(nombre %||% ""), paste0("-", actual))) {
    rm(list = sid, envir = .tablero_enlace_sufijos)
  }
  invisible(NULL)
}

#' Regla del nombre completo de un Worker con `workers.dev`
#' @return `list(valido, motivo)`; `motivo` es NULL si vale.
#' @keywords internal
.tablero_enlace_regla <- function(nombre) {
  no <- function(motivo) list(valido = FALSE, motivo = motivo)
  if (!is.character(nombre) || length(nombre) != 1L || is.na(nombre) || !nzchar(nombre)) {
    return(no("Falta el nombre del enlace."))
  }
  if (nchar(nombre) > TABLERO_ENLACE_NOMBRE_MAX) {
    return(no(sprintf("El nombre tiene %d caracteres y el máximo es %d.", nchar(nombre), TABLERO_ENLACE_NOMBRE_MAX)))
  }
  if (!grepl("^[a-z0-9-]+$", nombre)) {
    return(no("El nombre solo puede tener letras minúsculas sin tildes, números y guiones."))
  }
  if (grepl("^-|-$", nombre)) return(no("El nombre no puede empezar ni terminar con guion."))
  patron <- sprintf("^[a-z0-9-]{%d,}-[a-z0-9]{%d}$", TABLERO_ENLACE_LEGIBLE_MIN, TABLERO_ENLACE_SUFIJO)
  if (!grepl(patron, nombre)) {
    return(no("El nombre no lleva el sufijo de seis caracteres que pone la app: vuelve a pedir el nombre."))
  }
  list(valido = TRUE, motivo = NULL)
}

# Motivo por el que una parte legible no vale, o NULL.
.tablero_enlace_motivo_legible <- function(legible) {
  n <- nchar(legible)
  if (n < TABLERO_ENLACE_LEGIBLE_MIN) {
    return(sprintf("Escribe al menos %d letras o números, por ejemplo \"resultados-2026\".", TABLERO_ENLACE_LEGIBLE_MIN))
  }
  if (n > TABLERO_ENLACE_LEGIBLE_MAX) {
    return(sprintf("El nombre tiene %d caracteres y el máximo es %d.", n, TABLERO_ENLACE_LEGIBLE_MAX))
  }
  NULL
}

# Subdominio conocido sin red: el último leído de la cuenta o el del registro.
.tablero_enlace_subdominio_conocido <- function(registro) {
  sub <- .cf_cuenta_leer()$subdominio
  if (!is.na(sub) && nzchar(sub)) return(sub)
  subs <- vapply(registro, function(e) as.character(e$subdominio %||% NA_character_)[1], character(1))
  subs <- subs[!is.na(subs) & nzchar(subs)]
  if (length(subs)) subs[[length(subs)]] else NA_character_
}

#' Nombre propuesto con el sufijo ya puesto, sin red
#'
#' Sin `propuesto`: el enlace que el tablero ya tiene (el más reciente) o, si no
#' tiene, `valido: false` con el ejemplo. Un `propuesto` igual a un nombre del
#' registro se devuelve tal cual (`ocupado_por: "este_tablero"`). Si el nombre
#' existe en la cuenta y es de otro tablero lo dice el job, que sí consulta la cuenta
#' (E_CLOUDFLARE_NOMBRE_OCUPADO): esta ruta corre mientras se escribe.
#' @return `list(nombre, valido, motivo, ocupado_por, url)`.
#' @keywords internal
.tablero_enlace_nombre_propuesta <- function(sid, propuesto = NULL) {
  registro <- .tablero_enlaces_leer(session_get(sid))
  sub <- .tablero_enlace_subdominio_conocido(registro)
  url_de <- function(nombre) { u <- cf_url_tablero(nombre, sub); if (is.na(u)) NULL else u }
  nombres <- vapply(registro, function(e) as.character(e$nombre), character(1))
  propio <- function(nombre) list(nombre = nombre, valido = TRUE, motivo = NULL, ocupado_por = "este_tablero",
                                  url = url_de(nombre))
  propuesto <- trimws(as.character(propuesto %||% "")[1])
  if (is.na(propuesto) || !nzchar(propuesto)) {
    if (length(registro)) return(propio(nombres[[length(nombres)]]))
    return(list(nombre = NULL, valido = FALSE,
                motivo = "Escribe el nombre del enlace, por ejemplo \"resultados-2026\".", ocupado_por = NULL, url = NULL))
  }
  if (propuesto %in% nombres) return(propio(propuesto))
  legible <- .tablero_enlace_legible(propuesto)
  motivo <- .tablero_enlace_motivo_legible(legible)
  if (!is.null(motivo)) return(list(nombre = NULL, valido = FALSE, motivo = motivo, ocupado_por = NULL, url = NULL))
  nombre <- paste0(legible, "-", .tablero_enlace_sufijo_pendiente(sid))
  regla <- .tablero_enlace_regla(nombre)
  list(nombre = nombre, valido = regla$valido, motivo = regla$motivo,
       ocupado_por = if (nombre %in% nombres) "este_tablero" else NULL, url = url_de(nombre))
}

# --- Registro en el proyecto (s$tablero_enlaces) --------------------------------------

#' Enlaces publicados de este proyecto, en el orden en que se publicaron por primera vez
#' @keywords internal
.tablero_enlaces_leer <- function(s) {
  reg <- s$tablero_enlaces %||% list()
  if (!is.list(reg)) return(list())
  Filter(function(e) is.list(e) && is.character(e$nombre) && length(e$nombre) == 1L && nzchar(e$nombre), unname(reg))
}

#' Escribe (o reemplaza por nombre) un enlace en el registro y marca el proyecto
#' @keywords internal
.tablero_enlaces_registrar <- function(sid, entrada) {
  campos <- c("nombre", "url", "subdominio", "publicado_en", "revision_publicada", "archivos", "peso_bytes")
  entrada <- entrada[intersect(campos, names(entrada))]
  reg <- .tablero_enlaces_leer(session_get(sid))
  i <- which(vapply(reg, function(e) identical(e$nombre, entrada$nombre), logical(1)))
  if (length(i)) reg[[i[[1]]]] <- entrada else reg[[length(reg) + 1L]] <- entrada
  session_set(sid, "tablero_enlaces", reg)
  invisible(reg)
}

.tablero_enlaces_quitar <- function(sid, nombre) {
  reg <- .tablero_enlaces_leer(session_get(sid))
  quedan <- Filter(function(e) !identical(e$nombre, nombre), reg)
  if (length(quedan) != length(reg)) session_set(sid, "tablero_enlaces", quedan)
  invisible(quedan)
}

# --- Errores ---------------------------------------------------------------------------

#' Traduce un fallo de la publicación al error de dominio que viaja en `result_data`
#'
#' Un `stop_api` viaja con su código (el mensaje, saneado); cualquier otro error
#' sale como E_TABLERO_ENLACE_FALLO con su referencia y sin el mensaje crudo, que
#' solo va al registro, también saneado.
#' @keywords internal
.tablero_enlace_error <- function(e, secretos = character(0)) {
  if (inherits(e, "api_error")) {
    return(list(ok = FALSE, error = list(
      code = e$code, status = as.integer(e$status %||% 500L),
      message = .cf_sanear(conditionMessage(e), secretos), details = e$details)))
  }
  error_id <- .api_error_id()
  message(sprintf("[prosecnur-app] E_TABLERO_ENLACE_FALLO %s: %s", error_id, .cf_sanear(conditionMessage(e), secretos)))
  list(ok = FALSE, error = list(
    code = "E_TABLERO_ENLACE_FALLO", status = 500L,
    message = sprintf("No se pudo publicar el enlace del tablero (ref. %s).", error_id),
    details = list(error_id = error_id)))
}

# --- Worker ------------------------------------------------------------------------------

# Progreso del armado dentro del tramo 0 a 55 % del job (la subida usa el resto).
.tablero_enlace_progreso_armado <- function(progreso) {
  function(phase = "running", current = NULL, total = NULL, percent = NULL, message = NULL, ...) {
    if (is.null(percent) && !is.null(current) && !is.null(total) && total > 0) percent <- 10 + 80 * current / total
    progreso(phase, current = current, total = total,
             percent = if (is.null(percent)) NULL else round(percent * 0.55, 1), message = message, ...)
  }
}

.tablero_enlace_ahora <- function() format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")

#' Trabajo del job de publicación con enlace (corre en el worker callr)
#'
#' Top-level a propósito: el bootstrap de jobs.R lo vuelve a resolver por nombre en
#' el namespace cargado. Orden: credencial y nombre contra la cuenta (rápido, antes
#' del armado), armado y zip, manifiesto, subida, despliegue, `workers.dev` y
#' comprobación. Si falla antes del despliegue no deja ni la carpeta ni el zip; si
#' falla después, el tablero ya está publicado y el resultado lo dice
#' (`desplegado: true`). El token no sale en el progreso, el resultado ni los errores.
#' @keywords internal
tablero_enlace_job_runner <- function(sid, state_path, secretos_path, carpeta, nombre, reemplazar, registrado,
                                      marca_path, result_path, progress_path = NULL) {
  progreso <- job_progress_writer(progress_path)
  cred <- tryCatch(readRDS(secretos_path), error = function(e) NULL)
  # El insumo con el token no espera al cierre del job: se borra en cuanto se lee.
  unlink(secretos_path, force = TRUE)
  token <- as.character(cred$token %||% NA_character_)[1]
  cuenta <- as.character(cred$account_id %||% NA_character_)[1]
  dir_tmp <- paste0(carpeta, "_subida")
  on.exit(unlink(dir_tmp, recursive = TRUE, force = TRUE), add = TRUE)
  estado <- list(desplegado = FALSE, nombre = nombre, url = NA_character_, subdominio = NA_character_,
                 revision_publicada = NA_integer_, archivos = NA_integer_, peso_bytes = NA_real_,
                 publicado_en = NA_character_)
  tryCatch({
    if (is.na(token) || is.na(cuenta)) stop_api(400, "E_CLOUDFLARE_SIN_CREDENCIAL", CF_TEXTO_SIN_CREDENCIAL)
    .session_env[[sid]] <- readRDS(state_path)
    estado$revision_publicada <- as.integer(.tablero_leer(session_get(sid))$revision %||% NA_integer_)

    progreso("base", percent = 1, message = "Comprobando la cuenta de Cloudflare")
    subdominio <- cf_subdominio(token, cuenta)
    estado$subdominio <- subdominio
    nombres <- vapply(cf_listar_tableros(token, cuenta, etiqueta = NULL), `[[`, "", "nombre")
    if (nombre %in% nombres && !(isTRUE(registrado) && isTRUE(reemplazar))) {
      stop_api(409, "E_CLOUDFLARE_NOMBRE_OCUPADO",
               sprintf("Ya hay un Worker llamado \"%s\" en la cuenta y no es de este tablero: pide otro nombre.", nombre),
               details = list(nombre = nombre, ocupado_por = "otro"))
    }
    if (!nombre %in% nombres && length(nombres) >= CF_MAX_WORKERS) {
      stop_api(409, "E_CLOUDFLARE_LIMITE",
               sprintf("La cuenta de Cloudflare ya tiene %d Workers, el tope del plan gratuito: retira tableros que ya no se usen.",
                       length(nombres)),
               details = list(limite = "workers", workers = length(nombres), tope = CF_MAX_WORKERS))
    }

    progreso("base", percent = 2, message = "Preparando la base")
    indice <- .tablero_paquete_armar(sid, carpeta, progreso = .tablero_enlace_progreso_armado(progreso))
    progreso("comprimir", percent = 54, message = "Comprimiendo")
    .tablero_publicar_comprimir(carpeta, result_path)

    progreso("preparar", percent = 56, message = "Preparando los archivos para la subida")
    m <- .cf_manifiesto_preparar(carpeta)
    estado$archivos <- m$n
    estado$peso_bytes <- m$total_bytes

    pub <- .cf_publicar_carpeta(token, cuenta, nombre, m, dir_tmp, progreso = progreso, subdominio = subdominio,
                                al_desplegar = function(url, subdominio) {
      estado$desplegado <<- TRUE
      estado$url <<- url
      estado$publicado_en <<- .tablero_enlace_ahora()
      # Si el job se cancela desde aquí, `on_cleanup` registra el enlace con esta marca.
      tryCatch(writeLines(as.character(jsonlite::toJSON(estado, auto_unbox = TRUE, null = "null", na = "null")),
                          marca_path), error = function(e) NULL)
    })
    c(list(ok = TRUE), estado,
      list(comprobado = isTRUE(pub$comprobado), aviso = if (isTRUE(pub$comprobado)) NULL else CF_TEXTO_NO_RESPONDE,
           subidos = pub$subidos, lotes = pub$lotes, omitidos = m$omitidos,
           resumen = indice$resumen, peso_total_bytes = indice$peso_total_bytes,
           archivos_paquete = length(indice$archivos), visor = isTRUE(indice$visor)))
  }, error = function(e) {
    if (!isTRUE(estado$desplegado)) {
      unlink(carpeta, recursive = TRUE, force = TRUE)
      if (!is.null(result_path)) unlink(result_path, force = TRUE)
    }
    c(.tablero_enlace_error(e, secretos = c(token, cuenta)), estado)
  })
}

# --- Lanzamiento y cierre (proceso principal) ----------------------------------------------

.tablero_enlace_entrada_registro <- function(data) {
  list(nombre = data$nombre, url = data$url, subdominio = data$subdominio, publicado_en = data$publicado_en,
       revision_publicada = data$revision_publicada, archivos = data$archivos, peso_bytes = data$peso_bytes)
}

# `on_complete`: con el Worker desplegado registra el zip y el enlace; si no, limpia
# y publica el error de dominio. Un fallo después del despliegue (activación de
# `workers.dev`) se registra igual, porque el Worker ya existe en la cuenta, y el
# resultado sale con `ok: false` y su error.
.tablero_enlace_on_complete <- function(sid, filename, carpeta) {
  force(sid); force(filename); force(carpeta)
  function(j) {
    data <- j$result_data %||% list()
    tryCatch({
      if (!isTRUE(data$desplegado)) {
        unlink(carpeta, recursive = TRUE, force = TRUE)
        if (!is.null(j$result_path)) unlink(j$result_path, force = TRUE)
        if (!is.list(data$error)) data <- c(.tablero_enlace_error(simpleError("el trabajo no devolvió resultado")),
                                            list(desplegado = FALSE))
        return(data)
      }
      .tablero_enlaces_registrar(sid, .tablero_enlace_entrada_registro(data))
      .tablero_enlace_sufijo_consumir(sid, data$nombre)
      resp <- list(ok = isTRUE(data$ok), desplegado = TRUE, nombre = data$nombre, url = data$url,
                   subdominio = data$subdominio, comprobado = isTRUE(data$comprobado), aviso = data$aviso,
                   archivos = data$archivos, peso_bytes = data$peso_bytes, subidos = data$subidos,
                   publicado_en = data$publicado_en, revision_publicada = data$revision_publicada,
                   resumen = data$resumen, peso_total_bytes = data$peso_total_bytes,
                   archivos_paquete = data$archivos_paquete, visor = data$visor)
      if (!isTRUE(data$ok)) resp$error <- data$error
      if (is.null(j$result_path) || !file.exists(j$result_path)) return(resp)
      s <- session_get(sid)
      out_path <- file.path(s$dir, "downloads", paste0(uuid::UUIDgenerate(), ".zip"))
      dir.create(dirname(out_path), recursive = TRUE, showWarnings = FALSE)
      if (!file.rename(j$result_path, out_path)) {
        file.copy(j$result_path, out_path, overwrite = TRUE)
        unlink(j$result_path)
      }
      meta <- .register_output_file(sid, TABLERO_PUBLICAR_ENTREGABLE, out_path, original_name = filename)
      entregable_respuesta(c(resp, list(file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                                        carpeta = basename(carpeta))), meta)
    }, error = function(e) .tablero_enlace_error(e))
  }
}

# `on_cleanup`: borra los insumos en cualquier final. Si el job se canceló después
# del despliegue, el Worker ya está en la cuenta: lo registra con la marca del worker.
.tablero_enlace_on_cleanup <- function(sid, state_path, secretos_path, marca_path) {
  force(sid); force(state_path); force(secretos_path); force(marca_path)
  function(j) {
    job_unlink_inputs(c(state_path, secretos_path))
    if (identical(j$status, "cancelled") && file.exists(marca_path)) {
      marca <- tryCatch(jsonlite::fromJSON(marca_path, simplifyVector = TRUE), error = function(e) NULL)
      if (isTRUE(marca$desplegado)) .tablero_enlaces_registrar(sid, .tablero_enlace_entrada_registro(marca))
    }
    job_unlink_inputs(marca_path)
  }
}

#' Lanza el job que publica el tablero con enlace
#'
#' Sin red: valida el nombre, el tablero, la credencial guardada y que un nombre del
#' registro venga con `reemplazar: true`. Lo que depende de la cuenta (nombre de
#' otro tablero, tope de Workers) lo comprueba el job antes de armar el paquete.
#' @return `{ok, job_id, kind, ya_en_curso}`.
#' @keywords internal
.tablero_enlace_lanzar <- function(sid, nombre, reemplazar = FALSE) {
  regla <- .tablero_enlace_regla(nombre)
  if (!regla$valido) stop_api(400, "E_CLOUDFLARE_NOMBRE", regla$motivo, details = list(nombre = nombre %||% NA_character_))
  s <- session_get(sid)
  documento <- .tablero_leer(s)
  if (!length(documento$paginas)) {
    stop_api(409, "E_TABLERO_PAQUETE_VACIO", "El tablero no tiene páginas: no hay nada que publicar.")
  }
  .tablero_exigir_base_fijada(documento, .tablero_bases_info(sid, s))   # dashboard_tablero_bases.R
  registrado <- nombre %in% vapply(.tablero_enlaces_leer(s), function(e) e$nombre, character(1))
  if (registrado && !isTRUE(reemplazar)) {
    stop_api(409, "E_CLOUDFLARE_NOMBRE_OCUPADO",
             "Ese enlace ya es de este tablero: confirma que quieres reemplazar su contenido.",
             details = list(nombre = nombre, ocupado_por = "este_tablero"))
  }
  cred <- .cf_credencial_exigir()
  filename <- .export_filename(sid, TABLERO_PUBLICAR_ENTREGABLE, "zip", detalle = documento$identidad$titulo)
  carpeta <- file.path(s$dir, "downloads", paste0("tablero_", uuid::UUIDgenerate()))
  marca_path <- paste0(carpeta, "_desplegado.json")
  state_path <- job_save_rds(sid, "tablero_enlace_estado", s)
  secretos_path <- job_save_rds(sid, "tablero_enlace_secretos", list(token = cred$token, account_id = cred$account_id))
  runner <- tablero_enlace_job_runner
  attr(runner, "prosecnur_job_function_name") <- "tablero_enlace_job_runner"
  limpieza <- .tablero_enlace_on_cleanup(sid, state_path, secretos_path, marca_path)
  job_id <- tryCatch(
    job_submit(
      sid = sid,
      kind = TABLERO_ENLACE_KIND,
      func = runner,
      args = list(sid = sid, state_path = state_path, secretos_path = secretos_path, carpeta = carpeta,
                  nombre = nombre, reemplazar = isTRUE(reemplazar), registrado = registrado, marca_path = marca_path),
      result_filename = filename,
      on_complete = .tablero_enlace_on_complete(sid, filename, carpeta),
      # El token y el snapshot no sobreviven al job, termine como termine (ADR 0005).
      on_cleanup = limpieza,
      dedupe_key = "tablero_enlace"
    ),
    error = function(e) {
      job_unlink_inputs(c(state_path, secretos_path))
      stop(e)
    }
  )
  job_respuesta_inicio(job_id, TABLERO_ENLACE_KIND)
}

# --- Lista unida y retiro ----------------------------------------------------------------

.tablero_enlace_fecha_desc <- function(xs, campo) {
  if (!length(xs)) return(xs)
  f <- vapply(xs, function(x) as.character(x[[campo]] %||% "")[1], character(1))
  f[is.na(f)] <- ""
  xs[order(f, decreasing = TRUE)]
}

#' Enlaces del tablero: la cuenta unida con el registro del proyecto
#'
#' `en_la_cuenta: false` marca un enlace registrado que ya no está en la cuenta
#' (alguien lo borró desde el panel de Cloudflare); null, que no se pudo consultar.
#' `en_este_proyecto: false` marca un tablero con la etiqueta publicado desde otro
#' proyecto. Sin credencial, `cuenta: null`, la lista sale solo del proyecto y lleva
#' el aviso `sin_credencial`; si la cuenta no responde, el aviso `cuenta_no_disponible`
#' con su código.
#' @return `list(cuenta, enlaces, avisos)`.
#' @keywords internal
.tablero_enlaces_lista <- function(sid) {
  s <- session_get(sid)
  registro <- .tablero_enlaces_leer(s)
  revision_actual <- as.integer(.tablero_leer(s)$revision %||% NA_integer_)
  cred <- .cf_credencial_leer()
  avisos <- list()
  cuenta <- NULL
  remotos <- NULL
  todos <- NULL
  if (is.na(cred$token) || is.na(cred$account_id)) {
    avisos[[1]] <- list(codigo = "sin_credencial", mensaje = CF_TEXTO_SIN_CREDENCIAL)
  } else {
    tryCatch({
      sub <- cred$subdominio
      if (is.na(sub) || !nzchar(sub)) {
        sub <- cf_subdominio(cred$token, cred$account_id)
        .cf_cuenta_guardar(cred$account_id, sub)
      }
      remotos <- cf_listar_tableros(cred$token, cred$account_id)
      nombres_remotos <- vapply(remotos, `[[`, "", "nombre")
      # Un registrado que no sale con la etiqueta puede estar sin etiqueta (si Cloudflare no
      # la aceptó) o borrado: solo entonces se lista la cuenta entera para distinguirlos.
      faltan <- setdiff(vapply(registro, function(e) e$nombre, character(1)), nombres_remotos)
      todos <- if (length(faltan)) cf_listar_tableros(cred$token, cred$account_id, etiqueta = NULL) else remotos
      cuenta <- list(subdominio = sub)
    }, api_error = function(e) {
      avisos[[length(avisos) + 1L]] <<- list(codigo = "cuenta_no_disponible", code = e$code,
                                             mensaje = conditionMessage(e))
      remotos <<- NULL
      todos <<- NULL
    })
  }
  sub <- cuenta$subdominio %||% NA_character_
  por_nombre <- if (is.null(todos)) list() else stats::setNames(todos, vapply(todos, `[[`, "", "nombre"))
  propios <- lapply(rev(registro), function(e) {
    remoto <- por_nombre[[e$nombre]]
    revision <- suppressWarnings(as.integer(e$revision_publicada %||% NA_integer_))
    url <- e$url %||% NA_character_
    if (is.na(url) || !nzchar(url)) url <- cf_url_tablero(e$nombre, sub)
    list(nombre = e$nombre, url = url,
         publicado_en = e$publicado_en %||% NA_character_,
         modificado_en = remoto$modificado_en %||% e$publicado_en %||% NA_character_,
         revision_publicada = revision, revision_actual = revision_actual,
         desactualizado = !is.na(revision) && !is.na(revision_actual) && revision != revision_actual,
         peso_bytes = e$peso_bytes %||% NA_real_, archivos = suppressWarnings(as.integer(e$archivos %||% NA_integer_)),
         en_la_cuenta = if (is.null(todos)) NA else !is.null(remoto), en_este_proyecto = TRUE)
  })
  nombres_propios <- vapply(registro, function(e) e$nombre, character(1))
  ajenos <- Filter(function(w) !(w$nombre %in% nombres_propios), remotos %||% list())
  ajenos <- lapply(.tablero_enlace_fecha_desc(ajenos, "modificado_en"), function(w) list(
    nombre = w$nombre, url = cf_url_tablero(w$nombre, sub), publicado_en = w$creado_en,
    modificado_en = w$modificado_en, revision_publicada = NA_integer_, revision_actual = NA_integer_,
    desactualizado = FALSE, peso_bytes = NA_real_, archivos = NA_integer_, en_la_cuenta = TRUE,
    en_este_proyecto = FALSE))
  list(cuenta = cuenta, enlaces = c(.tablero_enlace_fecha_desc(propios, "publicado_en"), ajenos), avisos = avisos)
}

#' Retira un enlace: borra el Worker de la cuenta y lo quita del registro
#'
#' Solo se borra un Worker del registro del proyecto o uno con la etiqueta de los
#' tableros; nunca un Worker que la app no creó. Un 404 de Cloudflare cuenta como
#' ya retirado.
#' @return `list(ok, retirado, ya_no_estaba)`.
#' @keywords internal
.tablero_enlace_retirar <- function(sid, nombre) {
  regla <- .tablero_enlace_regla(nombre)
  if (!regla$valido) stop_api(400, "E_CLOUDFLARE_NOMBRE", regla$motivo, details = list(nombre = nombre %||% NA_character_))
  registrado <- nombre %in% vapply(.tablero_enlaces_leer(session_get(sid)), function(e) e$nombre, character(1))
  cred <- .cf_credencial_exigir()
  if (!registrado) {
    etiquetados <- vapply(cf_listar_tableros(cred$token, cred$account_id), `[[`, "", "nombre")
    if (!nombre %in% etiquetados) {
      stop_api(409, "E_CLOUDFLARE_NOMBRE_OCUPADO",
               sprintf("\"%s\" no es un tablero publicado desde la app: no se borra.", nombre),
               details = list(nombre = nombre, ocupado_por = "otro"))
    }
  }
  borrado <- cf_borrar_worker(cred$token, cred$account_id, nombre)
  if (registrado) .tablero_enlaces_quitar(sid, nombre)
  list(ok = TRUE, retirado = nombre, ya_no_estaba = isTRUE(borrado$ya_no_estaba))
}

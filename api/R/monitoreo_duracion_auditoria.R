# Monitoreo: duración activa de cada encuesta Kobo a partir de su audit.csv (motor en auditoria_duracion_engine.R).
#
# Se calcula en el worker de sincronización, justo después de bajar las respuestas: para cada respuesta con
# el adjunto `audit.csv` se baja el archivo, se calcula la duración activa y se guardan en la base cinco
# columnas de resumen. El archivo no se guarda: ni en la base ni en el .pulso (ADR 0005). Para no volver a
# bajarlo en la siguiente actualización completa, el resumen se cachea en disco fuera del proyecto, por uid
# del adjunto (un adjunto de Kobo no cambia: una edición crea otro).
#
# Solo hay auditoría si el formulario tiene la fila `audit` y la encuesta se levantó en KoboCollect u ODK
# Collect. Las demás respuestas siguen con fin menos inicio (monitoreo_calidad_duracion.R).

.MONITOREO_AUDITORIA_COLUMNAS <- c(
  estado = "_pulso_auditoria_estado",
  activa = "_pulso_duracion_activa_s",
  pausas = "_pulso_duracion_pausas_s",
  pausas_n = "_pulso_duracion_pausas_n",
  secciones = "_pulso_duracion_secciones",
  puntos_gps = "_pulso_auditoria_puntos_gps",
  desplazamiento = "_pulso_auditoria_desplazamiento_m"
)
.MONITOREO_AUDITORIA_LOTE <- 150L

# Carpeta del caché de resúmenes. Fuera del .pulso y de la sesión; sobrevive entre proyectos.
.monitoreo_auditoria_cache_dir <- function() {
  dir <- Sys.getenv("PROSECNUR_AUDITORIA_CACHE", unset = "")
  if (!nzchar(dir)) dir <- file.path(tools::R_user_dir("prosecnurapp", which = "cache"), "auditoria_kobo")
  dir
}

.monitoreo_auditoria_cache_ruta <- function(uid) {
  uid <- gsub("[^A-Za-z0-9_-]", "", as.character(uid %||% ""))
  if (!nzchar(uid)) return("")
  file.path(.monitoreo_auditoria_cache_dir(), paste0(uid, ".rds"))
}

#' El adjunto audit.csv de una respuesta
#'
#' @param valor Celda `_attachments`: texto JSON (como la deja `kobo_api_flatten_results`) o lista.
#' @return `list(uid, url)` o `NULL` si la respuesta no trae auditoría.
#' @noRd
.monitoreo_auditoria_adjunto <- function(valor) {
  if (is.null(valor) || (length(valor) == 1L && is.atomic(valor) && (is.na(valor) || !nzchar(trimws(valor))))) return(NULL)
  lista <- if (is.character(valor)) {
    tryCatch(jsonlite::fromJSON(valor, simplifyVector = FALSE), error = function(e) NULL)
  } else if (is.data.frame(valor)) {
    lapply(seq_len(nrow(valor)), function(i) as.list(valor[i, , drop = FALSE]))
  } else valor
  if (!is.list(lista)) return(NULL)
  for (a in lista) {
    if (!is.list(a)) next
    if (isTRUE(as.logical(a$is_deleted %||% FALSE))) next
    nombre <- as.character(a$media_file_basename %||% "")[1]
    if (is.na(nombre) || !nzchar(nombre)) nombre <- basename(as.character(a$filename %||% "")[1])
    if (!identical(nombre, "audit.csv")) next
    url <- as.character(a$download_url %||% "")[1]
    if (is.na(url) || !nzchar(url)) next
    uid <- as.character(a$uid %||% a$id %||% "")[1]
    return(list(uid = if (is.na(uid)) "" else uid, url = url))
  }
  NULL
}

# Resumen guardable de un cálculo: las secciones van como JSON compacto `[{"s":..,"t":..}]` (nombre del grupo
# y segundos). El rótulo se pone después, al armar la base, porque puede cambiar sin que cambie el adjunto.
.monitoreo_auditoria_resumen <- function(calc, estado = "calculada") {
  sec <- calc$secciones
  list(
    estado = estado,
    activa = calc$activa_s,
    pausas = calc$pausas_s,
    pausas_n = as.integer(calc$pausas_n %||% 0L),
    puntos_gps = as.integer(calc$ubicacion$puntos %||% 0L),
    desplazamiento = as.numeric(calc$ubicacion$desplazamiento_m %||% NA_real_),
    secciones = if (is.data.frame(sec) && nrow(sec)) {
      as.character(jsonlite::toJSON(lapply(seq_len(nrow(sec)), function(i) list(s = sec$seccion[i], t = round(sec$segundos[i], 1))), auto_unbox = TRUE))
    } else ""
  )
}

#' Rótulos de los grupos del formulario, desde el contenido del asset de Kobo
#'
#' @param asset Lista JSON de `/api/v2/assets/{uid}/` (con `content$survey`).
#' @return Vector con nombre: nombre del grupo -> primer rótulo. Vacío si no hay.
#' @noRd
.monitoreo_auditoria_rotulos_de_grupo <- function(asset) {
  filas <- asset$content$survey %||% list()
  out <- character(0)
  for (f in filas) {
    if (!is.list(f) || !as.character(f$type %||% "")[1] %in% c("begin_group", "begin_repeat")) next
    nombre <- as.character(f$name %||% f[["$autoname"]] %||% "")[1]
    rotulo <- as.character(unlist(f$label %||% list())[1] %||% "")
    rotulo <- trimws(gsub("<[^>]+>|\\*\\*?", "", rotulo))
    # Una referencia a otra respuesta (${sede}) no tiene valor aquí: se muestra como [sede].
    rotulo <- gsub("\\$\\{([^}]+)\\}", "[\\1]", rotulo)
    if (!is.na(nombre) && nzchar(nombre) && length(rotulo) && !is.na(rotulo) && nzchar(rotulo)) out[[nombre]] <- rotulo
  }
  out
}

# Pone el rótulo (`l`) a cada sección del JSON de una fila. Sin rótulo, la sección queda con su nombre.
.monitoreo_auditoria_rotular <- function(secciones, rotulos) {
  if (!length(rotulos)) return(secciones)
  vapply(secciones, function(j) {
    if (is.na(j) || !nzchar(j)) return(j)
    x <- tryCatch(jsonlite::fromJSON(j, simplifyVector = FALSE), error = function(e) NULL)
    if (!is.list(x)) return(j)
    x <- lapply(x, function(e) { r <- rotulos[as.character(e$s %||% "")]; if (length(r) && !is.na(r)) e$l <- unname(r); e })
    as.character(jsonlite::toJSON(x, auto_unbox = TRUE))
  }, character(1), USE.NAMES = FALSE)
}

.monitoreo_auditoria_resumen_ilegible <- function() {
  list(estado = "ilegible", activa = NA_real_, pausas = NA_real_, pausas_n = 0L, puntos_gps = 0L, desplazamiento = NA_real_, secciones = "")
}

#' Añadir a la base la duración activa de cada respuesta Kobo con auditoría
#'
#' @param data Base aplanada de Kobo (con la columna `_attachments`).
#' @param token Token de la conexión.
#' @param base_url Servidor Kobo de la conexión.
#' @param progress Función opcional `function(current, total, message)`.
#' @param asset_uid Proyecto Kobo, para leer los rótulos de sus grupos.
#' @param descargar Seam de descarga: `function(urls)` que devuelve lo mismo que `kobo_api_fetch_adjuntos_texto`.
#' @param leer_asset Seam: `function()` que devuelve el asset (lista JSON) o `NULL`.
#' @return `data` con las columnas de `.MONITOREO_AUDITORIA_COLUMNAS` si alguna respuesta trae auditoría; si
#'   ninguna la trae, `data` sin cambios.
#' @noRd
monitoreo_auditoria_enriquecer <- function(data, token = "", base_url = kobo_api_default_base_url(), progress = NULL, asset_uid = "",
                                           descargar = function(urls) kobo_api_fetch_adjuntos_texto(urls, token, base_url),
                                           leer_asset = function() {
                                             uid <- as.character(asset_uid %||% "")[1]
                                             if (is.na(uid) || !nzchar(uid)) return(NULL)
                                             url <- sprintf("%s/api/v2/assets/%s/?format=json", .kobo_api_trim_base_url(base_url), utils::URLencode(uid, reserved = TRUE))
                                             .kobo_api_fetch_json(url, token)
                                           }) {
  if (!is.data.frame(data) || !nrow(data) || !"_attachments" %in% names(data)) return(data)
  adjuntos <- lapply(data[["_attachments"]], .monitoreo_auditoria_adjunto)
  con <- which(!vapply(adjuntos, is.null, logical(1)))
  if (!length(con)) return(data)

  n <- nrow(data)
  col <- .MONITOREO_AUDITORIA_COLUMNAS
  estado <- rep("sin_auditoria", n)
  activa <- rep(NA_real_, n); pausas <- rep(NA_real_, n); pausas_n <- rep(NA_integer_, n); secciones <- rep("", n)
  puntos_gps <- rep(NA_integer_, n); desplazamiento <- rep(NA_real_, n)
  poner <- function(i, r) {
    estado[i] <<- r$estado; activa[i] <<- r$activa; pausas[i] <<- r$pausas
    pausas_n[i] <<- r$pausas_n; secciones[i] <<- r$secciones
    # Un resumen cacheado antes de la ubicación no la trae: queda sin dato.
    puntos_gps[i] <<- as.integer(r$puntos_gps %||% NA_integer_); desplazamiento[i] <<- as.numeric(r$desplazamiento %||% NA_real_)
  }

  # Primero el caché; lo que falta se baja en lotes.
  pendientes <- integer(0)
  for (i in con) {
    ruta <- .monitoreo_auditoria_cache_ruta(adjuntos[[i]]$uid)
    r <- if (nzchar(ruta) && file.exists(ruta)) tryCatch(readRDS(ruta), error = function(e) NULL) else NULL
    # Un resumen guardado antes de medir la ubicación no trae `puntos_gps`: se vuelve a bajar.
    if (is.list(r) && !is.null(r$estado) && !is.null(r$puntos_gps)) poner(i, r) else pendientes <- c(pendientes, i)
  }
  estado[pendientes] <- "no_descargada"
  if (length(pendientes)) {
    dir.create(.monitoreo_auditoria_cache_dir(), recursive = TRUE, showWarnings = FALSE)
    lotes <- split(pendientes, ceiling(seq_along(pendientes) / .MONITOREO_AUDITORIA_LOTE))
    hechos <- 0L
    for (lote in lotes) {
      if (is.function(progress)) {
        progress(8L, 8L, sprintf("Kobo: registros de auditoría %d de %d", hechos, length(pendientes)))
      }
      res <- descargar(vapply(adjuntos[lote], function(a) a$url, character(1)))
      for (k in seq_along(lote)) {
        i <- lote[[k]]
        rk <- res[[k]]
        if (!is.list(rk) || !isTRUE(rk$ok)) next
        r <- tryCatch(.monitoreo_auditoria_resumen(auditoria_duracion_calcular(auditoria_duracion_leer(rk$texto))),
                      error = function(e) .monitoreo_auditoria_resumen_ilegible())
        poner(i, r)
        # Un ilegible no se cachea: puede ser una página de error pasajera con 200; se vuelve a pedir la próxima vez.
        ruta <- .monitoreo_auditoria_cache_ruta(adjuntos[[i]]$uid)
        if (nzchar(ruta) && identical(r$estado, "calculada")) try(saveRDS(r, ruta), silent = TRUE)
      }
      hechos <- hechos + length(lote)
    }
    if (is.function(progress)) {
      progress(8L, 8L, sprintf("Kobo: registros de auditoría %d de %d", length(pendientes), length(pendientes)))
    }
  }
  # Sin rótulos (asset ilegible o sin permiso) las secciones quedan con el nombre del grupo: no detiene nada.
  rotulos <- tryCatch(.monitoreo_auditoria_rotulos_de_grupo(leer_asset()), error = function(e) character(0))
  secciones <- .monitoreo_auditoria_rotular(secciones, rotulos)
  data[[col[["estado"]]]] <- estado
  data[[col[["activa"]]]] <- round(activa, 1)
  data[[col[["pausas"]]]] <- round(pausas, 1)
  data[[col[["pausas_n"]]]] <- pausas_n
  data[[col[["secciones"]]]] <- secciones
  data[[col[["puntos_gps"]]]] <- puntos_gps
  data[[col[["desplazamiento"]]]] <- round(desplazamiento, 0)
  data
}

#' Tabla de duración por auditoría, con llave por identificador de respuesta
#'
#' Cada respuesta entra con todas sus llaves (`_uuid`, `_id`, `meta/instanceID` sin prefijo), para cruzarla
#' con el ID que use cada perfil.
#' @return data.frame `clave`, `estado`, `activa_s`, `pausas_s`, `pausas_n`, `secciones`, `desplazamiento_m`; vacío
#'   si la base no trae las columnas de auditoría.
#' @noRd
.monitoreo_duracion_auditoria_tabla <- function(data) {
  col <- .MONITOREO_AUDITORIA_COLUMNAS
  vacia <- data.frame(clave = character(0), estado = character(0), activa_s = numeric(0), pausas_s = numeric(0),
                      pausas_n = integer(0), secciones = character(0), desplazamiento_m = numeric(0), stringsAsFactors = FALSE)
  if (!is.data.frame(data) || !nrow(data) || !col[["estado"]] %in% names(data)) return(vacia)
  base <- data.frame(
    estado = as.character(data[[col[["estado"]]]]),
    activa_s = suppressWarnings(as.numeric(data[[col[["activa"]]]])),
    pausas_s = suppressWarnings(as.numeric(data[[col[["pausas"]]]])),
    pausas_n = suppressWarnings(as.integer(data[[col[["pausas_n"]]]])),
    secciones = as.character(data[[col[["secciones"]]]] %||% rep("", nrow(data))),
    desplazamiento_m = suppressWarnings(as.numeric(data[[col[["desplazamiento"]]]] %||% rep(NA_real_, nrow(data)))),
    stringsAsFactors = FALSE
  )
  base$estado[is.na(base$estado)] <- "sin_auditoria"
  base$secciones[is.na(base$secciones)] <- ""
  llaves <- intersect(c("_uuid", "_id", "meta/instanceID", "meta.instanceID", "instanceID"), names(data))
  partes <- lapply(llaves, function(k) {
    v <- trimws(as.character(data[[k]]))
    v <- sub("^uuid:", "", v)
    cbind(data.frame(clave = v, stringsAsFactors = FALSE), base)
  })
  out <- do.call(rbind, c(list(vacia), partes))
  out <- out[!is.na(out$clave) & nzchar(out$clave), , drop = FALSE]
  out[!duplicated(out$clave), , drop = FALSE]
}

#' La duración de cada fila: la activa si la respuesta tiene auditoría calculada, si no la que se recibe
#'
#' Para el perfil territorial, que clasifica la duración fila a fila sobre la base sincronizada.
#' @param data Base sincronizada (con o sin las columnas de auditoría).
#' @param seconds Duración por fin menos inicio (o la columna de duración), alineada con `data`.
#' @return `seconds` con la activa donde la hay; atributos `inicio_fin` (la recibida) y `auditoria` (lógico).
#' @noRd
.monitoreo_duracion_activa_si_hay <- function(data, seconds) {
  seconds <- suppressWarnings(as.numeric(seconds))
  col <- .MONITOREO_AUDITORIA_COLUMNAS
  out <- seconds
  con <- rep(FALSE, length(seconds))
  if (is.data.frame(data) && nrow(data) == length(seconds) && all(c(col[["estado"]], col[["activa"]]) %in% names(data))) {
    activa <- suppressWarnings(as.numeric(data[[col[["activa"]]]]))
    con <- as.character(data[[col[["estado"]]]]) %in% "calculada" & is.finite(activa) & activa >= 0
    out[con] <- activa[con]
  }
  attr(out, "inicio_fin") <- seconds
  attr(out, "auditoria") <- con
  out
}

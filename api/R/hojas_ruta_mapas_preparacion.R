# hojas_ruta_mapas_preparacion.R: los mapas de los distritos en segundo plano.
#
# Preparar un mapa es leer su cartografía empaquetada y escribir el JSON que la
# pantalla dibuja. Se hacía al pedirlo, en el proceso que atiende al resto de la
# app: 8 distritos la dejaban sin responder unos minutos. Ahora lo hace un
# trabajo aparte, distrito por distrito, y la pantalla pide cada mapa cuando ya
# está escrito.
#
# La cola es un archivo que el trabajo relee antes de cada distrito. Así el que
# se mira pasa al frente sin cancelar nada, y pausar es dejar de tomar distritos.

.HRMP_CLAVE <- "hojas_ruta.mapas"

.hrmp_ubigeos <- function(x) {
  u <- trimws(as.character(unlist(x %||% list(), use.names = FALSE)))
  unique(u[!is.na(u) & grepl("^[0-9]{6}$", u)])
}

# Los archivos de cada nivel: la base dibuja la ruta y el detalle, las calles.
.hrmp_archivos <- function(ubigeo, nivel = c("base", "detalle")) {
  nivel <- match.arg(nivel)
  if (identical(nivel, "base")) {
    return(c(
      .hojas_ruta_block_map_response_cache_file(.hojas_ruta_block_map_file_cache_key(ubigeo, 0L, FALSE, FALSE)),
      .hojas_ruta_block_map_response_cache_file(paste("zones", .hojas_ruta_zone_map_file_cache_key(ubigeo), sep = "|")),
      .hojas_ruta_block_map_response_cache_file(paste("context", .hojas_ruta_context_map_file_cache_key(ubigeo), sep = "|"))
    ))
  }
  .hojas_ruta_block_map_response_cache_file(paste("streets", .hojas_ruta_street_map_file_cache_key(ubigeo), sep = "|"))
}

.hrmp_listo <- function(ubigeo, nivel) {
  isTRUE(tryCatch(all(file.exists(.hrmp_archivos(ubigeo, nivel))), error = function(e) FALSE))
}

.hrmp_preparar_distrito <- function(ubigeo, nivel) {
  if (identical(nivel, "base")) {
    hojas_ruta_block_map_preview_json(ubigeo, limit = 0L)
    hojas_ruta_zone_map_preview_json(ubigeo)
    hojas_ruta_context_map_preview_json(ubigeo)
  } else {
    # Las calles al final: su archivo es el que da el detalle por listo.
    hojas_ruta_geometria_compacta_json(ubigeo)
    hojas_ruta_street_map_preview_json(ubigeo)
  }
  invisible(TRUE)
}

.hrmp_ruta <- function(sid, archivo) file.path(session_get(sid)$dir, "jobs", paste0("mapas_", archivo, ".json"))

.hrmp_leer <- function(ruta) {
  if (!file.exists(ruta)) return(list())
  tryCatch(jsonlite::fromJSON(ruta, simplifyVector = FALSE), error = function(e) list())
}

.hrmp_escribir <- function(ruta, valor) {
  dir.create(dirname(ruta), recursive = TRUE, showWarnings = FALSE)
  tmp <- paste0(ruta, ".", Sys.getpid(), ".tmp")
  writeLines(as.character(jsonlite::toJSON(valor, auto_unbox = TRUE, null = "null")), tmp, useBytes = TRUE)
  file.rename(tmp, ruta)
  invisible(TRUE)
}

#' El trabajo: prepara lo pendiente de la cola hasta que se vacía o se pausa.
#'
#' @param cola,estado rutas de los archivos que comparte con la API.
#' @param progress_path lo pone `job_submit()`.
#' @return lista con los distritos preparados y los que fallaron.
#' @keywords internal
hojas_ruta_mapas_job <- function(cola, estado, progress_path = NULL) {
  hechos <- character(0)
  fallidos <- character(0)
  repeat {
    q <- .hrmp_leer(cola)
    if (isTRUE(q$pausada)) break
    ubigeos <- .hrmp_ubigeos(q$ubigeos)
    # Primero lo que se mira de cerca, con sus calles y, si también se pidió, su
    # base. Después la base de todos, con la que ya se dibuja la ruta.
    primero <- .hrmp_ubigeos(q$detalle)
    cerca <- unlist(lapply(primero, function(u) c(if (u %in% ubigeos) paste(u, "base"), paste(u, "detalle"))))
    turnos <- c(
      cerca,
      if (length(ubigeos)) paste(ubigeos, "base"), if (length(ubigeos)) paste(ubigeos, "detalle"))
    turno <- NULL
    for (t in setdiff(turnos, fallidos)) {
      partes <- strsplit(t, " ", fixed = TRUE)[[1L]]
      if (!.hrmp_listo(partes[[1L]], partes[[2L]])) { turno <- partes; break }
    }
    if (is.null(turno)) break
    publicar <- function(actual) .hrmp_escribir(estado, list(actual = actual, fallidos = as.list(fallidos)))
    publicar(turno[[1L]])
    ok <- tryCatch({
      .hrmp_preparar_distrito(turno[[1L]], turno[[2L]])
      .hrmp_listo(turno[[1L]], turno[[2L]])
    }, error = function(e) {
      message(sprintf("[mapas] %s: %s", turno[[1L]], conditionMessage(e)))
      FALSE
    })
    clave <- paste(turno, collapse = " ")
    if (isTRUE(ok)) hechos <- c(hechos, clave) else fallidos <- c(fallidos, clave)
    publicar(NULL)
  }
  list(hechos = as.list(hechos), fallidos = as.list(fallidos))
}

#' Cómo va la preparación de unos distritos.
#' @keywords internal
hojas_ruta_mapas_estado <- function(sid, ubigeos) {
  ubigeos <- .hrmp_ubigeos(ubigeos)
  cola <- .hrmp_leer(.hrmp_ruta(sid, "cola"))
  estado <- .hrmp_leer(.hrmp_ruta(sid, "estado"))
  fallidos <- as.character(unlist(estado$fallidos %||% list()))
  trabajando <- !is.null(.jobs_dedupe_en_curso(sid, .HRMP_CLAVE))
  lista <- function(x) as.list(as.character(x))
  list(
    ok = TRUE,
    total = length(ubigeos),
    listos = lista(Filter(function(u) .hrmp_listo(u, "base"), ubigeos)),
    con_calles = lista(Filter(function(u) .hrmp_listo(u, "detalle"), ubigeos)),
    fallidos = lista(ubigeos[paste(ubigeos, "base") %in% fallidos]),
    sin_calles = lista(ubigeos[paste(ubigeos, "detalle") %in% fallidos]),
    actual = if (trabajando) estado$actual else NULL,
    pausada = isTRUE(cola$pausada),
    trabajando = trabajando
  )
}

#' Pone distritos en la cola y lanza el trabajo si no hay uno corriendo.
#'
#' @param ubigeos distritos que la pantalla necesita.
#' @param detalle los que además se miran de cerca: van primero, con sus calles.
#' @param pausar `TRUE` detiene la cola al terminar el distrito en curso.
#' @keywords internal
hojas_ruta_mapas_preparar <- function(sid, ubigeos, detalle = NULL, pausar = FALSE) {
  ubigeos <- .hrmp_ubigeos(ubigeos)
  detalle <- .hrmp_ubigeos(detalle)
  if (length(c(ubigeos, detalle)) > 60L) {
    stop_api(400, "E_HOJAS_RUTA_MAPAS", "Se pueden preparar hasta 60 distritos por pedido.")
  }
  ruta <- .hrmp_ruta(sid, "cola")
  antes <- .hrmp_leer(ruta)
  cola <- list(
    ubigeos = as.list(unique(c(ubigeos, .hrmp_ubigeos(antes$ubigeos)))),
    detalle = as.list(if (length(detalle)) detalle else .hrmp_ubigeos(antes$detalle)),
    pausada = isTRUE(pausar)
  )
  .hrmp_escribir(ruta, cola)
  con_calles <- unique(c(.hrmp_ubigeos(cola$detalle), .hrmp_ubigeos(cola$ubigeos)))
  falta <- !all(vapply(.hrmp_ubigeos(cola$ubigeos), .hrmp_listo, logical(1), nivel = "base")) ||
    !all(vapply(con_calles, .hrmp_listo, logical(1), nivel = "detalle"))
  if (falta && !isTRUE(pausar) && is.null(.jobs_dedupe_en_curso(sid, .HRMP_CLAVE))) {
    unlink(.hrmp_ruta(sid, "estado"))
    runner <- hojas_ruta_mapas_job
    attr(runner, "prosecnur_job_function_name") <- "hojas_ruta_mapas_job"
    job_submit(sid = sid, kind = .HRMP_CLAVE, func = runner,
               args = list(cola = ruta, estado = .hrmp_ruta(sid, "estado")),
               dedupe_key = .HRMP_CLAVE, retener_resultado = FALSE)
  }
  hojas_ruta_mapas_estado(sid, unique(c(detalle, ubigeos)))
}

#' @keywords internal
mount_hojas_ruta_mapas <- function(pr) {
  pr |>
    plumber::pr_post("/api/hojas-ruta/mapas", wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      body <- .hojas_ruta_parse_body(req)
      hojas_ruta_mapas_preparar(sid, body$ubigeos, detalle = body$detalle, pausar = isTRUE(body$pausar))
    })) |>
    plumber::pr_get("/api/hojas-ruta/mapas", wrap_endpoint(function(req, res, ubigeos = "") {
      sid <- session_header(req)
      hojas_ruta_mapas_estado(sid, strsplit(as.character(ubigeos), ",", fixed = TRUE)[[1L]])
    }))
}

# =============================================================================
# Endpoints HTTP del tablero del Dashboard (ADR 0151 §8)
# =============================================================================
#
# Router delgado: valida la entrada, llama al motor (dashboard_tablero_modelo.R,
# dashboard_tablero_resolver.R, dashboard_tablero_cache.R) y serializa. Se monta
# solo fuera del modo público: el tablero se edita en la app y se publica como
# paquete, no por estas rutas.
#
#   GET  /api/dashboard/tablero           documento normalizado con su revisión
#   PUT  /api/dashboard/tablero           guarda {documento, expected_revision}; 409 si la revisión no es la vigente
#   POST /api/dashboard/tablero/resolver  {bloques?, consultas?, corte?}: resultados por id
#   GET  /api/dashboard/tablero/fuente    base, casos, peso y variables con sus cortes
#   POST /api/dashboard/tablero/paquete   lanza el job que arma el paquete descargable (dashboard_tablero_publicar.R)
#   GET  /api/dashboard/tablero/paquete/resumen  qué tendría el paquete, sin armarlo
#   GET  /api/dashboard/tablero/publicados  paquetes registrados en la sesión (dashboard_tablero_publicar.R)
#   POST /api/dashboard/tablero/plantilla {clave}: documento de una plantilla, SIN guardarlo
#                                         (dashboard_tablero_plantillas.R)
#   GET  /api/dashboard/tablero/plantillas  plantillas que aplican al estudio, con páginas y bloques; sin guardar nada
#   POST /api/dashboard/tablero/imagen    {nombre, datos}: registra una imagen PNG o JPEG como archivo del
#                                         proyecto (dashboard_tablero_imagenes.R)
#   GET  /api/dashboard/tablero/imagenes  imágenes registradas del tablero
#   GET  /api/dashboard/tablero/imagen/<id>  bytes de una imagen registrada (acepta ?sid= para <img>)
#   GET  /api/dashboard/tablero/geo?nivel=  áreas del mapa del estudio con su procedencia
#                                         (dashboard_tablero_geo.R)
#   GET  /api/dashboard/tablero/recorridos/revision  avisos de cada paso de los recorridos contra la base
#                                         (dashboard_tablero_recorridos.R); sin guardar nada
#
# Todas las rutas usan `.tablero_serializer()`: como el de la API, pero un NULL
# de R sale como `null` y no como `{}`. Así un null del documento (un filtro
# ausente, un valor nulo dentro de `aspecto`) vuelve igual por el PUT. El
# serializador general de plumber_app.R no cambia.

.tablero_parse_body <- function(req) {
  body_raw <- req$postBody %||% (if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else "{}")
  if (!nzchar(trimws(body_raw))) return(list())
  out <- tryCatch(
    jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
    error = function(e) stop_api(400, "E_TABLERO_JSON", "El cuerpo de la petición no es JSON válido.")
  )
  if (!.tablero_es_objeto(out)) {
    stop_api(400, "E_TABLERO_JSON", "El cuerpo de la petición debe ser un objeto JSON.")
  }
  out
}

.tablero_body_campos <- function(body, admitidos) {
  ajenas <- setdiff(names(body), admitidos)
  if (length(ajenas)) {
    stop_api(400, "E_BAD_REQUEST",
             sprintf("El pedido trae un campo que esta ruta no reconoce: '%s'.", ajenas[[1]]),
             details = list(campo = ajenas[[1]], admitidos = as.list(admitidos)))
  }
  invisible(body)
}

# Cuerpo de POST /resolver:
#   bloques    ids de bloque del documento guardado (corte con los cortes declarados, con caché)
#   consultas  objeto id -> consulta suelta del editor (cualquier corte válido de la base, sin caché)
#   corte      hasta dos pares {variable, codigo}
#   ficha      TRUE pide además los datos de la ficha técnica (`ficha`), para un
#              bloque que todavía no se guardó (dashboard_tablero_ficha.R)
.tablero_resolver_entrada <- function(body) {
  .tablero_body_campos(body, c("bloques", "consultas", "corte", "ficha"))
  if (!is.null(body$ficha) && !(is.logical(body$ficha) && length(body$ficha) == 1L && !is.na(body$ficha))) {
    stop_api(400, "E_BAD_REQUEST", "'ficha' debe ser true o false.", details = list(campo = "ficha"))
  }
  bloques <- body$bloques
  if (!is.null(bloques)) {
    es_id <- function(x) is.character(x) && length(x) == 1L && !is.na(x) && nzchar(x)
    if (!is.list(bloques) || !is.null(names(bloques)) || !all(vapply(bloques, es_id, logical(1)))) {
      stop_api(400, "E_BAD_REQUEST", "'bloques' debe ser una lista de ids de bloque.", details = list(campo = "bloques"))
    }
    bloques <- vapply(bloques, as.character, character(1))
  }
  consultas <- body$consultas
  if (!is.null(consultas) && (!.tablero_es_objeto(consultas))) {
    stop_api(400, "E_BAD_REQUEST", "'consultas' debe ser un objeto de id a consulta.", details = list(campo = "consultas"))
  }
  list(bloques = bloques, consultas = consultas %||% list(), corte = body$corte, ficha = isTRUE(body$ficha))
}

#' Serializador de las rutas del tablero: NA y NULL salen como null; un objeto
#' vacío, como {}; una lista vacía, como [].
#' @keywords internal
.tablero_serializer <- function() plumber::serializer_unboxed_json(na = "null", null = "null")

#' Cuerpo JSON que escriben las rutas del tablero para `x` (el mismo serializador)
#' @keywords internal
.tablero_cuerpo_json <- function(x) {
  res <- new.env(parent = emptyenv())
  res$setHeader <- function(...) invisible(NULL)
  res$toResponse <- function() list(body = res$body)
  out <- .tablero_serializer()(x, list(), res, function(req, res, err) stop(err))
  if (is.raw(out$body)) rawToChar(out$body) else as.character(out$body)
}

mount_dashboard_tablero <- function(pr) {
  pr |>
    # Lectura pura: no escribe la clave ni marca el proyecto.
    plumber::pr_get("/api/dashboard/tablero", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      list(ok = TRUE, documento = .tablero_leer(session_get(session_header(req))))
    })) |>

    plumber::pr_put("/api/dashboard/tablero", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .tablero_parse_body(req)
      .tablero_body_campos(body, c("documento", "expected_revision"))
      list(ok = TRUE, documento = .tablero_guardar(sid, body$documento, body$expected_revision))
    })) |>

    plumber::pr_post("/api/dashboard/tablero/resolver", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      entrada <- .tablero_resolver_entrada(.tablero_parse_body(req))
      documento <- .tablero_leer(session_get(sid))
      out <- list(ok = TRUE, revision = documento$revision, resultados = list(), consultas = list())
      if (!is.null(entrada$bloques) || (!length(entrada$consultas) && !entrada$ficha)) {
        out$resultados <- .tablero_resolver_documento(sid, entrada$bloques, entrada$corte)$resultados
      }
      if (entrada$ficha) {
        out$ficha <- .tablero_ficha_datos(.tablero_fuente(sid), documento$minimo_casos)   # dashboard_tablero_ficha.R
      }
      if (length(entrada$consultas)) {
        fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), documento)
        for (id in names(entrada$consultas)) {
          out$consultas[[id]] <- .tablero_resolver_consulta(fuente, entrada$consultas[[id]], entrada$corte,
                                                            documento$minimo_casos,
                                                            filtros = documento$cortes,
                                                            agrupaciones = documento$agrupaciones)
        }
      }
      out
    })) |>

    # Lanza el armado en segundo plano; el estado se consulta en /api/jobs/<job_id>.
    plumber::pr_post("/api/dashboard/tablero/paquete", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      .tablero_publicar_lanzar(session_header(req))
    })) |>

    # Síncrona: cuenta estados y estima peso y tiempo, no escribe nada.
    plumber::pr_get("/api/dashboard/tablero/paquete/resumen", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_publicar_resumen(session_header(req)))
    })) |>

    # Lectura pura del registro de entregables de la sesión.
    plumber::pr_get("/api/dashboard/tablero/publicados", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_publicados(session_get(session_header(req))))
    })) |>

    # No escribe la clave ni marca el proyecto: el analista guarda con el PUT.
    plumber::pr_post("/api/dashboard/tablero/plantilla", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      body <- .tablero_parse_body(req)
      .tablero_body_campos(body, "clave")
      c(list(ok = TRUE), .tablero_plantilla(session_header(req), body$clave))
    })) |>

    # Lectura pura: arma cada plantilla para contarla y no guarda nada.
    plumber::pr_get("/api/dashboard/tablero/plantillas", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_plantillas_lista(session_header(req)))
    })) |>

    # Registra la imagen en los archivos del proyecto (marca el proyecto); no toca el documento.
    plumber::pr_post("/api/dashboard/tablero/imagen", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      body <- .tablero_parse_body(req)
      .tablero_body_campos(body, c("nombre", "datos"))
      list(ok = TRUE, imagen = .tablero_imagen_registrar(session_header(req), body$nombre, body$datos))
    })) |>

    plumber::pr_get("/api/dashboard/tablero/imagenes", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      list(ok = TRUE, imagenes = .tablero_imagenes_lista(session_get(session_header(req))))
    })) |>

    # Un <img> no manda la cabecera de sesión: se acepta `?sid=`, como /api/files/<id>/download.
    # Los bytes salen en `res` (plumber no serializa una respuesta ya armada); el
    # serializador del tablero rige solo para el error.
    plumber::pr_get("/api/dashboard/tablero/imagen/<id>", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, id, sid = NULL) {
      efectivo <- session_header(req)
      if (is.null(efectivo) && is.character(sid) && length(sid) >= 1L && nzchar(sid[[1]])) efectivo <- sid[[1]]
      meta <- .tablero_imagen_meta(session_get(efectivo), id)
      bytes <- readBin(meta$path, what = "raw", n = file.info(meta$path)$size)
      res$setHeader("Content-Type", if (identical(meta$ext, "png")) "image/png" else "image/jpeg")
      res$setHeader("Content-Length", as.character(length(bytes)))
      res$setHeader("Cache-Control", "no-store")
      res$body <- bytes
      res
    })) |>

    plumber::pr_get("/api/dashboard/tablero/geo", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, nivel = NULL, ...) {
      sid <- session_header(req)
      documento <- .tablero_leer(session_get(sid))
      nivel <- if (is.character(nivel) && length(nivel) >= 1L && nzchar(nivel[[1]])) nivel[[1]] else NULL
      c(list(ok = TRUE), .tablero_geo_mapa(.tablero_fuente(sid), documento$territorio, nivel))
    })) |>

    # Lectura pura: sin recorridos no prepara la base.
    plumber::pr_get("/api/dashboard/tablero/recorridos/revision", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_recorridos_revision(session_header(req)))
    })) |>

    plumber::pr_get("/api/dashboard/tablero/fuente", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      documento <- .tablero_leer(session_get(sid))
      c(list(ok = TRUE), .tablero_fuente_resumen(.tablero_fuente_con_documento(.tablero_fuente(sid), documento),
                                                     documento$minimo_casos))
    }))
}

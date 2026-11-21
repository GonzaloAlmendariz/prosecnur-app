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
#   POST /api/dashboard/tablero/plantilla {clave}: documento de una plantilla, SIN guardarlo
#                                         (dashboard_tablero_plantillas.R)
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
.tablero_resolver_entrada <- function(body) {
  .tablero_body_campos(body, c("bloques", "consultas", "corte"))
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
  list(bloques = bloques, consultas = consultas %||% list(), corte = body$corte)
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
      if (!is.null(entrada$bloques) || !length(entrada$consultas)) {
        out$resultados <- .tablero_resolver_documento(sid, entrada$bloques, entrada$corte)$resultados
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

    # No escribe la clave ni marca el proyecto: el analista guarda con el PUT.
    plumber::pr_post("/api/dashboard/tablero/plantilla", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      body <- .tablero_parse_body(req)
      .tablero_body_campos(body, "clave")
      c(list(ok = TRUE), .tablero_plantilla(session_header(req), body$clave))
    })) |>

    plumber::pr_get("/api/dashboard/tablero/fuente", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      documento <- .tablero_leer(session_get(sid))
      c(list(ok = TRUE), .tablero_fuente_resumen(.tablero_fuente(sid), documento$minimo_casos, documento$escalas))
    }))
}

# =============================================================================
# Endpoints HTTP del tablero del Dashboard (ADR 0151 §8)
# =============================================================================
#
# Router delgado: valida la entrada, llama al motor (dashboard_tablero_modelo.R,
# dashboard_tablero_resolver.R, dashboard_tablero_cache.R) y serializa. Se monta
# solo fuera del modo público: el tablero se edita en la app y se publica como
# paquete, no por estas rutas.
#
#   GET  /api/dashboard/tablero           documento normalizado con su revisión y lo que dice de sus bases
#                                         (dashboard_tablero_bases_servicio.R)
#   PUT  /api/dashboard/tablero           guarda {documento, expected_revision}; 409 si la revisión no es la vigente
#   POST /api/dashboard/tablero/resolver  {bloques?, consultas?, corte?, ficha?, base_datos?, errores_por_bloque?}:
#                                         resultados por id
#   POST /api/dashboard/tablero/diferencias  {variable, codigo, por, otra?, corte?, bloque?, base_datos?}: la tarjeta
#                                         de diferencias de una opción (dashboard_tablero_diferencias.R); lectura pura
#   POST /api/dashboard/tablero/mapa/grupos  {bloque, comparar, corte?, grupos?}: el mapa de un bloque, un resultado
#                                         por grupo de la pregunta de comparar (dashboard_tablero_mapa_por_grupos.R); lectura pura
#   GET  /api/dashboard/tablero/fuente?bases=a,b  base, casos, peso y variables con sus cortes; `por_base` con
#                                         cada base pedida (dashboard_tablero_bases_servicio.R)
#   GET  /api/dashboard/tablero/equivalencias?base_datos=&variable=  preguntas de otras bases que la matriz
#                                         de equivalencias propone comparar (dashboard_tablero_comparar_bases.R)
#   POST /api/dashboard/tablero/paquete   {formato?: "zip" | "html", recorrido?}: lanza el job que arma el paquete
#                                         descargable del dashboard o, con `recorrido`, el de ese recorrido solo
#                                         o el archivo HTML único (dashboard_tablero_publicar.R); sin cuerpo, zip
#   GET  /api/dashboard/tablero/paquete/resumen  qué tendría el paquete, sin armarlo
#   GET  /api/dashboard/tablero/publicados  paquetes de la sesión y de la carpeta del proyecto (dashboard_tablero_publicados_carpeta.R)
#   GET  /api/dashboard/tablero/enlace/nombre?propuesto=  nombre del enlace con su sufijo, sin red
#                                         (dashboard_tablero_enlace.R)
#   POST /api/dashboard/tablero/enlace    {nombre, reemplazar}: lanza el job que publica el enlace en Cloudflare
#   GET  /api/dashboard/tablero/enlaces   enlaces de la cuenta unidos con el registro del proyecto
#   DELETE /api/dashboard/tablero/enlaces/<nombre>  retira el enlace de Cloudflare
#   POST /api/dashboard/tablero/plantilla {clave}: documento de una plantilla, SIN guardarlo
#                                         (dashboard_tablero_plantillas.R)
#   GET  /api/dashboard/tablero/plantillas  plantillas que aplican al estudio, con páginas y bloques; sin guardar nada
#   POST /api/dashboard/tablero/imagen    {nombre, datos}: registra una imagen PNG o JPEG como archivo del
#                                         proyecto (dashboard_tablero_imagenes.R)
#   GET  /api/dashboard/tablero/imagenes  imágenes registradas del tablero
#   GET  /api/dashboard/tablero/imagen/<id>  bytes de una imagen registrada (acepta ?sid= para <img>)
#   GET  /api/dashboard/tablero/geo?nivel=&base_datos=  áreas del mapa de una base con su procedencia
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
#   consultas  objeto id -> consulta suelta del editor (cualquier corte válido de la base, sin caché);
#              cada una puede traer su `base_datos` o `comparar_bases`
#   corte      hasta dos pares {variable, codigo}
#   ficha      TRUE pide además los datos de la ficha técnica (`ficha`), para un
#              bloque que todavía no se guardó (dashboard_tablero_ficha.R)
#   base_datos la base de esa ficha sin guardar; sin ella, la predeterminada
#   errores_por_bloque  TRUE: un bloque que falla va en `errores` y los demás se resuelven
.tablero_resolver_entrada <- function(body) {
  .tablero_body_campos(body, c("bloques", "consultas", "corte", "ficha", "base_datos", "errores_por_bloque"))
  for (k in c("ficha", "errores_por_bloque")) {
    v <- body[[k]]
    if (!is.null(v) && !(is.logical(v) && length(v) == 1L && !is.na(v))) {
      stop_api(400, "E_BAD_REQUEST", sprintf("'%s' debe ser true o false.", k), details = list(campo = k))
    }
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
  list(bloques = bloques, consultas = consultas %||% list(), corte = body$corte, ficha = isTRUE(body$ficha),
       base_datos = .tablero_base_nombre(body$base_datos, "base_datos"),
       errores_por_bloque = isTRUE(body$errores_por_bloque))
}

# Parámetro de consulta de texto: el primero, o NULL si falta o está vacío.
.tablero_param <- function(x) {
  if (is.character(x) && length(x) >= 1L && !is.na(x[[1]]) && nzchar(trimws(x[[1]]))) trimws(x[[1]]) else NULL
}

# Parámetro `filtro` de GET /fuente: `variable:codigo[,variable:codigo]`, la gramática del
# parámetro `filtro` de la dirección. Cada par se parte en el primer `:` (un código puede
# llevar `:`; uno con coma no se distingue). NULL sin el parámetro; si no, los pares con la
# forma de `.tablero_corte_forma` (400 E_TABLERO_CORTE: par sin `:`, sin variable o sin
# código, más de dos pares, la misma variable dos veces). Contra la base lo valida el servicio.
.tablero_param_filtro <- function(x) {
  txt <- .tablero_param(x)
  if (is.null(txt)) return(NULL)
  pares <- lapply(strsplit(txt, ",", fixed = TRUE)[[1]], function(p) {
    i <- regexpr(":", p, fixed = TRUE)
    if (i < 1L) .tablero_corte_error("Cada corte necesita la variable y el código de la categoría.", par = trimws(p))
    list(variable = trimws(substr(p, 1L, i - 1L)), codigo = trimws(substring(p, i + 1L)))
  })
  if (!length(pares)) .tablero_corte_error("Cada corte necesita la variable y el código de la categoría.", par = txt)
  .tablero_corte_forma(pares)
}

#' Precisión con que el tablero escribe sus cifras en JSON: la de las rutas y la del paquete
#'
#' `NA` es el `digits` de jsonlite que escribe 15 cifras significativas. Las rutas
#' (`.tablero_serializer`) y el paquete (`.tablero_paquete_json`) usan esta misma constante: con 4 decimales en la
#' app, 2/58 llegaba como 0.0345 y se leía "3.5 %", mientras el publicado leía 0.03448... como "3.4 %" (revisión
#' metodológica del tablero publicado, F1). El redondeo de lo que se ve lo hace el formato de la app y del visor, una
#' sola vez, sobre el mismo número. test-dashboard-tablero-precision.R lo fija para cada ruta.
#' @keywords internal
TABLERO_JSON_DIGITOS <- NA

#' Serializador de las rutas del tablero: NA y NULL salen como null; un objeto
#' vacío, como {}; una lista vacía, como [].
#'
#' Todas las rutas escriben con `TABLERO_JSON_DIGITOS`, la precisión del paquete. Un p
#' como 1.5e-05 de /diferencias sale entero (antes pedía `I(4)` para no salir como 0).
#' @keywords internal
.tablero_serializer <- function() {
  plumber::serializer_unboxed_json(na = "null", null = "null", digits = TABLERO_JSON_DIGITOS)
}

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
      sid <- session_header(req)
      .tablero_heredar_anterior(sid)   # título y logo del tablero anterior, una vez (dashboard_tablero_heredar_anterior.R)
      .tablero_documento_respuesta(session_get(sid))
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
        r <- .tablero_resolver_documento(sid, entrada$bloques, entrada$corte, entrada$errores_por_bloque)
        out$resultados <- r$resultados
        if (entrada$errores_por_bloque) out$errores <- r$errores
      }
      if (entrada$ficha) {
        out$ficha <- .tablero_ficha_de_base(sid, entrada$base_datos)   # dashboard_tablero_bases_servicio.R
      }
      if (length(entrada$consultas)) {
        out$consultas <- .tablero_resolver_consultas(sid, entrada$consultas, entrada$corte)
      }
      out
    })) |>

    # Lectura pura: calcula con el documento guardado y no escribe nada.
    plumber::pr_post("/api/dashboard/tablero/diferencias", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      c(list(ok = TRUE), .tablero_diferencias(sid, .tablero_dif_entrada(.tablero_parse_body(req))))
    })) |>

    # Lectura pura: el mapa de un bloque por cada grupo de una pregunta, en un solo pedido.
    plumber::pr_post("/api/dashboard/tablero/mapa/grupos", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      c(list(ok = TRUE), .tablero_mapa_por_grupos(sid, .tablero_mapa_grupos_entrada(.tablero_parse_body(req))))
    })) |>

    # Lanza el armado en segundo plano; el estado se consulta en /api/jobs/<job_id>.
    plumber::pr_post("/api/dashboard/tablero/paquete", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      body <- .tablero_parse_body(req)
      .tablero_body_campos(body, c("formato", "recorrido"))
      .tablero_publicar_lanzar(session_header(req), .tablero_publicar_formato(body$formato), body$recorrido)
    })) |>

    # Síncrona: cuenta estados y estima peso y tiempo, no escribe nada.
    plumber::pr_get("/api/dashboard/tablero/paquete/resumen", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, recorrido = NULL, ...) {
      c(list(ok = TRUE), .tablero_publicar_resumen(session_header(req), .tablero_param(recorrido)))
    })) |>

    # Registro de entregables de la sesión más los publicados que siguen junto al proyecto
    # (dashboard_tablero_publicados_carpeta.R). No marca el proyecto como modificado.
    plumber::pr_get("/api/dashboard/tablero/publicados", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_publicados_proyecto(session_header(req)))
    })) |>

    # Enlace público en Cloudflare (dashboard_tablero_enlace.R). El nombre se arma sin red.
    plumber::pr_get("/api/dashboard/tablero/enlace/nombre", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, propuesto = NULL, ...) {
      c(list(ok = TRUE), .tablero_enlace_nombre_propuesta(session_header(req), .tablero_param(propuesto)))
    })) |>

    # Lanza la publicación en segundo plano; el estado se consulta en /api/jobs/<job_id>.
    plumber::pr_post("/api/dashboard/tablero/enlace", serializer = .tablero_serializer(),
                     wrap_endpoint(function(req, res, ...) {
      body <- .tablero_parse_body(req)
      .tablero_body_campos(body, c("nombre", "reemplazar"))
      if (!is.null(body$reemplazar) && !(is.logical(body$reemplazar) && length(body$reemplazar) == 1L &&
                                         !is.na(body$reemplazar))) {
        stop_api(400, "E_BAD_REQUEST", "'reemplazar' debe ser true o false.", details = list(campo = "reemplazar"))
      }
      .tablero_enlace_lanzar(session_header(req), body$nombre, isTRUE(body$reemplazar))
    })) |>

    # Consulta la cuenta de Cloudflare (con tiempo máximo) y el registro del proyecto; no escribe nada.
    plumber::pr_get("/api/dashboard/tablero/enlaces", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_enlaces_lista(session_header(req)))
    })) |>

    plumber::pr_delete("/api/dashboard/tablero/enlaces/<nombre>", serializer = .tablero_serializer(),
                       wrap_endpoint(function(req, res, nombre) {
      .tablero_enlace_retirar(session_header(req), nombre)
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
                    wrap_endpoint(function(req, res, nivel = NULL, base_datos = NULL, ...) {
      c(list(ok = TRUE), .tablero_geo_de_base(session_header(req), .tablero_param(base_datos), .tablero_param(nivel)))
    })) |>

    # Lectura pura: la matriz sugiere, el documento guarda lo que el analista elige (ADR 0103).
    plumber::pr_get("/api/dashboard/tablero/equivalencias", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, base_datos = NULL, variable = NULL, ...) {
      c(list(ok = TRUE), .tablero_equivalencias_respuesta(session_header(req), .tablero_param(base_datos),
                                                          .tablero_param(variable)))
    })) |>

    # Lectura pura: sin recorridos no prepara la base.
    plumber::pr_get("/api/dashboard/tablero/recorridos/revision", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), .tablero_recorridos_revision(session_header(req)))
    })) |>

    plumber::pr_get("/api/dashboard/tablero/fuente", serializer = .tablero_serializer(),
                    wrap_endpoint(function(req, res, bases = NULL, filtro = NULL, ...) {
      pedidas <- .tablero_param(bases)
      pedidas <- if (is.null(pedidas)) NULL else unique(trimws(strsplit(pedidas, ",", fixed = TRUE)[[1]]))
      # `?filtro=E2_sex:2`: los `n` de las categorías cuentan solo los casos del filtro.
      c(list(ok = TRUE), .tablero_fuente_respuesta(session_header(req), pedidas[nzchar(pedidas)],
                                                   filtro = .tablero_param_filtro(filtro)))
    }))
}

# =============================================================================
# Endpoints HTTP de indicadores (ADR 0153), etapa F1.5
# =============================================================================
#
# Router delgado: valida la entrada, llama al servicio (indicadores_servicio.R)
# y serializa. Se monta fuera del modo público.
#
#   GET  /api/indicadores?base=           contenido de la base con su revisión; la primera vez
#                                         migra Dimensiones y calculadas y lo dice en `migracion`
#   PUT  /api/indicadores                 {base, documento, expected_revision}: 409 con revisión vieja
#   POST /api/indicadores/resumen         {base, indicador, grupo?, cruce?, distribucion?}: cifra con el
#                                         peso y la regla de significancia del estudio. `indicador` es
#                                         un id o un borrador (objeto): el borrador se valida como en
#                                         el PUT y se calcula sin escribir (vista previa)
#   GET  /api/indicadores/usos?base=&id=  quién usa un indicador
#
# Un NULL de R sale como `null` (no `{}`): la cifra de una celda que no se
# publica es `null` y el documento vuelve igual por el PUT.

.indicadores_serializer <- function() {
  plumber::serializer_unboxed_json(na = "null", null = "null", digits = NA)
}

.indicadores_body <- function(req, admitidos) {
  body <- .analitica_json_body(req)
  if (!is.list(body)) stop_api(400, "E_BAD_REQUEST", "El cuerpo de la petición debe ser un objeto JSON.")
  ajenas <- setdiff(names(body), admitidos)
  if (length(ajenas)) {
    stop_api(400, "E_BAD_REQUEST", sprintf("El pedido trae un campo que esta ruta no reconoce: '%s'.", ajenas[[1]]),
             details = list(campo = ajenas[[1]], admitidos = as.list(admitidos)))
  }
  body
}

mount_indicadores <- function(pr) {
  pr |>
    plumber::pr_get("/api/indicadores", serializer = .indicadores_serializer(),
                    wrap_endpoint(function(req, res, base = "") {
      c(list(ok = TRUE), indicadores_consultar(session_header(req), base))
    })) |>
    plumber::pr_put("/api/indicadores", serializer = .indicadores_serializer(),
                    wrap_endpoint(function(req, res) {
      body <- .indicadores_body(req, c("base", "documento", "expected_revision"))
      if (is.null(body$expected_revision)) {
        stop_api(400, "E_BAD_REQUEST", "Falta 'expected_revision': la revisión que tenías abierta.")
      }
      c(list(ok = TRUE), indicadores_guardar_base(session_header(req), body$base, body$documento,
                                                  body$expected_revision))
    })) |>
    plumber::pr_post("/api/indicadores/resumen", serializer = .indicadores_serializer(),
                     wrap_endpoint(function(req, res) {
      body <- .indicadores_body(req, c("base", "indicador", "grupo", "cruce", "distribucion"))
      cruce <- if (is.null(body$cruce)) NULL else .origen_externo_chr(body$cruce)
      distribucion <- body$distribucion %||% FALSE
      if (!is.logical(distribucion) || length(distribucion) != 1L || is.na(distribucion)) {
        stop_api(400, "E_BAD_REQUEST", "'distribucion' es true o false.")
      }
      sid <- session_header(req)
      if (is.list(body$indicador)) {
        # Borrador: vista previa sin escribir (indicadores_vista_previa.R).
        return(c(list(ok = TRUE), indicadores_resumen_borrador(sid, body$base, body$indicador, grupo = body$grupo,
                                                                cruce = cruce, distribucion = distribucion)))
      }
      if (!nzchar(.origen_externo_chr(body$indicador))) {
        stop_api(400, "E_BAD_REQUEST", "Falta 'indicador': su id, \"ind:<id>\" o el borrador del indicador.")
      }
      c(list(ok = TRUE), indicadores_resumen_servicio(sid, body$base, body$indicador, grupo = body$grupo,
                                                      cruce = cruce, distribucion = distribucion))
    })) |>
    plumber::pr_get("/api/indicadores/usos", serializer = .indicadores_serializer(),
                    wrap_endpoint(function(req, res, base = "", id = "") {
      if (!nzchar(id)) stop_api(400, "E_BAD_REQUEST", "Falta 'id': el indicador del que se piden los usos.")
      c(list(ok = TRUE), indicadores_usos(session_header(req), base, id))
    }))
}

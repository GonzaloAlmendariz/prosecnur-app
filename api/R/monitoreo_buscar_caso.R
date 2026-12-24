# Buscador general: respuestas del corte de Monitoreo por su código. Devuelve el código, la fecha y el responsable,
# nunca nombres, teléfonos ni correos.

# Primera columna de `nombres` que existe, como texto sin NA.
.monitoreo_buscar_caso_col <- function(datos, nombres) {
  hay <- intersect(nombres, names(datos))
  salida <- character(nrow(datos))
  for (n in hay) {
    v <- trimws(as.character(datos[[n]]))
    vacios <- !nzchar(salida)
    salida[vacios] <- ifelse(is.na(v[vacios]), "", v[vacios])
  }
  salida
}

monitoreo_buscar_caso <- function(sid, q, limite = 5L) {
  s <- session_get(sid)
  q <- tolower(trimws(as.character(q %||% "")))
  datos <- s$monitoreo_snapshot$data
  if (nchar(q) < 3L || !is.data.frame(datos) || !nrow(datos)) {
    return(list(ok = TRUE, casos = list()))
  }
  uuid <- .monitoreo_buscar_caso_col(datos, c("_uuid", "response_id"))
  id <- .monitoreo_buscar_caso_col(datos, c("_id", "response_id"))
  persona <- names(datos)[grepl("^(cv_id|codigo_persona|codigo personal|person_code)$", names(datos), ignore.case = TRUE)]
  declarada <- unique(as.character(datos[[".source_declared_person_code_var"]]))
  persona <- .monitoreo_buscar_caso_col(datos, unique(c(declarada[!is.na(declarada)], persona)))
  # Solo respuestas: un contacto del listado sin respuesta no tiene ficha que abrir.
  halla <- (nzchar(uuid) | nzchar(id)) &
    (startsWith(tolower(uuid), q) | startsWith(tolower(id), q) | grepl(q, tolower(persona), fixed = TRUE))
  filas <- utils::head(which(halla), as.integer(limite))
  fecha <- substr(.monitoreo_buscar_caso_col(datos, c("start", "_submission_time", "date_created")), 1L, 10L)
  responsable <- .monitoreo_buscar_caso_col(datos, c("codigo_pulso", "operador"))
  list(ok = TRUE, casos = lapply(filas, function(i) list(
    codigo = if (nzchar(persona[i])) persona[i] else if (nzchar(id[i])) id[i] else uuid[i],
    respuesta = if (nzchar(id[i])) id[i] else uuid[i],
    fecha = fecha[i],
    responsable = responsable[i]
  )))
}

mount_monitoreo_buscar_caso <- function(pr) {
  pr |> plumber::pr_get("/api/monitoreo/buscar-caso", wrap_endpoint(function(req, res, q = "", ...) {
    monitoreo_buscar_caso(.rfc_sid(req), q)
  }))
}

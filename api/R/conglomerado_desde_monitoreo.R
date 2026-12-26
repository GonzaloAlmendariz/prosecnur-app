# La manzana o el aula de cada entrevista, traída de Monitoreo a la base de análisis
#
# En un estudio por conglomerados, las entrevistas de una misma manzana o aula se parecen: sin esa columna, cada caso
# cuenta por separado, el margen sale más chico que el real y aparecen más diferencias de las debidas. La base que se
# analiza muchas veces no la trae, y Monitoreo sí. Aquí se ofrece traerla por el identificador de la entrevista.
#
# `conglomerado_monitoreo` guarda la decisión por base (`columna`, `llave`), no los valores: la columna se vuelve a leer
# del último corte cada vez que se arman las fuentes (`.load_rp_sources`). No toca la base cargada ni la final.

.CGL_LLAVES <- c("_uuid", "_id", "meta/instanceID", "instanceID", "response_id", "respondent_id")

.cgl_texto <- function(x) {
  x <- trimws(as.character(x))
  x[is.na(x)] <- ""
  x
}

#' Valor de la columna de Monitoreo para cada caso de la base ("" sin coincidencia)
#' @keywords internal
.cgl_emparejar <- function(data, monitoreo, llave, columna) {
  ids <- .cgl_texto(monitoreo[[llave]])
  valores <- .cgl_texto(monitoreo[[columna]])
  # Un identificador repetido en Monitoreo no dice de cuál de sus filas es la entrevista.
  sirve <- nzchar(ids) & !ids %in% ids[duplicated(ids)]
  out <- valores[sirve][match(.cgl_texto(data[[llave]]), ids[sirve])]
  out[is.na(out)] <- ""
  out
}

#' Columna de Monitoreo que se puede traer a una base, o NULL
#' @return `list(columna, llave, casos, coinciden, conglomerados)`.
#' @keywords internal
.cgl_oferta <- function(data, monitoreo) {
  if (!is.data.frame(data) || !is.data.frame(monitoreo) || !nrow(data)) return(NULL)
  columna <- .sig_columna_conocida(monitoreo, c(.SIG_CONGLOMERADOS_CONOCIDOS, .SIG_CONGLOMERADOS_TERRITORIALES))
  llaves <- intersect(.CGL_LLAVES, intersect(names(data), names(monitoreo)))
  if (is.null(columna) || !length(llaves)) return(NULL)
  valores <- lapply(llaves, function(k) .cgl_emparejar(data, monitoreo, k, columna))
  coinciden <- vapply(valores, function(v) sum(nzchar(v)), integer(1))
  mejor <- which.max(coinciden)
  if (!coinciden[mejor]) return(NULL)
  v <- valores[[mejor]]
  list(columna = columna, llave = llaves[mejor], casos = nrow(data), coinciden = coinciden[mejor],
       conglomerados = length(unique(v[nzchar(v)])))
}

.cgl_monitoreo <- function(s) ((s %||% list())$monitoreo_snapshot %||% list())$data

#' Las fuentes de Analítica con la columna traída, en las bases donde se confirmó
#'
#' Una base que ya trae la columna conserva la suya.
#' @keywords internal
.cgl_aplicar <- function(s, data_sources) {
  decision <- (s %||% list())$conglomerado_monitoreo
  monitoreo <- .cgl_monitoreo(s)
  if (!is.list(decision) || !is.data.frame(monitoreo)) return(data_sources)
  for (b in intersect(names(decision), names(data_sources))) {
    d <- decision[[b]]; data <- data_sources[[b]]
    if (!is.data.frame(data) || !all(c(d$columna, d$llave) %in% names(monitoreo)) || !d$llave %in% names(data) ||
        d$columna %in% names(data)) next
    v <- .cgl_emparejar(data, monitoreo, d$llave, d$columna)
    data_sources[[b]][[d$columna]] <- ifelse(nzchar(v), v, NA_character_)
  }
  data_sources
}

#' Estado de una base: si el diseño pide la columna, si falta, qué se puede traer y si ya se trajo
#' @keywords internal
.cgl_estado <- function(sid, base) {
  s <- session_get(sid)
  traida <- (s$conglomerado_monitoreo %||% list())[[base]]
  data <- .load_rp_sources(sid)$data_sources[[base]]
  if (!is.null(traida)) data[[traida$columna]] <- NULL
  por_conglomerados <- identical(.sig_diseno_del_estudio(s)$clase, "conglomerados")
  propia <- .sig_columna_conocida(data, c(.SIG_CONGLOMERADOS_CONOCIDOS, .SIG_CONGLOMERADOS_TERRITORIALES))
  list(ok = TRUE, base = base, por_conglomerados = por_conglomerados,
       falta = por_conglomerados && is.null(propia) && is.null(traida),
       oferta = if (por_conglomerados && is.null(propia)) .cgl_oferta(data, .cgl_monitoreo(s)),
       traida = !is.null(traida))
}

#' Trae la columna a una base o la quita, y la regla de diferencias guardada la sigue
#' @keywords internal
.cgl_decidir <- function(sid, base, traer) {
  estado <- .cgl_estado(sid, base)
  decision <- session_get(sid)$conglomerado_monitoreo %||% list()
  previa <- decision[[base]]
  if (isTRUE(traer) && is.null(estado$oferta)) {
    stop_api(409, "E_CONGLOMERADO_SIN_OFERTA",
             "Monitoreo no tiene una columna de manzana o de aula que coincida con los identificadores de esta base.")
  }
  decision[[base]] <- if (isTRUE(traer)) estado$oferta[c("columna", "llave")] else NULL
  session_set(sid, "conglomerado_monitoreo", if (length(decision)) decision else NULL)
  cfg <- .graficos_config_get(sid)
  regla <- cfg$significancia
  if (is.list(regla) && identical(regla$prueba, "rao_scott")) {
    actual <- as.character(regla$conglomerado %||% "")[1]
    if (isTRUE(traer) && !nzchar(actual)) regla$conglomerado <- estado$oferta$columna
    if (!isTRUE(traer) && !length(decision) && identical(actual, previa$columna)) regla["conglomerado"] <- list(NULL)
    cfg$significancia <- regla
    .graficos_config_set(sid, cfg)
  }
  .cgl_estado(sid, base)
}

mount_conglomerado_monitoreo <- function(pr) {
  base_de <- function(sid, base) {
    base <- trimws(as.character(base %||% "")[1])
    fuentes <- names(.load_rp_sources(sid)$data_sources)
    if (is.na(base) || !nzchar(base)) return(fuentes[[1]])
    if (!base %in% fuentes) stop_api(404, "E_CONGLOMERADO_BASE", sprintf("El estudio no tiene la base \"%s\" en Analítica.", base))
    base
  }
  pr |>
    plumber::pr_get("/api/analitica/conglomerado", wrap_endpoint(function(req, res, base = "", ...) {
      sid <- session_header(req)
      .cgl_estado(sid, base_de(sid, base))
    })) |>
    plumber::pr_post("/api/analitica/conglomerado", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      cuerpo <- .sig_leer_regla_body(req)
      .cgl_decidir(sid, base_de(sid, cuerpo$base), isTRUE(cuerpo$traer))
    }))
}

# hojas_ruta_cuotas_canonicas.R — el envío por cuotas con dimensiones declaradas y su único lector (ADR 0147 §7).
#
# Con dimensiones declaradas, el envío lleva:
#   zonas[]   = {id_zona, ubigeo, nombre, n, cuotas = [{celda: {<clave>: <codigo>}, n}], dimensiones, sede?, caracter?}
#   sedes[]   = {id, nombre, cuota_en, zonas, n, dimensiones, cuotas, ambitos, caracter?}       (si hay sedes)
#   fichas[]  = {ump, sede, zona_o_area, rango_encuestas, metas, estrato, area_asignada, tope_por_punto}
#   dimensiones = el catálogo (la declaración sin las sedes): los rótulos salen de aquí, no viajan en la celda.
# Sin declaración se escribe exactamente la forma heredada (`sexo, rango_id, rango_edad, n`) y la huella no cambia.
#
# `hojas_ruta_cuotas_canonicas(envio)` es el único lector en R: Material y Monitoreo leen a través de él.
# Convierte la celda heredada a `celda = {sexo = tolower(sexo), edad = rango_id}` ("Total" quita el sexo) y
# sintetiza el catálogo desde `config$age_ranges`. Un sexo o un rango que no está en el catálogo no se
# descarta: sigue en su celda y se avisa.

HOJAS_RUTA_CUOTAS_CANONICAS_SCHEMA <- "cuotas_canonicas_v1"
# Claves que el envío por cuotas lleva sólo cuando se declararon dimensiones (hojas_ruta_envio.R las conserva).
.HOJAS_RUTA_ENVIO_CUOTAS_DECLARADAS_KEYS <- c("dimensiones", "sedes", "fichas")

# Zona -> ciudad del registro (NA si el distrito no está empaquetado).
.hrcc_ciudad <- function(ubigeos) {
  cs <- unique(vapply(as.character(ubigeos), .hojas_ruta_ciudad_de_ubigeo, ""))
  cs <- cs[!is.na(cs)]
  if (length(cs) == 1L) cs else NA_character_
}

#' Unidades de cuota: cada zona, salvo las de una sede con la cuota en la sede, que forman una sola unidad
#' cuyo N es la suma del N de sus zonas. Pura.
#' @param zonas_df data.frame(ubigeo, nombre, n) en el orden de la matriz.
#' @keywords internal
hojas_ruta_cuotas_unidades <- function(zonas_df, dims) {
  sedes <- dims$sedes %||% list()
  sede_de <- list()
  for (s in sedes) for (z in unlist(s$zonas)) sede_de[[z]] <- s
  out <- list()
  emitidas <- character(0)
  for (i in seq_len(nrow(zonas_df))) {
    u <- as.character(zonas_df$ubigeo[[i]])
    s <- sede_de[[u]]
    if (!is.null(s) && identical(s$cuota_en, "sede")) {
      if (s$id %in% emitidas) next
      zs <- intersect(as.character(unlist(s$zonas)), as.character(zonas_df$ubigeo))
      out[[length(out) + 1L]] <- list(
        tipo = "sede", id = s$id, nombre = if (nzchar(s$nombre)) s$nombre else s$id,
        n = as.integer(sum(zonas_df$n[zonas_df$ubigeo %in% zs])), zonas = as.list(zs),
        ciudad = .hrcc_ciudad(zs), sede = s$id, ambitos = s$ambitos %||% list()
      )
      emitidas <- c(emitidas, s$id)
    } else {
      out[[length(out) + 1L]] <- list(
        tipo = "zona", id = u, nombre = as.character(zonas_df$nombre[[i]]), n = as.integer(zonas_df$n[[i]]),
        zonas = list(u), ciudad = .hrcc_ciudad(u), sede = if (is.null(s)) NULL else s$id, ambitos = list()
      )
    }
  }
  out
}

#' Lo que hoy se enviaría con dimensiones declaradas: la misma función sirve al envío, a su huella vigente y a
#' la vista previa. Valida de forma estricta (422 con su causa).
#' @param cfg configuración de `hojas_ruta_config_para_reparto()`.
#' @return list(zonas, dimensiones, sedes, fichas, unidades, avisos); `sedes` y `fichas` NULL si no aplican.
#' @keywords internal
hojas_ruta_cuotas_envio_declarado <- function(cfg) {
  dims <- hojas_ruta_dimensiones_cuota_normalizar(cfg$dimensiones_cuota)
  hojas_ruta_dimensiones_cuota_validar(dims, cfg)
  base <- hojas_ruta_dimensiones_base_censal(cfg, dims)
  unidades <- hojas_ruta_cuotas_unidades(base$zonas, dims)
  avisos <- list()
  for (i in seq_along(unidades)) {
    r <- hojas_ruta_dimensiones_repartir_unidad(unidades[[i]], dims, base$cells)
    unidades[[i]]$dimensiones <- r$dimensiones
    unidades[[i]]$cuotas <- r$cuotas
    avisos <- c(avisos, r$avisos)
  }
  caracter <- cfg$caracter_cuotas %||% list()
  unidad_de <- stats::setNames(unidades, vapply(unidades, function(u) u$id, ""))
  sede_cuota <- vapply(Filter(function(u) identical(u$tipo, "sede"), unidades), function(u) u$id, "")
  zonas <- lapply(seq_len(nrow(base$zonas)), function(i) {
    ub <- as.character(base$zonas$ubigeo[[i]])
    u <- unidad_de[[ub]]
    sede <- NULL
    for (s in dims$sedes %||% list()) if (ub %in% unlist(s$zonas)) sede <- s$id
    z <- list(id_zona = ub, ubigeo = ub, nombre = as.character(base$zonas$nombre[[i]]), n = as.integer(base$zonas$n[[i]]),
              cuotas = if (is.null(u)) list() else u$cuotas,
              dimensiones = if (is.null(u)) list() else u$dimensiones)
    if (!is.null(sede)) z$sede <- sede
    if (length(caracter)) z$caracter <- caracter
    z
  })
  sedes <- NULL
  if (length(dims$sedes)) {
    sedes <- lapply(dims$sedes, function(s) {
      zs <- intersect(as.character(unlist(s$zonas)), as.character(base$zonas$ubigeo))
      u <- if (s$id %in% sede_cuota) unidad_de[[s$id]] else NULL
      out <- list(id = s$id, nombre = if (nzchar(s$nombre)) s$nombre else s$id, cuota_en = s$cuota_en, zonas = as.list(zs),
                  n = as.integer(sum(base$zonas$n[base$zonas$ubigeo %in% zs])),
                  dimensiones = if (is.null(u)) list() else u$dimensiones,
                  cuotas = if (is.null(u)) list() else u$cuotas,
                  ambitos = s$ambitos %||% list())
      if (length(caracter)) out$caracter <- caracter
      out
    })
  }
  fichas <- NULL
  if (!is.null(dims$fichas)) {
    zonas_n <- stats::setNames(as.list(base$zonas$n), as.character(base$zonas$ubigeo))
    f <- hojas_ruta_cuotas_fichas_armar(unidades, dims, zonas_n)
    fichas <- f$fichas
    avisos <- c(avisos, f$avisos)
  }
  catalogo <- dims
  catalogo$sedes <- NULL
  list(zonas = zonas, dimensiones = catalogo, sedes = sedes, fichas = fichas, unidades = unidades, avisos = avisos)
}

#' Las claves que el envío y la huella llevan además de las zonas (NULL sin declaración).
#' @keywords internal
.hojas_ruta_cuotas_extra <- function(x) {
  if (!is.list(x) || is.null(x$dimensiones)) return(NULL)
  extra <- list(dimensiones = x$dimensiones)
  if (!is.null(x$sedes)) extra$sedes <- x$sedes
  if (!is.null(x$fichas)) extra$fichas <- x$fichas
  extra
}

# ---------------------------------------------------------------------------------------------------------
# Lector canónico
# ---------------------------------------------------------------------------------------------------------

.hrcc_aviso <- function(code, message, ...) c(list(level = "warn", code = code, message = message), list(...))

# Catálogo sintetizado de un envío heredado: sexo (si alguna celda lo trae) y edad con los rangos de la config.
.hrcc_catalogo_heredado <- function(config, zonas) {
  cuotas <- unlist(lapply(zonas, function(z) Filter(is.list, z$cuotas %||% list())), recursive = FALSE)
  sexos <- unique(vapply(cuotas, function(q) .hojas_ruta_envio_chr(q$sexo), ""))
  avisos <- list()
  dims <- list()
  if (any(tolower(sexos) %in% names(.HRDC_SEXO_CENSO))) {
    dims[[length(dims) + 1L]] <- list(clave = "sexo", etiqueta = "Sexo", tipo = "sexo", reparto = "censo", niveles = .HRDC_SEXO_NIVELES)
  }
  raros <- setdiff(sexos, c("Hombre", "Mujer", "Total", ""))
  if (length(raros)) {
    avisos[[length(avisos) + 1L]] <- .hrcc_aviso("W_CUOTA_SEXO_FUERA_DE_CATALOGO",
      sprintf("La cuota trae un sexo que no es hombre ni mujer (%s): sigue en su celda.", paste(raros, collapse = ", ")),
      valores = as.list(raros))
  }
  niveles <- lapply(Filter(is.list, unname((config %||% list())$age_ranges %||% list())), .hrdc_nivel, tipo = "rango_edad")
  codigos <- vapply(niveles, function(n) n$codigo, "")
  vistos <- character(0)
  for (q in cuotas) {
    id <- .hojas_ruta_envio_chr(q$rango_id)
    if (!nzchar(id) || id %in% c(codigos, vistos)) next
    vistos <- c(vistos, id)
    niveles[[length(niveles) + 1L]] <- list(codigo = id, etiqueta = .hojas_ruta_envio_chr(q$rango_edad), min = NA_integer_, max = NA_integer_)
  }
  if (length(vistos)) {
    avisos[[length(avisos) + 1L]] <- .hrcc_aviso("W_CUOTA_RANGO_FUERA_DE_CATALOGO",
      sprintf("La cuota trae rangos de edad que no están en la configuración del envío (%s): se leen sin edad mínima ni máxima.",
              paste(vistos, collapse = ", ")), rangos = as.list(vistos))
  }
  dims[[length(dims) + 1L]] <- list(clave = "edad", etiqueta = "Edad", tipo = "rango_edad", reparto = "censo", niveles = niveles)
  list(catalogo = list(schema = HOJAS_RUTA_DIMENSIONES_SCHEMA, dimensiones = dims), avisos = avisos)
}

.hrcc_celda_heredada <- function(q) {
  sexo <- tolower(.hojas_ruta_envio_chr(q$sexo))
  edad <- .hojas_ruta_envio_chr(q$rango_id)
  if (identical(sexo, "total") || !nzchar(sexo)) list(edad = edad) else list(sexo = sexo, edad = edad)
}

.hrcc_cuotas <- function(cuotas, heredada) {
  lapply(Filter(is.list, cuotas %||% list()), function(q) {
    celda <- if (heredada) .hrcc_celda_heredada(q) else lapply(q$celda %||% list(), .hojas_ruta_envio_chr)
    list(celda = celda, n = .hojas_ruta_envio_int(q$n))
  })
}

.hrcc_lista <- function(x) as.list(as.character(unlist(x %||% list(), use.names = FALSE)))

#' Lector canónico del envío por cuotas (ADR 0147 §7). Lee la forma declarada y la heredada.
#' @param envio `runs[[fase]]$envio` (de la sesión, del .pulso o de un JSON).
#' @return list(schema, declarado, dimensiones, filtro_edad, zonas, sedes, fichas, unidades, avisos,
#'   sample_fingerprint). Cada unidad es `{tipo = "zona" | "sede", id, nombre, n, zonas, dimensiones, cuotas, sede}`.
#' @keywords internal
hojas_ruta_cuotas_canonicas <- function(envio) {
  if (!is.list(envio) || !identical(.hojas_ruta_envio_chr(envio$kind), "cuotas")) return(NULL)
  zonas_raw <- Filter(is.list, envio$zonas %||% list())
  declarado <- !is.null(envio$dimensiones)
  avisos <- list()
  if (declarado) {
    catalogo <- hojas_ruta_dimensiones_cuota_normalizar(envio$dimensiones)
  } else {
    h <- .hrcc_catalogo_heredado(envio$config, zonas_raw)
    catalogo <- h$catalogo
    avisos <- h$avisos
  }
  todas <- vapply(catalogo$dimensiones, function(d) d$clave, "")
  zonas <- lapply(zonas_raw, function(z) {
    cuotas <- .hrcc_cuotas(z$cuotas, heredada = !declarado)
    dims_z <- if (declarado) .hrcc_lista(z$dimensiones) else as.list(intersect(todas, unique(unlist(lapply(cuotas, function(q) names(q$celda))))))
    out <- list(id_zona = .hojas_ruta_envio_chr(z$id_zona %||% z$ubigeo), ubigeo = .hojas_ruta_envio_chr(z$ubigeo),
                nombre = .hojas_ruta_envio_chr(z$nombre), n = .hojas_ruta_envio_int(z$n),
                sede = if (nzchar(.hojas_ruta_envio_chr(z$sede))) .hojas_ruta_envio_chr(z$sede) else NULL,
                dimensiones = dims_z, cuotas = cuotas)
    if (length(z$caracter)) out$caracter <- z$caracter
    out
  })
  sedes <- lapply(Filter(is.list, envio$sedes %||% list()), function(s) {
    out <- list(id = .hojas_ruta_envio_chr(s$id), nombre = .hojas_ruta_envio_chr(s$nombre), cuota_en = .hojas_ruta_envio_chr(s$cuota_en),
                zonas = .hrcc_lista(s$zonas), n = .hojas_ruta_envio_int(s$n), dimensiones = .hrcc_lista(s$dimensiones),
                cuotas = .hrcc_cuotas(s$cuotas, heredada = FALSE), ambitos = s$ambitos %||% list())
    if (length(s$caracter)) out$caracter <- s$caracter
    out
  })
  sede_cuota <- Filter(function(s) identical(s$cuota_en, "sede"), sedes)
  ids_sede_cuota <- vapply(sede_cuota, function(s) s$id, "")
  unidades <- list()
  emitidas <- character(0)
  for (z in zonas) {
    if (!is.null(z$sede) && z$sede %in% ids_sede_cuota) {
      if (z$sede %in% emitidas) next
      s <- sede_cuota[[match(z$sede, ids_sede_cuota)]]
      unidades[[length(unidades) + 1L]] <- list(tipo = "sede", id = s$id, nombre = s$nombre, n = s$n, zonas = s$zonas,
                                                dimensiones = s$dimensiones, cuotas = s$cuotas, sede = s$id)
      emitidas <- c(emitidas, s$id)
    } else {
      unidades[[length(unidades) + 1L]] <- list(tipo = "zona", id = z$id_zona, nombre = z$nombre, n = z$n, zonas = list(z$ubigeo),
                                                dimensiones = z$dimensiones, cuotas = z$cuotas, sede = z$sede)
    }
  }
  list(
    schema = HOJAS_RUTA_CUOTAS_CANONICAS_SCHEMA,
    declarado = declarado,
    dimensiones = catalogo$dimensiones,
    filtro_edad = catalogo$filtro_edad,
    zonas = zonas,
    sedes = sedes,
    fichas = Filter(is.list, envio$fichas %||% list()),
    unidades = unidades,
    avisos = avisos,
    sample_fingerprint = .hojas_ruta_envio_chr(envio$sample_fingerprint)
  )
}

#' Vista previa canónica de una configuración: lo que hoy saldría en el envío, leído con el lector canónico,
#' con la huella vigente (la misma que compara Material). GET /api/hojas-ruta/cuotas/zonas.
#' @keywords internal
hojas_ruta_cuotas_vista_previa <- function(config) {
  cfg <- hojas_ruta_config_para_reparto(config)
  if (hojas_ruta_dimensiones_declaradas(cfg)) {
    v <- hojas_ruta_cuotas_envio_declarado(cfg)
    zonas <- v$zonas
    extra <- .hojas_ruta_cuotas_extra(v)
    avisos <- v$avisos
  } else {
    zonas <- .hojas_ruta_zonas_vigentes(config)
    extra <- NULL
    avisos <- list()
  }
  envio <- c(list(kind = "cuotas", zonas = zonas, config = cfg,
                  sample_fingerprint = .hojas_ruta_cuotas_fingerprint(zonas, extra)), extra)
  out <- hojas_ruta_cuotas_canonicas(envio)
  out$avisos <- c(out$avisos, avisos)
  out
}

# hojas_ruta_dimensiones_cuota.R — dimensiones de cuota declaradas por estudio (ADR 0147 §1-4).
#
# Un territorial por cuotas puede declarar sus propias dimensiones en `config$dimensiones_cuota`
# (`schema = "cuotas_dimensiones_v1"`) en lugar de la celda fija sexo × rango de edad. Este archivo:
#
# - normaliza la declaración sin lanzar errores (la usa la lista blanca de la configuración, que corre al
#   abrir cualquier proyecto) y sin descartar nada de lo declarado;
# - la valida de forma estricta al guardar y al enviar (422 con su causa);
# - reparte el N de cada unidad (zona o sede) en sus celdas.
#
# El N de cada zona sale de la maquinaria vigente (`.hojas_ruta_quota_cells`: N por distrito, rutas, base
# 2025) sin tocar su reparto. Lo que cambia es dentro de la unidad: la parte de una celda es la parte censal
# conjunta de las dimensiones con reparto `censo` (sólo sexo y rango de edad) por la parte de cada nivel de
# las demás (1/k con `igual`, o la declarada con `proporciones`, global o por zona, sede o ciudad). Los
# enteros salen con mayor resto (`.hojas_ruta_allocate_integer`) y siempre suman el N de la unidad.
#
# Base y grano: cada cuota es un conteo de encuestas dentro de su unidad (zona o sede); el denominador de la
# parte censal es la población del censo de la unidad dentro del filtro de edad, si se declaró.

HOJAS_RUTA_DIMENSIONES_SCHEMA <- "cuotas_dimensiones_v1"
.HRDC_TIPOS <- c("sexo", "rango_edad", "categorica")
.HRDC_REPARTOS <- c("censo", "igual", "proporciones")
.HRDC_SEXO_NIVELES <- list(list(codigo = "hombre", etiqueta = "Hombre"), list(codigo = "mujer", etiqueta = "Mujer"))
# Código del nivel de sexo -> rótulo de la celda censal de la maquinaria.
.HRDC_SEXO_CENSO <- c(hombre = "Hombre", mujer = "Mujer")

# Un código de nivel o una clave: sin espacios ni mayúsculas (ADR 0147 §9).
.hrdc_codigo <- function(x) {
  v <- .hojas_ruta_envio_chr(x)
  gsub("[[:space:]]+", "_", tolower(v))
}

# Lista de textos (un solo valor debe viajar como arreglo en el JSON).
.hrdc_lista_chr <- function(x, codigo = FALSE) {
  v <- as.character(unlist(x %||% list(), use.names = FALSE))
  v <- trimws(v[!is.na(v)])
  if (codigo) v <- gsub("[[:space:]]+", "_", tolower(v))
  as.list(unique(v[nzchar(v)]))
}

# Partes por nivel: lista nombrada {codigo: parte}. Un valor no numérico queda NA para que la validación lo diga.
.hrdc_partes <- function(x) {
  if (!is.list(x) && !is.atomic(x)) return(list())
  nms <- names(x)
  if (is.null(nms) || !length(x)) return(list())
  out <- lapply(x, function(v) suppressWarnings(as.numeric(unlist(v, use.names = FALSE)[1] %||% NA_real_)))
  names(out) <- gsub("[[:space:]]+", "_", tolower(trimws(nms)))
  out
}

.hrdc_nivel <- function(n, tipo) {
  if (identical(tipo, "rango_edad")) {
    mn <- .hojas_ruta_int(n$min, NA_integer_)
    mx <- .hojas_ruta_int(n$max, NA_integer_)
    etiqueta <- .hojas_ruta_envio_chr(n$etiqueta %||% n$label)
    if (!nzchar(etiqueta) && !is.na(mn)) etiqueta <- if (is.na(mx)) sprintf("%d a más", mn) else sprintf("%d a %d", mn, mx)
    codigo <- .hrdc_codigo(n$codigo %||% n$id)
    return(list(codigo = codigo, etiqueta = etiqueta, min = mn, max = mx))
  }
  list(codigo = .hrdc_codigo(n$codigo %||% n$id), etiqueta = .hojas_ruta_envio_chr(n$etiqueta %||% n$label))
}

.hrdc_aplica_en <- function(x) {
  if (!is.list(x) || !length(x)) return(list())
  out <- list()
  ciudades <- .hrdc_lista_chr(x$ciudades, codigo = TRUE)
  zonas <- .hrdc_lista_chr(x$zonas)
  if (length(ciudades)) out$ciudades <- ciudades
  if (length(zonas)) out$zonas <- zonas
  out
}

.hrdc_dim_normalizar <- function(d) {
  tipo <- tolower(.hojas_ruta_envio_chr(d$tipo))
  reparto <- tolower(.hojas_ruta_envio_chr(d$reparto))
  # Sin reparto declarado, sexo y edad siguen al censo (como hoy) y una categórica se reparte igual.
  if (!nzchar(reparto)) reparto <- if (tipo %in% c("sexo", "rango_edad")) "censo" else "igual"
  etiqueta <- .hojas_ruta_envio_chr(d$etiqueta)
  if (!nzchar(etiqueta)) etiqueta <- switch(tipo, sexo = "Sexo", rango_edad = "Edad", "")
  niveles <- if (identical(tipo, "sexo")) {
    .HRDC_SEXO_NIVELES
  } else {
    lapply(Filter(is.list, unname(d$niveles %||% list())), .hrdc_nivel, tipo = tipo)
  }
  out <- list(clave = .hrdc_codigo(d$clave), etiqueta = etiqueta, tipo = tipo, reparto = reparto, niveles = niveles)
  prop <- .hrdc_partes(d[["proporciones"]])
  if (length(prop)) out[["proporciones"]] <- prop
  if (is.list(d$proporciones_por) && length(names(d$proporciones_por))) {
    pp <- lapply(d$proporciones_por, .hrdc_partes)
    names(pp) <- gsub("[[:space:]]+", "_", tolower(trimws(names(d$proporciones_por))))
    pp <- pp[nzchar(names(pp))]
    if (length(pp)) out$proporciones_por <- pp
  }
  ap <- .hrdc_aplica_en(d$aplica_en)
  if (length(ap)) out$aplica_en <- ap
  out
}

.hrdc_filtro_edad <- function(x) {
  if (!is.list(x) || !length(x)) return(NULL)
  mn <- .hojas_ruta_int(x$min, NA_integer_)
  mx <- .hojas_ruta_int(x$max, NA_integer_)
  if (is.na(mn) && is.na(mx)) return(NULL)
  list(min = mn, max = mx)
}

#' Normaliza `config$dimensiones_cuota` (ADR 0147 §1). No lanza errores ni descarta lo declarado: la
#' validación estricta es `hojas_ruta_dimensiones_cuota_validar()`, al guardar y al enviar.
#' @param x lista declarada o `NULL`.
#' @return `NULL` si no se declaró ninguna dimensión; si no, la declaración canónica.
#' @keywords internal
hojas_ruta_dimensiones_cuota_normalizar <- function(x) {
  if (!is.list(x) || !length(x)) return(NULL)
  dims <- Filter(is.list, unname(x$dimensiones %||% list()))
  if (!length(dims)) return(NULL)
  out <- list(schema = HOJAS_RUTA_DIMENSIONES_SCHEMA, dimensiones = lapply(dims, .hrdc_dim_normalizar))
  fe <- .hrdc_filtro_edad(x$filtro_edad)
  if (!is.null(fe)) out$filtro_edad <- fe
  sedes <- hojas_ruta_cuotas_sedes_normalizar(x$sedes)
  if (length(sedes)) out$sedes <- sedes
  fichas <- hojas_ruta_cuotas_fichas_config_normalizar(x$fichas)
  if (!is.null(fichas)) out$fichas <- fichas
  out
}

#' ¿La configuración declara dimensiones de cuota?
#' @keywords internal
hojas_ruta_dimensiones_declaradas <- function(cfg) {
  is.list(cfg) && !is.null(hojas_ruta_dimensiones_cuota_normalizar(cfg$dimensiones_cuota))
}

#' Integra la declaración en la configuración normalizada (la lista blanca de
#' `hojas_ruta_integrada_normalize_config`). Sin declaración devuelve `out` intacta: la configuración de un
#' estudio sexo × edad no cambia ni un byte. Con declaración, el carácter (ADR 0126 §3, enmendado por el ADR
#' 0147) se lee por dimensión declarada.
#' @keywords internal
.hojas_ruta_cuotas_config_integrar <- function(config, out) {
  dims <- hojas_ruta_dimensiones_cuota_normalizar(if (is.list(config)) config$dimensiones_cuota else NULL)
  if (is.null(dims)) return(out)
  claves <- vapply(dims$dimensiones, function(d) d$clave, "")
  out$caracter_cuotas <- hojas_ruta_caracter_cuotas_normalizar(config$caracter_cuotas, out$subquota_var, claves = claves)
  out$dimensiones_cuota <- dims
  out
}

# ---------------------------------------------------------------------------------------------------------
# Validación estricta (422)
# ---------------------------------------------------------------------------------------------------------

.hrdc_invalida <- function(mensaje, details = list()) {
  stop_api(422, "E_HOJAS_RUTA_DIMENSION_INVALIDA", mensaje, details = details)
}

.hrdc_validar_partes <- function(partes, d, donde) {
  codigos <- vapply(d$niveles, function(n) n$codigo, "")
  faltan <- setdiff(codigos, names(partes))
  sobran <- setdiff(names(partes), codigos)
  valores <- unlist(partes, use.names = FALSE)
  if (length(faltan) || length(sobran) || any(!is.finite(valores)) || any(valores < 0) ||
      abs(sum(valores) - 1) > 1e-6) {
    stop_api(422, "E_HOJAS_RUTA_DIMENSION_PROPORCIONES",
             sprintf("Las proporciones de \"%s\"%s deben cubrir cada nivel con una parte no negativa y sumar 1 (suman %s).",
                     d$etiqueta, donde, format(round(sum(valores[is.finite(valores)]), 4), nsmall = 0)),
             details = list(dimension = d$clave, faltan = as.list(faltan), sobran = as.list(sobran),
                            suma = sum(valores[is.finite(valores)])))
  }
  invisible(TRUE)
}

.hrdc_validar_dim <- function(d) {
  if (!nzchar(d$clave)) .hrdc_invalida("Cada dimensión necesita una clave.", list(etiqueta = d$etiqueta))
  if (!d$tipo %in% .HRDC_TIPOS) {
    .hrdc_invalida(sprintf("La dimensión \"%s\" tiene un tipo desconocido (\"%s\"): es sexo, rango de edad o categórica.", d$clave, d$tipo),
                   list(dimension = d$clave, tipos = as.list(.HRDC_TIPOS)))
  }
  if (!nzchar(d$etiqueta)) .hrdc_invalida(sprintf("La dimensión \"%s\" necesita un nombre.", d$clave), list(dimension = d$clave))
  if (!d$reparto %in% .HRDC_REPARTOS) {
    .hrdc_invalida(sprintf("La dimensión \"%s\" tiene un reparto desconocido (\"%s\").", d$etiqueta, d$reparto),
                   list(dimension = d$clave, repartos = as.list(.HRDC_REPARTOS)))
  }
  if (identical(d$reparto, "censo") && identical(d$tipo, "categorica")) {
    stop_api(422, "E_HOJAS_RUTA_DIMENSION_CENSO",
             sprintf("\"%s\" no tiene población censal: el reparto por censo sólo existe para sexo y rango de edad.", d$etiqueta),
             details = list(dimension = d$clave))
  }
  codigos <- vapply(d$niveles, function(n) n$codigo, "")
  if (length(codigos) < 2L) {
    .hrdc_invalida(sprintf("La dimensión \"%s\" necesita al menos 2 niveles.", d$etiqueta), list(dimension = d$clave))
  }
  if (any(!nzchar(codigos)) || anyDuplicated(codigos)) {
    .hrdc_invalida(sprintf("Los niveles de \"%s\" necesitan un código propio, sin repetir.", d$etiqueta),
                   list(dimension = d$clave, codigos = as.list(codigos)))
  }
  if (any(!nzchar(vapply(d$niveles, function(n) n$etiqueta, "")))) {
    .hrdc_invalida(sprintf("Cada nivel de \"%s\" necesita un nombre.", d$etiqueta), list(dimension = d$clave))
  }
  if (identical(d$tipo, "rango_edad")) {
    for (n in d$niveles) {
      if (is.na(n$min) || (!is.na(n$max) && n$max < n$min)) {
        .hrdc_invalida(sprintf("El rango \"%s\" necesita una edad mínima y una máxima que no sea menor.", n$etiqueta),
                       list(dimension = d$clave, nivel = n$codigo))
      }
    }
  }
  if (identical(d$reparto, "proporciones")) {
    if (!length(d[["proporciones"]]) && !length(d$proporciones_por)) {
      stop_api(422, "E_HOJAS_RUTA_DIMENSION_PROPORCIONES",
               sprintf("\"%s\" se reparte por proporciones y no declara ninguna.", d$etiqueta),
               details = list(dimension = d$clave))
    }
    if (length(d[["proporciones"]])) .hrdc_validar_partes(d[["proporciones"]], d, "")
    for (k in names(d$proporciones_por)) .hrdc_validar_partes(d$proporciones_por[[k]], d, sprintf(" en %s", k))
  } else if (length(d[["proporciones"]]) || length(d$proporciones_por)) {
    stop_api(422, "E_HOJAS_RUTA_DIMENSION_PROPORCIONES",
             sprintf("\"%s\" declara proporciones pero su reparto es \"%s\": elige reparto por proporciones o quítalas.", d$etiqueta, d$reparto),
             details = list(dimension = d$clave, reparto = d$reparto))
  }
  invisible(TRUE)
}

.hrdc_ambito_fuera <- function(mensaje, details) {
  stop_api(422, "E_HOJAS_RUTA_DIMENSION_AMBITO", mensaje, details = details)
}

#' Validación estricta de la declaración contra el Territorio de la configuración (422 con su causa).
#' @param dims declaración normalizada (`hojas_ruta_dimensiones_cuota_normalizar`).
#' @param cfg configuración normalizada (territorios y ciudades).
#' @keywords internal
hojas_ruta_dimensiones_cuota_validar <- function(dims, cfg = list()) {
  if (is.null(dims)) return(invisible(TRUE))
  for (d in dims$dimensiones) .hrdc_validar_dim(d)
  claves <- vapply(dims$dimensiones, function(d) d$clave, "")
  if (anyDuplicated(claves)) {
    .hrdc_invalida(sprintf("La clave \"%s\" se repite en dos dimensiones.", claves[anyDuplicated(claves)]),
                   list(claves = as.list(claves)))
  }
  tipos <- vapply(dims$dimensiones, function(d) d$tipo, "")
  for (t in c("sexo", "rango_edad")) {
    if (sum(tipos == t) > 1L) .hrdc_invalida(sprintf("Sólo puede haber una dimensión de tipo %s.", t), list(tipo = t))
  }
  fe <- dims$filtro_edad
  if (!is.null(fe) && (is.na(fe$min) || (!is.na(fe$max) && fe$max < fe$min))) {
    .hrdc_invalida("El filtro de edad necesita una edad mínima y una máxima que no sea menor.", list(filtro_edad = fe))
  }
  territorios <- as.character(unlist(cfg$territorios %||% list(), use.names = FALSE))
  ciudades <- as.character(unlist(cfg$ciudades %||% list(), use.names = FALSE))
  sedes_ids <- vapply(dims$sedes %||% list(), function(s) s$id, "")
  for (d in dims$dimensiones) {
    fuera_z <- setdiff(as.character(unlist(d$aplica_en$zonas, use.names = FALSE)), c(territorios, sedes_ids))
    fuera_c <- setdiff(as.character(unlist(d$aplica_en$ciudades, use.names = FALSE)), ciudades)
    fuera_p <- setdiff(names(d$proporciones_por %||% list()), c(territorios, ciudades, sedes_ids))
    fuera <- c(fuera_z, fuera_c, fuera_p)
    if (length(fuera)) {
      .hrdc_ambito_fuera(sprintf("\"%s\" se declara para %s, que no está en el Territorio del estudio.", d$etiqueta, paste(fuera, collapse = ", ")),
                         list(dimension = d$clave, fuera = as.list(fuera)))
    }
  }
  hojas_ruta_cuotas_sedes_validar(dims, cfg)
  hojas_ruta_cuotas_fichas_config_validar(dims)
  invisible(TRUE)
}

# ---------------------------------------------------------------------------------------------------------
# Reparto
# ---------------------------------------------------------------------------------------------------------

# Configuración con la que la maquinaria arma la base censal: los rangos de la dimensión de edad (recortados al
# filtro) o, sin ella, un solo rango que es el filtro; y sexo cuando una dimensión de sexo sigue al censo.
.hrdc_cfg_censal <- function(cfg, dims) {
  fe <- dims$filtro_edad
  rec <- function(mn, mx) {
    if (!is.null(fe)) {
      if (!is.na(fe$min)) mn <- max(mn, fe$min)
      if (!is.na(fe$max)) mx <- if (is.na(mx)) fe$max else min(mx, fe$max)
    }
    list(min = as.integer(mn), max = if (is.na(mx)) NA_integer_ else as.integer(mx))
  }
  re <- Filter(function(d) identical(d$tipo, "rango_edad"), dims$dimensiones)
  if (length(re)) {
    cfg$age_ranges <- lapply(re[[1]]$niveles, function(n) {
      r <- rec(n$min, n$max)
      list(id = n$codigo, label = n$etiqueta, min = r$min, max = r$max)
    })
  } else if (!is.null(fe)) {
    r <- rec(fe$min, fe$max)
    cfg$age_ranges <- list(list(id = "filtro_edad", label = "filtro_edad", min = r$min, max = r$max))
  }
  sexo_censo <- any(vapply(dims$dimensiones, function(d) identical(d$tipo, "sexo") && identical(d$reparto, "censo"), TRUE))
  if (sexo_censo) cfg$subquota_var <- "sexo"
  cfg
}

#' Base censal y N de cada zona con la maquinaria vigente. Pura sobre el marco empaquetado.
#' @return list(cells, zonas = data.frame(ubigeo, nombre, n)) en el orden de la matriz.
#' @keywords internal
hojas_ruta_dimensiones_base_censal <- function(cfg, dims) {
  cfg2 <- .hrdc_cfg_censal(cfg, dims)
  ubigeos <- as.character(unlist(cfg2$territorios, use.names = FALSE))
  vacia <- list(cells = data.frame(), zonas = data.frame(ubigeo = character(0), nombre = character(0), n = integer(0)))
  if (!length(ubigeos)) return(vacia)
  frame <- hojas_ruta_inei_frame(cfg2$frame_source)
  frame <- frame[frame$ubigeo %in% ubigeos, , drop = FALSE]
  if (!nrow(frame)) return(vacia)
  cells <- .hojas_ruta_quota_cells(frame, cfg2)
  if (!nrow(cells)) return(vacia)
  terr <- .hojas_ruta_territories(frame)
  nombres <- stats::setNames(vapply(terr, function(t) .hojas_ruta_envio_chr(t$distrito), ""),
                             vapply(terr, function(t) .hojas_ruta_envio_chr(t$ubigeo), ""))
  us <- unique(as.character(cells$ubigeo))
  n <- vapply(us, function(u) as.integer(sum(cells$cuota[as.character(cells$ubigeo) == u], na.rm = TRUE)), 0L)
  nom <- vapply(us, function(u) {
    v <- unname(nombres[u])
    if (!is.na(v) && nzchar(v)) v else as.character(cells$territorio[as.character(cells$ubigeo) == u][[1]])
  }, "")
  list(cells = cells, zonas = data.frame(ubigeo = us, nombre = unname(nom), n = unname(n), stringsAsFactors = FALSE))
}

# ¿Rige la dimensión en la unidad? Sin `aplica_en`, en todas.
.hrdc_rige_en <- function(d, unidad) {
  ap <- d$aplica_en
  if (!length(ap)) return(TRUE)
  zonas <- as.character(unlist(ap$zonas, use.names = FALSE))
  ciudades <- as.character(unlist(ap$ciudades, use.names = FALSE))
  (unidad$id %in% zonas) || (length(unidad$zonas) && all(unlist(unidad$zonas) %in% zonas)) ||
    (!is.na(unidad$ciudad) && unidad$ciudad %in% ciudades)
}

# Partes de cada nivel de una dimensión no censal en la unidad.
.hrdc_partes_en_unidad <- function(d, unidad) {
  codigos <- vapply(d$niveles, function(n) n$codigo, "")
  if (identical(d$reparto, "igual")) return(stats::setNames(rep(1 / length(codigos), length(codigos)), codigos))
  pp <- d$proporciones_por %||% list()
  for (k in c(unidad$id, if (!is.na(unidad$ciudad)) unidad$ciudad)) {
    if (!is.null(pp[[k]])) return(unlist(pp[[k]][codigos]))
  }
  if (length(d[["proporciones"]])) return(unlist(d[["proporciones"]][codigos]))
  stop_api(422, "E_HOJAS_RUTA_DIMENSION_PROPORCIONES",
           sprintf("\"%s\" se reparte por proporciones y no las declara para %s.", d$etiqueta, unidad$nombre),
           details = list(dimension = d$clave, unidad = unidad$id))
}

# Producto cartesiano de los niveles, con la primera dimensión como la más lenta.
.hrdc_celdas <- function(dims_u) {
  out <- list(list())
  for (d in dims_u) {
    codigos <- vapply(d$niveles, function(n) n$codigo, "")
    out <- unlist(lapply(out, function(c) lapply(codigos, function(k) { c[[d$clave]] <- k; c })), recursive = FALSE)
  }
  out
}

# Parte censal conjunta de las dimensiones censales de cada celda dentro de la unidad.
.hrdc_parte_censal <- function(celdas, dims_censo, cells, unidad) {
  if (!length(dims_censo)) return(rep(1, length(celdas)))
  sub <- cells[as.character(cells$ubigeo) %in% unlist(unidad$zonas), , drop = FALSE]
  total <- sum(sub$poblacion, na.rm = TRUE)
  if (!nrow(sub) || !is.finite(total) || total <= 0) {
    stop_api(422, "E_HOJAS_RUTA_DIMENSION_CENSO",
             sprintf("No hay población censal para repartir por censo en %s.", unidad$nombre),
             details = list(unidad = unidad$id))
  }
  vapply(celdas, function(celda) {
    idx <- rep(TRUE, nrow(sub))
    for (d in dims_censo) {
      k <- celda[[d$clave]]
      idx <- idx & if (identical(d$tipo, "sexo")) sub$sexo == .HRDC_SEXO_CENSO[[k]] else as.character(sub$rango_id) == k
    }
    sum(sub$poblacion[idx], na.rm = TRUE) / total
  }, 0)
}

#' Reparte el N de una unidad en las celdas de las dimensiones que la rigen. Pura.
#' @param unidad list(id, nombre, n, zonas, ciudad).
#' @param dims declaración normalizada y validada.
#' @param cells base censal de `hojas_ruta_dimensiones_base_censal()` (puede ir vacía si ninguna dimensión
#'   sigue al censo).
#' @return list(dimensiones = claves que la rigen, cuotas = list(list(celda, n)), avisos).
#' @keywords internal
hojas_ruta_dimensiones_repartir_unidad <- function(unidad, dims, cells = data.frame()) {
  dims_u <- Filter(function(d) .hrdc_rige_en(d, unidad), dims$dimensiones)
  claves <- vapply(dims_u, function(d) d$clave, "")
  celdas <- .hrdc_celdas(dims_u)
  dims_censo <- Filter(function(d) identical(d$reparto, "censo"), dims_u)
  pesos <- .hrdc_parte_censal(celdas, dims_censo, cells, unidad)
  for (d in Filter(function(d) !identical(d$reparto, "censo"), dims_u)) {
    partes <- .hrdc_partes_en_unidad(d, unidad)
    pesos <- pesos * vapply(celdas, function(c) partes[[c[[d$clave]]]], 0)
  }
  n <- as.integer(unidad$n %||% 0L)
  enteros <- .hojas_ruta_allocate_integer(pesos, n)
  avisos <- list()
  if (n > 0L && length(celdas) > n) {
    avisos[[1]] <- list(level = "warn", code = "W_CUOTA_CELDAS_EXCEDEN_N", unidad = unidad$id,
                        message = sprintf("%s tiene %d celdas de cuota y %d encuestas: alguna celda queda en 0.",
                                          unidad$nombre, length(celdas), n))
  }
  list(
    dimensiones = as.list(claves),
    cuotas = lapply(seq_along(celdas), function(i) list(celda = celdas[[i]], n = enteros[[i]])),
    avisos = avisos
  )
}

# ---------------------------------------------------------------------------------------------------------
# Servicio de la sesión (lo llama router_hojas_ruta_dimensiones.R)
# ---------------------------------------------------------------------------------------------------------

#' Guarda (o quita, con `NULL`) la declaración de dimensiones de una fase. Valida al guardar (422).
#' Escribe sólo `runs[[fase]]$config$dimensiones_cuota` (y `caracter_cuotas` si viene) por la vía existente,
#' que marca el proyecto modificado. La otra fase no se toca.
#' @keywords internal
hojas_ruta_dimensiones_guardar <- function(sid, dimensiones_cuota, fase = NULL, caracter_cuotas = NULL) {
  fase <- .hojas_ruta_envio_fase_arg(fase, sid)
  current <- .hojas_ruta_active_run(sid, fase)
  if (!identical(current$phase, fase)) {
    stop_api(409, "E_HOJAS_RUTA_DIMENSION_FASE",
             "Esta fase todavía no existe: créala en Hojas de ruta antes de declarar sus dimensiones de cuota.",
             details = list(fase = fase))
  }
  if (identical(fase, "pilot") && isTRUE(current$run$locked)) {
    stop_api(409, "E_HOJAS_RUTA_DIMENSION_FASE",
             "El piloto está cerrado: sus dimensiones de cuota ya no se cambian.", details = list(fase = fase))
  }
  config <- current$run$config %||% list()
  dims <- hojas_ruta_dimensiones_cuota_normalizar(dimensiones_cuota)
  hojas_ruta_dimensiones_cuota_validar(dims, hojas_ruta_integrada_normalize_config(config))
  config$dimensiones_cuota <- dims
  if (!is.null(caracter_cuotas)) config$caracter_cuotas <- caracter_cuotas
  run <- .hojas_ruta_save_run(sid, fase, config = config)
  list(ok = TRUE, fase = fase, dimensiones_cuota = run$config$dimensiones_cuota,
       caracter_cuotas = run$config$caracter_cuotas, envio_meta = hojas_ruta_envio_meta(run))
}

#' Vista previa canónica de la fase (GET /api/hojas-ruta/cuotas/zonas): lo que hoy saldría en el envío, con la
#' huella vigente y los metadatos del envío guardado para compararlos.
#' @keywords internal
hojas_ruta_dimensiones_vista_previa_sesion <- function(sid, fase = NULL) {
  fase <- .hojas_ruta_envio_fase_arg(fase, sid)
  current <- .hojas_ruta_active_run(sid, fase)
  out <- hojas_ruta_cuotas_vista_previa(current$run$config %||% list())
  c(list(ok = TRUE, fase = current$phase), out, list(envio_meta = hojas_ruta_envio_meta(current$run)))
}

#' ¿Alguna corrida declara dimensiones de cuota? Decide si el .pulso pide la capacidad
#' `hojas_ruta_cuotas_dimensiones/v1` (ADR 0147 §12, pulso_version_minima.R).
#' @keywords internal
hojas_ruta_runs_declaran_dimensiones <- function(s) {
  runs <- if (is.list(s)) s$hojas_ruta_runs else NULL
  if (!is.list(runs)) return(FALSE)
  any(vapply(runs, function(run) is.list(run) && hojas_ruta_dimensiones_declaradas(run$config), logical(1)))
}

# hojas_ruta_cuotas_sedes_fichas.R — sedes, ámbitos y fichas de un territorial por cuotas (ADR 0147 §5-6).
#
# Sede (§5): agrupa zonas y puede llevar la cuota en lugar de ellas (`cuota_en = "sede" | "zona"`). Con la
# cuota en la sede, su N es la suma del N de sus zonas (la maquinaria vigente) y se reparte una sola vez en la
# sede. Una sede con la cuota tiene ámbitos:
#   - `tipo = "zonas"`: distritos de la sede, con el número de fichas por distrito como dato editable
#     (`fichas_por_zona`); sin el dato, las fichas se reparten en proporción al N de cada distrito;
#   - `tipo = "area"`: un área no distrital, lista cerrada de centros poblados con `tope_por_punto`.
# Cada ámbito declara su `estrato` (nivel de las dimensiones que no van dentro de la ficha): en el estudio que
# lo motiva, el ámbito urbano lleva las fichas de nacidos en zona urbana y el área periurbana las de nacidos en
# zona periurbana.
#
# Fichas (§6): metas fijas por celda (`meta_por_celda`) de las dimensiones que van dentro de la ficha; las
# demás se fijan como estrato de la ficha. Numeración correlativa de UMP y de cuestionarios en todo el envío.
# Invariante: la suma de las fichas reproduce exactamente la cuota de su sede o zona, celda por celda.

HOJAS_RUTA_CUOTA_EN <- c("zona", "sede")
HOJAS_RUTA_AMBITO_TIPOS <- c("zonas", "area")

# Estrato {clave: codigo}; vacío viaja como objeto `{}` en el JSON.
.hrsf_estrato <- function(x) {
  if (!is.list(x) || !length(names(x))) return(stats::setNames(list(), character(0)))
  out <- lapply(x, .hrdc_codigo)
  names(out) <- gsub("[[:space:]]+", "_", tolower(trimws(names(x))))
  out[nzchar(names(out))]
}

.hrsf_mapa_int <- function(x) {
  if (!is.list(x) || !length(names(x))) return(list())
  out <- lapply(x, function(v) .hojas_ruta_int(v, NA_integer_))
  names(out) <- trimws(names(x))
  out
}

.hrsf_ambito_normalizar <- function(a) {
  tipo <- tolower(.hojas_ruta_envio_chr(a$tipo))
  out <- list(id = .hrdc_codigo(a$id), nombre = .hojas_ruta_envio_chr(a$nombre), tipo = tipo, estrato = .hrsf_estrato(a$estrato))
  if (identical(tipo, "area")) {
    out$centros_poblados <- lapply(Filter(is.list, unname(a$centros_poblados %||% list())), function(cp) {
      list(codigo = .hojas_ruta_envio_chr(cp$codigo %||% cp$id), nombre = .hojas_ruta_envio_chr(cp$nombre))
    })
    out$tope_por_punto <- .hojas_ruta_int(a$tope_por_punto, NA_integer_)
  } else {
    zonas <- .hrdc_lista_chr(a$zonas)
    if (length(zonas)) out$zonas <- zonas
    fpz <- .hrsf_mapa_int(a$fichas_por_zona)
    if (length(fpz)) out$fichas_por_zona <- fpz
  }
  out
}

#' Normaliza las sedes declaradas dentro de `dimensiones_cuota`. No lanza errores.
#' @keywords internal
hojas_ruta_cuotas_sedes_normalizar <- function(x) {
  sedes <- Filter(is.list, unname(x %||% list()))
  lapply(sedes, function(s) {
    out <- list(
      id = .hrdc_codigo(s$id),
      nombre = .hojas_ruta_envio_chr(s$nombre),
      cuota_en = tolower(.hojas_ruta_envio_chr(s$cuota_en %||% "zona")),
      zonas = .hrdc_lista_chr(s$zonas)
    )
    ambitos <- lapply(Filter(is.list, unname(s$ambitos %||% list())), .hrsf_ambito_normalizar)
    if (length(ambitos)) out$ambitos <- ambitos
    out
  })
}

#' Normaliza la configuración de las fichas (`meta_por_celda`, dimensiones dentro de la ficha y, si se
#' declaró, `encuestas` por ficha). `NULL` si el estudio no organiza el campo en fichas.
#' @keywords internal
hojas_ruta_cuotas_fichas_config_normalizar <- function(x) {
  if (!is.list(x) || !length(x)) return(NULL)
  out <- list(
    meta_por_celda = .hojas_ruta_int(x$meta_por_celda, NA_integer_),
    dimensiones = .hrdc_lista_chr(x$dimensiones, codigo = TRUE)
  )
  enc <- .hojas_ruta_int(x$encuestas, NA_integer_)
  if (!is.na(enc)) out$encuestas <- enc
  out
}

#' Valida sedes y ámbitos contra el Territorio y las dimensiones (422 con su causa).
#' @keywords internal
hojas_ruta_cuotas_sedes_validar <- function(dims, cfg = list()) {
  sedes <- dims$sedes %||% list()
  if (!length(sedes)) return(invisible(TRUE))
  territorios <- as.character(unlist(cfg$territorios %||% list(), use.names = FALSE))
  ids <- vapply(sedes, function(s) s$id, "")
  if (any(!nzchar(ids)) || anyDuplicated(ids)) {
    .hrdc_invalida("Cada sede necesita un identificador propio, sin repetir.", list(sedes = as.list(ids)))
  }
  en_sede <- character(0)
  for (s in sedes) {
    nombre <- if (nzchar(s$nombre)) s$nombre else s$id
    if (!s$cuota_en %in% HOJAS_RUTA_CUOTA_EN) {
      .hrdc_invalida(sprintf("La cuota de la sede %s va en la sede o en cada zona (\"%s\" no es válido).", nombre, s$cuota_en),
                     list(sede = s$id, cuota_en = as.list(HOJAS_RUTA_CUOTA_EN)))
    }
    zonas <- as.character(unlist(s$zonas, use.names = FALSE))
    if (!length(zonas)) .hrdc_invalida(sprintf("La sede %s no tiene zonas.", nombre), list(sede = s$id))
    fuera <- setdiff(zonas, territorios)
    if (length(fuera)) {
      .hrdc_ambito_fuera(sprintf("La sede %s incluye %s, que no está en el Territorio del estudio.", nombre, paste(fuera, collapse = ", ")),
                         list(sede = s$id, fuera = as.list(fuera)))
    }
    repetidas <- intersect(zonas, en_sede)
    if (length(repetidas)) {
      .hrdc_invalida(sprintf("%s está en dos sedes.", paste(repetidas, collapse = ", ")), list(sede = s$id, zonas = as.list(repetidas)))
    }
    en_sede <- c(en_sede, zonas)
    if (identical(s$cuota_en, "sede")) {
      for (d in dims$dimensiones) {
        z <- as.character(unlist(d$aplica_en$zonas, use.names = FALSE))
        if (length(intersect(z, zonas)) && !all(zonas %in% z) && !(s$id %in% z)) {
          .hrdc_ambito_fuera(sprintf("\"%s\" rige sólo en parte de la sede %s, y la cuota va en la sede.", d$etiqueta, nombre),
                             list(dimension = d$clave, sede = s$id))
        }
      }
    }
    .hrsf_validar_ambitos(s, nombre, zonas, dims)
  }
  invisible(TRUE)
}

.hrsf_validar_ambitos <- function(s, nombre, zonas, dims) {
  ambitos <- s$ambitos %||% list()
  if (!length(ambitos)) return(invisible(TRUE))
  if (!identical(s$cuota_en, "sede")) {
    .hrdc_invalida(sprintf("La sede %s declara ámbitos, que sólo aplican cuando la cuota va en la sede.", nombre), list(sede = s$id))
  }
  ids <- vapply(ambitos, function(a) a$id, "")
  if (any(!nzchar(ids)) || anyDuplicated(ids)) {
    .hrdc_invalida(sprintf("Cada ámbito de la sede %s necesita un identificador propio.", nombre), list(sede = s$id))
  }
  dim_de <- stats::setNames(dims$dimensiones, vapply(dims$dimensiones, function(d) d$clave, ""))
  for (a in ambitos) {
    if (!a$tipo %in% HOJAS_RUTA_AMBITO_TIPOS) {
      .hrdc_invalida(sprintf("El ámbito %s de la sede %s es de zonas o un área de centros poblados.", a$id, nombre),
                     list(sede = s$id, ambito = a$id, tipos = as.list(HOJAS_RUTA_AMBITO_TIPOS)))
    }
    for (k in names(a$estrato)) {
      d <- dim_de[[k]]
      if (is.null(d) || !a$estrato[[k]] %in% vapply(d$niveles, function(n) n$codigo, "")) {
        .hrdc_invalida(sprintf("El estrato del ámbito %s usa %s = %s, que no es un nivel declarado.", a$id, k, a$estrato[[k]]),
                       list(sede = s$id, ambito = a$id, clave = k))
      }
    }
    if (identical(a$tipo, "zonas")) {
      fuera <- setdiff(c(as.character(unlist(a$zonas, use.names = FALSE)), names(a$fichas_por_zona %||% list())), zonas)
      if (length(fuera)) {
        .hrdc_ambito_fuera(sprintf("El ámbito %s usa %s, que no es una zona de la sede %s.", a$id, paste(fuera, collapse = ", "), nombre),
                           list(sede = s$id, ambito = a$id, fuera = as.list(fuera)))
      }
      fpz <- unlist(a$fichas_por_zona %||% list(), use.names = FALSE)
      if (length(fpz) && any(is.na(fpz) | fpz < 0L)) {
        .hrdc_invalida(sprintf("Las fichas por distrito del ámbito %s deben ser números enteros no negativos.", a$id), list(ambito = a$id))
      }
    } else {
      codigos <- vapply(a$centros_poblados %||% list(), function(cp) cp$codigo, "")
      if (!length(codigos) || any(!nzchar(codigos)) || anyDuplicated(codigos)) {
        .hrdc_invalida(sprintf("El área %s necesita su lista de centros poblados, cada uno con un código propio.", a$id),
                       list(sede = s$id, ambito = a$id))
      }
      if (is.na(a$tope_por_punto) || a$tope_por_punto < 1L) {
        .hrdc_invalida(sprintf("El área %s necesita un tope de encuestas por centro poblado.", a$id), list(sede = s$id, ambito = a$id))
      }
    }
  }
  invisible(TRUE)
}

.hrsf_niveles_ficha <- function(dims) {
  dim_de <- stats::setNames(dims$dimensiones, vapply(dims$dimensiones, function(d) d$clave, ""))
  claves <- as.character(unlist(dims$fichas$dimensiones, use.names = FALSE))
  prod(vapply(claves, function(k) length(dim_de[[k]]$niveles), 0L))
}

#' Valida la configuración de las fichas (422 con su causa).
#' @keywords internal
hojas_ruta_cuotas_fichas_config_validar <- function(dims) {
  f <- dims$fichas
  if (is.null(f)) return(invisible(TRUE))
  claves <- vapply(dims$dimensiones, function(d) d$clave, "")
  dentro <- as.character(unlist(f$dimensiones, use.names = FALSE))
  if (!length(dentro) || length(setdiff(dentro, claves))) {
    .hrdc_invalida("Las fichas necesitan las dimensiones que van dentro de la ficha, entre las declaradas.",
                   list(dimensiones = as.list(dentro), declaradas = as.list(claves)))
  }
  if (is.na(f$meta_por_celda) || f$meta_por_celda < 1L) {
    .hrdc_invalida("Las fichas necesitan una meta por celda de al menos 1 encuesta.", list(meta_por_celda = f$meta_por_celda))
  }
  esperadas <- as.integer(f$meta_por_celda * .hrsf_niveles_ficha(dims))
  if (!is.null(f$encuestas) && !identical(as.integer(f$encuestas), esperadas)) {
    .hrdc_invalida(sprintf("Una ficha de %d encuestas no cuadra con %d por celda en %d celdas (%d).",
                           f$encuestas, f$meta_por_celda, .hrsf_niveles_ficha(dims), esperadas),
                   list(encuestas = f$encuestas, esperadas = esperadas))
  }
  invisible(TRUE)
}

# ---------------------------------------------------------------------------------------------------------
# Armado de fichas
# ---------------------------------------------------------------------------------------------------------

.hrsf_clave_celda <- function(celda, claves) paste(vapply(claves, function(k) as.character(celda[[k]] %||% ""), ""), collapse = "|")

# Destinos de las fichas de un grupo: vector de zona_o_area, con el ámbito y sus datos.
.hrsf_destinos <- function(unidad, estrato, nf, zonas_n) {
  peso_zonas <- function(zs) {
    n <- vapply(zs, function(z) as.numeric(zonas_n[[z]] %||% 0), 0)
    if (sum(n) <= 0) n <- rep(1, length(zs))
    .hojas_ruta_allocate_integer(n, nf)
  }
  ambitos <- unidad$ambitos %||% list()
  if (!length(ambitos)) {
    if (identical(unidad$tipo, "zona")) return(list(list(zona_o_area = unidad$id, k = nf, ambito = NULL)))
    zs <- as.character(unlist(unidad$zonas))
    cuenta <- peso_zonas(zs)
    return(lapply(seq_along(zs), function(i) list(zona_o_area = zs[[i]], k = cuenta[[i]], ambito = NULL)))
  }
  coincide <- Filter(function(a) {
    length(a$estrato) == length(estrato) &&
      all(vapply(names(estrato), function(k) identical(a$estrato[[k]], estrato[[k]]), TRUE))
  }, ambitos)
  if (!length(coincide)) {
    stop_api(422, "E_HOJAS_RUTA_DIMENSION_AMBITO",
             sprintf("La sede %s no tiene un ámbito para las fichas de %s.", unidad$nombre,
                     paste(sprintf("%s = %s", names(estrato), unlist(estrato)), collapse = ", ")),
             details = list(sede = unidad$id, estrato = estrato))
  }
  a <- coincide[[1]]
  if (identical(a$tipo, "area")) return(list(list(zona_o_area = a$id, k = nf, ambito = a)))
  zs <- as.character(unlist(a$zonas %||% unidad$zonas))
  fpz <- a$fichas_por_zona %||% list()
  cuenta <- if (length(fpz)) {
    v <- vapply(zs, function(z) as.integer(fpz[[z]] %||% 0L), 0L)
    if (sum(v) != nf) {
      .hrdc_invalida(sprintf("Las fichas por distrito del ámbito %s suman %d y la cuota de la sede %s pide %d.", a$id, sum(v), unidad$nombre, nf),
                     list(sede = unidad$id, ambito = a$id, declaradas = sum(v), requeridas = nf))
    }
    v
  } else {
    peso_zonas(zs)
  }
  lapply(seq_along(zs), function(i) list(zona_o_area = zs[[i]], k = cuenta[[i]], ambito = a))
}

#' Arma las fichas de todas las unidades (ADR 0147 §6). Pura.
#' @param unidades lista de `hojas_ruta_cuotas_unidades()` con sus cuotas repartidas.
#' @param dims declaración normalizada y validada, con `fichas`.
#' @param zonas_n lista nombrada ubigeo -> N de la zona (para repartir fichas entre distritos sin el dato).
#' @return list(fichas, avisos).
#' @keywords internal
hojas_ruta_cuotas_fichas_armar <- function(unidades, dims, zonas_n = list()) {
  cfg_f <- dims$fichas
  if (is.null(cfg_f)) return(list(fichas = list(), avisos = list()))
  m <- as.integer(cfg_f$meta_por_celda)
  fichas <- list()
  avisos <- list()
  ump <- 0L
  enc <- 0L
  for (u in unidades) {
    claves <- as.character(unlist(u$dimensiones))
    dentro <- intersect(as.character(unlist(cfg_f$dimensiones)), claves)
    fuera <- setdiff(claves, dentro)
    grupos <- unique(vapply(u$cuotas, function(q) .hrsf_clave_celda(q$celda, fuera), ""))
    for (g in grupos) {
      qs <- Filter(function(q) identical(.hrsf_clave_celda(q$celda, fuera), g), u$cuotas)
      estrato <- if (length(fuera)) stats::setNames(lapply(fuera, function(k) qs[[1]]$celda[[k]]), fuera) else stats::setNames(list(), character(0))
      ns <- vapply(qs, function(q) as.integer(q$n), 0L)
      nf <- if (length(ns) && max(ns) > 0L) as.integer(max(ceiling(ns / m))) else 0L
      if (nf == 0L) next
      if (any(ns %% m != 0L) || length(unique(ns)) > 1L) {
        avisos[[length(avisos) + 1L]] <- list(
          level = "warn", code = "W_FICHAS_METAS_DESIGUALES", unidad = u$id,
          message = sprintf("En %s la cuota por celda (%s) no es múltiplo de %d en todas las celdas: las últimas fichas llevan metas menores.",
                            u$nombre, paste(ns, collapse = ", "), m)
        )
      }
      destinos <- .hrsf_destinos(u, estrato, nf, zonas_n)
      j <- 0L
      for (dst in destinos) {
        for (r in seq_len(dst$k)) {
          j <- j + 1L
          metas <- lapply(seq_along(qs), function(i) {
            list(celda = qs[[i]]$celda[dentro], n = as.integer(max(0L, min(m, ns[[i]] - (j - 1L) * m))))
          })
          total <- sum(vapply(metas, function(x) x$n, 0L))
          ump <- ump + 1L
          a <- dst$ambito
          fichas[[length(fichas) + 1L]] <- list(
            ump = ump,
            sede = u$sede,
            zona_o_area = dst$zona_o_area,
            rango_encuestas = list(desde = enc + 1L, hasta = enc + total),
            metas = metas,
            estrato = estrato,
            area_asignada = if (!is.null(a) && identical(a$tipo, "area")) lapply(a$centros_poblados, function(cp) cp$codigo) else list(),
            tope_por_punto = if (!is.null(a) && identical(a$tipo, "area")) a$tope_por_punto else NULL
          )
          enc <- enc + total
        }
        a <- dst$ambito
        if (!is.null(a) && identical(a$tipo, "area")) {
          capacidad <- length(a$centros_poblados) * a$tope_por_punto
          pedidas <- sum(ns)
          if (pedidas > capacidad) {
            avisos[[length(avisos) + 1L]] <- list(
              level = "warn", code = "W_AREA_TOPE_INSUFICIENTE", unidad = u$id, ambito = a$id,
              message = sprintf("El área %s pide %d encuestas y sus %d centros poblados admiten %d con el tope de %d por centro.",
                                if (nzchar(a$nombre)) a$nombre else a$id, pedidas, length(a$centros_poblados), capacidad, a$tope_por_punto)
            )
          }
        }
      }
    }
  }
  list(fichas = fichas, avisos = avisos)
}

#' ¿La suma de las fichas reproduce la cuota de cada unidad, celda por celda? Devuelve las diferencias
#' (lista vacía si cuadra). La celda completa de una ficha es su meta más su estrato.
#' @keywords internal
hojas_ruta_cuotas_fichas_diferencias <- function(fichas, unidades) {
  sede_cuota <- vapply(Filter(function(u) identical(u$tipo, "sede"), unidades), function(u) u$id, "")
  unidad_de <- function(f) if (!is.null(f$sede) && f$sede %in% sede_cuota) f$sede else f$zona_o_area
  suma <- list()
  for (f in fichas) {
    uid <- unidad_de(f)
    for (mt in f$metas) {
      celda <- c(mt$celda, f$estrato)
      key <- paste(uid, .hrsf_clave_celda(celda, sort(names(celda))), sep = "::")
      suma[[key]] <- (suma[[key]] %||% 0L) + as.integer(mt$n)
    }
  }
  difs <- list()
  for (u in unidades) {
    for (q in u$cuotas) {
      key <- paste(u$id, .hrsf_clave_celda(q$celda, sort(names(q$celda))), sep = "::")
      got <- suma[[key]] %||% 0L
      if (!identical(as.integer(got), as.integer(q$n))) difs[[length(difs) + 1L]] <- list(unidad = u$id, celda = q$celda, cuota = q$n, fichas = got)
      suma[[key]] <- NULL
    }
  }
  for (key in names(suma)) if (suma[[key]] > 0L) difs[[length(difs) + 1L]] <- list(celda = key, cuota = 0L, fichas = suma[[key]])
  difs
}

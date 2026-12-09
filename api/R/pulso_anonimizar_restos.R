# =============================================================================
# Saneamiento de restos en un .pulso ya anonimizado
# =============================================================================
#
# El anonimizador recorre las tablas del estado y clasifica cada columna por su
# NOMBRE. Tres cosas quedaban fuera, y en los fixtures publicados traían datos
# reales (comprobado el 9 dic 2026 con el gate ampliado de
# pulso_anonimizar_sueltos.R):
#
#   1. Columnas con nombre neutro (`q0004`, `q0036`) cuya etiqueta sí dice qué
#      son ("¿Cuál es su código PUCP?", "Enumerador").
#   2. Catálogos de valores de Monitoreo (`values`, `examples`) calculados
#      antes de anonimizar la tabla de la que salen.
#   3. Bases .sav, .dta y .csv de `files/`, que nunca se abrían.
#
# Además, los correos seudónimos de la primera época conservaban el dominio de
# la institución (`x@pucp.edu.pe`); se llevan al dominio neutro.
#
# `pulso_sanear_restos()` trata un .pulso ya publicado sin volver al original.
# La sal es nueva en cada corrida y no se guarda: lo que se reemplaza aquí no
# tiene que coincidir con nada, solo dejar de ser real.

.pulso_restos_tipo_columna <- function(nombre, etiqueta = NULL) {
  nm <- tolower(nombre %||% "")
  if (nm %in% c("first_name", "last_name")) return("nombre")
  if (grepl("^ip(_address)?$", nm)) return("ip")
  tipo <- .pulso_pii_clasificar_columna(nombre)
  if (is.na(tipo) && is.character(etiqueta) && length(etiqueta) == 1L && !is.na(etiqueta) && nzchar(etiqueta)) {
    tipo <- .pulso_pii_clasificar_columna(etiqueta)
  }
  tipo
}

.pulso_restos_nuevo_mapeo <- function(sal) {
  firma_legacy <- paste0(
    "^(", paste(tolower(.PULSO_PII_NOMBRES), collapse = "|"), ")\\.",
    "(", paste(tolower(.PULSO_PII_APELLIDOS), collapse = "|"), ")[0-9a-f]{3}@"
  )
  correos <- new.env(parent = emptyenv())
  ips <- new.env(parent = emptyenv())
  nombres <- new.env(parent = emptyenv())
  documentos <- new.env(parent = emptyenv())
  # Valor original -> reemplazo de lo que cambió la pasada por columnas, para
  # llevar el mismo cambio a las copias literales del valor en el estado.
  cambios <- new.env(parent = emptyenv())
  list(
    cambios = cambios,
    correo = function(m) {
      k <- tolower(m)
      if (!is.null(correos[[k]])) return(correos[[k]])
      out <- if (grepl("example\\.test$", k)) {
        m
      } else if (grepl(firma_legacy, k)) {
        paste0(sub("@.*", "", k), "@", .pulso_pii_dominio_neutro(sub(".*@", "", k)))
      } else {
        .pulso_pii_fake_correo(.pulso_pii_hash(k, sal), k)
      }
      correos[[k]] <- out
      out
    },
    ip = function(x) {
      if (!is.null(ips[[x]])) return(ips[[x]])
      n <- length(ls(ips)) + 1L
      # TEST-NET-2 (RFC 5737): direcciones reservadas para documentación.
      out <- sprintf("198.51.100.%d", ((n - 1L) %% 254L) + 1L)
      ips[[x]] <- out
      out
    },
    documento = function(x) {
      if (!is.null(documentos[[x]])) return(documentos[[x]])
      out <- sprintf("1%08d", length(ls(documentos)) + 1L)
      documentos[[x]] <- out
      out
    },
    nombre = function(x) {
      k <- tolower(trimws(x))
      if (!is.null(nombres[[k]])) return(nombres[[k]])
      partes <- length(strsplit(gsub(",", " ", k), "\\s+")[[1]])
      out <- .pulso_pii_fake_nombre(.pulso_pii_hash(k, sal), max(1L, min(3L, partes)))
      nombres[[k]] <- out
      out
    }
  )
}

.PULSO_RESTOS_RE_CORREO <- "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"
.PULSO_RESTOS_RE_IP <- "(?<![0-9.])(?:[0-9]{1,3}\\.){3}[0-9]{1,3}(?![0-9.])"
.PULSO_RESTOS_MARCAS <- c("[documento]", "[correo]", "[telefono]", "[nombre]")

.pulso_restos_correos_en <- function(x, mapeo) {
  i <- !is.na(x) & grepl("@", x, fixed = TRUE)
  if (!any(i)) return(x)
  m <- gregexpr(.PULSO_RESTOS_RE_CORREO, x[i], perl = TRUE)
  regmatches(x[i], m) <- lapply(regmatches(x[i], m), function(z) vapply(z, mapeo$correo, character(1)))
  x
}

# Una columna de texto según su tipo. `tipo` NA solo barre correos.
.pulso_restos_columna <- function(col, tipo, mapeo) {
  at <- attributes(col)
  x <- as.character(col)
  x <- .pulso_restos_correos_en(x, mapeo)
  v <- !is.na(x) & nzchar(trimws(x)) & !x %in% .PULSO_RESTOS_MARCAS
  if (!is.na(tipo) && any(v)) {
    if (tipo %in% c("nombre", "rol_campo")) {
      # Solo lo que parece un nombre: "Sí", "No" o un número en una columna de
      # encuestador no se tocan.
      v <- v & grepl("^[[:alpha:]][[:alpha:] ,.'-]+$", x) & !tolower(x) %in% c("si", "sí", "no")
      nuevo <- vapply(x[v], mapeo$nombre, character(1))
      for (k in seq_along(nuevo)) assign(x[v][[k]], nuevo[[k]], envir = mapeo$cambios)
      x[v] <- nuevo
    } else if (tipo == "documento") {
      # Solo lo que tiene forma de documento: cinco dígitos seguidos o más y sin
      # espacios. Una base apilada mezcla en la misma columna códigos con edades o
      # con "Masculino", y llevar esos valores al mapa de cambios reescribía las
      # etiquetas de las listas del instrumento.
      d <- v & grepl("^[A-Za-z]{0,3}[0-9][0-9A-Za-z-]{4,}$", x) & grepl("[0-9]{5}", x)
      # Un código solo de dígitos sigue siendo un número (la pregunta suele ser
      # integer): 9 dígitos que empiezan en 1, que el gate no confunde con un DNI
      # (8) ni con un celular (9 que empieza en 9). Distintos códigos siguen
      # siendo distintos.
      num <- d & grepl("^[0-9]+$", x)
      if (any(num)) {
        nuevo <- vapply(x[num], mapeo$documento, character(1))
        for (k in seq_along(nuevo)) assign(x[num][[k]], nuevo[[k]], envir = mapeo$cambios)
        x[num] <- nuevo
      }
      otros <- d & !num
      for (o in unique(x[otros])) assign(o, "[documento]", envir = mapeo$cambios)
      x[otros] <- "[documento]"
    } else if (tipo == "telefono") {
      # Marca y no número sintético: en una columna de nombre neutro el gate no
      # puede distinguir un celular inventado de uno real.
      d <- v & grepl("^[0-9 +()-]{6,}$", x)
      for (o in unique(x[d])) assign(o, "[telefono]", envir = mapeo$cambios)
      x[d] <- "[telefono]"
    } else if (tipo == "ip") {
      i <- v & grepl(.PULSO_RESTOS_RE_IP, x, perl = TRUE)
      m <- gregexpr(.PULSO_RESTOS_RE_IP, x[i], perl = TRUE)
      regmatches(x[i], m) <- lapply(regmatches(x[i], m), function(z) vapply(z, mapeo$ip, character(1)))
    }
  }
  if (is.factor(col)) return(factor(x))
  attributes(x) <- at
  x
}

.pulso_restos_tabla <- function(df, mapeo, solo_por_etiqueta = TRUE) {
  etiquetas <- attr(df, "variable_labels")
  for (nm in names(df)) {
    col <- df[[nm]]
    if (!is.character(col) && !is.factor(col)) next
    etiqueta <- attr(col, "label") %||%
      (if (!is.null(etiquetas) && nm %in% names(etiquetas)) etiquetas[[nm]] else NULL)
    por_nombre <- .pulso_pii_clasificar_columna(nm)
    tipo <- .pulso_restos_tipo_columna(nm, etiqueta)
    # En el estado, lo que el anonimizador ya clasificó por nombre ya está
    # seudonimizado; volver a hacerlo rompería los cruces con la lista de
    # encuestadores. Aquí solo entra lo que se le escapó por tener nombre neutro.
    if (solo_por_etiqueta && !is.na(por_nombre)) tipo <- NA_character_
    df[[nm]] <- .pulso_restos_columna(col, tipo, mapeo)
  }
  df
}

.pulso_restos_textos <- function(x, mapeo, profundidad = 0L) {
  if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD) return(x)
  if (is.data.frame(x)) return(.pulso_restos_tabla(x, mapeo))
  if (is.character(x)) {
    at <- attributes(x)
    y <- .pulso_restos_correos_en(x, mapeo)
    attributes(y) <- at
    return(y)
  }
  if (is.list(x)) {
    at <- attributes(x)
    for (i in seq_along(x)) if (!is.null(x[[i]])) x[[i]] <- .pulso_restos_textos(x[[i]], mapeo, profundidad + 1L)
    attributes(x) <- at
  }
  x
}

# Rehace `values` y `examples` de las variables personales desde las tablas ya
# anonimizadas: la columna del mismo nombre, filtrada por fuente cuando el
# catálogo es de una fuente. Si no hay columna, el catálogo queda vacío.
.pulso_restos_catalogos <- function(datos) {
  columnas <- list()
  .pulso_anon_walk_dataframes(datos, function(df, ruta) {
    for (nm in names(df)) {
      if (is.na(.pulso_pii_clasificar_columna(nm))) next
      col <- as.character(df[[nm]])
      fuente <- if (".source_id" %in% names(df)) as.character(df$.source_id) else rep(NA_character_, length(col))
      previo <- columnas[[nm]]
      columnas[[nm]] <<- list(v = c(previo$v, col), f = c(previo$f, fuente))
    }
  }, ruta = "state")
  desde <- function(nombre, n, fuente) {
    c0 <- columnas[[nombre]]
    if (is.null(c0)) return(list())
    v <- c0$v
    if (!is.null(fuente) && any(c0$f %in% fuente)) v <- v[c0$f %in% fuente]
    u <- unique(v[!is.na(v) & nzchar(v)])
    as.list(utils::head(u, n))
  }
  visitar <- function(x, fuente, profundidad) {
    if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD || is.data.frame(x) || !is.list(x)) return(x)
    nombre <- x[["name"]]
    if (is.character(nombre) && length(nombre) == 1L && !is.na(nombre) &&
        !is.na(.pulso_pii_clasificar_columna(nombre))) {
      for (clave in intersect(.PULSO_ANON_CLAVES_CATALOGO, names(x))) {
        if (length(x[[clave]])) x[[clave]] <- desde(nombre, length(x[[clave]]), fuente)
      }
    }
    for (i in seq_along(x)) {
      if (is.null(x[[i]])) next
      x[[i]] <- visitar(x[[i]], fuente, profundidad + 1L)
    }
    x
  }
  recorrer <- function(x, profundidad) {
    if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD || is.data.frame(x) || !is.list(x)) return(x)
    nombres <- names(x)
    for (i in seq_along(x)) {
      if (is.null(x[[i]])) next
      if (!is.null(nombres) && identical(nombres[[i]], "variables_by_source") && is.list(x[[i]])) {
        vb <- x[[i]]
        for (src in names(vb)) vb[[src]] <- visitar(vb[[src]], src, 0L)
        x[[i]] <- vb
      } else if (!is.null(nombres) && identical(nombres[[i]], "variables") && is.list(x[[i]])) {
        x[[i]] <- visitar(x[[i]], NULL, 0L)
      } else {
        x[[i]] <- recorrer(x[[i]], profundidad + 1L)
      }
    }
    x
  }
  recorrer(datos, 0L)
}

.pulso_restos_base <- function(path, mapeo) {
  ext <- tolower(tools::file_ext(path))
  df <- switch(ext,
    sav = , zsav = haven::read_sav(path),
    dta = haven::read_dta(path),
    csv = utils::read.csv(path, colClasses = "character", check.names = FALSE, encoding = "UTF-8"),
    NULL
  )
  if (is.null(df)) return(invisible(FALSE))
  df <- .pulso_restos_tabla(df, mapeo, solo_por_etiqueta = FALSE)
  switch(ext,
    sav = , zsav = haven::write_sav(df, path),
    dta = haven::write_dta(df, path),
    csv = utils::write.csv(df, path, row.names = FALSE, fileEncoding = "UTF-8")
  )
  invisible(TRUE)
}

#' Sanea los restos de PII de un .pulso ya anonimizado
#'
#' @param origen,destino rutas .pulso.
#' @param renombrar vector con nombres `viejo = "nuevo"` para archivos de
#'   `files/`; se cambian en el zip y en cada texto del estado que los cite.
#' @return lista con `bases` saneadas y `correos` reescritos.
#' Se llama desde api/scripts/pulso_anonimizar.R --sanear-restos.
pulso_sanear_restos <- function(origen, destino, renombrar = character()) {
  stage <- tempfile("pulso-restos-"); dir.create(stage, recursive = TRUE)
  on.exit(unlink(stage, recursive = TRUE, force = TRUE), add = TRUE)
  zip::unzip(origen, exdir = stage)
  sal <- paste(sample(c(letters, 0:9), 40L, replace = TRUE), collapse = "")
  mapeo <- .pulso_restos_nuevo_mapeo(sal)

  state_path <- file.path(stage, "state.rds")
  s <- readRDS(state_path)
  envuelto <- .pulso_anon_state_como_lista(s)
  datos <- .pulso_restos_textos(envuelto$datos, mapeo)
  datos <- .pulso_restos_catalogos(datos)
  # Lo que cambió la pasada por etiqueta (un encuestador en `q0036`, un código
  # en `q0004`) se lleva a toda copia literal del valor en el estado: catálogos,
  # filtros guardados, resúmenes. Y los archivos renombrados, a cada texto que
  # los cite.
  literales <- mget(ls(mapeo$cambios, all.names = TRUE), envir = mapeo$cambios)
  reemplazar <- function(x, p = 0L) {
    if (p > .PULSO_ANON_MAX_PROFUNDIDAD) return(x)
    if (is.character(x)) {
      at <- attributes(x)
      i <- !is.na(x) & x %in% names(literales)
      if (any(i)) x[i] <- unlist(literales[x[i]], use.names = FALSE)
      for (v in names(renombrar)) x <- gsub(v, renombrar[[v]], x, fixed = TRUE)
      attributes(x) <- at
      return(x)
    }
    if (is.list(x)) {
      at <- attributes(x)
      for (i in seq_along(x)) if (!is.null(x[[i]])) x[[i]] <- reemplazar(x[[i]], p + 1L)
      attributes(x) <- at
    }
    x
  }
  if (length(literales) || length(renombrar)) datos <- reemplazar(datos)
  saveRDS(.pulso_anon_lista_como_state(datos, envuelto$era_env), state_path)

  files_dir <- file.path(stage, "files")
  bases <- 0L
  for (p in list.files(files_dir, full.names = TRUE, recursive = TRUE)) {
    if (tolower(tools::file_ext(p)) %in% .PULSO_ANON_EXT_BASES && isTRUE(.pulso_restos_base(p, mapeo))) {
      bases <- bases + 1L
    }
    for (v in names(renombrar)) {
      if (grepl(v, basename(p), fixed = TRUE)) {
        file.rename(p, file.path(dirname(p), gsub(v, renombrar[[v]], basename(p), fixed = TRUE)))
      }
    }
  }

  entradas <- list.files(stage, recursive = TRUE, all.files = TRUE, no.. = TRUE)
  if (file.exists(destino)) unlink(destino)
  zip::zip(normalizePath(destino, mustWork = FALSE), files = entradas, root = stage)
  invisible(list(bases = bases))
}

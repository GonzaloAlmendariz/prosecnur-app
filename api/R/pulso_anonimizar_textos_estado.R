# =============================================================================
# Listas de Cálculo de muestra que nombran valores anonimizados
# =============================================================================
#
# La suite de criterios no es la única lista del estado que nombra facultades y
# categorías. Medido sobre el `hsvg2026` versionado (2026-11-15): el marco
# guardado trae las facultades reales en `criterios_catalogo` (key, label,
# variants y `por_facultad[[i]]$facultad`), en `particularidades$multi_facultad`,
# en `exploracion$por_facultad`, en `perfil$facultades$id` y en
# `perfil$opcionales$*$unidades_rotas`, y el diseño las trae en las etiquetas de
# `calc_muestra_estudio$componentes[[i]]$marco$estratos`. El recorrido de tablas
# no ve listas, y la traducción de criterios sólo veía la suite.
#
# Qué hace: dentro de las ramas de Cálculo de muestra, todo texto (hoja de
# lista, nombre de lista o celda de un data.frame) que sea EXACTAMENTE un valor
# que el anonimizador cambió, o su clave, pasa a su versión anonimizada. Sólo
# coincidencia exacta: un valor que el anonimizador no tocó en la base se deja,
# así el fixture sigue diciendo lo mismo que su base.
#
# Por qué sólo esas ramas, si la suite se busca por forma: el instrumento
# también vive en el estado (`xlsform_forms`, `instrumento`) y sus códigos de
# opción son claves con la misma forma que las del motor. Traducir ahí
# rompería la relación entre el instrumento y la data. Lo que quede con un
# original fuera de estas ramas no se calla: lo lista
# `.pulso_anon_valores_sin_traducir()`, y el reporte lo cuenta por rama.

.PULSO_ANON_RAMAS_DECISIONES <- "^calc_muestra"

#' Pares original -> anonimizado observados en una tabla.
#'
#' Compara la misma tabla antes y después de anonimizarla, celda por celda. Es
#' la única forma de conocer lo que el barrido de prosa cambió palabra por
#' palabra: "DOCENTE ORDINARIO - PRINCIPAL" pasa a "Norma ORDINARIO -
#' PRINCIPAL" sin que el valor entero esté en el diccionario. Un valor
#' multivalor ("A | B") aporta además el par de cada parte, que es como lo
#' guarda el criterio de docente. Si la forma de la tabla cambió no hay celdas
#' comparables y no aporta nada.
.pulso_anon_pares_cambiados <- function(antes, despues) {
  if (!is.data.frame(antes) || !is.data.frame(despues)) return(character(0))
  if (!identical(dim(antes), dim(despues)) || !identical(names(antes), names(despues))) {
    return(character(0))
  }
  pares <- character(0)
  for (i in seq_along(antes)) {
    a <- antes[[i]]; b <- despues[[i]]
    if (!(is.character(a) || is.factor(a))) next
    a <- as.character(a); b <- as.character(b)
    cambia <- !is.na(a) & !is.na(b) & a != b
    if (!any(cambia)) next
    a <- a[cambia]; b <- b[cambia]
    primero <- !duplicated(a)
    a <- a[primero]; b <- b[primero]
    nuevos <- b
    names(nuevos) <- a
    partes_a <- strsplit(a, "\\s*\\|\\s*")
    partes_b <- strsplit(b, "\\s*\\|\\s*")
    mismas <- lengths(partes_a) == lengths(partes_b) & lengths(partes_a) > 1L
    if (any(mismas)) {
      pa <- unlist(partes_a[mismas]); pb <- unlist(partes_b[mismas])
      ok <- nzchar(pa) & pa != pb
      partes <- pb[ok]
      names(partes) <- pa[ok]
      nuevos <- c(nuevos, partes)
    }
    pares <- c(pares, nuevos)
  }
  pares[!duplicated(names(pares))]
}

# Índice de búsqueda construido una sola vez por pasada. `%in%` contra un
# diccionario de decenas de miles de nombres rehace su tabla hash en cada
# llamada: medido, 20.000 hojas contra 120.000 nombres tardaban 42 s con `%in%`
# y 0.07 s con un entorno hash. Un texto de más de 5.000 caracteres no entra al
# índice: es prosa entera, y R no admite nombres de variable tan largos; ese
# texto nunca es una categoría ni una facultad.
.PULSO_ANON_MAX_NCHAR_INDICE <- 5000L

.pulso_anon_env_desde <- function(valores, nombres) {
  ok <- !is.na(nombres) & nzchar(nombres) & nchar(nombres, type = "bytes") <= .PULSO_ANON_MAX_NCHAR_INDICE
  env <- new.env(hash = TRUE, parent = emptyenv(), size = max(29L, sum(ok)))
  if (any(ok)) list2env(stats::setNames(as.list(valores[ok]), nombres[ok]), envir = env)
  env
}

.pulso_anon_indice <- function(raw, mapa) {
  destinos <- unique(c(unname(raw), unname(mapa)))
  origenes <- unique(c(names(raw), names(mapa)))
  list(
    raw = .pulso_anon_env_desde(unname(raw), names(raw)),
    clave = .pulso_anon_env_desde(unname(mapa), names(mapa)),
    destino = .pulso_anon_env_desde(destinos, destinos),
    origen = .pulso_anon_env_desde(origenes, origenes),
    ambiguas = unique(c(attr(mapa, "ambiguas") %||% character(0),
                        attr(raw, "ambiguas") %||% character(0)))
  )
}

# Valor del índice para cada texto, NA si no está.
.pulso_anon_buscar <- function(env, x) {
  out <- rep(NA_character_, length(x))
  ok <- !is.na(x) & nzchar(x) & nchar(x, type = "bytes") <= .PULSO_ANON_MAX_NCHAR_INDICE
  if (any(ok)) {
    out[ok] <- as.character(unlist(
      mget(x[ok], envir = env, ifnotfound = NA_character_, inherits = FALSE),
      use.names = FALSE
    ))
  }
  out
}

# Traduce un vector de textos por coincidencia exacta: primero contra los
# valores crudos, después contra las claves. Un texto que ya es un destino no
# se toca: puede venir de otra pasada del anonimizador, y traducirlo de nuevo
# lo cambiaría por el seudónimo de otra persona.
.pulso_anon_traducir_vector_texto <- function(v, indice, ctx) {
  if (!length(v)) return(v)
  x <- as.character(unlist(v, use.names = FALSE))
  if (length(x) != length(v)) return(v)
  candidato <- is.na(.pulso_anon_buscar(indice$destino, x))
  if (!any(candidato)) return(v)
  por_raw <- .pulso_anon_buscar(indice$raw, x)
  por_clave <- .pulso_anon_buscar(indice$clave, x)
  hit_raw <- candidato & !is.na(por_raw)
  hit_key <- candidato & !hit_raw & !is.na(por_clave)
  if (!any(hit_raw | hit_key)) return(v)
  out <- x
  out[hit_raw] <- por_raw[hit_raw]
  out[hit_key] <- por_clave[hit_key]
  ctx$ambiguas <- unique(c(ctx$ambiguas, x[(hit_raw | hit_key) & x %in% indice$ambiguas]))
  ctx$n <- ctx$n + sum(hit_raw | hit_key)
  if (is.list(v)) return(stats::setNames(as.list(out), names(v)))
  names(out) <- names(v)
  out
}

.pulso_anon_traducir_textos_df <- function(df, indice, ctx) {
  for (i in seq_along(df)) {
    col <- df[[i]]
    if (is.character(col)) {
      df[[i]] <- .pulso_anon_traducir_vector_texto(col, indice, ctx)
    } else if (is.factor(col)) {
      niveles <- .pulso_anon_traducir_vector_texto(levels(col), indice, ctx)
      # Dos niveles que caen en el mismo seudónimo fundirían categorías: se
      # pasa a texto en lugar de perder la distinción en silencio.
      if (anyDuplicated(niveles)) {
        df[[i]] <- niveles[as.integer(col)]
      } else {
        levels(col) <- niveles
        df[[i]] <- col
      }
    }
  }
  df
}

#' Traduce las listas de las ramas de Cálculo de muestra.
#'
#' @param raw mapa crudo original -> anonimizado (diccionario + pares).
#' @param mapa mapa de claves de `.pulso_anon_mapa_categorias()`.
#' @param ctx contexto de la pasada (cuenta y ambigüedades).
.pulso_anon_traducir_textos_estado <- function(estado, raw, mapa, ctx,
                                               max_profundidad = 16L) {
  if (!is.list(estado) || (!length(raw) && !length(mapa))) return(list(estado = estado))
  indice <- .pulso_anon_indice(raw, mapa)
  recorrer <- function(x, prof) {
    if (prof > max_profundidad) return(x)
    if (is.data.frame(x)) return(.pulso_anon_traducir_textos_df(x, indice, ctx))
    if (is.list(x)) {
      if (!is.null(names(x))) {
        names(x) <- .pulso_anon_traducir_vector_texto(names(x), indice, ctx)
      }
      for (i in seq_along(x)) {
        hijo <- x[[i]]
        if (is.list(hijo) || is.character(hijo) || is.factor(hijo)) {
          x[i] <- list(recorrer(hijo, prof + 1L))
        }
      }
      return(x)
    }
    if (is.character(x)) return(.pulso_anon_traducir_vector_texto(x, indice, ctx))
    x
  }
  ramas <- names(estado)
  if (is.null(ramas)) return(list(estado = estado))
  for (r in which(grepl(.PULSO_ANON_RAMAS_DECISIONES, ramas))) {
    if (!is.null(estado[[r]])) estado[r] <- list(recorrer(estado[[r]], 1L))
  }
  list(estado = estado)
}

#' Textos del estado que siguen siendo un valor original.
#'
#' Barre TODO el estado (no sólo Cálculo de muestra) buscando textos que sean
#' exactamente un valor que el anonimizador cambió, o su clave, y que no sean a
#' la vez un destino. Es el control de que la traducción no dejó nada atrás, y
#' el que dice dónde quedó lo que por diseño no se traduce (el instrumento).
#'
#' @return data.frame con `rama`, `ruta`, `donde` ("valor", "clave" o
#'   "celda") y `valor`. Sin filas cuando no sobrevive nada.
.pulso_anon_valores_sin_traducir <- function(estado, diccionario, pares = character(),
                                             max_profundidad = 16L) {
  vacio <- data.frame(rama = character(0), ruta = character(0), donde = character(0),
                      valor = character(0), stringsAsFactors = FALSE)
  raw <- .pulso_anon_unir_pares(diccionario, pares)
  mapa <- .pulso_anon_mapa_categorias(diccionario, pares)
  if ((!length(raw) && !length(mapa)) || !is.list(estado)) return(vacio)
  indice <- .pulso_anon_indice(raw, mapa)
  filas <- list()
  anotar <- function(valores, ruta, donde) {
    v <- unique(as.character(valores))
    v <- v[!is.na(.pulso_anon_buscar(indice$origen, v)) & is.na(.pulso_anon_buscar(indice$destino, v))]
    if (!length(v)) return(invisible(NULL))
    rama <- sub("\\$.*$", "", ruta)
    filas[[length(filas) + 1L]] <<- data.frame(
      rama = rama, ruta = ruta, donde = donde, valor = v, stringsAsFactors = FALSE
    )
  }
  recorrer <- function(x, ruta, prof) {
    if (prof > max_profundidad) return(invisible(NULL))
    if (is.data.frame(x)) {
      for (i in seq_along(x)) {
        col <- x[[i]]
        if (is.character(col) || is.factor(col)) {
          anotar(col, paste0(ruta, "$", names(x)[[i]] %||% i), "celda")
        }
      }
      return(invisible(NULL))
    }
    if (is.list(x)) {
      nm <- names(x)
      if (!is.null(nm)) anotar(nm, ruta, "clave")
      for (i in seq_along(x)) {
        etiqueta <- if (!is.null(nm) && nzchar(nm[[i]])) nm[[i]] else paste0("[[", i, "]]")
        recorrer(x[[i]], paste0(ruta, "$", etiqueta), prof + 1L)
      }
      return(invisible(NULL))
    }
    if (is.character(x)) anotar(x, ruta, "valor")
    invisible(NULL)
  }
  nm <- names(estado)
  for (i in seq_along(estado)) {
    rama <- if (!is.null(nm) && nzchar(nm[[i]])) nm[[i]] else paste0("[[", i, "]]")
    recorrer(estado[[i]], rama, 1L)
  }
  if (!length(filas)) return(vacio)
  do.call(rbind, filas)
}

#' Resumen para consola de los originales que quedaron en el estado.
#'
#' Lo usa `api/scripts/pulso_anonimizar.R`. Sólo conteo y nombres de rama:
#' nunca los valores, que son justamente lo que no debe salir. Con originales y
#' sin aceptación explícita, el estado es 1 para que el script no dé por bueno
#' el fixture.
#'
#' @param reporte lo que devuelve `pulso_anonimizar_archivo()`.
#' @param aceptar TRUE cuando quien anonimiza revisó las ramas y las acepta
#'   (por ejemplo, el instrumento, que no se traduce a propósito).
#' @return lista con `lineas` (texto para `cat`) y `estado` (0 o 1).
.pulso_anon_resumen_originales <- function(reporte, aceptar = FALSE) {
  n <- as.integer(reporte$n_valores_originales_en_estado %||% 0L)
  ramas <- as.character(unlist(reporte$ramas_con_valores_originales %||% character(0)))
  lineas <- c(
    sprintf("[anonimizar] valores traducidos en Cálculo de muestra: %d",
            as.integer(reporte$n_valores_traducidos_estado %||% 0L)),
    sprintf("[anonimizar] valores originales en el estado: %d", n),
    sprintf("[anonimizar] ramas con valores originales: %s",
            if (length(ramas)) paste(ramas, collapse = ", ") else "ninguna")
  )
  if (n == 0L) return(list(lineas = lineas, estado = 0L))
  if (isTRUE(aceptar)) {
    return(list(lineas = c(lineas, sprintf(
      "[anonimizar] AVISO: se aceptan %d valor(es) originales en %s por --aceptar-originales.",
      n, paste(ramas, collapse = ", ")
    )), estado = 0L))
  }
  list(lineas = c(lineas, sprintf(
    paste0("[anonimizar] FALLA: quedan %d valor(es) originales en %s. Revisa esas ramas; ",
           "si deben quedar así (por ejemplo, el instrumento), vuelve a correr con --aceptar-originales."),
    n, paste(ramas, collapse = ", ")
  )), estado = 1L)
}

#' Hallazgos del detector de PII aptos para la consola.
#'
#' El detector guarda en `ejemplo` los valores que encontró, y ese texto
#' termina en una consola, un log o un CI que puede copiarse al repo, que es
#' público. Para la consola se queda con una lista cerrada de columnas: tipo,
#' ubicación (rama o archivo y columna) y conteo. Una columna nueva del
#' detector no sale por defecto.
#'
#' @param hallazgos data.frame de `pulso_detectar_pii()`.
#' @return data.frame con `ruta`, `columna`, `tipo` y `n`.
.pulso_pii_hallazgos_para_consola <- function(hallazgos) {
  columnas <- c("ruta", "columna", "tipo", "n")
  if (!is.data.frame(hallazgos)) return(data.frame())
  faltan <- setdiff(columnas, names(hallazgos))
  for (col in faltan) hallazgos[[col]] <- rep(NA, nrow(hallazgos))
  out <- hallazgos[, columnas, drop = FALSE]
  rownames(out) <- NULL
  out
}

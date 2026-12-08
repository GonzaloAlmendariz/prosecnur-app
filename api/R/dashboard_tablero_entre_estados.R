# Protección entre estados del tablero (decisión A del dueño, "Cerrar la fuga";
# ADR 0151 §7).
#
# Una cifra oculta con un filtro no puede despejarse como el total del estudio
# menos las demás categorías del filtro. Por eso los estados de un filtro
# declarado se calculan JUNTOS, como una tabla: la pregunta por las categorías del
# filtro, con la regla de filas del cruce. Así la frecuencia con filtro y el cruce
# pregunta por filtro dan el mismo estado por celda.
#
# Familia de estados: para una cifra con corte efectivo K, los ejes son las
# variables de K que son filtros declarados (las que el lector recorre, cuyas
# demás categorías también se publican); el contexto es el resto de K (un filtro
# fijo de una variable no declarada). Sus estados son todas las combinaciones de
# categorías de los ejes (instrumento y base, las mismas que el paquete), con el
# contexto fijo. En cada estado:
#   - mínimo de casos y supresión complementaria dentro del estado, como siempre
#     (columnas y filas de un cruce; ninguna dentro de una múltiple);
#   - y la regla entre estados, por cada eje: las celdas de una misma fila (código
#     y segmento) a lo largo del eje suman la celda del estado padre (el corte sin
#     ese eje). Si el padre se publica y en la fila queda exactamente una celda
#     oculta con casos, se oculta además la visible de menor n. Si el padre está
#     oculto y ninguna está oculta, se oculta la visible de menor n (si no, todas
#     juntas lo despejan).
# Se repite hasta que nada cambia. El padre se calcula antes (es el estado
# publicado del corte sin ese eje: el total, con su regla P11, o la familia de un
# eje), y nada de lo que se oculta abajo lo cambia.
#
# Lo mismo para los grupos de las agrupaciones (fila = id del grupo) y para el
# promedio (fila = el promedio de cada columna): dentro del estado rigen sus
# reglas propias (dashboard_tablero_agrupaciones.R, dashboard_tablero_promedio.R)
# y entre estados la misma regla de filas, con el grupo o el promedio del padre.
#
# Cuándo no se arma una familia: sin filtros declarados en el corte, o cuando el
# estado no lleva supresión complementaria (P12: las celdas ya son la base de
# otro estado publicado). Con dos filtros declarados la familia tiene los dos
# ejes y cada eje tiene sus padres (las familias de un eje).
#
# Costo: una familia de un eje calcula una tabla por categoría del filtro; una de
# dos ejes, una por par. Se calcula una vez por pregunta, contexto y ejes, en la
# caché de la fuente, y la comparten todos los estados de la familia.

.tablero_ee_clave_corte <- function(corte) {
  if (!length(corte)) return("")
  v <- vapply(corte, `[[`, "", "variable")
  o <- order(v)
  paste(paste0(v[o], "=", vapply(corte, `[[`, "", "codigo")[o]), collapse = "&")
}

# Categorías de una variable de filtro: las del instrumento y las observadas en la
# base, en el orden de `.tablero_fuente_resumen` (las mismas que los estados del paquete).
.tablero_ee_categorias <- function(fuente, var) {
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  v <- as.character(fuente$data[[var]])
  obs <- sort(unique(v[!is.na(v) & nzchar(v) & v != "NA"]))
  unique(c(if (!is.null(entrada)) as.character(entrada$names), obs))
}

.tablero_ee_clave_fila <- function(cod, eti) ifelse(is.na(cod), paste0("\001", eti), cod)

# Tabla de un estado sin ninguna supresión complementaria: n, denominador, claves
# de celda y los grupos dentro del estado. `complementaria` dice si esos grupos
# rigen (FALSE en el total de una frecuencia, P11).
.tablero_ee_crudo <- function(fuente, consulta, var, corte, minimo, universo) {
  medida <- consulta$medida
  if (identical(medida, "media")) {
    # Una celda por estado: los casos válidos y su promedio.
    r <- .tablero_medida_media(fuente, .tablero_filtrar(fuente$data, corte), var, minimo)
    n <- as.integer(r$base)
    return(list(n = n, den = n, claves = "media", intra = list(), base = n, avisos = r$avisos,
                crudo = list(n = n, valor = r$valor_crudo)))
  }
  if (identical(medida, "cruce")) {
    r <- .tablero_medida_cruce(fuente, corte, var, consulta$cruce, minimo, complementaria = FALSE, universo = universo)
    cr <- r$crudo
    if (is.null(cr) || !length(cr$n)) return(list(n = integer(0), den = integer(0), claves = character(0), intra = list(),
                                                   crudo = cr, base = as.integer(r$base), avisos = r$avisos))
    fila <- .tablero_ee_clave_fila(cr$codigos, cr$etiquetas)
    claves <- paste(fila, cr$segmento_codigo, sep = "\002")
    filas <- lapply(split(seq_along(cr$n), factor(fila, levels = unique(fila))), function(i) list(idx = i, total = NA))
    cols <- lapply(split(seq_along(cr$n), factor(cr$segmento_codigo, levels = unique(cr$segmento_codigo))),
                   function(i) list(idx = i, total = cr$denominador[[i[[1]]]]))
    intra <- c(if (isTRUE(r$multiple)) list() else unname(cols), unname(filas))
    return(list(n = cr$n, den = cr$denominador, claves = claves, intra = intra, crudo = cr,
                base = as.integer(r$base), avisos = r$avisos))
  }
  multiple <- identical(medida, "multiple")
  r <- .tablero_medida_frecuencia(fuente, .tablero_filtrar(fuente$data, corte), var, multiple, minimo,
                                  complementaria = FALSE, universo = universo)
  cr <- r$crudo
  n <- cr$n %||% integer(0)
  list(n = n, den = rep(as.integer(r$base), length(n)), claves = .tablero_ee_clave_fila(cr$codigos, cr$etiquetas),
       intra = if (multiple || !length(n)) list() else list(list(idx = seq_along(n), total = as.integer(r$base))),
       crudo = cr, base = as.integer(r$base), avisos = r$avisos)
}

# Celda extra a ocultar por la regla entre estados en una fila, o NA.
.tablero_ee_regla_padre <- function(idx, estado, n, padre_visible) {
  con <- idx[!is.na(n[idx]) & n[idx] > 0]
  if (!length(con)) return(NA_integer_)
  ocultas <- sum(estado[con] == "suprimida")
  visibles <- con[estado[con] != "suprimida"]
  if (!length(visibles)) return(NA_integer_)
  if ((padre_visible && ocultas == 1L) || (!padre_visible && ocultas == 0L)) return(visibles[which.min(n[visibles])])
  NA_integer_
}

# Aplica a un juego de celdas los grupos dentro de cada estado (`intra`, la regla
# complementaria de siempre) y las filas entre estados (`padres`) hasta que nada
# cambia. Devuelve el estado de cada celda y cuáles se ocultaron por protección.
.tablero_ee_iterar <- function(n, estado, intra, padres, minimo) {
  protege <- rep(FALSE, length(n))
  repeat {
    cambio <- FALSE
    for (g in intra) {
      total <- if (is.na(g$total)) sum(n[g$idx]) else g$total
      extra <- .tablero_complementaria_grupo(g$idx, estado, n, total, minimo)
      if (!is.na(extra)) { estado[[extra]] <- "suprimida"; protege[[extra]] <- TRUE; cambio <- TRUE }
    }
    for (p in padres) {
      extra <- .tablero_ee_regla_padre(p$idx, estado, n, p$visible)
      if (!is.na(extra)) { estado[[extra]] <- "suprimida"; protege[[extra]] <- TRUE; cambio <- TRUE }
    }
    if (!cambio) break
  }
  list(estado = estado, protege = protege)
}

# Filas entre estados: para cada estado del juego y cada eje, las unidades con la
# misma clave en los estados que solo difieren en ese eje, con el padre de esa
# clave. `unidades[[s]]` es list(claves, offset); `padre_de(s, eje)` da el
# resultado final del padre con `claves` y `visible` por clave.
.tablero_ee_padres <- function(estados, ejes, unidades, padre_de) {
  out <- list()
  for (eje in ejes) {
    otros <- setdiff(ejes, eje)
    grupo <- vapply(estados, function(s) .tablero_ee_clave_corte(Filter(function(p) p$variable %in% otros, s)), "")
    for (gk in unique(grupo)) {
      miembros <- which(grupo == gk)
      padre <- padre_de(estados[[miembros[[1]]]], eje)
      for (k in seq_along(padre$claves)) {
        clave <- padre$claves[[k]]
        idx <- unlist(lapply(miembros, function(s) {
          j <- match(clave, unidades[[s]]$claves)
          if (is.na(j)) integer(0) else unidades[[s]]$offset + j
        }))
        if (length(idx) >= 2L) out[[length(out) + 1L]] <- list(idx = idx, visible = padre$visible[[k]])
      }
    }
  }
  out
}

# Grupos de un estado con su regla dentro del estado (agrupaciones.R).
.tablero_ee_grupos_de_estado <- function(fuente, var, grupos_decl, cr, estado, minimo) {
  # Un cruce fuera de la red calcula sus grupos por columna (`.tablero_grupos_cruce`).
  if (!length(grupos_decl) || !length(cr$n) || !is.null(cr$segmento_codigo)) return(NULL)
  cr$estado <- estado
  filas <- .tablero_grupos_filas(fuente, var, grupos_decl, cr)
  n_g <- vapply(filas, function(i) as.integer(sum(cr$n[i])), integer(1))
  st <- .tablero_grupos_estado(n_g, filas, cr$n, estado, cr$base, minimo)
  list(claves = vapply(grupos_decl, `[[`, "", "id"), n = n_g, estado = st$estado, protege = st$protege, filas = filas)
}

# Promedios de un estado: uno sin cruce, uno por columna con cruce.
.tablero_ee_promedios_de_estado <- function(cr, estado, entran, minimo, var, cruce) {
  if (is.null(entran) || is.null(cr) || !length(cr$n)) return(NULL)
  tablas <- if (is.null(cruce)) list(list(i = seq_along(cr$n), seg = NA_character_)) else
    lapply(cr$columnas$codigo, function(cc) list(i = which(cr$segmento_codigo == cc), seg = cc))
  xs <- lapply(tablas, function(tb) .tablero_promedio_celda(cr$codigos[tb$i], cr$n[tb$i], cr$pct[tb$i], estado[tb$i],
                                                            entran, minimo, var))
  list(claves = vapply(tablas, function(tb) as.character(tb$seg), ""),
       n = vapply(xs, `[[`, integer(1), "n"), valor = vapply(xs, `[[`, numeric(1), "valor"),
       estado = vapply(xs, `[[`, "", "estado"), protege = vapply(xs, `[[`, logical(1), "protege"))
}

.tablero_ee_visible <- function(estado) estado != "suprimida"

#' Estado publicado de una cifra, con la protección entre estados
#'
#' @param consulta Consulta de una variable (frecuencia, múltiple o cruce).
#' @param corte Corte efectivo, ya normalizado.
#' @param grupos_decl Agrupaciones declaradas de la variable (o `list()`).
#' @param entran Códigos que entran al promedio, o `NULL` si no se pide.
#' @return `list(crudo, estado, protege, grupos, promedios)`.
#' @keywords internal
.tablero_estado_final <- function(fuente, consulta, var, corte, minimo, filtros, universo,
                                  grupos_decl = list(), entran = NULL) {
  # Modo aviso (dashboard_tablero_modo.R): sin red ni protección, la tabla del estado tal cual.
  if (!.tablero_modo(fuente, minimo)$estricta) {
    return(.tablero_ee_plano(fuente, consulta, var, corte, minimo, FALSE, universo, grupos_decl, entran))
  }
  memoria <- .tablero_ee_memoria(fuente)
  memo <- is.environment(memoria)
  clave <- paste0("final:", digest::digest(list(consulta$medida, var, consulta$cruce, .tablero_ee_clave_corte(corte),
                                                minimo, filtros, grupos_decl, entran, is.null(universo)), algo = "xxhash64"))
  if (memo && !is.null(memoria[[clave]])) return(memoria[[clave]])
  # La red de la pregunta con su auditoría de despeje (dashboard_tablero_auditoria.R).
  desde_red <- .tablero_red_resolver(fuente, consulta, var, corte, minimo, filtros, universo, grupos_decl)
  if (!is.null(desde_red)) {
    if (memo) assign(clave, desde_red, envir = memoria)
    return(desde_red)
  }
  segmento <- if (identical(consulta$medida, "cruce")) consulta$cruce else NULL
  aplica <- .tablero_complementaria_aplica(var, corte, filtros, segmento)
  declaradas <- .tablero_filtros_normalizar(filtros)$variables
  ejes <- Filter(function(p) p$variable %in% declaradas, corte %||% list())
  out <- if (length(ejes) && aplica) {
    contexto <- Filter(function(p) !p$variable %in% declaradas, corte)
    nombres_ejes <- vapply(ejes, `[[`, "", "variable")
    # La familia se guarda entera: todos sus estados salen de la misma tabla.
    clave_fam <- paste0("familia:", digest::digest(list(consulta$medida, var, consulta$cruce,
                                                        .tablero_ee_clave_corte(contexto), sort(nombres_ejes), minimo,
                                                        filtros, grupos_decl, entran, is.null(universo)),
                                                   algo = "xxhash64"))
    fam <- if (memo) memoria[[clave_fam]] else NULL
    if (is.null(fam)) {
      fam <- .tablero_familia(fuente, consulta, var, contexto, nombres_ejes, minimo, filtros, universo, grupos_decl, entran)
      if (memo) assign(clave_fam, fam, envir = memoria)
    }
    fam[[.tablero_ee_clave_corte(corte)]]
  } else {
    .tablero_ee_plano(fuente, consulta, var, corte, minimo, aplica, universo, grupos_decl, entran)
  }
  if (memo) assign(clave, out, envir = memoria)
  out
}

# Estado sin familia: la regla de siempre dentro del estado.
.tablero_ee_plano <- function(fuente, consulta, var, corte, minimo, aplica, universo, grupos_decl, entran) {
  c0 <- .tablero_ee_crudo(fuente, consulta, var, corte, minimo, universo)
  estado <- .tablero_estado_celdas(c0$n, c0$den, minimo)
  # Sin complementaria (total de una frecuencia, P11; exención P12) no rige ningún grupo.
  it <- .tablero_ee_iterar(c0$n, estado, if (aplica) c0$intra else list(), list(), minimo)
  gr <- .tablero_ee_grupos_de_estado(fuente, var, grupos_decl, c0$crudo, it$estado, minimo)
  pr <- .tablero_ee_promedios_de_estado(c0$crudo, it$estado, entran, minimo, var, consulta$cruce)
  list(crudo = c0$crudo, base = c0$base, avisos = c0$avisos, claves = c0$claves, n = c0$n,
       estado = it$estado, protege = it$protege, grupos = gr, promedios = pr)
}

#' Familia de estados de una cifra: todas las categorías de sus ejes, juntas
#' @return Lista con nombres: un estado final por clave de corte.
#' @keywords internal
.tablero_familia <- function(fuente, consulta, var, contexto, ejes, minimo, filtros, universo, grupos_decl, entran) {
  cats <- lapply(stats::setNames(ejes, ejes), function(v) .tablero_ee_categorias(fuente, v))
  combos <- expand.grid(cats, stringsAsFactors = FALSE)
  estados <- lapply(seq_len(nrow(combos)), function(i) {
    c(contexto, lapply(ejes, function(v) list(variable = v, codigo = as.character(combos[[v]][[i]]))))
  })
  crudos <- lapply(estados, function(s) .tablero_ee_crudo(fuente, consulta, var, s, minimo, universo))
  # Celdas de todos los estados en un vector.
  largo <- vapply(crudos, function(c0) length(c0$n), integer(1))
  offset <- c(0L, cumsum(largo))[seq_along(crudos)]
  n <- unlist(lapply(crudos, `[[`, "n"))
  den <- unlist(lapply(crudos, `[[`, "den"))
  estado <- .tablero_estado_celdas(n, den, minimo)
  intra <- unlist(lapply(seq_along(crudos), function(s) lapply(crudos[[s]]$intra, function(g) {
    list(idx = offset[[s]] + g$idx, total = g$total)
  })), recursive = FALSE)
  padre <- function(s, eje) {
    pc <- Filter(function(p) !identical(p$variable, eje), s)
    .tablero_estado_final(fuente, consulta, var, pc, minimo, filtros, universo, grupos_decl, entran)
  }
  unidades <- lapply(seq_along(crudos), function(s) list(claves = crudos[[s]]$claves, offset = offset[[s]]))
  padres <- .tablero_ee_padres(estados, ejes, unidades, function(s, eje) {
    p <- padre(s, eje)
    list(claves = p$claves, visible = .tablero_ee_visible(p$estado))
  })
  it <- .tablero_ee_iterar(n, estado, intra, padres, minimo)
  parte <- function(v, s) if (largo[[s]]) v[offset[[s]] + seq_len(largo[[s]])] else v[0]
  finales <- lapply(seq_along(crudos), function(s) {
    list(crudo = crudos[[s]]$crudo, base = crudos[[s]]$base, avisos = crudos[[s]]$avisos,
         claves = crudos[[s]]$claves, n = crudos[[s]]$n,
         estado = parte(it$estado, s), protege = parte(it$protege, s))
  })
  # Grupos y promedios: su regla dentro del estado y, entre estados, la de filas.
  finales <- .tablero_ee_unidades(finales, estados, ejes, "grupos", padre, minimo, function(f) {
    .tablero_ee_grupos_de_estado(fuente, var, grupos_decl, f$crudo, f$estado, minimo)
  })
  finales <- .tablero_ee_unidades(finales, estados, ejes, "promedios", padre, minimo, function(f) {
    .tablero_ee_promedios_de_estado(f$crudo, f$estado, entran, minimo, var, consulta$cruce)
  })
  stats::setNames(finales, vapply(estados, .tablero_ee_clave_corte, ""))
}

# Calcula una clase de unidades (grupos o promedios) en cada estado y aplica la
# regla de filas entre estados con las del padre.
.tablero_ee_unidades <- function(finales, estados, ejes, campo, padre, minimo, calcular) {
  for (s in seq_along(finales)) finales[[s]][campo] <- list(calcular(finales[[s]]))
  presentes <- !vapply(finales, function(f) is.null(f[[campo]]), logical(1))
  if (!any(presentes)) return(finales)
  largo <- vapply(finales, function(f) length(f[[campo]]$n %||% integer(0)), integer(1))
  offset <- c(0L, cumsum(largo))[seq_along(finales)]
  n <- unlist(lapply(finales, function(f) f[[campo]]$n))
  estado <- unlist(lapply(finales, function(f) f[[campo]]$estado))
  unidades <- lapply(seq_along(finales), function(s) list(claves = finales[[s]][[campo]]$claves %||% character(0),
                                                           offset = offset[[s]]))
  padres <- .tablero_ee_padres(estados, ejes, unidades, function(s, eje) {
    p <- padre(s, eje)[[campo]]
    if (is.null(p)) list(claves = character(0), visible = logical(0)) else
      list(claves = p$claves, visible = .tablero_ee_visible(p$estado))
  })
  it <- .tablero_ee_iterar(n, estado, list(), padres, minimo)
  for (s in seq_along(finales)) {
    if (!largo[[s]]) next
    i <- offset[[s]] + seq_len(largo[[s]])
    finales[[s]][[campo]]$estado <- it$estado[i]
    finales[[s]][[campo]]$protege <- finales[[s]][[campo]]$protege | it$protege[i]
  }
  finales
}

#' Aplica la protección entre estados al resultado de una medida
#'
#' Reemplaza el estado de cada celda por el de su familia y deja en el resultado
#' los grupos ya decididos (`grupos_finales`), que usa `.tablero_grupos_resolver`.
#' @keywords internal
.tablero_proteger_resultado <- function(fuente, consulta, var, res, corte, minimo, filtros, universo, grupos_decl) {
  if (is.null(res$crudo) || !length(res$crudo$n %||% integer(0))) return(res)
  # En un cruce los grupos van a la red (los decide con su auditoría, columna por columna).
  fin <- .tablero_estado_final(fuente, consulta, var, corte, minimo, filtros, universo,
                               if (consulta$medida %in% c("frecuencia", "cruce")) grupos_decl else list())
  cr <- res$crudo
  if (length(fin$estado) != length(cr$n)) stop_internal("La familia de estados no trae las mismas celdas que el estado pedido.")
  cr$estado <- fin$estado
  res$crudo <- cr
  res$celdas <- if (identical(consulta$medida, "cruce")) {
    .tablero_celdas(cr$codigos, cr$etiquetas, cr$pct, cr$n, cr$denominador, fin$estado,
                    segmento_codigo = cr$segmento_codigo, segmento_etiqueta = cr$segmento_etiqueta)
  } else {
    .tablero_celdas(cr$codigos, cr$etiquetas, cr$pct, cr$n, cr$base, fin$estado)
  }
  res$grupos_finales <- fin$grupos
  # Estado que la red no publica entero (dashboard_tablero_grupo_vecino.R); `red` dice si la decisión salió de ella.
  res$estado_oculto <- isTRUE(fin$oculto)
  res$red <- isTRUE(fin$red)
  if (isTRUE(fin$cerrado)) res <- .tablero_ee_cerrar(res, var)
  res
}

# Estado que la auditoría no pudo dejar sin despejes: no se publica (falla cerrado).
.tablero_ee_cerrar <- function(res, var) {
  res$base <- NA_integer_
  res$avisos[[length(res$avisos) + 1L]] <- list(
    codigo = "dos_variables_no_se_publica",
    mensaje = sprintf("La cifra de '%s' no se publica con esta combinación de filtros y segmento: la comprobación de despeje no pudo dejarla sin cifras que se calculen restando.", var))
  res
}

# --- Memoria por sesión ------------------------------------------------------------------
#
# Las familias de estados y las filas del total se guardan por sesión, con la
# misma firma de la base que la caché de resultados (`.tablero_cache_firma`,
# dashboard_tablero_cache.R): si la base o la configuración de Analítica cambian,
# la memoria se descarta; al guardar el documento, `.tablero_cache_al_guardar` la
# vacía solo si cambió algo que decide cifras. La clave de cada entrada lleva todo lo que el documento le aporta
# (medida, variables, corte, mínimo, filtros declarados, agrupaciones), así que
# dos revisiones con lo mismo comparten la entrada. Vive en memoria, fuera del
# estado de la sesión: no viaja al .pulso.

.tablero_cache_familias <- new.env(parent = emptyenv())

#' Memoria de la sesión para la firma vigente de una base
#'
#' Una por base (varias bases, contrato E3 §15): las familias de estados de una
#' base no sirven para otra, y la firma de cada una cambia por su cuenta.
#' @param base_datos Base de la fuente; `NULL` es la activa.
#' @keywords internal
.tablero_ee_memoria_sesion <- function(sid, base_datos = NULL) {
  if (is.null(sid)) return(NULL)
  firma <- tryCatch(.tablero_cache_firma(sid, base_datos), error = function(e) NA_character_)
  if (is.na(firma)) return(NULL)
  muertas <- setdiff(ls(.tablero_cache_familias, all.names = TRUE), ls(.session_env, all.names = TRUE))
  if (length(muertas)) rm(list = muertas, envir = .tablero_cache_familias)
  clave <- base_datos %||% ""
  todas <- .tablero_cache_familias[[sid]] %||% list()
  actual <- todas[[clave]]
  if (is.null(actual) || !identical(actual$firma, firma)) {
    actual <- list(firma = firma, env = new.env(parent = emptyenv()))
    todas[[clave]] <- actual
    assign(sid, todas, envir = .tablero_cache_familias)
  }
  actual$env
}

#' Descarta la memoria de familias de la sesión
#' @keywords internal
.tablero_ee_memoria_invalidar <- function(sid) {
  if (exists(sid, envir = .tablero_cache_familias, inherits = FALSE)) rm(list = sid, envir = .tablero_cache_familias)
  invisible(NULL)
}

# La memoria de la fuente: la de la sesión si la tiene; si no, la del pedido.
.tablero_ee_memoria <- function(fuente) {
  if (is.environment(fuente$memoria)) fuente$memoria else fuente$cache
}

#' Protección entre estados de la media de una pregunta numérica
#'
#' La media de cada categoría del filtro por sus casos válidos suma la del total
#' por los suyos: si en la familia queda una sola categoría oculta, se despeja.
#' Se oculta además la de menos casos, como en el promedio.
#' @keywords internal
.tablero_proteger_media <- function(fuente, consulta, var, res, corte, minimo, filtros) {
  fin <- .tablero_estado_final(fuente, consulta, var, corte, minimo, filtros, NULL)
  if (isTRUE(fin$cerrado)) return(.tablero_ee_cerrar(res, var))
  if (isTRUE(fin$oculto)) {
    res$estado_oculto <- TRUE
    return(res)
  }
  if (!length(fin$estado) || !length(res$celdas)) return(res)
  estado <- fin$estado[[1]]
  if (identical(estado, res$celdas[[1]]$estado)) return(res)
  c1 <- res$celdas[[1]]
  res$celdas <- .tablero_celdas("media", "Promedio", fin$crudo$valor, fin$crudo$n, fin$crudo$n, estado)
  res$avisos[[length(res$avisos) + 1L]] <- list(
    codigo = "media_protege_otro_estado",
    mensaje = sprintf("La media de '%s' no se publica en este estado: con la del total y las de las demás categorías del filtro se podría calcular una que no se publica.", var))
  res
}

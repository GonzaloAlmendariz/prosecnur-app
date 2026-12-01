# =============================================================================
# Migración a indicadores (ADR 0153 §5 y §9), etapa F1.4
# =============================================================================
#
# `indicadores_migrar(sid)` lee lo que el proyecto ya definía y escribe el
# modelo `indicadores` sin perder definición:
#
#   - Dimensiones (config de Analítica, por base o global, o, si no hay config,
#     la estructura guardada en `rp_dim`): cada bloque es un `puntaje` de sus
#     preguntas con el prefijo r100_ resuelto a la pregunta original (un
#     bloque armado con los nombres sin prefijo, como dejaba "Sugerir bloques",
#     también se resuelve); cada índice, un `compuesto` por caso de sus
#     bloques; cada subcriterio promediado, un `puntaje` intermedio; los cortes
#     del semáforo, la lectura; y una dimensión por índice con su nombre.
#   - Variables calculadas de Carga: un indicador de su tipo que reutiliza la
#     misma columna (la calculada queda marcada con `indicador = <id>`: un solo
#     dueño, sin duplicar la columna).
#   - Alias por base: columna anterior (sub_*, idx_*, subcriterio) -> id.
#   - `cifra_anterior`: el total que daba el cálculo anterior (sin peso).
#
# Las cifras no cambian al migrar salvo por el peso: cada pregunta conserva su
# orden y sus códigos (`sin_respuesta` declarado, indicadores_caso.R) y la
# cobertura reproduce el promedio anterior, que daba valor con una sola
# respuesta (1 / número de preguntas o componentes). El indicador lo anota en
# `migracion$cobertura` para que la ficha diga que el defecto nuevo es 0.5.
#
# Idempotente: un proyecto que ya tiene indicadores (revisión 1 o más) no se
# vuelve a migrar, y la escritura pasa por el escritor único con su revisión.
# Nada se descarta en silencio: lo que no se puede migrar vuelve en `avisos` y
# se dice en stderr.

INDICADORES_MIGRACION_ORIGEN <- "dimensiones"

# Regla de valor por caso -> tipo del indicador.
.INDICADORES_TIPO_DE_REGLA <- c(alguna = "porcentaje", condiciones = "porcentaje", recodificar = "clasificacion",
                                nivel = "clasificacion", formula = "formula", puntaje = "puntaje", suma = "suma",
                                indice = "compuesto", razon = "razon")

.indicadores_mig_unico <- function(x, usados, prefijo = "") {
  base <- gsub("[^A-Za-z0-9_-]", "_", paste0(prefijo, x))
  base <- substr(base, 1L, 56L)
  if (!nzchar(base)) base <- "indicador"
  id <- base
  k <- 2L
  while (id %in% usados) { id <- paste0(base, "_", k); k <- k + 1L }
  id
}

# Códigos de una lista según la config de Dimensiones (global o por lista), como `.dimensiones_construir`.
.indicadores_mig_codigos_lista <- function(cfg_codigos, ln) {
  x <- cfg_codigos %||% list()
  x <- if (is.list(x) && is.null(names(x))) as.character(unlist(x)) else lapply(x, function(v) as.character(unlist(v)))
  .ind_cfg_by_list(x, ln)
}

# Estructura de Dimensiones de una base, uniforme para la config y para `rp_dim`.
.indicadores_mig_estructura <- function(s, base, data, inst) {
  cfg <- ((s[["analitica_config_por_base"]] %||% list())[[base]] %||% list())$dimensiones
  base_global <- s[["rp_dim_base"]] %||% .estudio_active_base_name(s)
  if (!length(cfg$subindices) && identical(base, base_global)) cfg <- (s[["analitica_config"]] %||% list())$dimensiones
  if (length(cfg$subindices)) {
    out <- tryCatch(.dimensiones_construir(data, inst, cfg), api_error = function(e) e)
    if (inherits(out, "api_error")) {
      return(list(avisos = sprintf("Las dimensiones de la base \"%s\" no se pudieron calcular: %s", base, out$message)))
    }
    dd <- out$data_dim
    return(list(
      prefijo = as.character(cfg$prefijo %||% "r100_")[1],
      items = attr(dd, "recodificacion_items_meta") %||% list(),
      sin = function(ln) unique(c(.indicadores_mig_codigos_lista(cfg$codigos_missing, ln),
                                  .indicadores_mig_codigos_lista(cfg$codigos_no_aplica, ln))),
      subcriterios = lapply(cfg$subcriterios %||% list(), function(sc) list(
        nombre = as.character(sc$nombre %||% ""), etiqueta = as.character(sc$etiqueta %||% sc$nombre %||% ""),
        fuente = as.character(unlist(sc$fuente %||% list())))),
      bloques = lapply(cfg$subindices, function(b) list(
        nombre = as.character(b$nombre), etiqueta = as.character(b$etiqueta %||% b$nombre),
        vars = unique(as.character(unlist(b$vars %||% list()))))),
      indices = lapply(cfg$indices %||% list(), function(i) list(
        nombre = as.character(i$nombre), etiqueta = as.character(i$etiqueta %||% i$nombre),
        refs = unique(as.character(unlist(i$subindices %||% list()))))),
      cortes = as.numeric(unlist(cfg$semaforo$cortes %||% list(60, 80))),
      anterior = dd, avisos = character(0)))
  }
  rp <- s[["rp_dim"]]
  meta <- if (is.data.frame(rp)) attr(rp, "indices_meta") else NULL
  if (identical(base, base_global) && length(meta$subindices)) {
    return(list(
      prefijo = "r100_",
      items = attr(rp, "recodificacion_items_meta") %||% list(),
      sin = function(ln) character(0),
      subcriterios = list(),
      bloques = lapply(names(meta$subindices), function(n) list(
        nombre = n, etiqueta = as.character(meta$subindices[[n]]$etiqueta %||% n),
        vars = as.character(meta$subindices[[n]]$vars))),
      indices = lapply(names(meta$indices %||% list()), function(n) list(
        nombre = n, etiqueta = as.character(meta$indices[[n]]$etiqueta %||% n),
        refs = as.character(meta$indices[[n]]$refs))),
      cortes = as.numeric(unlist(((s[["rp_dim_config"]] %||% list())$semaforo %||% list())$cortes %||% list(60, 80))),
      anterior = rp, avisos = character(0)))
  }
  NULL
}

# ¿La base tiene Dimensiones que migrar? Sin leer la data: la config de la base,
# la global (que es de la base de `rp_dim`) o la estructura guardada en `rp_dim`.
.indicadores_mig_tiene_dimensiones <- function(s, base) {
  if (length(((s[["analitica_config_por_base"]] %||% list())[[base]] %||% list())$dimensiones$subindices)) return(TRUE)
  if (!identical(base, s[["rp_dim_base"]] %||% .estudio_active_base_name(s))) return(FALSE)
  length(((s[["analitica_config"]] %||% list())$dimensiones %||% list())$subindices) > 0L ||
    (is.data.frame(s[["rp_dim"]]) && length(attr(s[["rp_dim"]], "indices_meta")$subindices) > 0L)
}

.indicadores_mig_cifra_anterior <- function(anterior, columna, fecha) {
  x <- suppressWarnings(as.numeric(anterior[[columna]] %||% numeric(0)))
  n <- sum(!is.na(x))
  list(valor = if (n) mean(x, na.rm = TRUE) else NULL, n = n, columna = columna, ponderado = FALSE, fecha = fecha)
}

# Indicadores, calculadas, dimensiones y alias de las Dimensiones de una base.
.indicadores_mig_dimensiones <- function(est, ocupadas, fecha) {
  avisos <- est$avisos
  inds <- list(); cvs <- list(); alias <- list(); dims <- list()
  usados <- character(0)
  columna_de <- list()
  lectura <- if (length(est$cortes) == 2L && all(is.finite(est$cortes)) && est$cortes[[1]] < est$cortes[[2]]) {
    list(tipo = "semaforo", modo = "bandas", cortes = as.list(est$cortes), sentido = "mayor_mejor")
  } else {
    avisos <- c(avisos, "Los cortes del semáforo no son dos números de menor a mayor: los indicadores quedan sin lectura.")
    NULL
  }
  nueva_columna <- function(id) {
    col <- .indicadores_mig_unico(id, c(ocupadas, unlist(columna_de)), prefijo = "ind_")
    columna_de[[id]] <<- col
    col
  }
  pregunta <- function(variable) {
    it <- est$items[[variable]]
    ops <- as.character(it$mapeo$codigo)
    list(variable = variable, opciones = as.list(ops), invertir = FALSE,
         sin_respuesta = as.list(setdiff(est$sin(it$list_name %||% NA_character_), ops)))
  }
  agregar <- function(id, etiqueta, tipo, cv, anterior_col, extra = list()) {
    k <- length(cv$preguntas %||% cv$componentes)
    cob <- 1 / k
    cv$nombre <- nueva_columna(id); cv$etiqueta <- etiqueta; cv$cobertura <- cob; cv$indicador <- id
    cvs[[length(cvs) + 1L]] <<- cv
    ind <- c(list(id = id, nombre = etiqueta, tipo = tipo, columna = cv$nombre, cobertura = cob),
             extra, list(lectura = lectura,
                         migracion = list(origen = INDICADORES_MIGRACION_ORIGEN, columna_anterior = anterior_col,
                                          cobertura = "una_respuesta", cobertura_defecto = INDICADORES_COBERTURA_DEFECTO)))
    if (!is.null(anterior_col)) {
      ind$cifra_anterior <- .indicadores_mig_cifra_anterior(est$anterior, anterior_col, fecha)
      alias[[anterior_col]] <<- id
    }
    inds[[length(inds) + 1L]] <<- ind
    usados <<- c(usados, id)
    id
  }
  # Una variable de un bloque: una pregunta recodificada (con o sin prefijo) o un subcriterio.
  sc_id <- list()
  resolver <- function(v) {
    if (!is.null(sc_id[[v]])) return(list(tipo = "sub", id = sc_id[[v]]))
    raw <- if (startsWith(v, est$prefijo)) substring(v, nchar(est$prefijo) + 1L) else v
    if (raw %in% names(est$items)) return(list(tipo = "item", variable = raw))
    NULL
  }
  for (sc in est$subcriterios) {
    preg <- Filter(Negate(is.null), lapply(sc$fuente, function(v) { r <- resolver(v); if (identical(r$tipo, "item")) r }))
    if (!length(preg) || !nzchar(sc$nombre)) {
      avisos <- c(avisos, sprintf("El subcriterio \"%s\" no tiene preguntas recodificadas: no se migra.", sc$nombre))
      next
    }
    id <- .indicadores_mig_unico(sc$nombre, usados)
    sc_id[[sc$nombre]] <- agregar(id, sc$etiqueta, "puntaje",
      list(regla = "puntaje", preguntas = lapply(preg, function(r) pregunta(r$variable)), rango = list(0, 100)),
      if (sc$nombre %in% names(est$anterior)) sc$nombre else NULL)
  }
  bloque_id <- list()
  for (b in est$bloques) {
    res <- lapply(b$vars, resolver)
    sin_resolver <- b$vars[vapply(res, is.null, logical(1))]
    if (length(sin_resolver)) {
      avisos <- c(avisos, sprintf("El bloque \"%s\" usa %s, que no es una pregunta recodificada ni un subcriterio: no entra al indicador.",
                                  b$nombre, paste(sprintf("\"%s\"", sin_resolver), collapse = ", ")))
    }
    res <- Filter(Negate(is.null), res)
    if (!length(res)) next
    claves <- vapply(res, function(r) r$variable %||% r$id, character(1))
    res <- res[!duplicated(claves)]
    id <- .indicadores_mig_unico(b$nombre, usados)
    anterior <- paste0("sub_", b$nombre)
    if (all(vapply(res, function(r) identical(r$tipo, "item"), logical(1)))) {
      bloque_id[[b$nombre]] <- agregar(id, b$etiqueta, "puntaje",
        list(regla = "puntaje", preguntas = lapply(res, function(r) pregunta(r$variable)), rango = list(0, 100)),
        if (anterior %in% names(est$anterior)) anterior else NULL)
    } else {
      # Bloque con preguntas y subcriterios: cada pregunta como su propio puntaje, y el bloque como compuesto.
      comp <- lapply(res, function(r) {
        if (identical(r$tipo, "sub")) return(r$id)
        pid <- .indicadores_mig_unico(paste0(b$nombre, "_", r$variable), usados)
        agregar(pid, r$variable, "puntaje", list(regla = "puntaje", preguntas = list(pregunta(r$variable)), rango = list(0, 100)),
                if (paste0(est$prefijo, r$variable) %in% names(est$anterior) && is.null(alias[[paste0(est$prefijo, r$variable)]]))
                  paste0(est$prefijo, r$variable) else NULL)
      })
      bloque_id[[b$nombre]] <- agregar(id, b$etiqueta, "compuesto",
        list(regla = "indice", componentes = lapply(comp, function(c) list(variable = columna_de[[c]], peso = 1))),
        if (anterior %in% names(est$anterior)) anterior else NULL,
        extra = list(componentes = lapply(comp, function(c) list(indicador = c, peso = 1))))
    }
  }
  for (ix in est$indices) {
    comp <- unlist(lapply(ix$refs, function(r) bloque_id[[r]]))
    faltan <- setdiff(ix$refs, names(bloque_id))
    if (length(faltan)) {
      avisos <- c(avisos, sprintf("El índice \"%s\" cita %s, que no es un bloque migrado: no entra al índice.",
                                  ix$nombre, paste(sprintf("\"%s\"", faltan), collapse = ", ")))
    }
    if (!length(comp)) next
    id <- .indicadores_mig_unico(ix$nombre, usados)
    anterior <- paste0("idx_", ix$nombre)
    agregar(id, ix$etiqueta, "compuesto",
      list(regla = "indice", componentes = lapply(comp, function(c) list(variable = columna_de[[c]], peso = 1))),
      if (anterior %in% names(est$anterior)) anterior else NULL,
      extra = list(componentes = lapply(comp, function(c) list(indicador = c, peso = 1))))
    dim_id <- .indicadores_mig_unico(ix$nombre, vapply(dims, `[[`, character(1), "id"), prefijo = "dim_")
    dims[[length(dims) + 1L]] <- list(id = dim_id, nombre = ix$etiqueta, sintesis = id)
    for (k in seq_along(inds)) {
      if (inds[[k]]$id %in% c(id, comp) && is.null(inds[[k]]$dimension)) inds[[k]]$dimension <- dim_id
    }
  }
  list(indicadores = inds, calculadas = cvs, dimensiones = dims, alias = alias, avisos = avisos)
}

# Indicador que reutiliza la columna de una variable calculada de Carga.
.indicadores_mig_de_calculada <- function(cv, id) {
  regla <- .origen_externo_chr(cv[["regla"]])
  tipo <- unname(.INDICADORES_TIPO_DE_REGLA[regla])
  if (is.na(tipo)) return(NULL)
  ind <- list(id = id, nombre = .origen_externo_chr(cv[["etiqueta"]] %||% cv[["nombre"]]), tipo = tipo,
              columna = .origen_externo_chr(cv[["nombre"]]),
              migracion = list(origen = "variable_calculada", regla = regla))
  if (tipo == "porcentaje") ind$codigos <- list("1")
  if (tipo == "clasificacion") ind$niveles <- lapply(base_variables_escala(cv), function(o) list(codigo = o$codigo, etiqueta = o$etiqueta))
  if (tipo == "razon") { ind$razon <- "por_caso"; ind$numerador <- cv$numerador; ind$denominador <- cv$denominador }
  if (regla %in% c("puntaje", "suma", "indice")) ind$cobertura <- cv$cobertura %||% INDICADORES_COBERTURA_DEFECTO
  ind
}

#' Migra Dimensiones y variables calculadas al modelo de indicadores
#'
#' @return `list(migrado, motivo, avisos, bases, documento)`. `migrado` es
#'   FALSE si el proyecto ya tenía indicadores o no había nada que migrar.
#' @keywords internal
indicadores_migrar <- function(sid) {
  s <- session_get(sid)
  actual <- .indicadores_leer(s)
  if (actual$revision >= 1L) return(list(migrado = FALSE, motivo = "ya_migrado", avisos = character(0)))
  bases <- names((s[["estudio"]] %||% list())$bases %||% list())
  if (!length(bases)) return(list(migrado = FALSE, motivo = "sin_bases", avisos = character(0)))
  fecha <- format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  fuentes <- NULL
  doc <- .indicadores_vacio()
  nuevas_calcs <- list()
  avisos <- character(0)
  resumen <- list()
  for (b in bases) {
    meta <- s[["estudio"]]$bases[[b]]
    calcs <- meta$variables_calculadas %||% list()
    est <- NULL
    con_dims <- .indicadores_mig_tiene_dimensiones(s, b)
    if (is.null(fuentes) && (con_dims || length(calcs))) fuentes <- .load_rp_sources(sid)
    if (con_dims) {
      if (!is.null(fuentes$data_sources[[b]])) {
        est <- .indicadores_mig_estructura(s, b, fuentes$data_sources[[b]], fuentes$inst_sources[[b]])
      }
    }
    ocupadas <- unique(c(names((fuentes$data_sources %||% list())[[b]]),
                         vapply(calcs, function(cv) .origen_externo_chr(cv[["nombre"]]), character(1))))
    dim <- if (!is.null(est$bloques)) .indicadores_mig_dimensiones(est, ocupadas, fecha) else
      list(indicadores = list(), calculadas = list(), dimensiones = list(), alias = list(), avisos = est$avisos %||% character(0))
    usados <- vapply(dim$indicadores, `[[`, character(1), "id")
    inds <- dim$indicadores
    for (k in seq_along(calcs)) {
      cv <- calcs[[k]]
      if (!is.null(cv[["indicador"]]) || nzchar(.origen_externo_chr(cv[["segmento"]]))) next
      id <- .indicadores_mig_unico(.origen_externo_chr(cv[["nombre"]]), usados)
      ind <- .indicadores_mig_de_calculada(cv, id)
      if (is.null(ind)) {
        dim$avisos <- c(dim$avisos, sprintf("La variable calculada \"%s\" tiene una regla que no se migra.", cv$nombre))
        next
      }
      calcs[[k]]$indicador <- id
      inds[[length(inds) + 1L]] <- ind
      usados <- c(usados, id)
    }
    avisos <- c(avisos, dim$avisos)
    if (!length(inds)) next
    doc$bases[[b]] <- list(dimensiones = dim$dimensiones, indicadores = inds, alias = dim$alias)
    nuevas_calcs[[b]] <- c(calcs, dim$calculadas)
    resumen[[b]] <- list(indicadores = length(inds), dimensiones = length(dim$dimensiones))
  }
  for (a in avisos) message("[indicadores_migracion] ", a)
  if (!length(doc$bases)) return(list(migrado = FALSE, motivo = "sin_definiciones", avisos = avisos))
  # Validar todo antes de escribir nada.
  doc <- .indicadores_normalizar(doc)
  for (b in names(nuevas_calcs)) {
    nuevas_calcs[[b]] <- indicadores_caso_validar_conjunto(nuevas_calcs[[b]], names(fuentes$data_sources[[b]] %||% list()))
  }
  for (b in names(nuevas_calcs)) {
    s <- session_get(sid)
    s[["estudio"]]$bases[[b]]$variables_calculadas <- nuevas_calcs[[b]]
    .session_env[[sid]] <- s
    .base_variables_tras_mutar(sid, b)
  }
  guardado <- .indicadores_guardar(sid, doc, actual$revision)
  list(migrado = TRUE, motivo = "", avisos = avisos, bases = resumen, documento = guardado)
}

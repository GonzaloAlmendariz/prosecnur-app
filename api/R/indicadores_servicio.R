# =============================================================================
# Servicio de indicadores por base (ADR 0153), etapa F1.5
# =============================================================================
#
# Lo que el router (router_indicadores.R) llama:
#   - `indicadores_consultar`: el contenido de una base. Si el proyecto todavía
#     no tiene indicadores (revisión 0), migra una vez (indicadores_migracion.R)
#     y lo dice. Cada indicador viaja con `caso`: la calculada que materializa
#     su valor por caso, si es suya.
#   - `indicadores_guardar_base`: reemplaza el contenido de una base con la
#     revisión esperada. Un indicador que trae `caso` crea o actualiza su
#     calculada (un solo dueño: la calculada queda marcada `indicador = <id>`);
#     uno que se quita del documento se lleva la suya, salvo que otra calculada
#     use su columna (409). Documento y calculadas se escriben juntos
#     (indicadores_escritura.R). Es el único camino para crear calculadas: Carga
#     quedó en solo lectura.
#   - `indicadores_resumen_servicio`: la cifra de un indicador guardado con el
#     peso y la regla de significancia del estudio (indicadores_resumen.R); la
#     de un borrador, sin escribir, va por indicadores_vista_previa.R.
#   - `indicadores_usos`: quién usa un indicador.
#
# La base siempre es explícita (`.base_variables_base`: 400 sin base, 404 si no
# existe); nada cae en la primera base ni en la activa.

# Reglas con las que un indicador puede declarar su valor por caso.
INDICADORES_CASO_REGLAS_ADMITIDAS <- c(INDICADORES_CASO_REGLAS, "formula")

.indicadores_contenido_vacio <- function() {
  list(dimensiones = list(), indicadores = list(), alias = stats::setNames(list(), character(0)), analisis = list())
}

.indicadores_calculada_de <- function(calcs, id) {
  i <- which(vapply(calcs, function(cv) identical(.origen_externo_chr(cv[["indicador"]]), id), logical(1)))
  if (length(i)) i[[1]] else NA_integer_
}

#' Contenido de una base, con la migración única si hace falta
#' @keywords internal
indicadores_consultar <- function(sid, base) {
  s <- session_get(sid)
  base <- .base_variables_base(s, base)
  migracion <- NULL
  if (.indicadores_leer(s)$revision == 0L) {
    r <- tryCatch(indicadores_migrar(sid), api_error = function(e) e)
    migracion <- if (inherits(r, "api_error")) {
      list(migrado = FALSE, error = list(code = r$code, message = r$message))
    } else if (isTRUE(r$migrado)) {
      list(migrado = TRUE, avisos = as.list(r$avisos))
    } else if (length(r$avisos)) {
      list(migrado = FALSE, avisos = as.list(r$avisos))
    }
    s <- session_get(sid)
  }
  doc <- .indicadores_leer(s)
  contenido <- doc$bases[[base]] %||% .indicadores_contenido_vacio()
  calcs <- s$estudio$bases[[base]]$variables_calculadas %||% list()
  contenido$indicadores <- lapply(contenido$indicadores, function(ind) {
    k <- .indicadores_calculada_de(calcs, ind$id)
    if (!is.na(k)) ind$caso <- calcs[[k]]
    ind
  })
  list(base = base, schema = doc$schema, revision = doc$revision, documento = contenido, migracion = migracion)
}

# Calculada propia de un indicador a partir de su `caso`.
.indicadores_caso_de <- function(ind, calcs, ocupadas, columnas) {
  caso <- ind$caso
  id <- .origen_externo_chr(ind$id)
  if (!.indicadores_es_objeto(caso) || !.origen_externo_chr(caso$regla) %in% INDICADORES_CASO_REGLAS_ADMITIDAS) {
    .indicadores_invalido(sprintf("El valor por caso del indicador '%s' debe declarar una regla: %s.", id,
                                  paste(INDICADORES_CASO_REGLAS_ADMITIDAS, collapse = ", ")),
                          indicador = id, campo = "caso")
  }
  k <- .indicadores_calculada_de(calcs, id)
  nombres_calcs <- vapply(calcs, function(cv) .origen_externo_chr(cv$nombre), character(1))
  nombre <- .origen_externo_chr(ind$columna %||% (if (!is.na(k)) calcs[[k]]$nombre) %||%
                                  .indicadores_mig_unico(id, c(ocupadas, nombres_calcs), prefijo = "ind_"))
  ajena <- which(vapply(calcs, function(cv) identical(.origen_externo_chr(cv$nombre), nombre), logical(1)))
  if (length(ajena) && !identical(.origen_externo_chr(calcs[[ajena[[1]]]]$indicador), id)) {
    .indicadores_invalido(sprintf("La columna \"%s\" ya es de otra variable calculada.", nombre),
                          indicador = id, columna = nombre)
  }
  if (!length(ajena) && nombre %in% ocupadas) {
    .indicadores_invalido(sprintf("La columna \"%s\" ya existe en la base: elige otro nombre.", nombre),
                          indicador = id, columna = nombre)
  }
  cv <- caso
  cv$nombre <- nombre
  cv$etiqueta <- .origen_externo_chr(ind$nombre %||% id)
  cv <- if (identical(cv$regla, "formula")) {
    # La fórmula se valida con su propia regla (base_variables_calculadas.R).
    base_variables_validar_calculada(cv, columnas = unique(c(columnas, nombres_calcs)), ocupados = character(0))
  } else {
    # Normalizada ya aquí para saber de qué columnas parte; la validación del conjunto
    # vuelve a pasar con las listas de respuesta de la base.
    indicadores_caso_validar(cv)
  }
  cv$indicador <- id
  if (!is.null(ind$cobertura) && cv$regla %in% c("puntaje", "suma", "indice")) cv$cobertura <- ind$cobertura
  list(cv = cv, k = k)
}

#' Reemplaza el contenido de una base del documento, con sus calculadas propias
#'
#' Prepara sin escribir (indicadores_preparar.R, la misma preparación que la
#' vista previa) y escribe documento y calculadas juntos.
#' @keywords internal
indicadores_guardar_base <- function(sid, base, contenido, expected_revision) {
  s <- session_get(sid)
  base <- .base_variables_base(s, base)
  prep <- .indicadores_preparar_base(s, base, contenido)
  .indicadores_escribir(sid, prep$documento, stats::setNames(list(prep$calculadas), base), expected_revision)
  indicadores_consultar(sid, base)
}

# Casos de un grupo pedido como {variable, codigos}.
.indicadores_grupo_de <- function(data, grupo) {
  if (is.null(grupo)) return(NULL)
  variable <- .origen_externo_chr(grupo$variable)
  codigos <- .base_variables_lista(grupo$codigos)
  if (!nzchar(variable) || !length(codigos)) {
    .indicadores_resumen_falla("El grupo de casos se pide como {variable, codigos}.", campo = "grupo")
  }
  if (!variable %in% names(data)) {
    .indicadores_resumen_falla(sprintf("La base no trae la variable del grupo \"%s\".", variable), campo = "grupo")
  }
  cod <- .codif_agrupar_codigo_chr(data[[variable]])
  !is.na(cod) & cod %in% .codif_agrupar_codigo_chr(codigos)
}

#' Cifra de un indicador guardado con el peso y la regla de significancia del estudio
#' @param ref id del indicador o "ind:<id>". Un borrador va por
#'   `indicadores_resumen_borrador` (indicadores_vista_previa.R).
#' @param distribucion TRUE suma la distribución del valor por caso.
#' @keywords internal
indicadores_resumen_servicio <- function(sid, base, ref, grupo = NULL, cruce = NULL, distribucion = FALSE) {
  s <- session_get(sid)
  base <- .base_variables_base(s, base)
  id <- sub("^ind:", "", .origen_externo_chr(ref))
  inds <- (.indicadores_leer(s)$bases[[base]] %||% list())$indicadores %||% list()
  ind <- Find(function(i) identical(i$id, id), inds)
  if (is.null(ind)) {
    stop_api(404, "E_INDICADORES_NO_ENCONTRADO", sprintf("La base \"%s\" no tiene el indicador \"%s\".", base, id),
             details = list(base = base, indicador = id))
  }
  calcs <- s$estudio$bases[[base]]$variables_calculadas %||% list()
  k <- .indicadores_calculada_de(calcs, id)
  out <- .indicadores_cifra_en_base(sid, s, base, ind, inds, if (!is.na(k)) calcs[[k]] else NULL,
                                    grupo = grupo, cruce = cruce, distribucion = distribucion)
  c(list(base = base), out)
}

# Citas "ind:<id>" dentro de un objeto cualquiera (láminas, tablero).
.indicadores_contar_citas <- function(x, id) {
  if (is.character(x)) return(sum(x == paste0("ind:", id), na.rm = TRUE))
  if (is.list(x)) return(sum(vapply(x, .indicadores_contar_citas, numeric(1), id = id)))
  0
}

#' Quién usa un indicador
#'
#' Otros indicadores que lo citan, dimensiones que lo usan de síntesis y
#' calculadas que parten de su columna. Las láminas citan indicadores desde F3
#' (cifra destacada); los análisis y los bloques del tablero todavía no (F4): se
#' cuentan las citas `ind:<id>` que ya existan y `admite` dice si la superficie
#' ya las ofrece.
#' @keywords internal
indicadores_usos <- function(sid, base, id) {
  s <- session_get(sid)
  base <- .base_variables_base(s, base)
  id <- sub("^ind:", "", .origen_externo_chr(id))
  contenido <- .indicadores_leer(s)$bases[[base]] %||% .indicadores_contenido_vacio()
  ind <- Find(function(i) identical(i$id, id), contenido$indicadores)
  if (is.null(ind)) {
    stop_api(404, "E_INDICADORES_NO_ENCONTRADO", sprintf("La base \"%s\" no tiene el indicador \"%s\".", base, id),
             details = list(base = base, indicador = id))
  }
  citan <- Filter(function(i) id %in% .indicadores_referencias(i), contenido$indicadores)
  sintesis <- Filter(function(d) identical(d$sintesis, id), contenido$dimensiones)
  columna <- .origen_externo_chr(ind$columna %||% id)
  calcs <- Filter(function(cv) !identical(.origen_externo_chr(cv[["indicador"]]), id) &&
                    columna %in% .base_variables_lista(cv[["variables"]]),
                  s$estudio$bases[[base]]$variables_calculadas %||% list())
  list(
    base = base, indicador = id,
    indicadores = as.list(vapply(citan, `[[`, character(1), "id")),
    dimensiones = as.list(vapply(sintesis, `[[`, character(1), "id")),
    calculadas = as.list(vapply(calcs, function(cv) .origen_externo_chr(cv$nombre), character(1))),
    graficos = list(admite = TRUE, citas = .indicadores_contar_citas(
      list(s[["graficos_config", exact = TRUE]], s[["graficos_config_por_base", exact = TRUE]]), id)),
    tablero = list(admite = FALSE, citas = .indicadores_contar_citas(s[["dashboard_tablero", exact = TRUE]], id)),
    analisis = list(admite = FALSE, citas = 0)
  )
}

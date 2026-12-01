# =============================================================================
# Preparar el contenido de una base de indicadores sin escribirlo (ADR 0153), F2.2
# =============================================================================
#
# `.indicadores_preparar_base` hace todo lo que el guardado valida y deriva, y
# no escribe nada: lo usan el PUT (`indicadores_guardar_base`, que después
# escribe con `.indicadores_escribir`) y la vista previa de un borrador
# (`indicadores_resumen_borrador`, indicadores_vista_previa.R), que calcula la
# cifra y descarta lo preparado. Así la vista previa valida con exactamente los
# mismos validadores que el guardado.
#
# Lo que prepara:
#   - la calculada propia de cada indicador que trae `caso` (un solo dueño, la
#     columna `ind_<id>` si no declara otra);
#   - la salida de las calculadas de los indicadores que el documento ya no
#     trae (409 E_INDICADORES_EN_USO si otra calculada usa su columna);
#   - el documento normalizado (422 con la causa de cada campo);
#   - `cifra_anterior` (indicadores_migracion.R): se descarta cuando cambia la
#     definición del indicador respecto de lo guardado (Gonzalo, 2026-12-01:
#     "Quitarla al editar"). Nombre y presentación no cuentan.

# Campos que no cambian la cifra: cambiarlos conserva `cifra_anterior`. La
# lectura incluye el sentido, la meta y la línea de base. `columna` y `caso` se
# comparan aparte: con valor por caso propio, la columna es solo su nombre y lo
# que se compara es la calculada normalizada; sin él, la columna es la pregunta
# de la que sale la cifra y cuenta como definición.
INDICADORES_CAMPOS_PRESENTACION <- c("nombre", "nombre_corto", "unidad", "decimales", "lectura", "dimension",
                                     "descripcion", "cifra_anterior", "columna", "caso")

# Campos de la calculada que nombran y no calculan.
.INDICADORES_CASO_CAMPOS_NOMBRE <- c("nombre", "etiqueta", "indicador")

.indicadores_ordenar_campos <- function(x) if (is.list(x) && length(x)) x[order(names(x))] else x

#' Definición de un indicador: lo que cambia su cifra
#'
#' El indicador del documento sin sus campos de presentación, más el valor por
#' caso normalizado (la calculada sin nombre, etiqueta ni dueño).
#' @keywords internal
.indicadores_firma_definicion <- function(ind, cv) {
  def <- .indicadores_ordenar_campos(ind[setdiff(names(ind), INDICADORES_CAMPOS_PRESENTACION)])
  if (!is.list(cv)) return(list(definicion = def, columna = .origen_externo_chr(ind$columna %||% ind$id)))
  list(definicion = def, caso = .indicadores_ordenar_campos(cv[setdiff(names(cv), .INDICADORES_CASO_CAMPOS_NOMBRE)]))
}

# Quita `cifra_anterior` de cada indicador cuya definición cambió respecto de lo
# guardado. Las calculadas de ambos lados ya están normalizadas por la misma
# validación del conjunto, así que una diferencia de forma no cuenta como cambio.
.indicadores_cifra_anterior_vigente <- function(nuevos, calcs_nuevas, previos, calcs_previas) {
  lapply(nuevos, function(ind) {
    if (is.null(ind$cifra_anterior)) return(ind)
    previo <- Find(function(p) identical(p$id, ind$id), previos)
    if (is.null(previo)) return(ind)
    cv_de <- function(calcs, id) {
      k <- .indicadores_calculada_de(calcs, id)
      if (is.na(k)) NULL else calcs[[k]]
    }
    antes <- .indicadores_firma_definicion(previo, cv_de(calcs_previas, ind$id))
    ahora <- .indicadores_firma_definicion(ind, cv_de(calcs_nuevas, ind$id))
    if (!identical(antes, ahora)) ind$cifra_anterior <- NULL
    ind
  })
}

# Calculadas guardadas, normalizadas como las nuevas para poder compararlas. Si
# ya no validan (cambió la base), no hay con qué comparar: NULL, y la definición
# cuenta como cambiada.
.indicadores_calcs_comparables <- function(calcs, columnas, listas) {
  tryCatch(
    indicadores_caso_validar_conjunto(calcs, columnas, con_lista = listas$con_lista, multiples = listas$multiples),
    api_error = function(e) NULL)
}

# La condición de base de un porcentaje parte de columnas de la base o de
# calculadas (las citas a indicadores las valida el normalizador).
.indicadores_validar_base_condicion <- function(inds, base, columnas) {
  for (ind in inds) {
    faltan <- setdiff(.indicadores_base_condicion_variables(ind$base_condicion), columnas)
    if (length(faltan)) {
      .indicadores_invalido(sprintf("El indicador '%s' limita su base con \"%s\", que no está en la base '%s'.",
                                    ind$id, faltan[[1]], base),
                            base = base, indicador = ind$id, campo = "base_condicion", variable = faltan[[1]])
    }
  }
}

#' Prepara el contenido de una base sin escribir nada
#'
#' @param s sesión ya leída.
#' @param base nombre de la base, ya resuelto (`.base_variables_base`).
#' @param contenido lo que llega en `documento`: dimensiones, indicadores y alias.
#' @return list(documento = documento entero normalizado con la base
#'   reemplazada, calculadas = calculadas completas de la base ya validadas,
#'   columnas = columnas de la data sin calculadas, con_lista = variables con
#'   lista de respuestas).
#' @keywords internal
.indicadores_preparar_base <- function(s, base, contenido) {
  if (!.indicadores_es_objeto(contenido)) {
    .indicadores_invalido("'documento' debe ser el contenido de la base: dimensiones, indicadores y alias.", campo = "documento")
  }
  meta <- s$estudio$bases[[base]]
  par <- .base_variables_par_original(s, base)
  propias <- vapply(meta$variables_propias %||% list(), function(p) .origen_externo_chr(p[["name"]]), character(1))
  ocupadas <- unique(c(.base_variables_nombres_instrumento(par$inst), names(par$data), propias))
  columnas <- unique(c(names(par$data), propias))
  calcs_previas <- meta$variables_calculadas %||% list()
  calcs <- calcs_previas
  inds <- contenido$indicadores %||% list()
  if (!is.list(inds) || !is.null(names(inds))) .indicadores_invalido("'indicadores' debe ser una lista.", campo = "indicadores")
  for (j in seq_along(inds)) {
    ind <- inds[[j]]
    if (!.indicadores_es_objeto(ind)) next   # el normalizador dice la causa
    if (!is.null(ind$caso)) {
      r <- .indicadores_caso_de(ind, calcs, ocupadas, columnas)
      if (is.na(r$k)) calcs[[length(calcs) + 1L]] <- r$cv else calcs[[r$k]] <- r$cv
      ind$columna <- r$cv$nombre
    } else {
      k <- .indicadores_calculada_de(calcs, .origen_externo_chr(ind$id))
      if (!is.na(k) && is.null(ind$columna)) ind$columna <- calcs[[k]]$nombre
    }
    ind$caso <- NULL
    inds[[j]] <- ind
  }
  ids <- vapply(Filter(.indicadores_es_objeto, inds), function(i) .origen_externo_chr(i$id), character(1))
  sueltas <- vapply(calcs, function(cv) {
    dueno <- .origen_externo_chr(cv[["indicador"]])
    nzchar(dueno) && !dueno %in% ids
  }, logical(1))
  if (any(sueltas)) {
    quitadas <- vapply(calcs[sueltas], function(cv) .origen_externo_chr(cv$nombre), character(1))
    usan <- Filter(function(cv) any(quitadas %in% .base_variables_lista(cv[["variables"]])), calcs[!sueltas])
    if (length(usan)) {
      stop_api(409, "E_INDICADORES_EN_USO", sprintf(
        "\"%s\" se usa para calcular \"%s\": quita primero esa variable o ese indicador.",
        quitadas[[1]], .origen_externo_chr(usan[[1]]$nombre)),
        details = list(quitadas = as.list(quitadas), usan = as.list(vapply(usan, function(cv) cv$nombre, character(1)))))
    }
    calcs <- calcs[!sueltas]
  }
  contenido$indicadores <- inds
  doc <- .indicadores_leer(s)
  previos <- (doc$bases[[base]] %||% list())$indicadores %||% list()
  doc$bases[[base]] <- contenido
  doc <- .indicadores_normalizar(doc)
  listas <- .base_variables_con_lista(par$inst, meta$variables_propias, calcs)
  calcs <- indicadores_caso_validar_conjunto(calcs, columnas, con_lista = listas$con_lista, multiples = listas$multiples)
  .indicadores_validar_base_condicion(doc$bases[[base]]$indicadores, base,
                                      c(columnas, vapply(calcs, function(cv) .origen_externo_chr(cv$nombre), character(1))))
  listas_previas <- .base_variables_con_lista(par$inst, meta$variables_propias, calcs_previas)
  doc$bases[[base]]$indicadores <- .indicadores_cifra_anterior_vigente(
    doc$bases[[base]]$indicadores, calcs, previos,
    .indicadores_calcs_comparables(calcs_previas, columnas, listas_previas))
  list(documento = doc, calculadas = calcs, columnas = columnas, con_lista = listas$con_lista)
}

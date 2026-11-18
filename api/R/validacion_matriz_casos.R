# =============================================================================
# Validación: los hallazgos por caso (Hallazgos, vista "Por caso")
# =============================================================================
# La cola de Hallazgos se lee por regla: cada regla con sus casos. Esta vista la
# da vuelta: cada caso con las reglas que lo marcan, agrupadas por familia
# (Obligatorias, Saltos, Restricciones...). Sirve para ver qué encuestas
# concentran los problemas.
#
# Se lee de la última auditoría y de nada más: la máscara de cada regla en su
# tabla (`evaluacion$resumen$flag`) y los ids de caso de
# `.limpieza_rule_case_map()`, la misma función que usan la cola, las
# decisiones y GET /caso, para que un caso de la matriz abra el mismo caso en
# su panel. La familia es la del catálogo de reglas (la columna de familias de
# Reglas, `validacion_narrativa_reglas()`); una regla que el catálogo no
# conoce va a "Otro tipo de regla", nunca se descarta.
#
# El caso se nombra por el número de encuesta declarado en la ficha del caso
# (`identity.survey_number_variable`, validacion_contexto_casos.R). Sin esa
# declaración `numero` va null y la pantalla usa su propio rótulo del id.

.VMC_FAMILIA_OTRA <- "otro"

# Familia de cada regla del resumen: la del catálogo de reglas o "otro".
.vmc_familias_de_reglas <- function(res, narrativa) {
  n <- nrow(res)
  familia <- character(n); nombre <- character(n); origen <- character(n); regla <- character(n)
  for (k in seq_len(n)) {
    rid <- as.character(res$id_regla[k])
    tabla <- if ("tabla" %in% names(res)) as.character(res$tabla[k]) else "principal"
    e <- .vnr_entrada(narrativa, rid, tabla)
    fam <- as.character(e$familia %||% NA_character_)[1]
    if (is.na(fam) || !nzchar(fam)) {
      familia[k] <- .VMC_FAMILIA_OTRA
      nombre[k] <- "Otro tipo de regla"
      origen[k] <- NA_character_
    } else {
      familia[k] <- fam
      nombre[k] <- as.character(e$familia_nombre %||% "Otro tipo de regla")[1]
      origen[k] <- as.character(e$origen %||% NA_character_)[1]
    }
    nom <- as.character(e$nombre %||% NA_character_)[1]
    if (is.na(nom) || !nzchar(nom)) {
      nom <- if ("nombre_regla" %in% names(res)) as.character(res$nombre_regla[k]) else NA_character_
    }
    regla[k] <- .validacion_nombre_regla(nom, rid)
  }
  data.frame(familia = familia, familia_nombre = nombre, origen = origen, nombre = regla,
             stringsAsFactors = FALSE)
}

# Orden de las familias: el de la columna de familias de Reglas (por origen y,
# dentro, por la lista de familias); las que la lista no conoce, al final.
.vmc_orden_familias <- function(claves, origenes) {
  rango <- vapply(seq_along(claves), function(i) {
    o <- origenes[i]
    po <- match(o, .VRC_ORDEN_ORIGEN)
    if (is.na(po)) return(1e6)
    pf <- match(claves[i], names(.VRF_FAMILIAS[[o]] %||% character(0)))
    po * 1000 + (if (is.na(pf)) 999 else pf)
  }, numeric(1))
  order(rango, claves)
}

#' Hallazgos por caso a partir del scope de una base (núcleo, sin sesión)
#'
#' @param scope scope de la base, con `evaluacion`.
#' @param narrativa salida de `validacion_narrativa_reglas()` (o NULL).
#' @param numero_variable variable del número de encuesta (o NA).
#' @return lista con `familias`, `reglas` y `casos`.
#' @keywords internal
.validacion_matriz_casos_de_scope <- function(scope, narrativa = NULL, numero_variable = NA_character_) {
  ev <- scope$evaluacion
  res <- ev$resumen
  vacio <- list(familias = list(), reglas = list(), casos = list(),
                n_casos_evaluados = 0L, n_casos_con_hallazgos = 0L)
  principal <- ev$datos_tablas[["principal"]] %||% ev$datos
  identidad <- .limpieza_identidad_caso(scope)$variables
  ids_principal <- if (is.data.frame(principal) && nrow(principal)) {
    .limpieza_make_case_ids(principal, "principal", identidad)
  } else character(0)
  vacio$n_casos_evaluados <- length(ids_principal)
  if (!is.data.frame(res) || !nrow(res)) return(vacio)

  fams <- .vmc_familias_de_reglas(res, narrativa)
  cache <- new.env(parent = emptyenv())
  # Pares (caso, regla) en formato largo.
  caso <- character(0); fila <- integer(0)
  reglas_pub <- list()
  for (k in seq_len(nrow(res))) {
    rid <- as.character(res$id_regla[k])
    mapa <- .limpieza_rule_case_map(ev, rid, identidad, cache)
    ids <- unique(mapa$case_ids[!is.na(mapa$case_ids)])
    if (!length(ids)) next
    caso <- c(caso, ids)
    fila <- c(fila, rep.int(k, length(ids)))
    reglas_pub[[length(reglas_pub) + 1L]] <- list(
      id_regla = rid, nombre = fams$nombre[k], familia = fams$familia[k],
      tabla = as.character(mapa$table), n_casos = length(ids)
    )
  }
  if (!length(caso)) return(vacio)

  familia_par <- fams$familia[fila]
  regla_par <- as.character(res$id_regla[fila])
  # Una regla con el mismo id en dos tablas cuenta una vez por caso.
  unico <- !duplicated(paste(caso, regla_par, sep = "\r"))
  caso <- caso[unico]; familia_par <- familia_par[unico]; regla_par <- regla_par[unico]

  # Familias presentes, en el orden de Reglas.
  presentes <- unique(familia_par)
  origen_de <- vapply(presentes, function(f) fams$origen[match(f, fams$familia)], character(1))
  presentes <- presentes[.vmc_orden_familias(presentes, origen_de)]
  familias_pub <- lapply(presentes, function(f) {
    m <- familia_par == f
    list(familia = f, nombre = fams$familia_nombre[match(f, fams$familia)],
         origen = origen_de[[f]] %||% NA_character_,
         n_casos = length(unique(caso[m])), n_reglas = length(unique(regla_par[m])))
  })

  # Un caso por fila: total de reglas y, por familia, sus ids de regla.
  numeros <- if (!is.na(numero_variable) && is.data.frame(principal) && numero_variable %in% names(principal)) {
    v <- .vcc_texto(principal[[numero_variable]])
    stats::setNames(v, ids_principal)
  } else NULL
  por_caso <- split(seq_along(caso), caso)
  total <- vapply(por_caso, length, integer(1))
  # Orden: más marcas primero; a igual total, el orden de la base.
  posicion <- match(names(por_caso), ids_principal)
  posicion[is.na(posicion)] <- .Machine$integer.max
  orden <- order(-total, posicion, names(por_caso))
  casos_pub <- lapply(names(por_caso)[orden], function(id) {
    idx <- por_caso[[id]]
    celdas <- lapply(split(regla_par[idx], factor(familia_par[idx], levels = presentes)), as.list)
    celdas <- celdas[vapply(celdas, length, integer(1)) > 0L]
    num <- if (!is.null(numeros)) unname(numeros[id]) else NA_character_
    list(id_caso = id, numero = if (length(num) && !is.na(num)) num else NA_character_,
         total = length(idx), celdas = celdas)
  })

  list(familias = familias_pub, reglas = reglas_pub, casos = casos_pub,
       n_casos_evaluados = length(ids_principal), n_casos_con_hallazgos = length(casos_pub))
}

#' Hallazgos por caso de la última auditoría
#'
#' @param sid sesión.
#' @param base_nombre base pedida (NULL: la activa).
#' @return lista con `numero_encuesta`, `familias`, `reglas` y `casos`.
#' @keywords internal
validacion_matriz_casos <- function(sid, base_nombre = NULL) {
  scope <- validacion_scope_get(sid, base_nombre)
  ev <- scope$evaluacion
  if (is.null(ev)) {
    stop_api(409, "E_NO_AUDITORIA",
             "Esta base no tiene auditoría: los hallazgos por caso se leen de la última auditoría.")
  }
  base_eff <- tryCatch(.resolve_base_files(sid, base_nombre)$base_nombre,
                       error = function(e) NULL) %||% base_nombre %||% NA_character_
  narrativa <- tryCatch(validacion_narrativa_reglas(sid, base_nombre), error = function(e) {
    message(sprintf("[prosecnur-app] catálogo de reglas no leído para la matriz de casos: %s", conditionMessage(e)))
    NULL
  })
  principal <- ev$datos_tablas[["principal"]] %||% ev$datos
  inst <- .validacion_caso_instrumento(sid, base_nombre)
  columnas <- if (is.data.frame(principal)) validacion_columnas_contexto(scope, inst, principal) else list()
  numero <- columnas$numero_encuesta
  numero_var <- if (is.list(numero)) as.character(numero$variable)[1] else NA_character_
  m <- .validacion_matriz_casos_de_scope(scope, narrativa, numero_var)
  c(list(
    ok = TRUE,
    base_nombre = base_eff,
    auditada_en = as.character(ev$auditada_en %||% NA_character_)[1],
    catalogo_leido = !is.null(narrativa),
    numero_encuesta = if (is.list(numero)) numero else NA
  ), m)
}

mount_validacion_matriz_casos <- function(pr) {
  pr |>
    # GET [?base_nombre=]. De solo lectura.
    plumber::pr_get("/api/validacion/v2/hallazgos/por-caso", wrap_endpoint(function(req, res, ...) {
      validacion_matriz_casos(session_header(req), .get_base_nombre(req))
    })) |>
    # POST [?base_nombre=]: el mismo contenido en Excel (validacion_matriz_casos_xlsx.R).
    plumber::pr_post("/api/validacion/v2/hallazgos/por-caso/xlsx", wrap_endpoint(function(req, res, ...) {
      .validacion_matriz_casos_exportar(session_header(req), .get_base_nombre(req))
    }))
}

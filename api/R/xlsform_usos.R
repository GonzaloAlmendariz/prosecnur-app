# xlsform_usos.R — qué depende de un formulario en el resto del estudio.

#' ¿Hay respuestas de este formulario, o pudo haberlas?
#'
#' TRUE con una base cargada que use una de sus revisiones, con una base cuyo formulario no consta (puede ser este) o
#' con el formulario vinculado a Kobo, donde las respuestas pueden existir sin haberse descargado. Con respuestas,
#' cambiar un código parte la serie: el editor deja de proponerlo.
#' @keywords internal
xlsform_form_con_respuestas <- function(s, entry) {
  if (!is.null(xlsform_kobo_de(entry))) return(TRUE)
  form_id <- as.character(entry$id %||% "")[1]
  bases <- ((s %||% list())$estudio %||% list())$bases %||% list()
  revisiones <- unname((s %||% list())$instrument_revisions %||% list())
  dueno <- vapply(revisiones, function(r) as.character((r %||% list())$form_id %||% "")[1], "")
  names(dueno) <- vapply(revisiones, function(r) as.character((r %||% list())$revision_id %||% "")[1], "")
  for (base in bases) {
    if (!isTRUE(suppressWarnings(as.numeric((base %||% list())$n_filas %||% 0)[1]) > 0)) next
    revision <- as.character(base$instrument_revision_id %||% "")[1]
    if (!nzchar(revision) || !revision %in% names(dueno) || identical(dueno[[revision]], form_id)) return(TRUE)
  }
  FALSE
}

# ---------------------------------------------------------------------------------------------------------------------
# Usos del código de una pregunta en los demás módulos (y su cambio en todos)
# ---------------------------------------------------------------------------------------------------------------------
#
# Cada módulo guarda en su configuración los códigos que lee de la base, siempre bajo una clave que nombra una
# variable (`district_var`, `vars`, `variables`, `columna`...). Se recorre por esas claves y nunca por parecido: un
# título o un identificador que coincida con el código no es un uso. Gráficos puede nombrarla `base$codigo`.

.XUS_CLAVE_VARIABLE <- "^(vars?|variables?|columnas?|cruce|cruces|numericas|items)$|_vars?$|^variables_"
# Listas indexadas por el código: su nombre es el uso.
.XUS_CLAVE_INDICE <- "^(variable_labels|value_labels|rotulos|excluidas|agrupaciones|labels_indicadores)$"

.XUS_MODULOS <- list(
  Monitoreo = "monitoreo_config",
  `Analítica` = c("analitica_config", "analitica_config_por_base", "indicadores"),
  `Gráficos` = c("graficos_config", "graficos_config_por_base", "graficos_consolidado", "graficos_consolidado_draft"),
  Dashboard = "dashboard_tablero"
)

.XUS_MONITOREO <- c(
  district_var = "Distrito de cada entrevista", sex_var = "Sexo", age_var = "Edad", date_var = "Fecha",
  start_var = "Hora de inicio", end_var = "Hora de fin", duration_var = "Duración", status_var = "Estado",
  id_var = "Identificador del caso", enumerator_var = "Encuestador", contact_var = "Contacto",
  control_vars = "Variable de control", critical_vars = "Variable crítica"
)

.xus_codigo <- function(x) sub("^[^$]*\\$", "", x)

# Recorre `x` y llama a `visitar(valor, ruta)` en cada texto bajo una clave de variable. Con `cambiar`, devuelve la
# configuración con lo que `cambiar(valor)` responda; sin él, `x` intacta.
.xus_recorrer <- function(x, ruta = character(0), en_variable = FALSE, visitar = NULL, cambiar = NULL) {
  if (is.character(x)) {
    if (!en_variable || !length(x)) return(x)
    if (!is.null(visitar)) visitar(as.character(x), ruta)
    if (!is.null(cambiar)) x[] <- cambiar(as.character(x))
    return(x)
  }
  if (!is.list(x) || !length(x)) return(x)
  nombres <- names(x) %||% rep("", length(x))
  # Por el código (`rotulos`): directo o dentro de cada base.
  if (length(ruta) && any(grepl(.XUS_CLAVE_INDICE, utils::tail(ruta, 2L))) && !is.data.frame(x)) {
    if (!is.null(visitar) && any(nzchar(nombres))) visitar(nombres[nzchar(nombres)], ruta)
    if (!is.null(cambiar) && any(nzchar(nombres))) names(x) <- cambiar(nombres)
  }
  for (i in seq_along(x)) {
    if (is.null(x[[i]])) next
    clave <- if (nzchar(nombres[i])) nombres[i] else as.character(i)
    # `cruces_vars` guarda registros `{name, excluidas}`: dentro de una lista de variables, el código es `name`.
    dentro <- if (is.data.frame(x) || nzchar(nombres[i])) {
      grepl(.XUS_CLAVE_VARIABLE, clave) || (en_variable && identical(clave, "name"))
    } else en_variable
    # Dashboard: `excluidas` guarda por base la lista de códigos.
    if (length(ruta) == 2L && identical(ruta[2], "excluidas")) dentro <- TRUE
    nuevo <- .xus_recorrer(x[[i]], c(ruta, clave), dentro || (en_variable && is.list(x[[i]]) && !nzchar(nombres[i])), visitar, cambiar)
    if (!is.null(cambiar)) x[[i]] <- nuevo
  }
  x
}

.xus_detalle <- function(modulo, ruta) {
  clave <- utils::tail(ruta[!grepl("^[0-9]+$", ruta)], 1L)
  if (identical(modulo, "Monitoreo")) {
    propio <- unname(.XUS_MONITOREO[utils::tail(ruta[ruta %in% names(.XUS_MONITOREO)], 1L)])
    return(if (length(propio) && !is.na(propio)) propio else "Configuración del seguimiento")
  }
  if (identical(modulo, "Dashboard")) {
    if ("bloques" %in% ruta) return("Gráfico de una página")
    if ("territorio" %in% ruta) return("Mapa")
    if ("cortes" %in% ruta) return("Filtro")
    return("Rótulos y datos")
  }
  if (identical(modulo, "Gráficos")) {
    i <- match("slides", ruta)
    if (!is.na(i) && length(ruta) > i) return(paste("Lámina", ruta[i + 1L]))
    return("Estilo del informe")
  }
  if ("cruces" %in% ruta || identical(clave, "cruces_vars")) return("Variable de cruce")
  if ("variables_excluidas" %in% ruta) return("Excluida de los cuadros")
  if ("indicadores" %in% ruta) return("Indicador")
  if ("secciones" %in% ruta) return("Sección de los cuadros")
  "Datos y etiquetas"
}

# "Lámina 3", "Lámina 9" -> "Láminas 3 y 9"; un mismo uso repetido se cuenta.
.xus_resumir <- function(detalles) {
  laminas <- grepl("^Lámina ", detalles)
  salida <- character(0)
  if (any(laminas)) {
    n <- sort(unique(as.integer(sub("^Lámina ", "", detalles[laminas]))))
    texto <- if (length(n) == 1L) as.character(n) else paste(paste(utils::head(n, -1L), collapse = ", "), "y", utils::tail(n, 1L))
    salida <- paste(if (length(n) == 1L) "Lámina" else "Láminas", texto)
  }
  veces <- table(factor(detalles[!laminas], levels = unique(detalles[!laminas])))
  resto <- vapply(names(veces), function(d) {
    if (identical(d, "Gráfico de una página")) return(if (veces[[d]] == 1L) "1 gráfico" else sprintf("%d gráficos", veces[[d]]))
    d
  }, "")
  c(salida, unname(resto))
}

#' Usos de los códigos de un formulario en Monitoreo, Analítica, Gráficos y Dashboard.
#'
#' `compartidas`: códigos que también tiene otro formulario del estudio. Su uso puede ser del otro, así que no se
#' cambian en los módulos.
#' @keywords internal
xlsform_usos_de <- function(sid, form_id) {
  s <- session_get(sid)
  entry <- .xkv_entry(s, form_id)
  variables <- xlsform_nombres_de_variables(entry$workbook %||% list())
  usos <- list()
  for (modulo in names(.XUS_MODULOS)) {
    hallados <- new.env(parent = emptyenv())
    for (clave in .XUS_MODULOS[[modulo]]) {
      .xus_recorrer(s[[clave, exact = TRUE]], clave, visitar = function(valores, ruta) {
        for (v in intersect(unique(.xus_codigo(valores)), variables)) {
          hallados[[v]] <- c(hallados[[v]], .xus_detalle(modulo, ruta))
        }
      })
    }
    for (v in ls(hallados)) {
      usos[[length(usos) + 1L]] <- list(variable = v, modulo = modulo, detalle = as.list(.xus_resumir(hallados[[v]])))
    }
  }
  otros <- Filter(function(f) !identical(.xkv_txt(f$id), .xkv_txt(entry$id)), unname(s$xlsform_forms %||% list()))
  ajenas <- unique(unlist(lapply(otros, function(f) xlsform_nombres_de_variables(f$workbook %||% list())), use.names = FALSE))
  list(
    ok = TRUE, form_id = entry$id, usos = usos,
    compartidas = as.list(intersect(variables, ajenas)),
    con_respuestas = xlsform_form_con_respuestas(s, entry)
  )
}

# Guarda la configuración con el código cambiado. Un documento con revisión (Dashboard, Indicadores, borrador de Gráficos)
# la sube: así una publicación anterior figura desactualizada y una pantalla abierta con la anterior no reemplaza el cambio.
.xus_escribir <- function(sid, clave, previa, nueva) {
  if (!is.null(previa$revision)) nueva$revision <- as.integer(previa$revision) + 1L
  session_set(sid, clave, nueva)
  if (identical(clave, "dashboard_tablero")) .tablero_cache_al_guardar(sid, previa, nueva)
  invisible(NULL)
}

#' Cambia el código de una pregunta en los módulos que lo usan. Devuelve en cuántos módulos cambió.
#' @keywords internal
xlsform_usos_renombrar <- function(sid, form_id, de, a) {
  de <- .xkv_txt(de); a <- .xkv_txt(a)
  if (!nzchar(de) || !grepl("^[A-Za-z_][A-Za-z0-9_]*$", a) || identical(de, a)) {
    stop_api(400, "E_FORM_USOS_CODIGO", "El código empieza con una letra y usa solo letras, números y guion bajo.")
  }
  if (de %in% unlist(xlsform_usos_de(sid, form_id)$compartidas)) {
    stop_api(409, "E_FORM_USOS_COMPARTIDO", sprintf("Otro formulario del estudio también usa el código \"%s\". Cámbialo en cada módulo.", de))
  }
  s <- session_get(sid)
  cambiar <- function(valores) {
    igual <- !is.na(valores) & .xus_codigo(valores) == de
    valores[igual] <- paste0(sub(paste0(de, "$"), "", valores[igual]), a)
    valores
  }
  modulos <- character(0)
  for (modulo in names(.XUS_MODULOS)) for (clave in .XUS_MODULOS[[modulo]]) {
    previa <- s[[clave, exact = TRUE]]
    if (is.null(previa)) next
    nueva <- .xus_recorrer(previa, clave, cambiar = cambiar)
    if (identical(nueva, previa)) next
    .xus_escribir(sid, clave, previa, nueva)
    modulos <- union(modulos, modulo)
  }
  list(ok = TRUE, modulos = as.list(modulos))
}

mount_xlsform_usos <- function(pr) {
  pr |>
    plumber::pr_get("/api/xlsform-editor/forms/<id>/usos", wrap_endpoint(function(req, res, id = "", ...) {
      xlsform_usos_de(.rfc_sid(req), id)
    })) |>
    plumber::pr_post("/api/xlsform-editor/forms/<id>/usos/renombrar", wrap_endpoint(function(req, res, id = "", ...) {
      parsed <- .xlsform_editor_parse_body(req)
      xlsform_usos_renombrar(.rfc_sid(req), id, parsed$de, parsed$a)
    }))
}

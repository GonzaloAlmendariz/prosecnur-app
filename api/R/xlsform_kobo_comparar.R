# Comparación de un formulario con la versión que Kobo ya tiene, antes de reemplazarla.
#
# Kobo guarda cada respuesta con el código de su pregunta y de su opción. Cambiar o quitar un código que ya tiene
# respuestas crea otra columna o deja respuestas sin etiqueta; agregar una pregunta solo alcanza a las respuestas
# nuevas. La comparación separa los dos casos. No escribe nada, ni en Kobo ni en el proyecto.

.XKC_SIN_DATO <- c("", "note", "begin_group", "end_group", "begin_repeat", "end_repeat", "begin group", "end group",
                   "begin repeat", "end repeat", "start", "end", "today", "username", "deviceid", "phonenumber",
                   "simserial", "subscriberid", "email", "audit", "start-geopoint", "background-audio")
.XKC_TIPOS <- c(int = "integer", string = "text", acknowledge = "trigger", photo = "image", select1 = "select_one",
                "select one" = "select_one", "select multiple" = "select_multiple", select_all_that_apply = "select_multiple")
.XKC_REGLAS <- c("relevant", "constraint", "required", "calculation", "choice_filter")

# Un texto sin lo que no cambia su sentido: mayúsculas, tildes, signos y espacios.
.xkc_plano <- function(x) {
  # `iconv(//TRANSLIT)` da otro resultado en cada sistema: las letras se listan.
  x <- chartr("\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc\u00f1\u00c1\u00c9\u00cd\u00d3\u00da\u00dc\u00d1", "aeiouunaeiouun", enc2utf8(as.character(x)))
  trimws(gsub("[[:space:][:punct:]\u00bf\u00a1]+", " ", tolower(x)))
}

.xkc_primero <- function(x) {
  x <- .xkv_txt(unlist(x, use.names = FALSE))
  if (length(x)) x[[1]] else ""
}

.xkc_textos <- function(x) {
  x <- as.character(unlist(x, use.names = FALSE))
  x[!is.na(x) & nzchar(trimws(x))]
}

.xkc_regla <- function(x) {
  x <- .xkc_primero(x)
  if (tolower(x) %in% c("yes", "true", "true()", "si", "s\u00ed")) x <- "true"
  if (tolower(x) %in% c("no", "false", "false()")) x <- ""
  gsub("\\s+", "", gsub("\"", "'", x, fixed = TRUE))
}

# Una fila de la hoja survey, venga de un data.frame o del `content` de Kobo.
.xkc_pregunta <- function(tipo, lista, nombre, textos, reglas, repite) {
  partes <- strsplit(trimws(tipo), "\\s+")[[1]]
  base <- if (length(partes)) tolower(partes[[1]]) else ""
  if (tolower(tipo) %in% names(.XKC_TIPOS)) base <- .XKC_TIPOS[[tolower(tipo)]]
  else if (base %in% names(.XKC_TIPOS)) base <- .XKC_TIPOS[[base]]
  if (!nzchar(lista) && base %in% c("select_one", "select_multiple", "rank") && length(partes) > 1L) lista <- partes[[2]]
  list(nombre = nombre, tipo = base, lista = lista, textos = textos, reglas = reglas, repite = repite)
}

.xkc_leer_survey <- function(filas) {
  repite <- character(0)
  salida <- list()
  for (fila in filas) {
    tipo <- tolower(fila$tipo)
    if (grepl("^begin[_ ]repeat", tipo)) { repite <- c(repite, fila$nombre); next }
    if (grepl("^end[_ ]repeat", tipo)) { repite <- utils::head(repite, -1L); next }
    if (tipo %in% .XKC_SIN_DATO || !nzchar(fila$nombre)) next
    salida[[fila$nombre]] <- .xkc_pregunta(fila$tipo, fila$lista, fila$nombre, fila$textos, fila$reglas,
                                           if (length(repite)) utils::tail(repite, 1L) else "")
  }
  salida
}

.xkc_columna <- function(df, columna) {
  if (columna %in% names(df)) { v <- as.character(df[[columna]]); v[is.na(v)] <- ""; trimws(v) } else rep("", nrow(df))
}

.xkc_columnas_de_texto <- function(df) {
  todas <- which(grepl("^label(::|$)", names(df), ignore.case = TRUE))
  todas[order(!tolower(names(df)[todas]) == "label")]
}

# Los textos de una fila, el del idioma principal primero.
.xkc_textos_df <- function(df, i, principal) {
  cols <- .xkc_columnas_de_texto(df)
  if (nzchar(principal)) cols <- cols[order(!tolower(names(df)[cols]) == tolower(paste0("label::", principal)))]
  .xkc_textos(vapply(cols, function(k) as.character(df[[k]][[i]]), ""))
}

#' Preguntas y opciones de lo que la app publicaría.
#' @keywords internal
.xkc_desde_hojas <- function(hojas) {
  survey <- hojas$survey; choices <- hojas$choices
  principal <- if (!is.null(hojas$settings) && nrow(hojas$settings) > 0L) .xkc_columna(hojas$settings, "default_language")[[1]] else ""
  tipo <- .xkc_columna(survey, "type"); nombre <- .xkc_columna(survey, "name")
  reglas <- lapply(stats::setNames(.XKC_REGLAS, .XKC_REGLAS), function(r) .xkc_columna(survey, r))
  filas <- lapply(seq_len(nrow(survey)), function(i) list(
    tipo = tipo[[i]], lista = "", nombre = nombre[[i]], textos = .xkc_textos_df(survey, i, principal),
    reglas = vapply(reglas, function(r) .xkc_regla(r[[i]]), "")
  ))
  opciones <- list()
  lista <- .xkc_columna(choices, "list_name"); codigo <- .xkc_columna(choices, "name")
  for (i in seq_len(nrow(choices))) {
    if (!nzchar(lista[[i]]) || !nzchar(codigo[[i]])) next
    opciones[[lista[[i]]]][[codigo[[i]]]] <- .xkc_textos_df(choices, i, principal)
  }
  list(preguntas = .xkc_leer_survey(filas), opciones = opciones)
}

#' Preguntas y opciones del `content` de un proyecto de Kobo.
#' @keywords internal
.xkc_desde_kobo <- function(content) {
  filas <- lapply(content$survey %||% list(), function(f) list(
    tipo = .xkc_primero(f$type), lista = .xkc_primero(f$select_from_list_name),
    nombre = .xkc_primero(f$name %||% f[["$autoname"]]), textos = .xkc_textos(f$label),
    reglas = vapply(.XKC_REGLAS, function(r) .xkc_regla(f[[r]]), "")
  ))
  opciones <- list()
  for (o in content$choices %||% list()) {
    lista <- .xkc_primero(o$list_name); codigo <- .xkc_primero(o$name %||% o[["$autovalue"]])
    if (nzchar(lista) && nzchar(codigo)) opciones[[lista]][[codigo]] <- .xkc_textos(o$label)
  }
  list(preguntas = .xkc_leer_survey(filas), opciones = opciones)
}

.xkc_mismo_texto <- function(a, b) {
  a <- .xkc_plano(a); b <- .xkc_plano(b)
  if (!length(a) && !length(b)) return(TRUE)
  any(a %in% b)
}

# Empareja lo que falta con lo que se agregó cuando tienen el mismo texto y no hay otro candidato.
.xkc_emparejar <- function(faltan, nuevos, textos_antes, textos_ahora, compatible = function(a, b) TRUE) {
  pares <- character(0)
  for (a in faltan) {
    antes <- textos_antes[[a]]
    if (!length(antes)) next
    cand <- Filter(function(b) length(textos_ahora[[b]]) && compatible(a, b) && .xkc_mismo_texto(antes, textos_ahora[[b]]), nuevos)
    if (length(cand) != 1L || cand[[1]] %in% pares) next
    pares[[a]] <- cand[[1]]
  }
  pares
}

.xkc_ver <- function(textos) if (length(textos)) textos[[1]] else ""

#' Diferencias entre lo que Kobo tiene y lo que se publicaría.
#'
#' `afecta`: cambios que alcanzan a respuestas ya recogidas. `nuevas`: conteos de lo que solo rige para las siguientes.
#' @keywords internal
xlsform_kobo_diferencias <- function(kobo, app) {
  pk <- kobo$preguntas; pa <- app$preguntas
  afecta <- list()
  agrega <- function(...) afecta[[length(afecta) + 1L]] <<- list(...)

  faltan <- setdiff(names(pk), names(pa)); nuevas <- setdiff(names(pa), names(pk))
  pares <- .xkc_emparejar(faltan, nuevas, lapply(pk, `[[`, "textos"), lapply(pa, `[[`, "textos"),
                          function(a, b) identical(pk[[a]]$tipo, pa[[b]]$tipo))
  for (a in names(pares)) agrega(clase = "codigo_pregunta", texto = .xkc_ver(pk[[a]]$textos), de = a, a = pares[[a]])
  for (a in setdiff(faltan, names(pares))) agrega(clase = "pregunta_quitada", texto = .xkc_ver(pk[[a]]$textos), de = a)

  comunes <- c(stats::setNames(nm = intersect(names(pk), names(pa))), pares)
  for (a in names(comunes)) {
    k <- pk[[a]]; n <- pa[[comunes[[a]]]]
    if (!identical(k$tipo, n$tipo)) agrega(clase = "tipo_pregunta", texto = .xkc_ver(n$textos), de = k$tipo, a = n$tipo, nombre = n$nombre)
    if (nzchar(k$repite) != nzchar(n$repite)) agrega(clase = if (nzchar(n$repite)) "entra_repeticion" else "sale_repeticion", texto = .xkc_ver(n$textos), nombre = n$nombre)
  }

  # Las opciones se comparan una vez por lista, aunque la usen varias preguntas.
  listas <- list()
  for (a in names(comunes)) {
    k <- pk[[a]]; n <- pa[[comunes[[a]]]]
    if (!nzchar(k$lista) || !nzchar(n$lista) || !length(kobo$opciones[[k$lista]]) || !length(app$opciones[[n$lista]])) next
    clave <- paste(k$lista, n$lista, sep = "\r")
    listas[[clave]] <- list(kobo = k$lista, app = n$lista, preguntas = c(listas[[clave]]$preguntas, n$nombre))
  }
  opciones_nuevas <- 0L
  for (l in listas) {
    ok <- kobo$opciones[[l$kobo]]; oa <- app$opciones[[l$app]]
    f <- setdiff(names(ok), names(oa)); nv <- setdiff(names(oa), names(ok))
    po <- .xkc_emparejar(f, nv, ok, oa)
    comun <- list(lista = l$app, preguntas = as.list(l$preguntas))
    for (c in names(po)) do.call(agrega, c(list(clase = "codigo_opcion", texto = .xkc_ver(ok[[c]]), de = c, a = po[[c]]), comun))
    for (c in setdiff(f, names(po))) do.call(agrega, c(list(clase = "opcion_quitada", texto = .xkc_ver(ok[[c]]), de = c), comun))
    for (c in intersect(names(ok), names(oa))) {
      if (!.xkc_mismo_texto(ok[[c]], oa[[c]])) {
        do.call(agrega, c(list(clase = "texto_opcion", texto = .xkc_ver(oa[[c]]), antes = .xkc_ver(ok[[c]]), de = c), comun))
      }
    }
    opciones_nuevas <- opciones_nuevas + length(setdiff(nv, unname(po)))
  }

  textos <- 0L; reglas <- 0L
  for (a in names(comunes)) {
    k <- pk[[a]]; n <- pa[[comunes[[a]]]]
    if (length(k$textos) && length(n$textos) && !(trimws(n$textos[[1]]) %in% trimws(k$textos))) textos <- textos + 1L
    if (!identical(unname(k$reglas), unname(n$reglas))) reglas <- reglas + 1L
  }
  list(
    afecta = afecta,
    nuevas = list(preguntas = length(setdiff(nuevas, unname(pares))), opciones = opciones_nuevas, textos = textos, reglas = reglas),
    n_kobo = length(pk), n_comunes = length(comunes)
  )
}

#' Lee la versión de Kobo de un formulario vinculado y la compara con lo que se publicaría.
#'
#' Si no se puede leer, `legible = FALSE` con el motivo y la dirección para descargarla: reemplazar a ciegas lo decide
#' la persona.
#' @keywords internal
xlsform_kobo_comparar <- function(sid, form_id, profile_id = NULL) {
  entry <- .xkv_entry(session_get(sid), form_id)
  vinculo <- xlsform_kobo_de(entry)
  if (is.null(vinculo)) stop_api(409, "E_FORM_KOBO_SIN_VINCULO", "El formulario no tiene un proyecto en Kobo.")
  api <- sprintf("%s/api/v2/assets/%s", vinculo$base_url, vinculo$asset_uid)
  leido <- tryCatch({
    token <- .connections_token_require("kobo", sid, profile_id = profile_id, base_url = vinculo$base_url)
    detalle <- .kobo_api_fetch_json(paste0(api, "/?format=json"), token)
    if (!length(detalle$content$survey)) stop_api(502, "E_FORM_KOBO_VACIO", "Kobo no devolvi\u00f3 las preguntas del proyecto.")
    detalle
  }, error = function(e) e)
  if (inherits(leido, "error")) {
    motivo <- if (inherits(leido, "api_error")) conditionMessage(leido) else "No hubo respuesta de KoboToolbox."
    return(list(ok = TRUE, legible = FALSE, motivo = motivo, descarga = paste0(api, ".xls")))
  }
  hojas <- xlsform_kobo_hojas(entry$workbook %||% list())
  dif <- xlsform_kobo_diferencias(.xkc_desde_kobo(leido$content), .xkc_desde_hojas(hojas))
  # Lo que la app arma al publicar (las preguntas de un ranking) no tiene fila propia que corregir.
  survey <- .xlsform_editor_payload_to_df(entry$workbook$survey, "survey")
  propias <- .xkc_columna(survey, "name")
  listas <- .xkc_columna(.xlsform_editor_payload_to_df(entry$workbook$choices, "choices"), "list_name")
  # Ocultar una opción usa un filtro, y Kobo no admite filtros con "Otro" automático ni en una tabla de opciones.
  sin_filtro <- grepl("or_other", .xkc_columna(survey, "type"), fixed = TRUE) |
    grepl("table-list", .xkc_columna(survey, "appearance"), fixed = TRUE)
  tipo <- strsplit(.xkc_columna(survey, "type"), "\\s+")
  listas_fijas <- unlist(lapply(tipo[sin_filtro], function(t) if (length(t) > 1L) t[[2]]), use.names = FALSE)
  dif$afecta <- lapply(dif$afecta, function(d) {
    d$corregible <- switch(d$clase,
      codigo_pregunta = d$a %in% propias,
      codigo_opcion = d$lista %in% listas,
      opcion_quitada = d$lista %in% listas && !d$lista %in% listas_fijas,
      FALSE)
    d
  })
  editado <- .xkc_fecha(leido$date_modified); publicado <- .xkc_fecha(vinculo$publicado_en)
  # Dos minutos de margen: publicar también mueve la fecha del proyecto y los relojes no coinciden al segundo.
  editado_despues <- !is.na(editado) && !is.na(publicado) && as.numeric(difftime(editado, publicado, units = "secs")) > 120
  respuestas <- suppressWarnings(as.integer(leido$deployment__submission_count %||% NA_integer_))[1]
  c(list(
    ok = TRUE, legible = TRUE, nombre = .xkv_txt(leido$name),
    respuestas = if (is.na(respuestas)) NULL else respuestas,
    editado_en = if (editado_despues) format(editado, "%Y-%m-%dT%H:%M:%SZ", tz = "UTC") else ""
  ), dif)
}

.xkc_fecha <- function(x) {
  x <- .xkv_txt(x)
  if (!nzchar(x)) return(as.POSIXct(NA))
  as.POSIXct(sub("(\\.\\d+)?(Z|\\+00:00)?$", "", x), format = "%Y-%m-%dT%H:%M:%S", tz = "UTC")
}

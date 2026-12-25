# collection_telefonica_casos.R — lo que se revisa en los casos de la campaña telefónica antes de llamar y el reparto
# que ya trae la hoja de llamadas. Lectura pura: nada se escribe ni se quita de la lista.
#
#   - Teléfonos: casos sin un número válido en ninguna columna y casos que comparten número con otro.
#   - Respondieron por otro canal: en un estudio con varios públicos, los casos cuya respuesta cuenta para el avance en
#     Monitoreo y no entró por teléfono, cruzados por las llaves del universo (nunca por posición).
#   - Reparto de la hoja: cada caso de muestra de la hoja leída por Monitoreo, cruzado por la llave del caso, cuyo
#     Responsable no atiende su cuota en Material. Se compara quién atiende la cuota y no caso por caso: el mismo
#     reparto con otra selección aleatoria no es una diferencia.
#
# Los casos son los que irían al libro de barrido: la base del cliente de la ronda en curso o la selección de Cálculo.

.MTCA_LISTA_MAX <- 500L
.MTCA_CELULAR <- "^9[0-9]{8}$"
.MTCA_FIJO <- "^0?[1-8][0-9]{5,8}$"

# Un teléfono sin separadores ni el prefijo del país; "" si está vacío.
.mtca_telefono <- function(x) {
  t <- gsub("[^0-9]", "", ifelse(is.na(x), "", as.character(x)))
  largo <- nchar(t) > 9L & startsWith(t, "51")
  t[largo] <- substr(t[largo], 3L, nchar(t[largo]))
  t
}

.mtca_valido <- function(x) grepl(.MTCA_CELULAR, x) | grepl(.MTCA_FIJO, x)

# Los casos del libro, con su cuota y su operador en Material. NULL con la causa si no se pueden armar.
.mtca_casos <- function(sid, s, id, cfg) {
  fuente <- .mtbc_fuente(s, id)
  if (!is.null(fuente)) {
    p <- .mtel_parametros(cfg, "", max(1L, .mtbc_conteo(fuente, cfg)$casos))
    casos <- .mtbc_casos(fuente, p, cfg)
    con_cuota <- .mtbc_muestra_con_cuota(fuente, cfg)
  } else {
    sel <- .mbb_corrida(s)
    p <- .mtel_parametros(cfg, "", max(1L, .mbb_conteo(cfg, sel$corrida)$casos))
    casos <- .mbb_casos(sid, sel, p, cfg)
    con_cuota <- .mbb_muestra_con_cuota(sel, cfg$asignacion$variable_cuota,
                                        if (nzchar(cfg$asignacion$variable_cuota)) .mbb_marco(sid, sel))
  }
  df <- casos$df
  list(df = df, columnas = casos$columnas, llave = as.character(df[[p$llave]]), cuota = con_cuota$cuota[match(df[[p$llave]], con_cuota$id)],
       telefonos = grep("^Teléfono [0-9]+$", names(df), value = TRUE))
}

.mtca_lista <- function(casos, cuales) {
  i <- utils::head(which(cuales), .MTCA_LISTA_MAX)
  txt <- function(v) { v <- as.character(v); v[is.na(v)] <- ""; v }
  nombre <- if ("Nombre" %in% names(casos$df)) txt(casos$df$Nombre) else rep("", nrow(casos$df))
  resp <- txt(casos$df$Responsable)
  numeros <- if (length(casos$telefonos)) {
    do.call(paste, c(lapply(casos$telefonos, function(k) txt(casos$df[[k]])), sep = "\r"))
  } else rep("", nrow(casos$df))
  lapply(i, function(k) {
    t <- strsplit(numeros[[k]], "\r", fixed = TRUE)[[1]]
    list(caso = casos$llave[[k]], nombre = nombre[[k]], telefonos = as.list(t[nzchar(t)]), responsable = resp[[k]])
  })
}

# El primer caso con nombre, para leer el guion con una persona de la base. `datos` trae el valor de cada campo del
# guion que sale de una columna del libro.
.mtca_ejemplo <- function(casos, campos = character(0)) {
  if (!"Nombre" %in% names(casos$df)) return(NULL)
  con_nombre <- !is.na(casos$df$Nombre) & nzchar(trimws(as.character(casos$df$Nombre)))
  if (!any(con_nombre)) return(NULL)
  i <- which(con_nombre)[[1]]
  out <- .mtca_lista(casos, seq_along(con_nombre) == i)[[1]]
  columnas <- intersect(setdiff(campos, .MTG_CAMPOS), names(casos$df))
  out$datos <- lapply(columnas, function(k) {
    v <- as.character(casos$df[[k]][[i]])
    list(campo = k, valor = if (is.na(v)) "" else trimws(v))
  })
  out
}

# Las primeras filas del libro, tal como salen: la vista previa del libro y la de la base del supervisor.
.mtca_primeras <- function(df, n = 4L) {
  lapply(seq_len(min(n, nrow(df))), function(i) {
    lapply(df[i, , drop = FALSE], function(v) if (is.na(v)) "" else trimws(as.character(v)))
  })
}

.mtca_problema <- function(casos, cuales, disponible = TRUE, causa = "") {
  list(disponible = disponible, causa = causa, casos = as.integer(sum(cuales)), lista = .mtca_lista(casos, cuales))
}

# Los casos con un teléfono que también tiene otro caso, y los que no tienen ninguno válido.
.mtca_telefonos <- function(casos) {
  nada <- rep(FALSE, nrow(casos$df))
  if (!length(casos$telefonos)) {
    sin <- .mtca_problema(casos, nada, FALSE, "El libro de barrido no lleva columnas de teléfono.")
    return(list(sin_telefono = sin, repetidos = sin))
  }
  tel <- lapply(casos$telefonos, function(k) .mtca_telefono(casos$df[[k]]))
  valido <- Reduce(`|`, lapply(tel, .mtca_valido))
  list(sin_telefono = .mtca_problema(casos, !valido), repetidos = .mtca_problema(casos, .mtbc_telefono_repetido(tel)))
}

# Los casos de muestra que quedan sin Responsable: su cuota no tiene operadores marcados. NULL sin operadores en la
# campaña, que ya es otro punto de la revisión.
.mtca_sin_asignar <- function(casos, cfg) {
  if (!length(cfg$responsables) || !"Responsable" %in% names(casos$df)) return(NULL)
  resp <- as.character(casos$df$Responsable)
  .mtca_problema(casos, !is.na(casos$cuota) & (is.na(resp) | !nzchar(trimws(resp))))
}

.mtca_datos_de_monitoreo <- function(s) {
  data <- if (is.data.frame(s$monitoreo_snapshot$data)) s$monitoreo_snapshot$data else NULL
  if (is.null(data) || !nrow(data)) return(NULL)
  .monitoreo_apply_source_metadata_to_data(data, monitoreo_normalize_sources(s$monitoreo_sources %||% list()))
}

# Los casos que ya respondieron por otro canal. Solo tiene sentido con un público declarado: en un estudio telefónico
# de un solo canal toda respuesta entra por la llamada.
.mtca_respondieron <- function(s, casos, publico, data) {
  nada <- rep(FALSE, nrow(casos$df))
  if (!nzchar(publico)) return(NULL)
  if (is.null(data)) return(.mtca_problema(casos, nada, FALSE, "Monitoreo todavía no leyó las respuestas del estudio."))
  profile <- (s$monitoreo_config %||% list())$monitoreo_profile %||% list()
  r <- .monitoreo_acreditacion_case_rollup_df(data, profile)
  if (!is.data.frame(r) || !nrow(r)) return(.mtca_problema(casos, nada))
  cuenta <- vapply(r$counts_in_advance, .monitoreo_bool, NA, default = FALSE)
  del_publico <- vapply(as.character(r$actor), .monitoreo_actor_key, "") == .monitoreo_actor_key(publico)
  otro_canal <- !grepl("tel", .monitoreo_text_key(r$channel), fixed = TRUE)
  llaves <- unique(trimws(as.character(r$case_key[cuenta & del_publico & otro_canal])))
  llaves <- llaves[nzchar(llaves)]
  universo <- .cmail_universo_del_publico(data, publico, profile)
  if (length(llaves) && nrow(universo)) {
    del_universo <- .cmail_llaves_de_filas(universo, profile)
    puente <- unlist(del_universo[vapply(del_universo, function(k) any(k %in% llaves), NA)])
    llaves <- unique(c(llaves, puente[!startsWith(puente %||% character(0), "telefono:")]))
  }
  .mtca_problema(casos, vapply(casos$llave, function(k) any(.monitoreo_code_keys(k) %in% llaves), NA, USE.NAMES = FALSE))
}

# La hoja de llamadas según la última lectura de Monitoreo: llave del caso, Responsable y si ya tiene llamadas (un
# intento anotado o un status distinto de "No barrido"). Con `con_responsable`, solo los casos que tiene alguien.
.mtca_hoja <- function(data, publico, cfg, con_responsable = TRUE) {
  if (is.null(data)) return(NULL)
  h <- data[.monitoreo_report_role_mask(data, "barrido"), , drop = FALSE]
  if (nzchar(publico) && nrow(h)) {
    actor <- vapply(as.character(.monitoreo_source_declared_actor_values(h)), .monitoreo_actor_key, "")
    h <- h[actor == .monitoreo_actor_key(publico), , drop = FALSE]
  }
  llave <- .mbb_columna_marco(names(h), cfg$llave)
  if (!nrow(h) || is.na(llave) || !"Responsable" %in% names(h)) return(NULL)
  columna <- function(k) if (k %in% names(h)) { v <- trimws(as.character(h[[k]])); v[is.na(v)] <- ""; v } else rep("", nrow(h))
  intentos <- suppressWarnings(as.integer(columna("Intentos"))); intentos[is.na(intentos)] <- 0L
  status <- columna("Status")
  out <- data.frame(id = trimws(as.character(h[[llave]])), responsable = trimws(as.character(h$Responsable)),
                    llamado = intentos > 0L | (nzchar(status) & !.monitoreo_text_key(status) %in% c("no barrido", "no barrida")),
                    intentos = intentos, status = status,
                    cod = suppressWarnings(as.integer(columna(.MBP_COD_PULSO))), stringsAsFactors = FALSE)
  out <- out[!is.na(out$id) & nzchar(out$id), , drop = FALSE]
  if (con_responsable) {
    out <- out[!is.na(out$responsable) & nzchar(out$responsable) &
                 !.monitoreo_text_key(out$responsable) %in% c("sin responsable", "sin asignar"), , drop = FALSE]
  }
  out[!duplicated(out$id), , drop = FALSE]
}

# Quién atiende cada cuota en la hoja frente a Material. `propuesta` son los operadores por cuota de la hoja, de más a
# menos casos; una cuota que la hoja no trae conserva los de Material.
.mtca_reparto_de_la_hoja <- function(casos, hoja, cfg) {
  vacio <- list(disponible = FALSE, casos = 0L, leidos = 0L, diferencias = list(), propuesta = list(), nuevos = list(), huella = "")
  if (is.null(hoja) || !nrow(hoja) || !length(cfg$responsables)) return(vacio)
  fila <- match(casos$llave[!is.na(casos$cuota)], hoja$id)
  cuota <- casos$cuota[!is.na(casos$cuota)][!is.na(fila)]
  quien <- hoja$responsable[fila[!is.na(fila)]]
  if (!length(quien)) return(vacio)
  # El nombre de Material manda cuando es el mismo con otras mayúsculas o tildes.
  propios <- .mbp_textos(cfg$responsables)
  igual <- match(.monitoreo_text_key(quien), .monitoreo_text_key(propios))
  quien[!is.na(igual)] <- propios[igual[!is.na(igual)]]
  ops <- lapply(.mbr_operadores_efectivos(cfg$asignacion, propios), .mbp_textos)
  otra <- !mapply(function(q, r) r %in% ops[[q]], cuota, quien, USE.NAMES = FALSE)
  cuenta <- data.frame(cuota = cuota[otra], hoja = quien[otra], Freq = rep(1L, sum(otra)), stringsAsFactors = FALSE)
  if (nrow(cuenta)) {
    cuenta <- stats::aggregate(Freq ~ cuota + hoja, cuenta, sum)
    cuenta <- cuenta[order(-cuenta$Freq, cuenta$cuota, cuenta$hoja, method = "radix"), , drop = FALSE]
  }
  propuesta <- ops
  for (q in unique(cuota)) propuesta[[q]] <- names(sort(table(quien[cuota == q]), decreasing = TRUE))
  list(disponible = TRUE, casos = as.integer(sum(otra)), leidos = length(quien),
       diferencias = lapply(seq_len(nrow(cuenta)), function(i) {
         list(cuota = cuenta$cuota[[i]], en_la_hoja = cuenta$hoja[[i]], casos = as.integer(cuenta$Freq[[i]]),
              en_material = as.list(ops[[cuenta$cuota[[i]]]]))
       }),
       propuesta = lapply(propuesta, as.list), nuevos = as.list(setdiff(unique(quien), propios)),
       huella = if (any(otra)) digest::digest(list(cuenta$cuota, cuenta$hoja, ops), algo = "sha1") else "")
}

#' Revisión de los casos de la campaña telefónica (lectura pura).
#' @keywords internal
collection_telefonica_casos_revision <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cfg <- .mtrv_config(sid, s, hit$entry)
  casos <- tryCatch(.mtca_casos(sid, s, hit$entry$id, cfg), api_error = function(e) e)
  if (inherits(casos, "api_error")) {
    # Lo que no deja armar el libro ya lo dicen Casos y Asignación con la misma causa.
    return(list(ok = TRUE, disponible = FALSE, causa = conditionMessage(casos), total = 0L))
  }
  publico <- .mtf_txt((hit$entry$relacion %||% list())$publico)
  data <- .mtca_datos_de_monitoreo(s)
  tel <- .mtca_telefonos(casos)
  reparto <- .mtca_reparto_de_la_hoja(casos, .mtca_hoja(data, publico, cfg), cfg)
  guardada <- .mtel_config_cruda(s$material_telefonica_config, hit$entry$id)
  reparto$conservado <- nzchar(reparto$huella) && identical(.mtf_txt(guardada$hoja_conservada), reparto$huella)
  reparto$leida_en <- .mtf_txt(s$monitoreo_snapshot$synced_at)
  list(ok = TRUE, disponible = TRUE, causa = "", total = nrow(casos$df),
       primeras = .mtca_primeras(casos$df),
       ejemplo = .mtca_ejemplo(casos, .mtg_campos(s, hit$entry$id)), sin_telefono = tel$sin_telefono,
       repetidos = tel$repetidos, sin_asignar = .mtca_sin_asignar(casos, cfg), respondieron = .mtca_respondieron(s, casos, publico, data), reparto_de_la_hoja = reparto,
       sin_entregar = .mten_pendiente(s, hit$entry$id, casos, cfg))
}

#' Conserva el reparto de Material frente al de la hoja: la misma diferencia no se vuelve a avisar.
#' @keywords internal
collection_telefonica_hoja_conservar <- function(sid, campaign_id = NULL, huella = "") {
  s <- session_get(sid)
  id <- .mtel_campana(s, campaign_id)$entry$id
  x <- s$material_telefonica_config
  if (is.null(.mtel_config_cruda(x, id))) {
    stop_api(409, "E_COLLECTION_TELEFONICA_CONFIG_STALE", "La campaña todavía no tiene una asignación guardada.")
  }
  if (identical(.mtf_txt(x$campaign_id), id)) x$hoja_conservada <- .mtf_txt(huella) else x$por_campana[[id]]$hoja_conservada <- .mtf_txt(huella)
  session_set(sid, "material_telefonica_config", x)
  collection_telefonica_casos_revision(sid, id)
}

# collection_telefonica_base_cliente.R — la base del cliente de una campaña telefónica y sus rondas (ADR 0156,
# ADR 0155 §4). Los endpoints viven en router_telefonica_base_cliente.R.
#
# Qué se guarda y dónde:
#   - Las filas leídas del Excel del cliente (llave, Origen, nombre, teléfonos, estratos y las columnas extra) van
#     en la carpeta de la sesión, `<session$dir>/base_cliente/<campaign_id>/<ronda>.rds`. Al guardar, build_pulso las
#     copia a `files/base_cliente/<campaign_id>/<ronda>.rds` y las declara en `manifest.json` (`base_cliente`, con
#     `sensitivity: personal_data`; nunca un nombre ni un teléfono). Al abrir, load_pulso las devuelve a la sesión.
#   - En `material_telefonica_config` (state.rds) solo va la metadata de cada ronda: número, estado, fecha y, si
#     tiene base, archivo, huella, fecha de lectura, conteos y nombres de columna. Ningún dato personal.
#   - La ronda 1 en curso es implícita mientras la campaña no declare rondas. Una ronda nueva cierra la anterior y
#     sigue con la misma configuración de la campaña (status, operadores, columnas, opciones y asignación son de la
#     campaña, no de la ronda); la base del cliente es de cada ronda y no se copia.
#
# Lectura del Excel: las columnas se emparejan por nombre (nunca por posición). Origen acepta muestra, respaldo y
# backup sin importar mayúsculas. Un teléfono se revisa sin espacios, guiones ni el prefijo +51; en el libro va tal
# como vino. Una persona nunca se descarta: una fila con problema se lee, se cuenta y se lista con su número de fila en
# el Excel. Tope: 10 MB y 50.000 filas. Cómo se halla la tabla dentro del archivo está en
# collection_telefonica_base_cliente_lectura.R.
#
# El libro de barrido (collection_barrido_base.R) sale de esta base cuando la ronda en curso la tiene. Al libro
# van, de los datos personales, solo nombre y teléfonos: las columnas extra del cliente no salen de aquí.

.MTBC_DIR <- "base_cliente"
.MTBC_SCHEMA <- "telefonica_base_cliente/v1"
.MTBC_KIND_UPLOAD <- "telefonica_base_cliente"
.MTBC_KIND_FORMATO <- "telefonica_base_cliente_formato"
.MTBC_HOJA <- "Base del cliente"
.MTBC_MAX_BYTES <- 10 * 1024^2
.MTBC_MAX_FILAS <- 50000L
.MTBC_VISTA_PREVIA <- 5L
.MTBC_ORIGEN <- "Origen"
.MTBC_ORIGEN_FORMATO <- c("Muestra", "Respaldo")
# Problemas de lectura, en el orden en que se listan (el contrato con la pantalla).
.MTBC_PROBLEMAS <- c("llave_vacia", "llave_repetida", "origen_desconocido", "sin_telefono", "telefono_no_numerico",
                     "telefono_incompleto", "telefono_repetido", "estrato_faltante")
# Los que impiden armar el libro: un caso sin llave, con la llave de otro o sin saber si es muestra o respaldo no
# tiene lugar en el barrido ni en Monitoreo.
.MTBC_PROBLEMAS_BLOQUEAN <- c("llave_vacia", "llave_repetida", "origen_desconocido")

# ---- Rondas -----------------------------------------------------------------------------------------------

# Las rondas guardadas de una campaña, normalizadas; sin ninguna, la ronda 1 en curso.
.mtbc_rondas <- function(s, campaign_id) {
  cruda <- .mtel_config_cruda(s$material_telefonica_config, campaign_id)
  guardadas <- if (is.list(cruda) && is.list(cruda$rondas)) cruda$rondas else list()
  rondas <- list()
  for (r in guardadas) {
    if (!is.list(r)) next
    n <- suppressWarnings(as.integer(.mtf_txt(r$numero)))
    if (is.na(n) || n < 1L || as.character(n) %in% names(rondas)) next
    rondas[[as.character(n)]] <- list(numero = n, estado = if (identical(.mtf_txt(r$estado), "cerrada")) "cerrada" else "en_curso",
                                      creada = .mtf_txt(r$creada), base = if (is.list(r$base)) r$base else NULL)
  }
  if (!length(rondas)) return(list(list(numero = 1L, estado = "en_curso", creada = "", base = NULL)))
  unname(rondas[order(vapply(rondas, `[[`, 0L, "numero"))])
}

# La ronda en curso: la última abierta o, si todas están cerradas, la última.
.mtbc_ronda_actual <- function(rondas) {
  abiertas <- Filter(function(r) identical(r$estado, "en_curso"), rondas)
  (if (length(abiertas)) abiertas[[length(abiertas)]] else rondas[[length(rondas)]])$numero
}

.mtbc_rondas_publicas <- function(rondas) {
  lapply(rondas, function(r) list(numero = r$numero, estado = r$estado, creada = r$creada, con_base = !is.null(r$base)))
}

# Escribe las rondas en la configuración cruda de la campaña sin tocar lo demás (ni la revisión: el PUT de la
# configuración conserva las rondas y no compite con ellas). Marca el proyecto sin guardar.
.mtbc_rondas_guardar <- function(sid, campaign_id, rondas) {
  s <- session_get(sid)
  cruda <- .mtel_config_cruda(s$material_telefonica_config, campaign_id)
  guardado <- if (is.list(cruda)) cruda[setdiff(names(cruda), c("schema", "por_campana"))] else list()
  guardado$campaign_id <- campaign_id
  guardado$rondas <- lapply(rondas, function(r) Filter(Negate(is.null), r))
  session_set(sid, "material_telefonica_config", .mtel_config_con(s$material_telefonica_config, campaign_id, guardado))
}

# La ronda pedida (o la en curso, sin pedirla). Una que no existe es 404 con las que sí.
.mtbc_ronda <- function(rondas, ronda) {
  pedida <- .mtf_txt(ronda)
  n <- if (nzchar(pedida)) suppressWarnings(as.integer(pedida)) else .mtbc_ronda_actual(rondas)
  i <- if (is.na(n)) NA_integer_ else match(n, vapply(rondas, `[[`, 0L, "numero"))
  if (is.na(i)) {
    stop_api(404, "E_COLLECTION_TELEFONICA_RONDA_NO_EXISTE", sprintf("La campaña no tiene la ronda %s.", pedida),
             details = list(ronda = pedida, rondas = lapply(rondas, `[[`, "numero")))
  }
  list(indice = i, ronda = rondas[[i]])
}

#' Abre la ronda siguiente de una campaña telefónica: cierra la anterior y sigue con la misma configuración. La
#' base del cliente no se copia: se sube la de la ronda nueva.
#' @keywords internal
collection_telefonica_rondas_nueva <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  antes <- .mtbc_rondas(s, hit$entry$id)
  rondas <- lapply(antes, function(r) { r$estado <- "cerrada"; r })
  siguiente <- max(vapply(rondas, `[[`, 0L, "numero")) + 1L
  rondas[[length(rondas) + 1L]] <- list(numero = siguiente, estado = "en_curso", creada = .collection_now_iso(), base = NULL)
  .mtbc_rondas_guardar(sid, hit$entry$id, rondas)
  .mtbc_olvidar_cantidades(sid, hit$entry$id, antes[[length(antes)]]$base)
  collection_telefonica_config_get(sid, hit$entry$id)
}

# Los casos que salieron de una base se van con ella: la ronda nueva, o la que se quedó sin base, decía tener los 1,000
# de la anterior y la campaña parecía lista. Lo que el analista declaró a mano se conserva.
.mtbc_olvidar_cantidades <- function(sid, campaign_id, base) {
  cfg <- .mtel_config(session_get(sid), campaign_id)
  if (is.null(base) || !.mtbc_cantidades_de_la_base(cfg, list(list(base = base))) || (cfg$muestra + cfg$backup) == 0L) return(invisible())
  collection_telefonica_config_put(sid, campaign_id, muestra = 0L, backup = 0L)
  invisible()
}

#' Quita la ronda en curso y vuelve a abrir la anterior. Solo mientras no tiene base: con casos, sería perderlos.
#' @keywords internal
collection_telefonica_rondas_quitar <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  rondas <- .mtbc_rondas(s, hit$entry$id)
  n <- length(rondas)
  ultima <- rondas[[n]]
  if (n < 2L || !identical(ultima$estado, "en_curso") || !is.null(ultima$base)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_RONDA_EN_USO",
             if (n < 2L) "La campaña tiene una sola ronda." else sprintf("La ronda %d ya tiene su base: quita primero la base del cliente.", ultima$numero),
             details = list(ronda = ultima$numero))
  }
  rondas <- rondas[-n]
  rondas[[n - 1L]]$estado <- "en_curso"
  .mtbc_rondas_guardar(sid, hit$entry$id, rondas)
  cfg <- .mtel_config(session_get(sid), hit$entry$id)
  base <- rondas[[n - 1L]]$base
  if (!is.null(base) && (cfg$muestra + cfg$backup) == 0L) {
    .mtbc_declarar_desde_base(sid, hit$entry$id, cfg, list(muestra = as.integer(base$muestra), backup = as.integer(base$respaldo)))
  }
  collection_telefonica_config_get(sid, hit$entry$id)
}

# ---- Store en la sesión ------------------------------------------------------------------------------------

.mtbc_path <- function(s, campaign_id, ronda) {
  file.path(s$dir, .MTBC_DIR, campaign_id, paste0(as.integer(ronda), ".rds"))
}

.mtbc_store_ok <- function(store) {
  is.list(store) && identical(.mtf_txt(store$schema), .MTBC_SCHEMA) && is.data.frame(store$filas) &&
    is.list(store$resumen)
}

.mtbc_store_leer <- function(s, campaign_id, ronda) {
  path <- .mtbc_path(s, campaign_id, ronda)
  if (is.null(s$dir) || !file.exists(path)) return(NULL)
  store <- tryCatch(readRDS(path), error = function(e) NULL)
  if (.mtbc_store_ok(store)) store else NULL
}

# ---- Lectura del Excel ---------------------------------------------------------------------------------------

.mtbc_ilegible <- function(mensaje, details = NULL) {
  stop_api(422, "E_COLLECTION_TELEFONICA_BASE_CLIENTE_ILEGIBLE", mensaje, details = details)
}

# Origen normalizado: "muestra", "respaldo" o NA si no es ninguno.
.mtbc_origen <- function(x) {
  k <- .mbb_clave_col(ifelse(is.na(x), "", x))
  ifelse(k == "muestra", "muestra", ifelse(k %in% c("respaldo", "backup"), "respaldo", NA_character_))
}

# Las columnas del Excel que pide la campaña, buscadas por nombre. Llave, al menos un teléfono y, si la campaña usa
# respaldo, Origen son obligatorias (sin ellas no hay casos que llamar): si falta una, 422 con su nombre. Sin
# respaldo, Origen ya viene agregada como muestra (`.mtbc_origen_por_defecto`). Los estratos que faltan son un
# problema de lectura, no un error: se listan.
.mtbc_mapeo <- function(nombres, cfg) {
  llave <- .mbb_columna_marco(nombres, cfg$llave)
  origen <- .mbb_columna_marco(nombres, .MTBC_ORIGEN)
  clave <- .mbb_clave_col(nombres)
  es_tel <- grepl("^telefono[0-9]+$", clave)
  telefonos <- nombres[es_tel][order(as.integer(sub("^telefono", "", clave[es_tel])))]
  faltan <- c(if (is.na(llave)) sprintf("\"%s\" (el código del caso)", cfg$llave),
              if (is.na(origen)) "\"Origen\" (muestra o respaldo; si la ronda no usa respaldo, elige Solo muestra)",
              if (!length(telefonos)) "\"Teléfono 1\"")
  if (length(faltan)) {
    mensaje <- sprintf("Al Excel le falta %s %s.", if (length(faltan) == 1L) "la columna" else "las columnas",
                       paste(faltan, collapse = ", "))
    # Si el Excel trae una columna con cara de llave ("Código de usuario", "ID"), lo más probable es que la llave
    # declarada no sea la de esta base: se dice cuál y dónde se cambia.
    candidata <- if (is.na(llave)) .mtbc_llave_candidata(nombres) else NA_character_
    if (!is.na(candidata)) {
      mensaje <- sprintf("%s Si el código es \"%s\", se elige al subir el Excel.", mensaje, candidata)
    }
    .mtbc_ilegible(mensaje, details = list(faltantes = as.list(faltan), columnas = as.list(nombres),
                                           llave_sugerida = if (is.na(candidata)) NULL else candidata))
  }
  estratos <- .mbp_textos(cfg$estratos)
  estratos_col <- stats::setNames(vapply(estratos, function(e) .mbb_columna_marco(nombres, e), ""), estratos)
  nombre <- .mbb_columna_marco(nombres, "Nombre")
  usadas <- c(llave, origen, telefonos, nombre, estratos_col)
  list(llave = llave, origen = origen, telefonos = telefonos, nombre = nombre, estratos = estratos_col,
       otras = setdiff(nombres, usadas[!is.na(usadas)]))
}

# La primera columna del Excel que parece una llave: su nombre empieza con "codigo", "cod" o "id".
.mtbc_llave_candidata <- function(nombres) {
  clave <- .mbb_clave_col(nombres)
  hay <- grepl("^(codigo|cod|id)", clave) & !grepl("^telefono", clave)
  if (any(hay)) nombres[which(hay)[[1L]]] else NA_character_
}

.mtbc_problema <- function(tipo, filas, detalle) list(tipo = tipo, filas = as.list(as.integer(filas)), detalle = detalle)

# Los problemas de lectura, uno por tipo con las filas del Excel que lo tienen. `fila`: el número de cada fila en la
# hoja; una base guardada antes de tenerlo se leyó con el encabezado en la fila 1.
.mtbc_problemas <- function(df, m, fila = NULL) {
  fila <- fila %||% (seq_len(nrow(df)) + 1L)
  llave <- df[[m$llave]]
  vacia <- is.na(llave)
  repetida <- !vacia & (duplicated(llave) | duplicated(llave, fromLast = TRUE))
  origen <- .mtbc_origen(df[[m$origen]])
  tel <- lapply(m$telefonos, function(k) .mtbc_telefono_limpio(df[[k]]))
  sin_tel <- Reduce(`&`, lapply(tel, function(v) is.na(v) | !nzchar(v)))
  no_num <- Reduce(`|`, lapply(tel, function(v) !is.na(v) & nzchar(v) & !grepl("^[0-9]+$", v)))
  # Un fijo sin código de ciudad tiene 6 o 7 dígitos; con el prefijo de otro país, hasta 15.
  largo <- Reduce(`|`, lapply(tel, function(v) !is.na(v) & grepl("^([0-9]{1,5}|[0-9]{16,})$", v)))
  tel_rep <- .mtbc_telefono_repetido(tel)
  out <- list(
    if (any(vacia)) .mtbc_problema("llave_vacia", fila[vacia], sprintf("Sin valor en \"%s\", el código del caso.", m$llave)),
    if (any(repetida)) .mtbc_problema("llave_repetida", fila[repetida],
                                      sprintf("El mismo valor de \"%s\" está en más de una fila.", m$llave)),
    if (anyNA(origen)) .mtbc_problema("origen_desconocido", fila[is.na(origen)],
                                      "\"Origen\" no dice muestra ni respaldo."),
    if (any(sin_tel)) .mtbc_problema("sin_telefono", fila[sin_tel], "Ninguna columna de teléfono tiene un número."),
    if (any(no_num)) .mtbc_problema("telefono_no_numerico", fila[no_num],
                                    "Un teléfono tiene caracteres que no son dígitos (sin contar espacios, guiones ni +51)."),
    if (any(largo)) .mtbc_problema("telefono_incompleto", fila[largo], "Un teléfono tiene menos de 6 dígitos o más de 15."),
    # No impide armar el libro (dos casos pueden compartir el teléfono de un hogar), pero el operador llamaría dos
    # veces al mismo número o una encuesta quedaría a nombre del caso equivocado.
    if (any(tel_rep)) .mtbc_problema("telefono_repetido", fila[tel_rep], "El mismo teléfono está en más de un caso.")
  )
  faltan <- names(m$estratos)[is.na(m$estratos)]
  c(Filter(Negate(is.null), out),
    lapply(faltan, function(e) .mtbc_problema("estrato_faltante", integer(0),
                                              sprintf("Falta la columna \"%s\", un estrato de la campaña.", e))))
}

# Filas con un teléfono que también está en otra fila (en cualquier columna de teléfono). Repetirlo dentro de la
# misma fila no cuenta: es el mismo caso.
.mtbc_telefono_repetido <- function(tel) {
  n <- length(tel[[1]] %||% character(0))
  if (!n) return(logical(0))
  largo <- data.frame(fila = rep(seq_len(n), length(tel)), num = unlist(tel, use.names = FALSE), stringsAsFactors = FALSE)
  largo <- unique(largo[!is.na(largo$num) & nzchar(largo$num), , drop = FALSE])
  filas_por_num <- tapply(largo$fila, largo$num, length)
  repetidos <- names(filas_por_num)[filas_por_num > 1L]
  seq_len(n) %in% largo$fila[largo$num %in% repetidos]
}

# Las primeras filas con los nombres de columna del libro de barrido, tal como entran a él.
.mtbc_vista_previa <- function(df, m, cfg) {
  n <- min(nrow(df), .MTBC_VISTA_PREVIA)
  if (!n) return(list())
  cols <- c(stats::setNames(m$llave, cfg$llave), stats::setNames(m$origen, .MTBC_ORIGEN),
            if (!is.na(m$nombre)) stats::setNames(m$nombre, "Nombre"),
            stats::setNames(m$telefonos, paste("Teléfono", sub("^telefono", "", .mbb_clave_col(m$telefonos)))),
            m$estratos[!is.na(m$estratos)])
  origen <- .mtbc_origen(df[[m$origen]])
  lapply(seq_len(n), function(i) {
    fila <- lapply(names(cols), function(k) {
      v <- df[[cols[[k]]]][[i]]
      if (identical(k, .MTBC_ORIGEN) && !is.na(origen[[i]])) v <- .MBP_ORIGEN[[if (origen[[i]] == "muestra") 1L else 2L]]
      if (is.na(v)) "" else v
    })
    stats::setNames(fila, names(cols))
  })
}

# Lo que se lee de un Excel: el resumen público (con problemas y vista previa) y la metadata del estado.
.mtbc_analizar <- function(df, cfg, filas_excel = NULL) {
  m <- .mtbc_mapeo(names(df), cfg)
  origen <- .mtbc_origen(df[[m$origen]])
  problemas <- .mtbc_problemas(df, m, filas_excel)
  list(filas = nrow(df), muestra = sum(origen %in% "muestra"), respaldo = sum(origen %in% "respaldo"),
       llave = m$llave, telefonos = as.list(m$telefonos), estratos = as.list(unname(m$estratos[!is.na(m$estratos)])),
       otras_columnas = as.list(m$otras), problemas = problemas, vista_previa = .mtbc_vista_previa(df, m, cfg))
}

# Quita el Excel subido del file store: sus filas quedan solo en el store de la base del cliente, nunca como un
# input más del `.pulso`. Se llama también cuando la lectura falla.
.mtbc_soltar_upload <- function(sid, file_id) {
  s <- session_get(sid)
  meta <- s$files[[file_id]]
  if (is.null(meta) || !identical(meta$kind, .MTBC_KIND_UPLOAD)) return(invisible(FALSE))
  if (!is.null(meta$path)) unlink(meta$path, force = TRUE)
  files <- s$files
  files[[file_id]] <- NULL
  session_set(sid, "files", files)
  invisible(TRUE)
}

#' Lee el Excel subido con la base del cliente de una ronda, lo valida y lo guarda en la sesión.
#'
#' `usos` (columna del Excel -> para qué se usa) configura la campaña con lo que trae el Excel y lo lee en el mismo
#' paso (collection_telefonica_base_cliente_usos.R). Sin `file_id`, los usos se aplican a la base que la ronda ya
#' tiene: así se corrige una columna sin volver a subir el archivo. `hoja` elige la hoja del Excel; sin ella, la que
#' trae los contactos.
#' @keywords internal
collection_telefonica_base_cliente_subir <- function(sid, campaign_id = NULL, ronda = NULL, file_id = NULL,
                                                    columnas = NULL, usos = NULL, hoja = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  con_usos <- length(usos) > 0L
  excel <- .mtbc_excel(sid, file_id, opcional = con_usos)
  if (!is.null(excel)) on.exit(.mtbc_soltar_upload(sid, excel$file_id), add = TRUE)
  rondas <- .mtbc_rondas(s, hit$entry$id)
  r <- .mtbc_ronda(rondas, ronda)
  if (identical(r$ronda$estado, "cerrada")) {
    stop_api(409, "E_COLLECTION_TELEFONICA_RONDA_CERRADA",
             sprintf("La ronda %d está cerrada: la base del cliente se sube a la ronda en curso.", r$ronda$numero),
             details = list(ronda = r$ronda$numero, ronda_actual = .mtbc_ronda_actual(rondas)))
  }
  cfg <- .mtel_config(s, hit$entry$id)
  tabla <- .mtbc_tabla(s, hit$entry$id, r$ronda$numero, excel, hoja)
  if (!is.null(excel) && .MTBC_CODIGO_NUMERADO %in% names(usos) && !.MTBC_CODIGO_NUMERADO %in% names(tabla$df)) {
    tabla$df <- .mtbc_con_codigo_numerado(tabla$df, r$ronda$numero)
  }
  # Lo elegido en la pantalla se aplica antes de leer: los usos de todas las columnas, o solo el emparejamiento de
  # las que pide la campaña (collection_telefonica_base_cliente_columnas.R).
  aplicado <- if (con_usos) .mtbc_aplicar_usos(tabla$df, usos, cfg, nueva = !is.null(excel))
              else .mtbc_aplicar_columnas(tabla$df, columnas, cfg)
  leida_con <- cfg
  leida_con[names(aplicado$cambio)] <- aplicado$cambio
  origen <- .mtbc_origen_por_defecto(aplicado$df, leida_con)
  resumen <- .mtbc_analizar(origen$df, leida_con, tabla$filas_excel)
  casos <- if (.mtbc_cantidades_de_la_base(cfg, rondas)) list(muestra = resumen$muestra, backup = resumen$respaldo) else list()
  # Con usos, la configuración se guarda antes que la base: si no se admite, no queda ninguna de las dos.
  if (con_usos) do.call(collection_telefonica_config_put, c(list(sid, hit$entry$id), aplicado$cambio, casos))
  resumen <- c(list(ronda = r$ronda$numero), tabla$origen,
               list(leida_en = .collection_now_iso(), avisos = as.list(c(tabla$avisos, aplicado$avisos)), origen_supuesto = origen$supuesto,
                    columnas_emparejadas = .mtbc_emparejadas(aplicado$emparejadas, tabla$emparejadas_antes)), resumen)
  store <- list(schema = .MTBC_SCHEMA, campaign_id = hit$entry$id, ronda = r$ronda$numero, filas = origen$df,
                filas_excel = tabla$filas_excel, resumen = resumen)
  path <- .mtbc_path(s, hit$entry$id, r$ronda$numero)
  dir.create(dirname(path), recursive = TRUE, showWarnings = FALSE)
  saveRDS(store, path)
  rondas[[r$indice]]$base <- .mtbc_metadata(resumen)
  .mtbc_rondas_guardar(sid, hit$entry$id, rondas)
  declarados <- if (con_usos) length(casos) > 0L else .mtbc_declarar_desde_base(sid, hit$entry$id, cfg, casos)
  c(list(ok = TRUE, disponible = TRUE, declarados_desde_base = declarados), resumen)
}

# El Excel subido, o NULL si no se pide uno (`opcional`: se trabaja sobre la base que la ronda ya tiene).
.mtbc_excel <- function(sid, file_id, opcional = FALSE) {
  fid <- .mtf_txt(file_id)
  if (!nzchar(fid)) {
    if (opcional) return(NULL)
    .mtbc_ilegible("Falta el Excel subido (file_id).")
  }
  meta <- get_file(sid, fid)
  if (!identical(meta$kind, .MTBC_KIND_UPLOAD)) {
    .mtbc_ilegible("Ese archivo no se subió como base del cliente.", details = list(kind = meta$kind))
  }
  c(meta, list(file_id = fid))[c("file_id", "path", "ext", "original_name")]
}

# Las filas por leer: las del Excel subido o, sin él, las de la base que la ronda ya tiene.
.mtbc_tabla <- function(s, campaign_id, ronda, excel, hoja = NULL) {
  if (!is.null(excel)) {
    t <- .mtbc_leer_tabla(excel$path, excel$ext %||% tools::file_ext(excel$original_name %||% ""), as.numeric(file.size(excel$path)), hoja)
    return(list(df = t$df, filas_excel = t$filas_excel, avisos = t$avisos, hojas = t$hojas, emparejadas_antes = list(),
                origen = list(archivo = .mtf_txt(excel$original_name), hoja = t$hoja,
                              huella = paste0("sha256:", tolower(digest::digest(file = excel$path, algo = "sha256"))))))
  }
  store <- .mtbc_store_leer(s, campaign_id, ronda)
  if (is.null(store)) .mtbc_ilegible("La ronda no tiene una base del cliente: sube el Excel.")
  df <- store$filas
  # El Origen que se agregó por falta de la columna no es del Excel.
  if (isTRUE(store$resumen$origen_supuesto)) df[[.MTBC_ORIGEN]] <- NULL
  list(df = df, filas_excel = store$filas_excel, avisos = unlist(store$resumen$avisos), hojas = character(0),
       emparejadas_antes = store$resumen$columnas_emparejadas %||% list(),
       origen = store$resumen[c("archivo", "hoja", "huella")])
}

# De qué columna del Excel salió cada una, también cuando la base se corrige: "Celular" pasó a "Teléfono 1" al
# subirla y ese nombre se sigue diciendo mientras la columna conserve su uso.
.mtbc_emparejadas <- function(ahora, antes) {
  nombre_en_excel <- function(k) {
    a <- Find(function(e) identical(e$columna, k), antes)
    if (is.null(a)) k else a$del_excel
  }
  ahora <- lapply(ahora, function(e) { e$del_excel <- nombre_en_excel(e$del_excel); e })
  tomadas <- c(vapply(ahora, `[[`, "", "columna"), vapply(ahora, `[[`, "", "del_excel"))
  c(ahora, Filter(function(e) !e$columna %in% tomadas && !e$del_excel %in% tomadas, antes))
}

# Las cantidades de la campaña salen de su base mientras el analista no declare otras a mano: la campaña decía
# "Casos de muestra 0, Respaldo 0" con una base de 200 y 40 (flujo entre módulos, 09-12).
.mtbc_declarar_desde_base <- function(sid, campaign_id, cfg, casos) {
  if (!length(casos) || (casos$muestra + casos$backup) == 0L) return(FALSE)
  if (identical(as.integer(casos$muestra), cfg$muestra) && identical(as.integer(casos$backup), cfg$backup)) return(FALSE)
  # Si la configuración no admite esos casos (otra regla de la plantilla), se queda como estaba: la base ya se guardó.
  tryCatch({
    collection_telefonica_config_put(sid, campaign_id, muestra = casos$muestra, backup = casos$backup)
    TRUE
  }, api_error = function(e) FALSE)
}

# Lo que va al estado: conteos, nombres de columna, archivo, huella y fecha. Nada de las filas.
.mtbc_metadata <- function(resumen) {
  tipos <- vapply(resumen$problemas, `[[`, "", "tipo")
  c(resumen[c("archivo", "hoja", "huella", "leida_en", "filas", "muestra", "respaldo", "llave", "telefonos", "estratos",
              "otras_columnas", "origen_supuesto", "columnas_emparejadas")],
    list(problemas = as.list(stats::setNames(vapply(resumen$problemas, function(p) length(p$filas), 0L), tipos))))
}

.mtbc_sin_base <- function(ronda, motivo) list(ok = TRUE, disponible = FALSE, ronda = ronda, motivo = motivo)

#' El resumen de la base del cliente de una ronda (lectura pura); sin base, la causa.
#' @keywords internal
collection_telefonica_base_cliente_get <- function(sid, campaign_id = NULL, ronda = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  r <- .mtbc_ronda(.mtbc_rondas(s, hit$entry$id), ronda)$ronda
  store <- .mtbc_store_leer(s, hit$entry$id, r$numero)
  if (!is.null(store)) return(c(list(ok = TRUE, disponible = TRUE), store$resumen))
  if (!is.null(r$base)) {
    return(.mtbc_sin_base(r$numero, sprintf("La base del cliente de la ronda %d (%s) no está en este proyecto: vuelve a subirla.",
                                            r$numero, .mtf_txt(r$base$archivo))))
  }
  .mtbc_sin_base(r$numero, "La ronda no tiene una base del cliente.")
}

#' Quita la base del cliente de una ronda (la acción explícita "Quitar la base del cliente").
#' @keywords internal
collection_telefonica_base_cliente_quitar <- function(sid, campaign_id = NULL, ronda = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  rondas <- .mtbc_rondas(s, hit$entry$id)
  r <- .mtbc_ronda(rondas, ronda)
  unlink(.mtbc_path(s, hit$entry$id, r$ronda$numero), force = TRUE)
  if (!is.null(r$ronda$base)) {
    rondas[[r$indice]]$base <- NULL
    .mtbc_rondas_guardar(sid, hit$entry$id, rondas)
    if (identical(r$ronda$estado, "en_curso")) .mtbc_olvidar_cantidades(sid, hit$entry$id, r$ronda$base)
  }
  .mtbc_sin_base(r$ronda$numero, "La ronda no tiene una base del cliente.")
}

# ---- Formato --------------------------------------------------------------------------------------------------

# Las columnas del formato: las que pide el barrido con la configuración de la campaña (Origen, solo con respaldo).
.mtbc_columnas_formato <- function(cfg) {
  vapply(.mtbc_columnas_pedidas(cfg), `[[`, "", "columna")
}

#' El formato en Excel de la base del cliente: solo encabezados y la lista de Origen. Sin datos personales.
#' @keywords internal
collection_telefonica_base_cliente_formato <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  cols <- .mtbc_columnas_formato(.mtel_config(s, hit$entry$id))
  wb <- openxlsx::createWorkbook()
  openxlsx::addWorksheet(wb, .MTBC_HOJA)
  openxlsx::writeData(wb, .MTBC_HOJA, as.data.frame(stats::setNames(rep(list(character(0)), length(cols)), cols),
                                                     check.names = FALSE),
                      headerStyle = openxlsx::createStyle(textDecoration = "bold", border = "Bottom"))
  openxlsx::freezePane(wb, .MTBC_HOJA, firstRow = TRUE)
  openxlsx::setColWidths(wb, .MTBC_HOJA, cols = seq_along(cols), widths = pmax(14, nchar(cols) + 4))
  if (.MTBC_ORIGEN %in% cols) {
    openxlsx::dataValidation(wb, .MTBC_HOJA, cols = match(.MTBC_ORIGEN, cols), rows = 2:(.MTBC_MAX_FILAS + 1L),
                             type = "list", value = sprintf("\"%s\"", paste(.MTBC_ORIGEN_FORMATO, collapse = ",")))
  }
  path <- tempfile(fileext = ".xlsx")
  openxlsx::saveWorkbook(wb, path, overwrite = TRUE)
  # Que lo abra cualquier lector, no solo Excel: openxlsx deja relaciones a dibujos que no escribe (openpyxl no abre
  # el archivo) y el rango "A1" en cada hoja (openpyxl en solo lectura ve una celda).
  xlsx_quitar_relaciones_huerfanas(path)
  xlsx_corregir_dimension(path)
  meta <- entregable_registrar(sid, path, .MTBC_KIND_FORMATO)
  entregable_respuesta(list(ok = TRUE, file_id = meta$file_id, filename = meta$original_name, size = meta$size,
                            columnas = as.list(cols)), meta)
}

# ---- Casos para la base de barrido ------------------------------------------------------------------------------

# La base del cliente de la ronda en curso como fuente de casos de la base de barrido, o NULL si la ronda no tiene.
# Si la ronda declara una base que no está en el proyecto, o la base tiene filas que no pueden ir al libro, se
# dice con su causa: no se cae a la selección de Cálculo en silencio.
.mtbc_fuente <- function(s, campaign_id) {
  rondas <- .mtbc_rondas(s, campaign_id)
  n <- .mtbc_ronda_actual(rondas)
  r <- rondas[[match(n, vapply(rondas, `[[`, 0L, "numero"))]]
  store <- .mtbc_store_leer(s, campaign_id, n)
  if (is.null(store)) {
    if (is.null(r$base)) return(NULL)
    stop_api(409, "E_COLLECTION_BARRIDO_BASE_CLIENTE_AUSENTE",
             sprintf("La base del cliente de la ronda %d no está en este proyecto: vuelve a subirla o quítala.", n),
             details = list(ronda = n))
  }
  bloquean <- Filter(function(p) p$tipo %in% .MTBC_PROBLEMAS_BLOQUEAN, store$resumen$problemas)
  if (length(bloquean)) {
    stop_api(409, "E_COLLECTION_BARRIDO_BASE_CLIENTE_PROBLEMAS",
             sprintf("La base del cliente de la ronda %d tiene filas que no pueden ir al libro: %s", n,
                     paste(vapply(bloquean, function(p) sprintf("%s (%s)", p$detalle, .mtbc_texto_filas(p$filas)), ""),
                           collapse = " ")),
             details = list(ronda = n, problemas = bloquean))
  }
  list(tipo = "base_cliente", ronda = n, filas = store$filas, resumen = store$resumen)
}

.mtbc_texto_filas <- function(filas) {
  f <- unlist(filas)
  if (length(f) == 1L) return(sprintf("fila %d", f))
  extra <- if (length(f) > 5L) sprintf(" y %d más", length(f) - 5L) else ""
  sprintf("filas %s%s", paste(utils::head(f, 5L), collapse = ", "), extra)
}

# Los casos de muestra con su cuota: el valor de la variable de cuota en la base del cliente, por la llave.
.mtbc_muestra_con_cuota <- function(fuente, cfg) {
  df <- fuente$filas
  llave <- .mbb_columna_marco(names(df), cfg$llave)
  if (is.na(llave)) .mtbc_columna_faltante(cfg$llave, names(df))
  muestra <- .mtbc_origen(df[[.mbb_columna_marco(names(df), .MTBC_ORIGEN)]]) %in% "muestra"
  ids <- df[[llave]][muestra]
  variable <- cfg$asignacion$variable_cuota
  if (!nzchar(variable)) return(data.frame(id = ids, cuota = rep(.MBR_UNA_CUOTA, length(ids)), stringsAsFactors = FALSE))
  col <- .mbb_columna_marco(names(df), variable)
  if (is.na(col)) .mtbc_columna_faltante(variable, names(df), "la variable de cuota")
  cuota <- df[[col]][muestra]
  cuota[is.na(cuota) | !nzchar(cuota)] <- .MBR_SIN_DATO
  data.frame(id = ids, cuota = cuota, stringsAsFactors = FALSE)
}

.mtbc_columna_faltante <- function(columna, nombres, que = NULL) {
  stop_api(422, "E_COLLECTION_BARRIDO_COLUMNA_FALTANTE",
           sprintf("Falta la columna \"%s\"%s en la base del cliente.", columna, if (is.null(que)) "" else paste0(", ", que, ",")),
           details = list(faltantes = list(columna), columnas_base_cliente = as.list(nombres)))
}

# Lo que saldría de la base del cliente, sin armar el libro.
.mtbc_conteo <- function(fuente, cfg) {
  muestra <- as.integer(fuente$resumen$muestra); respaldo <- as.integer(fuente$resumen$respaldo)
  incluido <- if (isTRUE(cfg$reemplazo)) respaldo else 0L
  list(casos = muestra + incluido, muestra = muestra, respaldo = incluido, respaldo_fuera = respaldo - incluido,
       responsables = length(cfg$responsables))
}

# Los casos del libro desde la base del cliente: la muestra y después el respaldo, cada uno en el orden del Excel;
# las columnas del libro buscadas por nombre; Responsable del reparto por cuota.
.mtbc_casos <- function(fuente, p, cfg) {
  df <- fuente$filas
  col <- .mbp_columnas(p)
  origen_col <- .mbb_columnas_pedidas(p, col, names(df), "la base del cliente")
  origen <- .mtbc_origen(df[[.mbb_columna_marco(names(df), .MTBC_ORIGEN)]])
  incluida <- origen %in% "muestra" | (p$reemplazo & origen %in% "respaldo")
  filas <- which(incluida)
  filas <- filas[order(origen[filas] != "muestra", filas, method = "radix")]
  titular <- origen[filas] == "muestra"
  valores <- stats::setNames(lapply(origen_col, function(k) df[[k]][filas]), names(origen_col))
  nombre_col <- .mbb_columna_marco(names(df), "Nombre")
  llaves <- df[[.mbb_columna_marco(names(df), cfg$llave)]][filas]
  reparto <- .mbb_repartir(.mtbc_muestra_con_cuota(fuente, cfg), cfg)
  responsable <- rep(NA_character_, length(filas))
  responsable[titular] <- reparto$responsable[match(llaves[titular], reparto$ids)]
  armado <- .mbb_filas_libro(p, col, valores, if (is.na(nombre_col)) NULL else df[[nombre_col]][filas], titular,
                             responsable, .mten_codigos(llaves, cfg$numeracion))
  list(df = armado$df, columnas = col, nombre_en_marco = !is.na(nombre_col), reparto = reparto)
}

# ---- `.pulso` ---------------------------------------------------------------------------------------------------

.mtbc_campaign_ids <- function(s) {
  ids <- vapply(.mcamp_telefonica_entries(.mcamp_registry(s)), function(h) as.character(h$entry$id), "")
  ids[vapply(ids, .mcamp_id_ok, NA)]
}

.mtbc_archivos_sesion <- function(s) {
  if (is.null(s$dir)) return(character(0))
  unlist(lapply(.mtbc_campaign_ids(s), function(id) {
    list.files(file.path(s$dir, .MTBC_DIR, id), pattern = "^[0-9]+\\.rds$", full.names = TRUE)
  }), use.names = FALSE) %||% character(0)
}

#' Copia las bases del cliente de la sesión al staging del `.pulso`.
#' @return lista de entradas del manifest (vacía si no hay bases): ruta, campaña, ronda, filas y huella.
#' @keywords internal
.mtbc_pack <- function(s, stage_dir) {
  out <- list()
  for (f in .mtbc_archivos_sesion(s)) {
    store <- tryCatch(readRDS(f), error = function(e) NULL)
    if (!.mtbc_store_ok(store)) {
      message(sprintf("[base_cliente] %s ilegible en la sesión: no se guarda", basename(dirname(f))))
      next
    }
    id <- basename(dirname(f))
    rel <- paste0("files/", .MTBC_DIR, "/", id, "/", basename(f))
    dst <- file.path(stage_dir, rel)
    dir.create(dirname(dst), recursive = TRUE, showWarnings = FALSE)
    file.copy(f, dst, overwrite = TRUE)
    out[[length(out) + 1L]] <- list(path = rel, campaign_id = id, ronda = as.integer(store$ronda),
                                    sensitivity = "personal_data", rows = as.integer(nrow(store$filas)),
                                    sha256 = paste0("sha256:", tolower(digest::digest(file = dst, algo = "sha256"))))
  }
  out
}

#' Devuelve las bases del cliente del `.pulso` (staging descomprimido) a la sesión nueva.
#' @return rutas restauradas (`<campaign_id>/<ronda>.rds`).
#' @keywords internal
.mtbc_unpack <- function(stage_dir, session) {
  dir <- file.path(stage_dir, "files", .MTBC_DIR)
  if (!dir.exists(dir) || is.null(session$dir)) return(character(0))
  # El modo público nunca carga datos personales a disco.
  if (isTRUE(is_public_mode())) return(character(0))
  restored <- character(0)
  for (f in list.files(dir, pattern = "^[0-9]+\\.rds$", full.names = TRUE, recursive = TRUE)) {
    id <- basename(dirname(f))
    store <- if (.mcamp_id_ok(id)) tryCatch(readRDS(f), error = function(e) NULL) else NULL
    if (!.mtbc_store_ok(store)) {
      message(sprintf("[base_cliente] %s ilegible en el .pulso: no se restaura", id))
      next
    }
    dst <- .mtbc_path(session, id, store$ronda)
    dir.create(dirname(dst), recursive = TRUE, showWarnings = FALSE)
    file.copy(f, dst, overwrite = TRUE)
    restored <- c(restored, paste0(id, "/", basename(dst)))
  }
  restored
}

#' Cuántas rondas llevan base del cliente en la sesión (aviso de la barra al guardar).
#' @keywords internal
.mtbc_count <- function(s) {
  if (is.null(s) || is.null(s$dir)) return(0L)
  as.integer(length(tryCatch(.mtbc_archivos_sesion(s), error = function(e) character(0))))
}

#' Anonimizador: vacía `files/base_cliente/` del staging y quita su entrada del manifest.
#' @return número de archivos retirados.
#' @keywords internal
.mtbc_anon_vaciar <- function(stage) {
  dir <- file.path(stage, "files", .MTBC_DIR)
  n <- if (dir.exists(dir)) length(list.files(dir, recursive = TRUE, all.files = TRUE, no.. = TRUE)) else 0L
  unlink(dir, recursive = TRUE, force = TRUE)
  manifest_path <- file.path(stage, "manifest.json")
  if (file.exists(manifest_path)) {
    manifest <- jsonlite::fromJSON(manifest_path, simplifyVector = FALSE)
    if (!is.null(manifest$base_cliente)) {
      manifest$base_cliente <- NULL
      writeLines(jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE), manifest_path)
    }
  }
  as.integer(n)
}

#' Anonimizador: quita la metadata de la base del cliente de cada ronda en el estado (`rondas[].base`: archivo,
#' huella, conteos y columnas). Va con `.mtbc_anon_vaciar`: sin el archivo, la ronda queda sin base y la base de
#' barrido vuelve a la selección de Cálculo; el nombre del Excel no queda en el proyecto.
#' @keywords internal
.mtbc_anon_estado <- function(estado) {
  estado$material_telefonica_entrega <- NULL # las huellas de nombres y teléfonos entregados
  cfg <- estado$material_telefonica_config
  if (!is.list(cfg)) return(estado)
  sin_base <- function(x) {
    if (is.list(x) && is.list(x$rondas)) x$rondas <- lapply(x$rondas, function(r) if (is.list(r)) r[setdiff(names(r), "base")] else r)
    x
  }
  cfg <- sin_base(cfg)
  if (is.list(cfg$por_campana)) cfg$por_campana <- lapply(cfg$por_campana, sin_base)
  estado["material_telefonica_config"] <- list(cfg)
  estado
}

#' Detector de PII: cualquier archivo en `files/base_cliente/` es un hallazgo.
#' @keywords internal
.mtbc_hallazgos <- function(stage) {
  dir <- file.path(stage, "files", .MTBC_DIR)
  files <- if (dir.exists(dir)) list.files(dir, recursive = TRUE, all.files = TRUE, no.. = TRUE) else character(0)
  if (!length(files)) return(NULL)
  data.frame(ruta = paste0("files/", .MTBC_DIR), columna = "(archivo)", tipo = "base_cliente",
             n = length(files), ejemplo = paste(utils::head(files, 3L), collapse = " | "), stringsAsFactors = FALSE)
}

# La semilla por defecto del reparto con base del cliente: sale de su huella, así el reparto no cambia de un día
# a otro mientras la base sea la misma. NA sin base en la ronda en curso.
.mtbc_semilla_de_la_base <- function(s, campaign_id) {
  if (is.null(campaign_id)) return(NA_integer_)
  rondas <- tryCatch(.mtbc_rondas(s, campaign_id), error = function(e) NULL)
  if (is.null(rondas)) return(NA_integer_)
  r <- rondas[[match(.mtbc_ronda_actual(rondas), vapply(rondas, `[[`, 0L, "numero"))]]
  huella <- sub("^sha256:", "", .mtf_txt(r$base$huella))
  if (!nzchar(huella)) return(NA_integer_)
  as.integer(strtoi(substr(huella, 1L, 7L), 16L))
}

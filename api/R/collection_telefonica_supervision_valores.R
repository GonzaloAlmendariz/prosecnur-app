# collection_telefonica_supervision_valores.R — los datos del barrido con que sale la base del supervisor en Excel.
#
# El supervisor vuelve a llamar: necesita el nombre, los teléfonos y lo que anotó el operador. La base salía con esas
# columnas vacías, para completarlas a mano. Salen llenas de dos fuentes, cruzadas por el código del caso:
#   1. La hoja Barrido según la última lectura de Monitoreo, que trae el status y lo que el operador corrigió.
#   2. Los casos de la campaña en Material, solo para las columnas que el operador no llena.
# Una columna sin ningún valor se devuelve fuera de la lista y sigue saliendo vacía. El Sheets no pasa por aquí: sus
# columnas citan el barrido con fórmulas.

# Filas de la hoja Barrido leídas por Monitoreo para una campaña, con su código. NULL sin lectura o sin la columna.
.mtsv_hoja <- function(s, entry, llave) {
  data <- .mtca_datos_de_monitoreo(s)
  if (is.null(data)) return(NULL)
  h <- data[.monitoreo_report_role_mask(data, "barrido"), , drop = FALSE]
  publico <- .mtf_txt((entry$relacion %||% list())$publico)
  if (nzchar(publico) && nrow(h)) {
    actor <- vapply(as.character(.monitoreo_source_declared_actor_values(h)), .monitoreo_actor_key, "")
    h <- h[actor == .monitoreo_actor_key(publico), , drop = FALSE]
  }
  k <- .mbb_columna_marco(names(h), llave)
  if (!nrow(h) || is.na(k)) return(NULL)
  list(df = h, llave = trimws(as.character(h[[k]])))
}

# La columna de la hoja con la que Monitoreo nombró los casos del corte: el código del caso o "Cod pulso", el correlativo
# que todo libro armado aquí lleva primero. La base se encabeza y se busca por esa columna; con la otra, el código
# quedaba mal rotulado y las fórmulas del Sheets no encontraban a nadie.
.mtsv_columna_del_codigo <- function(s, entry, llave, casos) {
  hoja <- .mtsv_hoja(s, entry, llave)
  llaves <- trimws(vapply(casos, function(c) .mtf_txt(c$llave), ""))
  if (is.null(hoja) || !.MBP_COD_PULSO %in% names(hoja$df) || any(llaves %in% hoja$llave)) return(llave)
  if (any(llaves %in% trimws(as.character(hoja$df[[.MBP_COD_PULSO]])))) .MBP_COD_PULSO else llave
}

# Los valores de `columna` para `llaves`; "" donde la fuente no tiene el caso o el dato.
.mtsv_columna <- function(fuente, columna, llaves) {
  if (is.null(fuente) || !columna %in% names(fuente$df)) return(rep("", length(llaves)))
  v <- fuente$df[[columna]]
  v <- if (inherits(v, c("Date", "POSIXt"))) format(v, "%d/%m/%Y") else trimws(as.character(v))
  v <- v[match(llaves, fuente$llave, incomparables = "")]
  v[is.na(v)] <- ""
  v
}

# Columna → valores, en el orden de `casos`. `columnas`: las elegidas del barrido. El atributo `origen` dice de dónde
# salieron, para el Léeme.
.mts_valores_del_barrido <- function(sid, s, entry, columnas, casos, columna_codigo = NULL) {
  columnas <- as.character(columnas)
  if (!length(columnas) || !length(casos)) return(list())
  cfg <- .mtrv_config(sid, s, entry)
  llaves <- trimws(vapply(casos, function(c) .mtf_txt(c$llave), ""))
  hoja <- .mtsv_hoja(s, entry, cfg$llave)
  if (!is.null(hoja) && identical(columna_codigo, .MBP_COD_PULSO)) {
    # Del correlativo de la hoja al código del caso, que es el que tienen la hoja y la base de la campaña.
    llaves <- hoja$llave[match(llaves, trimws(as.character(hoja$df[[.MBP_COD_PULSO]])))]
    llaves[is.na(llaves)] <- ""
  }
  # Sin base del cliente o con una base que no se puede leer, queda lo que Monitoreo leyó de la hoja.
  propios <- tryCatch(.mtca_casos(sid, s, entry$id, cfg), api_error = function(e) NULL)
  del_operador <- tryCatch(.mbp_columnas(.mtel_parametros(cfg))$campo, api_error = function(e) character(0))
  out <- lapply(stats::setNames(columnas, columnas), function(k) {
    v <- .mtsv_columna(hoja, k, llaves)
    if (k %in% del_operador) return(v)
    base <- .mtsv_columna(propios, k, llaves)
    ifelse(nzchar(v), v, base)
  })
  out <- Filter(function(v) any(nzchar(v)), out)
  leida <- suppressWarnings(as.Date(substr(.mtf_txt(s$monitoreo_snapshot$synced_at), 1L, 10L), format = "%Y-%m-%d"))
  attr(out, "origen") <- if (is.null(hoja)) "de la base de la campaña"
    else if (is.na(leida)) "del barrido que leyó Monitoreo" else sprintf("del barrido que leyó Monitoreo el %s", format(leida, "%d-%m"))
  out
}

# collection_barrido_estado.R — Telefónica › Barrido (revamp de Material v5, ADR 0125 §4):
# qué documento es el barrido de esta campaña, cuándo se construyó su pestaña y si Monitoreo
# ya lo conectó como fuente. Es lectura pura del estado: Material no toca las fuentes de
# Monitoreo, sólo mira si el mismo Sheets está entre ellas.

.mtel_barrido_estado <- function(s, campaign_id) {
  b <- s$material_telefonica_sheets %||% list()
  id <- .mtf_txt(b$spreadsheet_id)
  pestana <- .mtf_txt((b$pestanas %||% list())[[campaign_id]])
  if (!nzchar(id) || !nzchar(pestana)) {
    # Lo que "Usar el Sheets que lee Monitoreo" tomaría (collection_barrido_adoptar.R), para ofrecerlo.
    c_ <- tryCatch(.mba_candidato(s, campaign_id), error = function(e) list(disponible = FALSE))
    return(list(construido = FALSE, url = NULL, pestana = NULL, actualizado_en = NULL,
                conectado_en_monitoreo = FALSE, monitoreo_lo_toma = NULL, del_cliente = FALSE,
                de_monitoreo = if (isTRUE(c_$disponible)) list(url = c_$url, pestana = c_$pestana) else NULL))
  }
  fuentes <- Filter(function(f) is.list(f) && identical(.mtf_txt(f$kind), "google_sheets"),
                    s$monitoreo_sources %||% list())
  # Cuenta como conectada sólo la fuente que apunta a ESTE documento y a la pestaña de ESTA
  # campaña: varias rondas comparten el Sheets, cada una en su pestaña. Una fuente sin pestaña
  # declarada lee la primera hoja, así que no se toma como conexión de ninguna ronda en particular.
  # Una fuente mal formada no debe tumbar la lectura de la campaña: cuenta como «no es esta».
  conectada <- vapply(fuentes, function(f) {
    b <- tryCatch(.monitoreo_sheet_binding(f), error = function(e) list())
    identical(.mtf_txt(b$spreadsheet_id), id) && identical(.mtf_txt(b$sheet_name), pestana)
  }, logical(1))
  cuando <- .mtf_txt(b$actualizado_en)
  list(construido = TRUE, url = sprintf("https://docs.google.com/spreadsheets/d/%s/edit", id),
       pestana = pestana, actualizado_en = if (nzchar(cuando)) cuando else NULL,
       # El Sheets que ya leía Monitoreo, tomado tal cual: la app solo lo lee (collection_barrido_adoptar.R).
       del_cliente = isTRUE(b$del_cliente), de_monitoreo = NULL,
       conectado_en_monitoreo = any(conectada),
       diferencia = if (isTRUE(b$del_cliente)) NULL else .mtel_barrido_diferencia(s, campaign_id),
       # Si Monitoreo lee esta pestaña sin conexión manual ("material"), si gana una conexión manual a otro documento
       # ("otro_documento") o si la pestaña está conectada con otro rol ("otro_papel"): monitoreo_fuente_desde_material.R.
       monitoreo_lo_toma = monitoreo_fuente_material_resolver(s)$por_campana[[campaign_id]] %||% NULL)
}

# La huella del Excel que tiene la ronda en curso, o "" sin base.
.mtel_huella_de_la_base <- function(s, campaign_id) {
  rondas <- .mtbc_rondas(s, campaign_id)
  .mtf_txt(.mtbc_ronda(rondas, NULL)$ronda$base$huella)
}

# En qué difiere el Sheets ya creado del libro que hoy arma la campaña: columnas que le faltan, casos que no caben
# y, si se creó con los casos, que sean de otro Excel. La app no corrige una hoja donde trabaja el equipo, así que un Excel nuevo la deja atrás sin que nada lo diga. NULL si
# son iguales, o si el Sheets se creó antes de que se anotara su forma.
.mtel_barrido_diferencia <- function(s, campaign_id) {
  b <- s$material_telefonica_sheets %||% list()
  forma <- (b$forma %||% list())[[campaign_id]]
  if (!is.list(forma) || !identical(.mtf_txt(forma$spreadsheet_id), .mtf_txt(b$spreadsheet_id))) return(NULL)
  cfg <- .mtel_config(s, campaign_id)
  hoy <- tryCatch({
    p <- .mtel_parametros(cfg, "", 1L)
    setdiff(.mbp_columnas(p)$todas, p$sensibles)
  }, error = function(e) NULL)
  if (is.null(hoy)) return(NULL)
  faltan <- hoy[!.mbb_clave_col(hoy) %in% .mbb_clave_col(unlist(forma$columnas))]
  casos <- cfg$muestra + (if (isTRUE(cfg$reemplazo)) cfg$backup else 0L)
  filas <- suppressWarnings(as.integer(.mtf_txt(forma$filas)))
  caben <- is.na(filas) || casos <= filas
  base <- .mtf_txt(forma$base)
  otra <- nzchar(base) && !identical(base, .mtel_huella_de_la_base(s, campaign_id))
  # Una ronda nueva sigue en el mismo documento: la pestaña creada en la anterior tiene los casos de aquella.
  de_ronda <- suppressWarnings(as.integer(.mtf_txt(forma$ronda)))
  otra_ronda <- !is.na(de_ronda) && !identical(de_ronda, .mtrv_ronda(s, campaign_id))
  if (!length(faltan) && caben && !otra && !otra_ronda) return(NULL)
  list(columnas = as.list(faltan), filas = if (caben) NULL else filas, casos = if (caben) NULL else as.integer(casos),
       otra_base = otra, ronda = if (otra_ronda) de_ronda else NULL)
}

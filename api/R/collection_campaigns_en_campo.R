# collection_campaigns_en_campo.R — Material de campo: lo que Monitoreo ya leyó del campo de cada campaña.
#
# La lista de campañas propone cerrar las etapas anteriores al campo cuando ya hay entrevistas o llamadas. La cifra no
# se calcula aquí: en territorial y aulas es la del Inicio (`.overview_monitoreo_facts`), y en la telefónica, los casos
# de la hoja de llamadas con al menos una llamada (`.mtca_hoja`). Lectura pura: cerrar una etapa lo decide la persona.
#
# `en_campo` por campaña: list(actual, total, unidad, corte), o ausente si el campo no empezó. `total` es 0 sin meta.
# El correo no la lleva: su tarjeta ya muestra cada envío.

.MCEC_FAMILIA <- c(territorial = "territorial", aulas = "aulas_universitarias")

.mcec_de_monitoreo <- function(s, familia) {
  f <- .overview_monitoreo_facts(s, familia)
  if (!is.list(f) || !isTRUE(f$valid > 0L)) return(NULL)
  snap <- if (length(s$monitoreo_snapshot)) s$monitoreo_snapshot else s$monitoreo_aulas_snapshot
  list(actual = f$valid, total = f$target,
       unidad = if (identical(familia, "aulas_universitarias")) "respuestas" else "entrevistas",
       corte = if (isTRUE(f$regenerando)) f$regenerando_desde else .mtf_txt(snap$synced_at))
}

.mcec_de_la_hoja <- function(s, campana, data) {
  hoja <- .mtca_hoja(data, .mtf_txt((campana$relacion %||% list())$publico), .mtel_config(s, campana$id), con_responsable = FALSE)
  if (is.null(hoja) || !any(hoja$llamado)) return(NULL)
  list(actual = sum(hoja$llamado), total = nrow(hoja), unidad = "llamadas", corte = .mtf_txt(s$monitoreo_snapshot$synced_at))
}

# Agrega `en_campo` a las campañas con entrevistas o llamadas. Si una lectura falla, esa campaña queda sin el dato.
.mcec_anotar <- function(s, campaigns) {
  tipos <- vapply(campaigns, function(c) as.character(c$tipo), "")
  data <- if ("telefonica" %in% tipos) tryCatch(.mtca_datos_de_monitoreo(s), error = function(e) NULL)
  lapply(campaigns, function(c) {
    x <- tryCatch({
      if (c$tipo %in% names(.MCEC_FAMILIA)) .mcec_de_monitoreo(s, .MCEC_FAMILIA[[c$tipo]])
      else if (identical(c$tipo, "telefonica") && !is.null(data)) .mcec_de_la_hoja(s, c, data)
    }, error = function(e) NULL)
    if (!is.null(x)) c$en_campo <- x
    c
  })
}

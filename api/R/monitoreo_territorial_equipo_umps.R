# monitoreo_territorial_equipo_umps.R — UMP por encuestador en Control › Equipo (ADR 0149 §5; checklist Z24,
# hallazgos 7 a 10).
#
# Antes, la cifra "UMP" de cada encuestador en Equipo (`production_annulments$responsibles[].umps`) contaba las UMP
# distintas que aparecían en sus casos: una manzana compartida contaba para dos personas, un reemplazo con otro
# número de hoja sumaba una UMP más y una reserva sin uso también contaba. La suma de la columna no era el número de
# UMP del estudio.
#
# Regla (la misma de `monitoreo_territorial_manzana_en_uso()`, que no se duplica aquí): cada UMP se atribuye una sola
# vez, al encuestador asignado en Material a su titular (el reemplazo lo hereda); sin asignación, a quien llenó más
# casos válidos en la manzana en uso. Así:
#   - `umps`: UMP atribuidas a la persona (rutas asignadas, o la observada sin asignación), cada una una vez;
#   - `umps_asignadas` y `umps_observadas`: el desglose por origen;
#   - `umps_con_casos`: la cuenta anterior (UMP distintas en sus casos), para quien quiera ver manzanas tocadas.
# `umps_resumen` (en el payload) cuadra la columna: total = atribuidas a personas de la lista + atribuidas a códigos
# sin fila en Equipo + sin atribuir.
#
# Base y grano: la UMP (titular y sus reemplazos) de la muestra enviada de la fase; nivel estudio.

.mteu_codigo <- function(x) toupper(trimws(as.character(x %||% "")))

#' UMP por encuestador con la atribución única de la manzana en uso. Pura.
#' @param pa el payload `production_annulments` (con `responsibles`).
#' @param uso `advance$manzana_en_uso` (`monitoreo_territorial_manzana_en_uso()`); sin él, `pa` intacto.
#' @return `pa` con `responsibles[].umps` por atribución y `umps_resumen`.
#' @keywords internal
monitoreo_territorial_equipo_umps <- function(pa, uso) {
  if (!is.list(pa) || !is.list(uso) || !length(uso$ump)) return(pa)
  cod_ump <- vapply(uso$ump, function(u) .mteu_codigo(u$encuestador$codigo), "")
  origen <- vapply(uso$ump, function(u) as.character(u$encuestador$origen %||% "sin_dato"), "")
  atribuida <- nzchar(cod_ump) & origen %in% c("asignado", "observado")
  resp <- pa$responsibles %||% list()
  codigos_resp <- character(0)
  pa$responsibles <- lapply(resp, function(r) {
    if (!is.list(r)) return(r)
    cod <- .mteu_codigo(r$pulso_code)
    codigos_resp <<- c(codigos_resp, cod)
    suyas <- atribuida & nzchar(cod) & cod_ump == cod
    r$umps_con_casos <- r$umps
    r$umps <- as.integer(sum(suyas))
    r$umps_asignadas <- as.integer(sum(suyas & origen == "asignado"))
    r$umps_observadas <- as.integer(sum(suyas & origen == "observado"))
    r
  })
  codigos_resp <- unique(codigos_resp[nzchar(codigos_resp)])
  pa$umps_resumen <- list(
    total = length(uso$ump),
    atribuidas = as.integer(sum(atribuida & cod_ump %in% codigos_resp)),
    a_codigos_sin_fila = as.integer(sum(atribuida & !cod_ump %in% codigos_resp)),
    sin_atribuir = as.integer(sum(!atribuida)),
    base = "UMP de la muestra enviada (titular y sus reemplazos), cada una una vez",
    regla = "Encuestador asignado en Material; sin asignación, quien llenó más casos válidos en la manzana en uso",
    nivel = "estudio"
  )
  pa
}

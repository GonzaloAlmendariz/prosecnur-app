# Transporte del corte de acreditación, calculado una vez y guardado con su entrada.
#
# Medido el 2026-12-01 con DCI (56.297 filas, 54.702 contactos): el primer GET
# de Consultas después de abrir tardaba 18 s aunque el corte viniera del caché.
# El tablero sale al navegador con las consultas internas en columnas
# (`.monitoreo_acreditacion_dashboard_para_cliente`), y ese paso (6.4 s de
# transporte, 1.7 s de índices y 3.7 s de gc) se memoriza por la DIRECCIÓN del
# objeto: el corte recién leído del `.pulso`, o el que vuelve del warm start,
# es un objeto nuevo y lo paga entero otra vez.
#
# Aquí el resultado del transporte se guarda dentro de la entrada del caché
# (`cliente`), así que viaja en el `.pulso` y vuelve del warm start con ella.
# Al servir una entrada se siembra el memo con la dirección de su tablero, y la
# respuesta ya no recorre los casos. El transporte depende sólo del tablero y de
# la familia, y la entrada se revalida por clave como siempre: una entrada con
# otro tablero no puede llegar con el transporte de este.

#' Consultas internas en el formato del navegador para un tablero y su familia.
#' @keywords internal
#
#' `version` se sube cada vez que cambia la reparación de caché o el transporte
#' (`.monitoreo_acreditacion_dashboard_para_cliente_calcular` y lo que llama):
#' un transporte guardado con otra versión no se sirve y se recalcula.
.MONITOREO_ACR_CLIENTE_VERSION <- "cliente_v1"

.monitoreo_acr_cliente_calcular <- function(dashboard, family) {
  salida <- .monitoreo_acreditacion_dashboard_para_cliente_calcular(dashboard, family)
  list(
    version = .MONITOREO_ACR_CLIENTE_VERSION,
    family = .monitoreo_scalar(family, ""),
    internal_queries = (salida$acreditacion_reports %||% list())$internal_queries
  )
}

#' ¿Vale la pena guardar el transporte? Sólo si el corte trae casos.
#' @keywords internal
.monitoreo_acr_cliente_aplica <- function(dashboard) {
  is.list(dashboard) && is.list(dashboard$acreditacion_reports) &&
    length((dashboard$acreditacion_reports$internal_queries %||% list())$cases %||% list()) > 0L
}

#' El tablero tal como sale al navegador, armado con el transporte guardado.
#'
#' Hace lo mismo que `.monitoreo_acreditacion_dashboard_para_cliente_calcular`:
#' la reparación de caché sólo toca `internal_queries`, y ese campo entero se
#' reemplaza por el transporte, que se calculó después de reparar.
#' @keywords internal
.monitoreo_acr_cliente_salida <- function(dashboard, cliente) {
  dashboard$acreditacion_reports <- .monitoreo_sin_estado_marco(dashboard$acreditacion_reports)
  dashboard$acreditacion_reports$internal_queries <- cliente$internal_queries
  dashboard
}

#' Deja la salida en el memo de `.monitoreo_acreditacion_dashboard_para_cliente`.
#' @keywords internal
.monitoreo_acr_cliente_sembrar <- function(dashboard, family, salida) {
  direccion <- rlang::obj_address(dashboard)
  entradas <- Filter(function(entrada) {
    !(identical(entrada$family, family) && identical(entrada$direccion, direccion))
  }, .monitoreo_para_cliente_memo$entradas %||% list())
  entradas <- c(list(list(dashboard = dashboard, direccion = direccion, family = family, salida = salida)), entradas)
  .monitoreo_para_cliente_memo$entradas <- utils::head(entradas, .MONITOREO_PARA_CLIENTE_MEMO_MAX)
  invisible(salida)
}

#' Transporte de una entrada para esta familia, o NULL si no lo trae.
#' @keywords internal
.monitoreo_acr_cliente_de_entrada <- function(entry, family) {
  cliente <- if (is.list(entry)) entry$cliente else NULL
  if (!is.list(cliente) || !identical(.monitoreo_scalar(cliente$version, ""), .MONITOREO_ACR_CLIENTE_VERSION) ||
      !identical(.monitoreo_scalar(cliente$family, ""), .monitoreo_scalar(family, ""))) return(NULL)
  cliente
}

#' Agrega el transporte a una entrada recién guardada y siembra el memo.
#'
#' Lo llama `.monitoreo_acr_cache_store` cuando conoce la familia.
#' @keywords internal
.monitoreo_acr_cliente_en_entrada <- function(entry, family) {
  if (!.monitoreo_acr_cliente_aplica(entry$dashboard)) return(entry)
  entry$cliente <- .monitoreo_acr_cliente_calcular(entry$dashboard, family)
  .monitoreo_acr_cliente_sembrar(entry$dashboard, family, .monitoreo_acr_cliente_salida(entry$dashboard, entry$cliente))
  entry
}

#' Sirve una entrada del caché: devuelve su tablero y deja lista su salida.
#'
#' Si la entrada no trae transporte (un `.pulso` guardado antes de esto), se
#' calcula una vez y se escribe en el corte de la sesión, sin marcar el proyecto
#' como editado: el próximo guardado ya lo lleva.
#' @keywords internal
.monitoreo_acr_cache_servir <- function(sid, entry, family) {
  dashboard <- entry$dashboard
  if (!.monitoreo_acr_cliente_aplica(dashboard) || is.null(sid)) return(dashboard)
  cliente <- .monitoreo_acr_cliente_de_entrada(entry, family)
  if (is.null(cliente)) {
    cliente <- .monitoreo_acr_cliente_calcular(dashboard, family)
    s <- session_get(sid, required = FALSE)
    cache <- if (is.list(s)) s$monitoreo_snapshot$acreditacion_report_cache else NULL
    clave <- .monitoreo_scalar(entry$key, "")
    if (is.list(cache) && nzchar(clave) && is.list(cache$entries[[clave]]) &&
        identical(cache$entries[[clave]]$dashboard, dashboard)) {
      s$monitoreo_snapshot$acreditacion_report_cache$entries[[clave]]$cliente <- cliente
      .session_env[[sid]] <- s
    }
  }
  .monitoreo_acr_cliente_sembrar(dashboard, family, .monitoreo_acr_cliente_salida(dashboard, cliente))
  dashboard
}

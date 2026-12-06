# =============================================================================
# graficos_formato_informe.R — el formato del informe elegido en la app (fase 3 del frente de formato)
# =============================================================================
#
# Las fases 2b, 2c y 2d dejaron la línea del pie, el separador de sección y la portada como claves de `presets$base`
# (lamina_pie_linea.R, lamina_seccion_formato.R y lamina_portada_formato.R). La fase 3 las pone en la pestaña Estilo
# del informe: se guardan en `estilo_cliente.formato_informe` (ADR 0094: el estilo del cliente guarda decisiones) y
# viajan con él al guardar un formato. Al armar los presets del export y de la vista previa, cada clave elegida entra
# a `presets$base` salvo que los presets ya la traigan.

.FORMATO_INFORME_COLORES <- c("pie_linea_color", "seccion_color", "portada_fondo", "portada_titulo_color", "portada_acento")
.FORMATO_INFORME_OPCIONES <- list(
  pie_linea = c("si", "no"),
  seccion_estilo = c("ilustracion", "barra", "banda"),
  portada_mayusculas = c("si", "no"),
  portada_logos = c("arriba", "pie")
)
.FORMATO_INFORME_CLAVES <- c(names(.FORMATO_INFORME_OPCIONES), .FORMATO_INFORME_COLORES)

#' Valida `estilo_cliente.formato_informe`: claves conocidas, opciones de su lista y colores en hexadecimal
#' @keywords internal
.ec_formato_informe_validar <- function(v) {
  if (is.null(v)) return(invisible(NULL))
  v <- .as_json_list(v)
  if (is.list(v) && !length(v)) return(invisible(NULL))
  if (!.graficos_is_obj(v)) .ec_bad("\"estilo_cliente.formato_informe\" debe ser un objeto.")
  fuera <- setdiff(names(v), .FORMATO_INFORME_CLAVES)
  if (length(fuera)) .ec_bad("Clave de formato desconocida: ", paste(fuera, collapse = ", "), ".")
  for (k in names(v)) {
    x <- .ec_txt(v[[k]])
    if (k %in% .FORMATO_INFORME_COLORES) {
      if (!grepl("^#?[0-9A-Fa-f]{6}$", x)) .ec_bad("\"formato_informe.", k, "\" debe ser un color como #0072BC; llegó \"", x, "\".")
    } else if (!tolower(x) %in% .FORMATO_INFORME_OPCIONES[[k]]) {
      .ec_bad("\"formato_informe.", k, "\" debe ser ", paste(.FORMATO_INFORME_OPCIONES[[k]], collapse = ", "), "; llegó \"", x, "\".")
    }
  }
  invisible(NULL)
}

#' Las claves elegidas, como lista plana de textos (vacía si no hay nada o si no valida)
#' @keywords internal
.graficos_formato_informe_de <- function(estilo_cliente) {
  v <- .as_json_list((.as_json_list(estilo_cliente) %||% list())$formato_informe)
  if (!.graficos_is_obj(v) || !length(v)) return(list())
  ok <- tryCatch({ .ec_formato_informe_validar(v); TRUE }, api_error = function(e) {
    warning(sprintf("Se descartó \"estilo_cliente.formato_informe\" guardado: %s", conditionMessage(e)), call. = FALSE)
    FALSE
  })
  if (!ok) return(list())
  lapply(v[intersect(names(v), .FORMATO_INFORME_CLAVES)], .ec_txt)
}

#' Presets con el formato del informe: cada clave elegida entra a `presets$base` si los presets no la traen
#'
#' Sirve para la forma plana del JSON (`base$<clave>`) y para la construida (`base$args$<clave>`), que es la que leen las
#' funciones de cada fase con `.graficos_formato_base_clave`.
#' @param presets Presets del informe.
#' @param estilo_cliente `cfg$estilo_cliente`.
#' @keywords internal
.graficos_formato_informe_presets <- function(presets, estilo_cliente) {
  fi <- .graficos_formato_informe_de(estilo_cliente)
  if (!length(fi)) return(presets)
  if (!is.list(presets)) presets <- list()
  b <- if (is.list(presets$base)) presets$base else list()
  for (k in names(fi)) {
    ya <- b[[k]] %||% (if (is.list(b$args)) b$args[[k]] else NULL)
    if (is.null(ya)) b[[k]] <- fi[[k]]
  }
  presets$base <- b
  presets
}

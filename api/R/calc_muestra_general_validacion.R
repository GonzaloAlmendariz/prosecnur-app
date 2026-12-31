# Un parámetro fuera de rango no se corrige en silencio.
#
# `.cm_normalize_parametros` reemplaza por su default cualquier valor fuera de
# rango: un error de 3 (quien quiso decir 3 %) pasaba a 0.05, un deff de 0.8
# a 1.5, y p = 0 daba n = 0 sin error (research H04, H20). El estudio se
# guarda entero desde la mesa, así que rechazar el valor bloquearía el
# guardado de todo lo demás; en cambio, cada corrección queda DECLARADA en el
# componente (`avisos_parametros`: qué se recibió y qué se usó) y viaja al
# resultado, donde se lee junto al n.
#
# Un aviso se conserva mientras el parámetro siga valiendo lo que se usó en
# su lugar: si el usuario lo cambia, el aviso cae solo.

.CM_PARAMETROS_ROTULO <- c(
  z = "nivel de confianza (z)", p = "proporción esperada (p)",
  e = "margen de error (e)", deff = "efecto de diseño (deff)",
  tasa_respuesta = "tasa de respuesta", oversample_pct = "sobremuestra",
  tasa_contacto = "tasa de contacto", tasa_elegibilidad = "tasa de elegibilidad",
  cobertura_objetivo = "cobertura objetivo",
  cv = "coeficiente de variación (CV)",
  # L22 (2026-09-27): se corregían en silencio; un piso de -5 pasaba a 30.
  n_minimo_estrato = "piso por estrato", tope_operativo = "tope por estrato",
  tau = "tasa de asistencia", promedio_conglomerado = "tamaño medio del conglomerado"
)

# Los que la pantalla escribe como porcentaje aunque se guarden como proporción:
# el aviso habla en la unidad que la persona ve en el campo.
.CM_PARAMETROS_EN_PORCENTAJE <- c("p", "e", "tasa_respuesta", "oversample_pct", "tasa_contacto",
                                  "tasa_elegibilidad", "cobertura_objetivo", "tau")

.cm_aviso_parametro_texto <- function(param, recibido, usado) {
  rotulo <- .CM_PARAMETROS_ROTULO[[param]] %||% param
  cifra <- function(x) if (param %in% .CM_PARAMETROS_EN_PORCENTAJE) paste(format(x * 100), "%") else format(x)
  pista <- if (identical(param, "e") && is.numeric(recibido) && recibido >= 1 && recibido <= 50) {
    sprintf(" Si el margen era de %s puntos, escribe %s.", format(recibido), format(recibido))
  } else if (identical(param, "p") && is.numeric(recibido) && recibido %in% c(0, 1)) {
    " Con 0 % o 100 % la varianza es cero y n sale 0. Sin estimación previa, 50 % es lo conservador."
  } else ""
  sprintf("Valor fuera de rango en %s: llegó %s y se usó %s.%s", rotulo, cifra(recibido), cifra(usado), pista)
}

# `crudo`: los parámetros tal como llegaron. `norm`: ya normalizados.
# `previos`: los avisos que el componente traía.
.cm_general_avisos_parametros <- function(crudo, norm, previos = list()) {
  if (!is.list(crudo)) crudo <- list()
  nuevos <- list()
  # El CV sólo cuenta cuando se estima una media: un cv inválido que quedó
  # guardado al volver a proporción no merece aviso (no se usa).
  params <- intersect(names(.CM_PARAMETROS_ROTULO), names(norm))
  if (!identical(norm$tipo_indicador %||% "proporcion", "media")) params <- setdiff(params, "cv")
  for (param in params) {
    r <- crudo[[param]]
    if (is.null(r) || length(r) != 1L) next
    r_num <- suppressWarnings(as.numeric(r))
    if (is.na(r_num)) next
    if (isTRUE(all.equal(r_num, as.numeric(norm[[param]])))) next
    nuevos[[param]] <- list(
      param = param, recibido = r_num, usado = as.numeric(norm[[param]]),
      texto = .cm_aviso_parametro_texto(param, r_num, as.numeric(norm[[param]]))
    )
  }
  for (a in previos %||% list()) {
    if (!is.list(a) || is.null(a$param) || !is.null(nuevos[[a$param]])) next
    if (!a$param %in% params) next
    actual <- norm[[a$param]]
    if (!is.null(actual) && isTRUE(all.equal(as.numeric(actual), as.numeric(a$usado)))) {
      nuevos[[a$param]] <- a
    }
  }
  unname(nuevos)
}

# monitoreo_mailchimp_universo.R — Universo de Monitoreo listo para cruzar con Mailchimp.
#
# El cruce de Monitoreo deja una fila por persona del universo (`case_rollup`) con su llave (`case_key`). Quien
# respondió lleva la llave de código con la que cruzó; quien no respondió lleva la primera llave de su fila de la base,
# que puede ser el correo si la columna del token no está entre las llaves del universo. Mailchimp, en cambio,
# identifica a cada destinatario por el token de su enlace. Sin este paso, un estudio cuyo universo tiene la columna
# del token pero no la usa como llave solo cruzaba a quienes respondieron: el resto quedaba sin público.
#
# Aquí, sin tocar el cruce de Monitoreo, se busca en la base del universo la columna cuyos valores son los tokens de
# Mailchimp (por contenido, no por nombre) y cada fila del `case_rollup` sin token reconocible toma el de su fila de
# la base, emparejada por la llave que ya trae (correo o código), nunca por posición. Solo para la lectura de
# Mailchimp: Monitoreo no cambia.

.mcm_rollup_memo <- new.env(parent = emptyenv())

.mcm_rollup_claves <- c("monitoreo_dashboard_cache_queries_summary", "monitoreo_dashboard_cache_full", "monitoreo_dashboard_cache")

#' `case_rollup` de la sesión con el token de Mailchimp como llave cuando la base del universo lo trae. NULL si
#' Monitoreo todavía no dejó el cruce.
#' @keywords internal
.mcm_rollup_de_sesion <- function(s) {
  for (clave in .mcm_rollup_claves) {
    rollup <- s[[clave]]$acreditacion_reports$internal_queries$case_rollup
    if (is.list(rollup) && length(rollup)) {
      personas <- (s$monitoreo_mailchimp %||% list())$personas
      tokens <- if (is.data.frame(personas) && "token" %in% names(personas)) personas$token else character(0)
      return(.mcm_rollup_con_token(rollup, (s$monitoreo_snapshot %||% list())$data, tokens))
    }
  }
  NULL
}

#' Columna de la base cuyos valores son tokens de Mailchimp: la que tiene más valores entre las llaves de los
#' destinatarios, con al menos la mitad de sus valores no vacíos ahí. "" si ninguna.
#' @keywords internal
.mcm_columna_token <- function(base, llaves_mc) {
  if (!is.data.frame(base) || !nrow(base) || !length(llaves_mc)) return("")
  mejor <- ""
  mejor_n <- 0L
  for (col in names(base)[!startsWith(names(base), ".")]) {
    v <- trimws(as.character(base[[col]]))
    v <- v[!is.na(v) & nzchar(v)]
    if (!length(v)) next
    en_mc <- .mcm_llave(v) %in% llaves_mc
    if (mean(en_mc) >= 0.5 && sum(en_mc) > mejor_n) {
      mejor <- col
      mejor_n <- sum(en_mc)
    }
  }
  mejor
}

#' Puro. Cada fila del `case_rollup` cuya llave no es un token de Mailchimp toma el token de su fila de la base del
#' universo, emparejada por su llave de correo o de código. Las demás quedan igual.
#' @keywords internal
.mcm_rollup_con_token <- function(rollup, data, tokens_mc) {
  if (!is.list(rollup) || !length(rollup) || !is.data.frame(data) || !nrow(data)) return(rollup)
  llaves_mc <- setdiff(unique(.mcm_llave(as.character(tokens_mc))), "")
  if (!length(llaves_mc)) return(rollup)
  mascara <- tryCatch(.monitoreo_report_base_mask(data), error = function(e) logical(0))
  if (length(mascara) != nrow(data) || !any(mascara, na.rm = TRUE)) return(rollup)
  base <- data[!is.na(mascara) & mascara, , drop = FALSE]
  col_token <- .mcm_columna_token(base, llaves_mc)
  if (!nzchar(col_token)) return(rollup)
  token_de_fila <- .mcm_llave(trimws(as.character(base[[col_token]])))

  case_key <- vapply(rollup, function(r) if (is.list(r)) .mcm_chr(r$case_key) else "", character(1))
  falta <- which(!(case_key %in% llaves_mc) & nzchar(case_key))
  if (!length(falta)) return(rollup)

  # Llaves de cada fila de la base en el formato del cruce: "email:<correo>" y "codigo:<CÓDIGO>". Con 45 mil filas
  # cuesta unos segundos: se guarda por firma de la base para no rehacerlo en cada lectura de la vista.
  firma <- paste(nrow(base), paste(names(base), collapse = "\r"), col_token, base[[col_token]][[1L]],
                 base[[col_token]][[nrow(base)]], sep = "\n")
  indice <- .mcm_rollup_memo$indice
  if (!identical(.mcm_rollup_memo$firma, firma)) {
    claves <- character(0)
    filas <- integer(0)
    for (col in names(base)[!startsWith(names(base), ".")]) {
      v <- trimws(as.character(base[[col]]))
      v[is.na(v)] <- ""
      correo <- ifelse(grepl("@", v, fixed = TRUE), paste0("email:", .monitoreo_text_key(v)), "")
      codigo <- .mcm_llave(v)
      for (k in list(correo, codigo)) {
        con <- which(nzchar(k))
        claves <- c(claves, k[con])
        filas <- c(filas, con)
      }
    }
    indice <- list(claves = claves, filas = filas)
    .mcm_rollup_memo$firma <- firma
    .mcm_rollup_memo$indice <- indice
  }
  claves <- indice$claves
  filas <- indice$filas
  fila <- filas[match(case_key[falta], claves)]
  for (i in seq_along(falta)) {
    f <- fila[[i]]
    if (is.na(f) || !nzchar(token_de_fila[[f]])) next
    rollup[[falta[[i]]]]$case_key <- token_de_fila[[f]]
  }
  rollup
}

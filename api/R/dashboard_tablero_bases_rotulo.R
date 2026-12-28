# Rótulo de una base que el analista no nombró (decisión D6; lo llama
# `.tablero_rotulo_base`, dashboard_tablero_bases.R, después del rótulo del tablero,
# la palabra de Gráficos y el alias de Carga).
#
# Antes, la base interna "default" se rotulaba siempre "Base": en un estudio con una
# hija de repeticiones los textos decían "casos en la base Base" y "Fijar la base
# Base" sin distinguirla de la hija. Ahora:
#   - una hija de repeticiones se rotula con el rótulo de su grupo repetido en el
#     instrumento (fila `begin_repeat` con ese nombre) y, si el instrumento no está a
#     mano o el grupo no tiene rótulo, con el nombre del grupo sin guiones bajos y con
#     mayúscula inicial ("datos_crianza" es "Datos crianza");
#   - "default" es "Base principal" cuando el estudio tiene más de una base y "Base"
#     cuando es la única (decisión por revisar: el analista puede nombrarla en el
#     tablero y ese rótulo manda);
#   - cualquier otra, su nombre en formato título, sin guiones bajos.
# El origen es "nombre" en los tres casos: el rótulo sale de la estructura del
# estudio, no de un nombre que alguien escribió.

#' ¿El alias de una base es el título de su encuesta y no el nombre de un público?
#'
#' Sin alias puesto, Carga guarda en su lugar el título del formulario (`form_title`). En un estudio con dos públicos que
#' responden la misma encuesta, los dos se llamaban "Encuesta de comunicación interna de la Universidad" y ningún gráfico ni
#' pie los distinguía (DCI, 2026-12-28). El alias se deja de lado si otra base tiene el mismo, o si es el título del
#' formulario y se lee como tal; el nombre sale entonces de la clave de la base. Una clave que no dice nada ("base_2",
#' "default") o que salió del propio título lo conserva.
#' @keywords internal
.tablero_alias_es_titulo <- function(s, base, alias) {
  bases <- (s$estudio %||% list())$bases %||% list()
  clave <- function(x) {
    x <- as.character(x %||% "")[1]
    if (is.na(x)) x <- ""
    gsub("^_+|_+$", "", gsub("[^a-z0-9]+", "_", tolower(iconv(x, to = "ASCII//TRANSLIT", sub = ""))))
  }
  k <- clave(base); a <- clave(alias)
  if (!nzchar(a) || grepl("^(default|bases?|datos?|data|encuesta|formulario|form|fuente|hoja)?_?[0-9]*$", k)) return(FALSE)
  if (startsWith(a, k) || startsWith(k, a)) return(FALSE)
  otras <- vapply(bases[setdiff(names(bases), base)], function(m) clave(m$source_alias), "")
  if (a %in% otras) return(TRUE)
  if (!identical(clave(bases[[base]]$source_title), a)) return(FALSE)
  grepl("^(encuesta|cuestionario|formulario|estudio|evaluacion|ficha|censo|sondeo|instrumento|survey)(_|$)", a) ||
    length(strsplit(a, "_", fixed = TRUE)[[1]]) > 5L
}

#' Rótulo derivado de una base sin nombre puesto
#' @param meta Metadatos de la base en `s$estudio$bases`.
#' @return `list(rotulo, origen = "nombre")`.
#' @keywords internal
.tablero_rotulo_base_derivado <- function(s, base, meta = list()) {
  grupo <- as.character(meta$repeat_group %||% NA_character_)[1]
  if (!is.na(grupo) && nzchar(trimws(grupo))) {
    madre <- as.character(meta$parent_base %||% NA_character_)[1]
    r <- .tablero_rotulo_grupo_repetido(s, grupo, c(madre, base))
    if (is.na(r)) {
      r <- gsub("_+", " ", trimws(grupo))
      r <- paste0(toupper(substr(r, 1L, 1L)), substr(r, 2L, nchar(r)))
    }
    return(list(rotulo = r, origen = "nombre"))
  }
  if (identical(tolower(trimws(base)), "default")) {
    varias <- length((s$estudio %||% list())$bases %||% list()) > 1L
    return(list(rotulo = if (varias) "Base principal" else "Base", origen = "nombre"))
  }
  list(rotulo = tools::toTitleCase(gsub("_+", " ", trimws(base))), origen = "nombre")
}

#' Rótulo del grupo repetido `grupo` en el instrumento de alguna de `bases`, o NA
#'
#' Busca en los instrumentos que la sesión ya tiene preparados (Analítica y Carga);
#' no prepara nada. La columna de rótulo es `label` o la primera `label::<idioma>`.
#' @keywords internal
.tablero_rotulo_grupo_repetido <- function(s, grupo, bases) {
  bases <- bases[!is.na(bases) & nzchar(bases)]
  fuentes <- list(s$analitica_rp_inst_sources, s$rp_inst_sources)
  for (b in bases) for (f in fuentes) {
    sv <- ((f %||% list())[[b]] %||% list())$survey
    if (!is.data.frame(sv) || !all(c("type", "name") %in% names(sv))) next
    col <- c(intersect("label", names(sv)), grep("^label::", names(sv), value = TRUE))
    if (!length(col)) next
    tipo <- gsub("\\s+", "_", trimws(tolower(as.character(sv$type))))
    fila <- which(tipo == "begin_repeat" & as.character(sv$name) == grupo)
    if (!length(fila)) next
    r <- trimws(as.character(sv[[col[[1]]]][fila[[1]]]))
    if (!is.na(r) && nzchar(r)) return(r)
  }
  NA_character_
}

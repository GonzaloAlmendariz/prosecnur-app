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
#   - una base cuya clave enumera públicos, los grupos del estudio con esas palabras (`.tablero_rotulo_de_grupos`);
#   - cualquier otra, su nombre en formato título, sin guiones bajos.
# El origen es "nombre" en todos los casos: el rótulo sale de la estructura del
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
  de_grupos <- tryCatch(.tablero_rotulo_de_grupos(s, base), error = function(e) NA_character_)
  list(rotulo = if (is.na(de_grupos)) tools::toTitleCase(gsub("_+", " ", trimws(base))) else de_grupos, origen = "nombre")
}

#' El nombre de un público escrito con las palabras del estudio cuando la clave de su base los enumera, o NA
#'
#' La clave "docentes_adm_egresados" daba "Docentes Adm Egresados" en leyendas y pies (DCI, 2026-12-28). El nombre sale
#' del rótulo que el analista ya le puso a una pregunta de esa base en un gráfico (`etiquetas_vars`) o, sin él, de una
#' lista del formulario o una columna de la base con un grupo por cada parte de la clave ("Docentes", "Administrativos",
#' "Egresados"). Cada parte tiene que ser el comienzo de una palabra de un solo grupo, o un solo rótulo reunirlas todas
#' ("estudiantes_pregrado" es "Estudiantes de pregrado"), y cada grupo, nombrar personas; si no, la clave queda como estaba.
#' @keywords internal
.tablero_rotulo_de_grupos <- function(s, base) {
  norm <- function(x) tolower(iconv(as.character(x), to = "ASCII//TRANSLIT", sub = ""))
  partes <- strsplit(norm(base), "[^a-z0-9]+")[[1]]; partes <- partes[nchar(partes) >= 3L]
  if (length(partes) < 2L) return(NA_character_)
  de_lista <- function(op, minimo = 2L) {
    op <- unique(trimws(as.character(op))); op <- op[!is.na(op) & nzchar(op)]
    if (length(op) < minimo || length(op) > 30L) return(NULL)
    pal <- strsplit(norm(op), "[^a-z0-9]+")
    casa <- lapply(partes, function(p) which(vapply(pal, function(w) any(startsWith(w, p)), TRUE)))
    entero <- Reduce(intersect, casa)
    if (length(entero) != 1L && any(lengths(casa) != 1L)) return(NULL)
    grupos <- op[if (length(entero) == 1L) entero else unique(unlist(casa))]
    if (!all(vapply(grupos, .base_nombra_personas, TRUE))) return(NULL)
    r <- .base_lista(vapply(grupos, .base_rotulo_minuscula, "", USE.NAMES = FALSE))
    paste0(toupper(substr(r, 1, 1)), substring(r, 2))
  }
  for (cfg in list(s$graficos_config_por_base[[base]], s$graficos_config)) {
    u <- unlist((cfg %||% list())$plan)
    en <- grep(paste0("etiquetas_vars.", base, "$"), names(u), fixed = TRUE)
    for (r in unique(as.character(u[en]))) if (!is.null(r <- de_lista(r, 1L))) return(r)
  }
  for (f in list(s$analitica_rp_inst_sources, s$rp_inst_sources)) {
    ch <- ((f %||% list())[[base]] %||% list())$choices
    col <- if (is.data.frame(ch)) c(intersect("label", names(ch)), grep("^label::", names(ch), value = TRUE))
    if (!length(col) || !"list_name" %in% names(ch)) next
    for (op in split(as.character(ch[[col[1]]]), as.character(ch$list_name))) if (!is.null(r <- de_lista(op))) return(r)
  }
  for (f in list(s$analitica_rp_data_sources, s$rp_data_sources)) {
    d <- (f %||% list())[[base]]
    for (v in names(d)) {
      x <- d[[v]]
      if (!is.character(x) && !is.factor(x)) next
      if (length(unique(utils::head(x, 200L))) > 30L) next   # texto libre: no es una lista de grupos
      if (!is.null(r <- de_lista(if (is.factor(x)) levels(droplevels(x)) else unique(x)))) return(r)
    }
  }
  NA_character_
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

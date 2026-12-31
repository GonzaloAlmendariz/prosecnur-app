# Palabra que sigue al número en el texto de la base cuando el informe usa varias bases («Base: 172 estudiantes»).
# Antes salía siempre el nombre interno de la base; ahora el usuario elige la palabra de cada una en Estilo del
# informe › Base y notas (`presets$base$sufijo_por_base`, nombre de la base → palabra). Una base sin palabra propia
# sigue mostrando su nombre. Se fija como opción durante la exportación, igual que «Casos junto al porcentaje».

#' Fija las palabras por base declaradas en los presets; devuelve las opciones previas para restaurarlas
#' @keywords internal
.base_sufijos_fijar <- function(presets) {
  declarado <- presets$base$args$sufijo_por_base %||% presets$base$sufijo_por_base
  if (!is.list(declarado) && !is.character(declarado)) return(list())
  limpio <- list()
  for (nm in names(declarado)) {
    v <- trimws(as.character(declarado[[nm]] %||% "")[1])
    if (nzchar(nm) && !is.na(v) && nzchar(v)) limpio[[nm]] <- v
  }
  options(prosecnur.base_sufijos = limpio)
}

#' La palabra de una base: la elegida por el usuario o, si no hay, el nombre de la base
#' @keywords internal
.base_sufijo_de_fuente <- function(src) {
  propio <- getOption("prosecnur.base_sufijos", list())[[src]]
  # En minúscula como el resto del pie ("836 docentes"), salvo una sigla ("820 UNSA") o un nombre con mayúsculas dentro
  # (prueba Acreditación v5: "836 Docentes" en los pies y "836 docentes" en los resúmenes).
  if (is.character(propio) && length(propio) == 1L && nzchar(propio)) return(.base_rotulo_minuscula(propio))
  # Sin palabra elegida, el nombre que la base tiene en la app (alias de Carga, como el Dashboard; graficos_rotulo_publico.R)
  # o, sin él, su clave sin guiones bajos: "140 docentes, administrativos y egresados", "140 estudiantes 2018". La minúscula es
  # la misma en los dos casos: "24 Docentes y 91 estudiantes de pregrado" mezclaba las dos (Acreditación, 2026-12-28).
  .base_rotulo(src)
}

#' El público de una lámina filtrada a un solo grupo, como se nombra en el pie, o NULL
#'
#' Prueba DCI v4 (2026-12-22): una lámina filtrada a "Estudiantes de pregrado" decía en el pie "Base: 1,393 Encuesta de
#' medios PUCP…", el nombre de la base entera, con la n del grupo. Con un filtro de una sola variable y un solo valor el
#' pie nombra ese grupo con su etiqueta del formulario (o el valor escrito, si no es un código). Un filtro con varias
#' variables o varios valores no nombra a nadie: la base sigue con su palabra.
#' @param filtros Los de la lámina: lista nombrada por variable.
#' @param inst Instrumento de la base.
#' @keywords internal
.base_publico_filtrado <- function(filtros, inst = NULL) {
  if (!is.list(filtros) || is.data.frame(filtros) || length(filtros) != 1L || is.null(names(filtros))) return(NULL)
  val <- filtros[[1]]
  if (is.data.frame(val) || (is.list(val) && !is.null(names(val)))) return(NULL)
  cod <- unique(trimws(as.character(unlist(val)))); cod <- cod[!is.na(cod) & nzchar(cod)]
  if (length(cod) != 1L) return(NULL)
  var <- sub("^.*\\$", "", names(filtros)[1])
  rot <- if (!is.null(inst)) tryCatch(.explorar_map_choices(var, inst), error = function(e) NULL) else NULL
  etq <- if (length(rot) && !is.na(rot[cod]) && nzchar(rot[cod])) unname(rot[cod]) else cod
  etq <- trimws(etq)
  if (!nzchar(etq) || grepl("^[0-9.]+$", etq)) return(NULL)   # un código sin etiqueta no nombra a nadie
  # En minúscula como la palabra de la base ("820 estudiantes de pregrado"), salvo una sigla ("820 UNSA").
  if (!grepl("^[[:upper:]]{2}", etq)) etq <- paste0(tolower(substr(etq, 1, 1)), substring(etq, 2))
  etq
}

#' "89 estudiantes (mujer)": la parte del pie de una lámina filtrada, o NULL si el filtro no nombra a nadie
#'
#' La etiqueta del filtro ocupa el lugar de la base solo si nombra personas ("820 estudiantes de pregrado", "46 personal
#' administrativo", una sigla). Una característica ("Mujer", "Doctorado") no las nombra: va entre paréntesis tras la base.
#' @param n Conteo ya escrito. @param sufijo Palabra de la base. @param filtros,inst Los de `.base_publico_filtrado()`.
#' @keywords internal
.base_parte_filtrada <- function(n, sufijo, filtros, inst = NULL) {
  pub <- .base_publico_filtrado(filtros, inst)
  if (is.null(pub)) return(NULL)
  # Una opción marcada ("Redes sociales") es una característica aunque su rótulo esté en plural.
  personas <- !.base_filtro_multiple(filtros, inst) && .base_nombra_personas(pub)
  if (personas || !nzchar(trimws(sufijo %||% ""))) paste(n, pub) else sprintf("%s %s (%s)", n, sufijo, pub)
}

#' ¿El rótulo de un grupo nombra personas ("Docentes", "Personal administrativo", "UNSA") y no una característica ("Mujer")?
#' @keywords internal
.base_nombra_personas <- function(x) {
  primera <- sub("[[:space:],;].*$", "", trimws(as.character(x)[1]))
  grepl("^[[:upper:]]{2}", primera) || grepl("s$", primera) ||
    tolower(primera) %in% c("personal", "alumnado", "profesorado", "público", "población")
}

#' ¿El filtro es una opción de una pregunta de opción múltiple?
#' @keywords internal
.base_filtro_multiple <- function(filtros, inst) {
  sv <- (inst %||% list())$survey
  if (!is.data.frame(sv) || !all(c("name", "type") %in% names(sv))) return(FALSE)
  tipo <- as.character(sv$type[!is.na(sv$name) & sv$name == sub("^.*\\$", "", names(filtros)[1])])
  length(tipo) > 0L && isTRUE(startsWith(tipo[1], "select_multiple"))
}

#' El nombre de una base tal como puede verse en una lámina
#'
#' «default» es el nombre INTERNO de la base única (o de la primera que el usuario no nombró): nunca se escribe en un
#' rótulo («325 default») ni en el pie («Base: 397 default»). Una base con nombre propio («docentes») sí se nombra.
#' Devuelve "" cuando el nombre no debe verse.
#' @keywords internal
.base_nombre_visible <- function(nombre) {
  x <- trimws(as.character(nombre %||% "")[1])
  if (is.na(x) || !nzchar(x) || identical(tolower(x), "default")) "" else x
}

#' Las partes del pie de una lámina con varias bases, sin el comienzo que todas repiten
#'
#' Prueba DCI v5 (2026-12-22): dos bases llamadas "Encuesta de medios PUCP 2026 de estudiantes de pregrado" y "... de
#' posgrado" daban "Base: 2,599 Encuesta de medios PUCP 2026 de estudiantes de pregrado y 1,796 Encuesta de medios...".
#' Se quita el comienzo común hasta un "de" (o "del", "para", "en") tras el que a cada nombre le queden al menos dos
#' palabras: "Base: 2,599 estudiantes de pregrado y 1,796 estudiantes de posgrado". Sin comienzo común, no cambia.
#'
#' Dos bases con el mismo nombre visible (prueba DCI v5: las dos se llamaban "Encuesta de medios PUCP y comunicación
#' institucional") no se distinguen por su nombre: cada una va con el rótulo que el gráfico le da a su pregunta
#' (`etiquetas_vars`: "2,599 estudiantes y 1,796 docentes, administrativos y egresados") y, sin él, solo con su número.
#' Nunca con un pedazo del nombre ni con la clave interna de la base.
#' @param partes "N nombre" por base. @param rotulos Rótulo de cada base en este gráfico, en el mismo orden (o NA).
#' @keywords internal
.base_partes_sin_comienzo_comun <- function(partes, rotulos = NULL) {
  if (length(partes) < 2L) return(partes)
  # La misma característica en todas ("3 docentes (mujer) y 6 estudiantes (mujer)") se dice una vez, al final.
  car <- regmatches(partes, regexpr(" \\([^()]+\\)$", partes))
  if (length(car) == length(partes) && length(unique(car)) == 1L) {
    partes <- .base_partes_sin_comienzo_comun(substr(partes, 1, nchar(partes) - nchar(car)), rotulos)
    partes[length(partes)] <- paste0(partes[length(partes)], car[1])
    return(partes)
  }
  m <- regmatches(partes, regexec("^([0-9][0-9.,]*(?: a [0-9][0-9.,]*)?) (.+)$", partes, perl = TRUE))
  if (any(lengths(m) != 3L)) return(partes)
  n <- vapply(m, `[[`, "", 2L); nombres <- vapply(m, `[[`, "", 3L)
  if (anyDuplicated(tolower(nombres))) {
    r <- if (length(rotulos) == length(partes)) trimws(as.character(rotulos)) else rep(NA_character_, length(partes))
    if (!anyNA(r) && all(nzchar(r)) && !anyDuplicated(tolower(r))) {
      r <- ifelse(grepl("^[[:upper:]]{2}", r), r, paste0(tolower(substr(r, 1, 1)), substring(r, 2)))
      return(paste(n, r))
    }
    return(n)
  }
  pal <- strsplit(nombres, "\\s+")
  k <- 0L
  while (all(lengths(pal) > k + 1L) && length(unique(tolower(vapply(pal, `[[`, "", k + 1L)))) == 1L) k <- k + 1L
  if (!k) return(partes)
  cortes <- which(tolower(pal[[1]][seq_len(k)]) %in% c("de", "del", "para", "en"))
  cortes <- cortes[vapply(cortes, function(j) all(lengths(pal) - j >= 2L), TRUE)]
  if (!length(cortes)) return(partes)
  j <- max(cortes)
  resto <- vapply(pal, function(p) paste(p[-seq_len(j)], collapse = " "), "")
  resto <- ifelse(grepl("^[[:upper:]]{2}", resto), resto, paste0(tolower(substr(resto, 1, 1)), substring(resto, 2)))
  paste(n, resto)
}

#' Los grupos de un gráfico que divide por un cruce, como se nombran en el pie, o NULL sin cruce
#'
#' En el orden del formulario, sin los grupos excluidos ni los que no tienen casos, y con el comienzo común una sola vez:
#' "estudiantes de pregrado y posgrado", no "estudiantes de posgrado y estudiantes de pregrado" (prueba DCI v5, p77).
#' @param tab_freq La función de frecuencias del render (`.tab_freq(var, filtros, source)`). @param inst Instrumento.
#' @keywords internal
.base_rotulo_de_cruce <- function(el, ref, tab_freq, presets = NULL, inst = NULL) {
  op <- .base_grupos_del_cruce(el, ref, tab_freq, presets, inst)
  if (length(op)) .base_lista_comun(vapply(op, .base_rotulo, "", USE.NAMES = FALSE))
}

#' Los rótulos de los grupos de un cruce que tienen casos, en el orden del formulario, o NULL
#' @keywords internal
.base_grupos_del_cruce <- function(el, ref, tab_freq, presets = NULL, inst = NULL) {
  cref <- as.character(unlist(tryCatch(.excluir_grupos_cruce_ref(el, presets), error = function(e) NULL)))[1]
  if (is.na(cref) || !nzchar(cref)) return(NULL)
  tab <- tryCatch(tab_freq(cref, filtros = el$filtros %||% list(), source = sub("\\$.*$", "", ref)), error = function(e) NULL)
  if (!is.data.frame(tab) || !all(c("Opciones", "n") %in% names(tab))) return(NULL)
  n <- suppressWarnings(as.numeric(tab$n)); op <- trimws(as.character(tab$Opciones))
  op <- op[is.finite(n) & n > 0 & !is.na(op) & nzchar(op) & !grepl("^total$", op, ignore.case = TRUE)]
  if (!length(op)) return(NULL)
  orden <- if (!is.null(inst)) tryCatch(unname(.explorar_map_choices(sub("^.*\\$", "", cref), inst)), error = function(e) NULL)
  if (length(orden)) op <- op[order(match(op, orden), seq_along(op))]
  op
}

#' El pie de un gráfico por público, con los públicos que compara en lugar de la clave de su base
#'
#' Una base sin nombre puesto se nombra por su clave ("193 docentes adm egresados"). Si el gráfico divide por los públicos
#' que esa clave enumera, el pie los escribe completos: "193 docentes, administrativos y egresados" (DCI, 2026-12-28). Lo
#' son cuando al menos la mitad de los grupos empieza alguna palabra con una parte de la clave; un cruce por sexo no cambia nada.
#' @param texto El pie ya armado. @param source La base. @param tab_freq,presets,inst Los de `.base_rotulo_de_cruce()`.
#' @keywords internal
.base_con_publicos_del_cruce <- function(texto, el, source, tab_freq, presets = NULL, inst = NULL) {
  src <- trimws(as.character(source %||% "")[1])
  if (is.character(texto) && length(texto) == 1L && !is.na(texto)) texto <- .base_con_rango_de_preguntas(texto, el, tab_freq, inst)   # reporte_plan_base_cruce.R
  if (!is.character(texto) || length(texto) != 1L || is.na(texto) || is.na(src) || !nzchar(.base_nombre_visible(src))) return(texto)
  if (length(getOption("prosecnur.base_sufijos", list())[[src]]) || !identical(.graficos_rotulo_base_declarado(src), src)) return(texto)
  nombre <- .base_sufijo_de_fuente(src)
  # Seguido de otra palabra ("estudiantes de posgrado", de un filtro) el público ya está completo.
  en <- regexpr(paste0(" ", nombre), texto, fixed = TRUE)
  if (en < 0L || !grepl("^($|[.,;:)]| \\(| y )", substring(texto, en + attr(en, "match.length")))) return(texto)
  op <- .base_grupos_del_cruce(el, paste0(src, "$"), tab_freq, presets, inst)
  norm <- function(x) tolower(iconv(as.character(x), to = "ASCII//TRANSLIT", sub = ""))
  partes <- Filter(function(p) nchar(p) >= 3L, strsplit(norm(src), "[^a-z0-9]+")[[1]])
  del_publico <- vapply(strsplit(norm(op), "[^a-z0-9]+"), function(w) any(vapply(partes, function(p) any(startsWith(w, p)), TRUE)), TRUE)
  if (!length(op) || !length(partes) || mean(del_publico) < 0.5) return(texto)
  sub(paste0(" ", nombre), paste0(" ", .base_lista_comun(vapply(op, .base_rotulo, "", USE.NAMES = FALSE))), texto, fixed = TRUE)
}

#' "a b c y a b d" se escribe "a b c y d": las palabras con que empiezan todos los rótulos van una sola vez
#' @keywords internal
.base_lista_comun <- function(x) {
  if (length(x) < 2L) return(.base_lista(x))
  pal <- strsplit(x, "\\s+"); k <- 0L
  while (all(lengths(pal) > k + 1L) && length(unique(tolower(vapply(pal, `[[`, "", k + 1L)))) == 1L) k <- k + 1L
  if (!k) return(.base_lista(x))
  paste(paste(pal[[1]][seq_len(k)], collapse = " "), .base_lista(vapply(pal, function(p) paste(p[-seq_len(k)], collapse = " "), "")))
}

#' El rótulo de un gráfico en el pie de dos bases con el mismo nombre: su `etiquetas_vars` o los grupos de su cruce, y
#' entre paréntesis los grupos que excluye ("docentes (sin estudiantes de posgrado)"), para que la exclusión quede
#' pegada a su lado y no parezca de toda la lámina (prueba DCI v5, p77)
#' @keywords internal
.base_rotulo_de_elemento <- function(el, ref, tab_freq, presets = NULL, inst = NULL) {
  ev <- as.list((el$overrides %||% list())$etiquetas_vars %||% list())   # lista: ev[[ref]] es NULL si falta
  rot <- as.character(ev[[ref]] %||% .base_rotulo_de_cruce(el, ref, tab_freq, presets, inst))[1]
  if (!length(rot) || is.na(rot) || !nzchar(trimws(rot))) return(NULL)
  ex <- as.character(unlist((el$.excluir_grupos_aplicado %||% list())$rotulos))
  if (length(ex)) rot <- sprintf("%s (sin %s)", rot, .base_lista(vapply(ex, .base_rotulo, "", USE.NAMES = FALSE)))
  rot
}

#' Las exclusiones que la lámina de varios gráficos tiene que decir: sin los grupos que otro de sus gráficos muestra
#'
#' "Excluye el grupo Estudiantes de posgrado" era de un solo panel y el pie es de toda la lámina, que en el otro panel sí
#' los muestra (DCI, lámina 77, 2026-12-28). Cada panel ya escribe los grupos que compara.
#' @param els Elementos de la lámina. @param mostrados Rótulos de las filas de cada gráfico (lista, en el orden de `els`).
#' @param nota Nota del pie que puede traer la frase de exclusión.
#' @return `list(els, nota)`.
#' @keywords internal
.base_exclusiones_de_lamina <- function(els, mostrados, nota = NULL) {
  clave <- function(x) .excluir_grupos_clave(unlist(x)); resto <- character(0); hubo <- FALSE
  for (k in seq_along(els)) {
    ex <- as.character(unlist((els[[k]]$.excluir_grupos_aplicado %||% list())$rotulos)); if (!length(ex)) next
    otros <- ex[clave(ex) %in% clave(mostrados[-k])]; if (length(otros)) hubo <- TRUE
    els[[k]]$.excluir_grupos_aplicado$rotulos <- setdiff(ex, otros); resto <- c(resto, setdiff(ex, otros))
  }
  if (hubo && length(nota)) {
    nota <- trimws(sub("Excluye (el|los) grupos? [^.]*\\.?", if (length(resto)) .excluir_grupos_nota(resto) else "", as.character(nota)[1]))
    if (is.na(nota) || !nzchar(nota)) nota <- NULL
  }
  list(els = els, nota = nota)
}

#' Primera letra en minúscula ("Docentes" -> "docentes"), también delante de una sigla ("Docentes CENTRUM" -> "docentes CENTRUM")
#'
#' Una sigla al comienzo ("UNSA") o un nombre con mayúsculas propias ("Departamento Académico") queda como se escribió.
#' @keywords internal
.base_rotulo_minuscula <- function(x) {
  x <- trimws(x); pal <- strsplit(x, "\\s+")[[1]]
  propia <- grepl("[[:upper:]]", pal) & !grepl("^[[:punct:]]*[[:upper:]][[:upper:][:digit:].&-]+[[:punct:]]*$", pal)
  if (!length(pal) || any(propia[-1]) || grepl("[[:upper:]]", substring(pal[1], 2))) return(x)
  paste0(tolower(substr(x, 1, 1)), substring(x, 2))
}

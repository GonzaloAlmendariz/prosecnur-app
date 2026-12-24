# Lo que ayuda a leer el Excel de Frecuencias sin tener la app abierta: qué estudio es, sobre cuántos casos va cada
# tabla, a quiénes se hizo la pregunta, que en una múltiple las opciones suman más de 100 % y qué filas son valores que
# no están en la lista de respuestas. La vista previa ya lo decía; el archivo salía sin nada de eso.

#' Condición simple de una pregunta en palabras, o "" si no se pudo leer entera
#'
#' Solo se redacta una condición única (`${p}='1'` o `selected(${p}, '1')`), propia o del grupo que la contiene. Con dos
#' o más, o con otra forma, la línea se queda con los casos: nunca se redacta una condición a medias.
#' @noRd
.freq_condicion_texto <- function(var, survey, data = NULL, dic_vars = NULL, orders_list = NULL) {
  if (!is.data.frame(survey) || !all(c("name", "type", "relevant") %in% names(survey))) return("")
  original <- if (var %in% survey$name) var else sub("_recod$", "", var)
  i <- match(original, survey$name)
  if (is.na(i)) return("")
  limpio <- function(x) { x <- trimws(as.character(x)); x[is.na(x)] <- ""; x }
  tipo <- tolower(gsub("[ _]+", "_", limpio(survey$type)))
  abiertos <- integer(0)
  for (k in seq_len(i - 1L)) {
    if (tipo[k] %in% c("begin_group", "begin_repeat")) abiertos <- c(abiertos, k)
    if (tipo[k] %in% c("end_group", "end_repeat") && length(abiertos)) abiertos <- abiertos[-length(abiertos)]
  }
  conds <- limpio(survey$relevant[c(abiertos, i)])
  conds <- unique(conds[nzchar(conds)])
  if (length(conds) != 1L) return("")
  m <- NULL
  for (patron in c("^\\$\\{([^}]+)\\}\\s*=\\s*['\"]([^'\"]*)['\"]$", "^selected\\(\\s*\\$\\{([^}]+)\\}\\s*,\\s*['\"]([^'\"]*)['\"]\\s*\\)$")) {
    if (grepl(patron, conds)) m <- c(sub(patron, "\\1", conds), sub(patron, "\\2", conds))
  }
  if (is.null(m) || !m[1] %in% survey$name) return("")
  fuentes <- .frecuencias_preview_rotulos(m[1], data, orders_list)
  rotulo <- unique(fuentes$rotulos[!is.na(fuentes$codigos) & fuentes$codigos == m[2]])
  if (length(rotulo) != 1L || is.na(rotulo) || !nzchar(rotulo)) return("")
  pregunta <- .freq_titulo_archivo(m[1], dic_vars, NULL, orders_list, data)
  sprintf("Se hizo a quienes respondieron \"%s\" en \"%s\".", rotulo, pregunta)
}

#' Línea de lectura de una tabla categórica: base en casos sin ponderar, condición y respuesta múltiple
#' @param n,de Casos que respondieron y casos que cuentan.
#' @param suma_pct Suma de las proporciones de las opciones.
#' @param con_base `FALSE` cuando el analista escribió la base de la pregunta: manda la suya.
#' @noRd
.freq_linea_lectura <- function(n, de, multiple = FALSE, condicion = "", suma_pct = NA_real_, con_base = TRUE) {
  varias <- if (multiple && is.finite(suma_pct) && suma_pct > 1.0005) {
    "Cada persona pudo marcar varias opciones, por eso los porcentajes suman más de 100 %."
  }
  if (!con_base) return(as.character(varias))
  if (!is.finite(n) || !is.finite(de) || de <= 0) return(character(0))
  num <- function(x) format(x, big.mark = ",", scientific = FALSE, trim = TRUE)
  base <- sprintf("%s %s de %s %s (%s %%).", if (multiple) "Marcaron alguna opción" else "Respondieron", num(n), num(de),
                  if (de == 1) "caso" else "casos", .pulso_fmt_half_up(100 * n / de, 1))
  paste(c(base, if (nzchar(condicion)) condicion, varias), collapse = " ")
}

#' Líneas de lectura de una tabla que se va a escribir
#' @param cuerpo Filas de opciones de la tabla (sin el Total).
#' @noRd
.freq_lectura_archivo <- function(data, var, cuerpo, survey = NULL, sm_vars_force = NULL, orders_list = NULL,
                                  mostrar_todo = FALSE, codigos_solo_si_presentes = NULL, dic_vars = NULL, con_base = TRUE) {
  det <- .freq_deteccion_variable(data, var, survey, sm_vars_force, orders_list)
  n <- .frecuencias_base_categorica(data, var, survey = survey, sm_vars_force = sm_vars_force, orders_list = orders_list,
                                    mostrar_todo = mostrar_todo, codigos_solo_si_presentes = codigos_solo_si_presentes)
  .freq_linea_lectura(n, .frecuencias_base_con_peso(data), multiple = identical(det$tipo, "sm"),
                      condicion = .freq_condicion_texto(var, survey, data, dic_vars, orders_list),
                      suma_pct = if ("pct" %in% names(cuerpo)) sum(cuerpo$pct, na.rm = TRUE) else NA_real_, con_base = con_base)
}

#' Rótulos de las filas, con "(fuera de la lista)" en los valores que no son ninguna respuesta del formulario
#' @noRd
.freq_marcar_fuera_de_lista <- function(etiquetas, data, var, orders_list = NULL, especiales = NULL) {
  etiquetas <- as.character(etiquetas)
  fuentes <- .frecuencias_preview_rotulos(var, data, orders_list)
  codigos <- .frecuencias_preview_codigos(etiquetas, var, data, orders_list, fuentes)
  fuera <- vapply(seq_along(etiquetas), function(k) {
    .frecuencias_preview_fuera_de_lista(etiquetas[k], codigos[k], etiquetas[k] %in% as.character(especiales), fuentes)
  }, logical(1))
  ifelse(fuera, paste(etiquetas, "(fuera de la lista)"), etiquetas)
}

#' Primera línea del archivo: estudio, fecha y ponderación
#' @noRd
.freq_identificacion <- function(estudio, ponderado, fecha = Sys.Date()) {
  estudio <- trimws(as.character(estudio %||% "")[1])
  if (is.na(estudio)) estudio <- ""
  paste(c(if (nzchar(estudio)) paste0(sub("\\.$", "", estudio), "."), sprintf("Frecuencias al %s.", format(fecha, "%d/%m/%Y")),
          if (isTRUE(ponderado)) "Cifras ponderadas." else "Cifras sin ponderar."), collapse = " ")
}

# =============================================================================
# graficos_dumbbell_grupo_chico.R — las aperturas avisan el grupo chico en el pie (ADR 0135)
# =============================================================================
#
# En las aperturas dentro de un público (`p_dumbbell(estilo = "resumen", cruce = …)`) un grupo de pocos casos mueve
# su cifra con una o dos respuestas. El resumen de Arte y Diseño FG 2026 lo decía al pie: «Grupo chico: 24 docentes
# TC.». Aquí se escribe esa nota cuando algún grupo tiene menos de `.GRUPO_CHICO_UMBRAL` casos. Sólo informa: no
# oculta ni descuenta nada.

.GRUPO_CHICO_UMBRAL <- 30L

#' Nota del grupo chico de un contraste por cruce: «Grupo chico: 24 docentes TC.»
#'
#' @param espec Especificación `contraste/1` (sus `grupos` y `casos`).
#' @param unidad Cómo se nombran los casos, en plural y minúscula («docentes»).
#' @return Texto o `NULL` si ningún grupo queda bajo el umbral.
#' @keywords internal
.dumbbell_nota_grupo_chico <- function(espec, unidad, umbral = .GRUPO_CHICO_UMBRAL) {
  N <- espec$casos
  if (!is.matrix(N) || !length(espec$grupos)) return(NULL)
  n <- apply(N, 2, function(v) if (any(is.finite(v))) max(v[is.finite(v)]) else NA_real_)
  chicos <- which(is.finite(n) & n < umbral)
  if (!length(chicos)) return(NULL)
  piezas <- vapply(seq_along(chicos), function(i) .dumbbell_grupo_chico_pieza(espec$grupos[chicos[i]], n[chicos[i]], unidad), "")
  sprintf("%s: %s.", if (length(chicos) == 1L) "Grupo chico" else "Grupos chicos", paste(piezas, collapse = "; "))
}

# Sustantivos comunes con que se nombra un grupo de un cruce ("Tercer ciclo"). Sólo con uno de estos el rótulo va en
# minúscula tras "de": "25 estudiantes de tercer ciclo" (Gonzalo, 2026-11-09).
.GRUPO_CHICO_COMUNES <- c("ciclo", "ciclos", "dedicación", "año", "años", "semestre", "semestres", "nivel", "turno", "sección",
                          "grado", "categoría", "modalidad", "etapa", "promoción", "cohorte", "periodo", "período")

#' Cómo se escribe un grupo chico en la nota
#'
#' - Sigla o nombre propio en mayúsculas (TC, TPA): "24 docentes TC", como lo escribía el resumen de Arte.
#' - Rótulo con un sustantivo común (ciclo, dedicación...) y sólo su inicial en mayúscula: "25 estudiantes de tercer ciclo".
#' - Si no se puede saber: "Tercer ciclo, 25 estudiantes" (el rótulo tal cual).
#' @keywords internal
.dumbbell_grupo_chico_pieza <- function(grupo, n, unidad) {
  g <- trimws(as.character(grupo)[1]); casos <- .dumbbell_fmt_casos(n)
  palabras <- strsplit(g, "\\s+")[[1]]
  sigla <- length(palabras) && all(grepl("^[[:upper:][:digit:]]+$", palabras)) && any(grepl("[[:upper:]]", palabras))
  if (sigla) return(sprintf("%s %s %s", casos, unidad, g))
  resto <- if (length(palabras) > 1L) palabras[-1] else character(0)
  solo_inicial <- length(palabras) >= 2L && identical(palabras[1], paste0(toupper(substr(palabras[1], 1, 1)), tolower(substring(palabras[1], 2)))) &&
    all(resto == tolower(resto))
  if (solo_inicial && any(tolower(palabras) %in% .GRUPO_CHICO_COMUNES)) {
    return(sprintf("%s %s de %s%s", casos, unidad, tolower(substr(g, 1, 1)), substring(g, 2)))
  }
  sprintf("%s, %s %s", g, casos, unidad)
}

#' Pone la nota del grupo chico en la especificación de un dumbbell por cruce en estilo resumen
#' @keywords internal
.dumbbell_con_grupo_chico <- function(p, el) {
  espec <- attr(p, "pulso_espec", exact = TRUE)
  if (is.null(el$cruce) || !is.list(espec) || !identical(espec$tipo, "contraste")) return(p)
  unidad <- tolower(.radar_mb_capitalizar(.graficos_ref_parts(el$cruce)$source))
  if (!nzchar(unidad)) unidad <- "casos"
  espec$nota_grupo_chico <- .dumbbell_nota_grupo_chico(espec, unidad)
  espec <- .dumbbell_marcar_filas_chicas(espec)
  attr(p, "pulso_espec") <- espec
  # El respaldo (imagen) escribe su pie desde `note_outside`: sin esto el grupo chico sólo salía en la lámina nativa.
  if (!is.null(espec$nota_grupo_chico)) attr(p, "note_outside") <- .lam_unir_base(attr(p, "note_outside", exact = TRUE), espec$nota_grupo_chico)
  p
}

#' Marca las preguntas con menos de `umbral` casos en algún grupo, como el Dashboard marca la base insuficiente
#'
#' Un grupo grande puede tener pocas respuestas en una pregunta (DCI, "Chatbot K-T0": 2 estudiantes de posgrado frente a
#' 1,393 de pregrado). La diferencia de esa fila lleva un asterisco, va en gris, y el pie dice por qué. Cuando todo el grupo
#' es chico ya lo dice la nota del grupo chico y no se marca fila por fila.
#' @return La especificación con `filas_chicas` (lógico por fila) y, si hay alguna, `nota_filas_chicas`, que va al pie
#'   (explica el asterisco; la nota del grupo chico, en cambio, va al analista).
#' @keywords internal
.dumbbell_marcar_filas_chicas <- function(espec, umbral = .GRUPO_CHICO_UMBRAL) {
  N <- espec$casos
  if (!is.matrix(N) || !nrow(N) || !is.null(espec$nota_grupo_chico)) return(espec)
  chica <- apply(N, 1, function(v) any(is.finite(v) & v < umbral))
  if (!any(chica)) return(espec)
  espec$filas_chicas <- chica
  espec$textos_diferencia[chica] <- paste0(espec$textos_diferencia[chica], "*")
  espec$nota_filas_chicas <- sprintf("* Menos de %d casos en uno de los grupos.", as.integer(umbral))
  espec
}

# Piso de casos de las comparaciones (Gonzalo, 2026-12-22, evaluación v6, DCI p78 y p79): un grupo con menos de 5 casos
# no se compara. De 5 a 29 casos sigue marcado como referencial (`.GRUPO_CHICO_UMBRAL`).
.COMPARACION_PISO_CASOS <- 5L

#' Quita de una comparación lo que tiene menos de `piso` casos y dice qué se quitó
#'
#' Primero el grupo entero (si quedan dos o más grupos); después cada pregunta donde algún grupo queda bajo el piso. Si
#' no quedara nada que comparar, no quita nada y avisa al analista.
#' @return `list(data, nota)`; `nota` es `NULL` si no se quitó nada.
#' @keywords internal
.comparacion_omitir_pocos_casos <- function(d, var_eje, var_grupo, col_casos, piso = .COMPARACION_PISO_CASOS) {
  if (is.null(col_casos) || !col_casos %in% names(d) || !nrow(d)) return(list(data = d, nota = NULL))
  n <- suppressWarnings(as.numeric(d[[col_casos]]))
  g <- as.character(d[[var_grupo]]); e <- as.character(d[[var_eje]])
  n_grupo <- tapply(n, g, function(v) if (any(is.finite(v))) max(v[is.finite(v)]) else NA_real_)
  fuera_g <- names(n_grupo)[is.finite(n_grupo) & n_grupo < piso]
  notas <- character(0)
  if (length(fuera_g) && length(unique(g)) - length(fuera_g) >= 2L) {
    keep <- !g %in% fuera_g
    d <- d[keep, , drop = FALSE]; n <- n[keep]; g <- g[keep]; e <- e[keep]
    if (is.factor(d[[var_grupo]])) d[[var_grupo]] <- droplevels(d[[var_grupo]])
    notas <- c(notas, sprintf("Se omite %s (%s)", paste(fuera_g, collapse = " y "),
                              paste(sprintf("%d %s", as.integer(n_grupo[fuera_g]), ifelse(n_grupo[fuera_g] == 1, "caso", "casos")), collapse = " y ")))
  }
  chicas <- unique(e[is.finite(n) & n < piso])
  if (length(chicas) && length(setdiff(unique(e), chicas))) {
    d <- d[!e %in% chicas, , drop = FALSE]
    if (is.factor(d[[var_eje]])) d[[var_eje]] <- droplevels(d[[var_eje]])
    k <- length(chicas)
    notas <- c(notas, sprintf("Se %s %d %s con menos de %d casos en algún grupo", if (k == 1L) "omite" else "omiten", k,
                              if (k == 1L) "pregunta" else "preguntas", as.integer(piso)))
  } else if (length(chicas)) {
    .pulso_aviso(sprintf("Comparación: todas las preguntas tienen algún grupo con menos de %d casos; se muestran igual.", as.integer(piso)))
  }
  list(data = d, nota = if (length(notas)) paste0(paste(notas, collapse = ". "), ".") else NULL)
}

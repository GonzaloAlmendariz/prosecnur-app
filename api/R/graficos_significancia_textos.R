# Fuente única de los textos de diferencias (propuesta §4.4, ADR 0128 §4)
# =======================================================================
#
# El PPT, el Word, la lámina «Cómo leer», las tablas de cruces y la UI dicen lo mismo con las mismas palabras. Antes el
# Word recibía la nota como caption de ggplot, la lámina 5 decía «confianza de 95%» y las notas «α = 0.05». Aquí vive
# cada frase una sola vez.
#
# Números en es-PE, con punto decimal. «Puntos», no «pp». «p ajustado», sin α en el texto para el cliente.

#' Número con punto decimal y sin ceros sobrantes (0.05, 0.1, 10)
#' @keywords internal
.sig_num <- function(x) {
  x <- as.numeric(x)
  out <- formatC(x, format = "f", digits = 2)
  out <- sub("0+$", "", out)
  sub("\\.$", "", out)
}

#' Porcentaje entero para el texto (44 → «44%»)
#' @keywords internal
.sig_pct <- function(p) paste0(round(100 * as.numeric(p)), "%")

#' Nombre legible del conglomerado («aula», «curso horario»)
#' @keywords internal
.sig_nombre_conglomerado <- function(col) {
  col <- as.character(col %||% "")[1]
  if (is.na(col) || !nzchar(col)) return("conglomerado")
  gsub("[_.]+", " ", tolower(sub("_id$", "", col)))
}

#' Línea de la nota para una base sin la columna de conglomerado en un estudio multibase, o NULL
#' @keywords internal
.sig_texto_sin_conglomerado <- function(regla) {
  base <- attr(regla, "mas_sin_conglomerado")
  if (is.null(base)) return(NULL)
  nombre <- if (nzchar(base)) .radar_mb_capitalizar(base) else "esta base"
  sprintf("En %s no hay conglomerado: se prueba como muestreo aleatorio simple.", nombre)
}

#' ¿La prueba usa conglomerados? Rao-Scott, salvo en la base multibase sin la columna (`mas_sin_conglomerado`)
#' @keywords internal
.sig_por_conglomerado <- function(regla) {
  identical(regla$prueba, "rao_scott") && is.null(attr(regla, "mas_sin_conglomerado")) &&
    length(regla$conglomerado) > 0L && nzchar(as.character(regla$conglomerado)[1])
}

#' ¿La muestra es por conglomerados y la base no trae la columna? (`.sig_marcar_sin_conglomerado`)
#' @keywords internal
.sig_falta_conglomerado <- function(regla) isTRUE(attr(regla, "sin_conglomerado_del_diseno")) && !.sig_por_conglomerado(regla)

#' Nombre de la prueba de la regla en minúscula, para insertar en una frase ("la prueba de Rao-Scott por aula")
#' @keywords internal
.sig_nombre_prueba <- function(regla) {
  if (.sig_sin_prueba(regla)) return("sin prueba de significancia")
  if (.sig_por_conglomerado(regla)) return(paste0("Rao-Scott por ", .sig_nombre_conglomerado(regla$conglomerado)))
  if (.sig_falta_conglomerado(regla)) return("prueba sin considerar las manzanas o las aulas")
  if (identical(regla$prueba, "rao_scott")) return("prueba con la varianza del diseño")
  "prueba z"
}

#' ¿La regla marca sin prueba, solo por puntos y base mínima? (censos, cuotas y conveniencia, D2 del revamp)
#' @keywords internal
.sig_sin_prueba <- function(regla) identical((regla %||% list())$prueba, "umbral")

#' Frase del método: qué prueba y qué corrección
#'
#' En la base sin conglomerado de un estudio multibase, la prueba la dice la línea de `.sig_texto_sin_conglomerado`:
#' con `con_base` va delante (la tabla de cruces); sin él, sólo el nivel y la corrección (la nota de la lámina ya la
#' lleva en su contexto).
#' @keywords internal
.sig_texto_metodo <- function(regla, con_base = TRUE) {
  if (.sig_sin_prueba(regla)) {
    return(sprintf("Sin prueba de significancia (la muestra no es aleatoria): se marca una diferencia de al menos %s puntos entre grupos de %s casos o más.",
                   .sig_num(regla$umbral_puntos %||% 10), .sig_num(regla$base_minima %||% 50)))
  }
  alfa <- .sig_num(regla$alfa %||% 0.05)
  corr <- if (identical(regla$correccion, "bh_informe")) "Benjamini-Hochberg" else "Bonferroni"
  mas <- .sig_texto_sin_conglomerado(regla)
  if (!is.null(mas)) {
    resto <- sprintf("p < %s con corrección de %s.", alfa, corr)
    return(if (isTRUE(con_base)) paste(mas, resto) else resto)
  }
  prueba <- if (.sig_por_conglomerado(regla)) {
    paste0("Rao-Scott por ", .sig_nombre_conglomerado(regla$conglomerado))
  } else if (.sig_falta_conglomerado(regla)) {
    "Prueba sin considerar las manzanas o las aulas, que la base no trae"
  } else if (identical(regla$prueba, "rao_scott")) {
    "Prueba con la varianza del diseño"
  } else {
    "Prueba z"
  }
  sprintf("%s, p < %s con corrección de %s.", prueba, alfa, corr)
}

#' Línea de marcas de la nota (con o sin frágiles)
#' @keywords internal
.sig_texto_linea_marcas <- function(regla, hay_fragiles = FALSE, frente_al_resto = FALSE) {
  umbral <- .sig_num(regla$umbral_puntos %||% 10)
  if (.sig_sin_prueba(regla)) {
    marca <- if (isTRUE(frente_al_resto)) {
      sprintf("▲▼  Mayor o menor que el resto de los grupos: diferencia de al menos %s puntos.", umbral)
    } else {
      sprintf("▲A  Mayor que el grupo de esa letra: diferencia de al menos %s puntos.", umbral)
    }
    return(paste(marca, .sig_texto_metodo(regla, con_base = FALSE)))
  }
  magnitud <- if ((regla$umbral_puntos %||% 0) > 0) sprintf(" y de al menos %s puntos", umbral) else ""
  marca <- if (isTRUE(frente_al_resto)) {
    sprintf("▲▼  Mayor o menor que el resto de los grupos: diferencia significativa%s.", magnitud)
  } else {
    sprintf("▲A  Mayor que el grupo de esa letra: diferencia significativa%s.", magnitud)
  }
  fragil <- if (isTRUE(hay_fragiles)) {
    sprintf(" △A  Frágil: igual, con p ajustado entre 0.01 y %s.", .sig_num(regla$alfa %||% 0.05))
  } else {
    ""
  }
  paste0(marca, fragil, " ", .sig_texto_metodo(regla, con_base = FALSE))
}

#' Nota cuando ninguna diferencia se sostiene: dice las cifras extremas, porque el silencio se leería como «no se probó»
#' @keywords internal
.sig_texto_ninguna <- function(regla, p_max, grupo_max, p_min, grupo_min, niveles = FALSE) {
  quien <- if (isTRUE(niveles)) "niveles" else "grupos"
  if (.sig_sin_prueba(regla)) {
    return(sprintf("Ninguna diferencia entre %s llega a %s puntos. %s", quien, .sig_num(regla$umbral_puntos %||% 10),
                   .sig_texto_metodo(regla)))
  }
  if (!is.finite(p_max) || !is.finite(p_min) || !nzchar(grupo_max %||% "")) {
    return(sprintf("Ninguna diferencia entre %s es significativa. %s", quien, .sig_texto_metodo(regla)))
  }
  sprintf("Ninguna diferencia entre %s es significativa: el %s de %s y el %s de %s no se distinguen con esta muestra. %s",
          quien, .sig_pct(p_max), grupo_max, .sig_pct(p_min), grupo_min, .sig_texto_metodo(regla))
}

#' Línea de contexto de los grupos que no se comparan (base o conglomerados insuficientes)
#'
#' Q3 (ola 2) / O2 (ola 3): la nota decía «Con trama: …» y ningún motor dibuja esa trama, así que afirmaba lo que la lámina no
#' muestra. Dice lo que se ve: el umbral de la regla del estudio y que esos grupos se muestran como referencia. Fuente única: el
#' inspector de diferencias del frontend repite este texto.
#' @param etiquetas Grupos que no se comparan; sin ninguno no hay línea.
#' @keywords internal
.sig_texto_bases_chicas <- function(regla, etiquetas) {
  etiquetas <- unique(as.character(etiquetas[nzchar(etiquetas)]))
  if (!length(etiquetas)) return(NULL)
  cond <- if (.sig_por_conglomerado(regla)) {
    sprintf("menos de %s casos o de %s %ss", .sig_num(regla$base_minima), regla$conglomerados_minimos,
            .sig_nombre_conglomerado(regla$conglomerado))
  } else {
    sprintf("menos de %s casos", .sig_num(regla$base_minima))
  }
  sprintf("Los grupos con %s se muestran como referencia y no se comparan.", cond)
}

#' Línea de contexto del *top two box*
#' @keywords internal
.sig_texto_top_two_box <- function(rotulo, opciones) {
  sprintf("%s: %s. La marca compara ese indicador. «No sé» se muestra y cuenta en la base, pero no se compara.",
          rotulo, paste(opciones, collapse = " + "))
}

#' Línea de contexto de la respuesta múltiple
#' @keywords internal
.sig_texto_multiple <- function(k_omitidas = 0L) {
  base <- "Respuesta múltiple: cada opción se compara por separado y los porcentajes no suman 100%."
  if (k_omitidas > 0L) {
    base <- paste0(base, sprintf(" Se omiten %d opciones sin diferencias (ver tablas de cruces).", as.integer(k_omitidas)))
  }
  base
}

#' Abstención por diseño
#' @keywords internal
.sig_texto_abstencion <- function(motivo = c("repeat", "dependiente", "desconocido", "misma_pregunta",
                                             "fuera_de_prueba", "menos_de_dos_grupos", "sin_grupos_comparables",
                                             "corte_en_vivo")) {
  motivo <- match.arg(motivo)
  switch(motivo,
    "repeat" = paste0("No se marcan diferencias: cada estudiante aporta varias respuestas (grupo repetido) y las ",
                    "observaciones no son independientes."),
    dependiente = paste0("No se marcan diferencias: las barras comparan preguntas respondidas por las mismas personas ",
                         "y la prueba exige grupos independientes."),
    desconocido = "No se marcan diferencias: no se pudo establecer si las observaciones son independientes.",
    # Dos respuestas de una misma pregunta, lado a lado (tarjeta de diferencias del tablero).
    misma_pregunta = paste0("Entre las dos respuestas no se marcan diferencias: salen de las mismas personas y la prueba ",
                            "exige grupos independientes."),
    fuera_de_prueba = paste0("No se marcan diferencias: la regla del estudio no compara esta respuesta (no sabe, ",
                             "no responde u otra)."),
    menos_de_dos_grupos = "No se marcan diferencias: con este filtro el grupo no tiene dos categorías con casos.",
    sin_grupos_comparables = "No se marcan diferencias: ningún grupo se pudo comparar con el resto.",
    # Tarjeta del tablero con un filtro que puso quien presenta (decisión D8).
    corte_en_vivo = paste0("No se marcan diferencias: el filtro que se puso al presentar no es uno de los cortes ",
                           "que declara el tablero. Las cifras sí son las de ese filtro.")
  )
}

#' Línea de las diferencias significativas que no llegan al umbral de puntos, o NULL sin umbral
#' @keywords internal
.sig_texto_bajo_umbral <- function(regla) {
  umbral <- regla$umbral_puntos %||% 0
  if (umbral <= 0 || .sig_sin_prueba(regla)) return(NULL)
  sprintf("Hay diferencias significativas de menos de %s puntos: no se marcan.", .sig_num(umbral))
}

#' Redacción sugerida para el informe («Copiar redacción» de la UI)
#'
#' La frágil se redacta con prudencia y no se lleva a conclusiones (plan de análisis, regla 4).
#' @keywords internal
.sig_texto_redaccion <- function(fila, grupo_a, grupo_b, p_a, p_b, fragil = FALSE) {
  if (isTRUE(fragil)) {
    sprintf("En %s, «%s» es algo más frecuente que en %s (%s frente a %s).",
            grupo_a, fila, grupo_b, .sig_pct(p_a), .sig_pct(p_b))
  } else {
    sprintf("En %s, «%s» es más frecuente que en %s (%s frente a %s).",
            grupo_a, fila, grupo_b, .sig_pct(p_a), .sig_pct(p_b))
  }
}

# --- Lámina «Cómo leer las diferencias» (propuesta §3.4) ----------------------------------------------------------
#
# El texto de esa lámina explicaba una prueba que el informe ya no usa («prueba z… Bonferroni… 95%»). Ahora se genera
# desde la regla del estudio en cada exportación: si cambia la regla, cambia la explicación. Solo se dice lo que el
# motor dibuja (la trama de los grupos chicos aún no se dibuja, así que no se promete).

.SIG_COMO_LEER_RX <- "c[oó]mo\\s+leer\\s+las\\s+diferencias"

#' Texto de «Cómo leer las diferencias entre grupos» desde la regla
#' @keywords internal
.sig_texto_como_leer <- function(regla) {
  umbral <- regla$umbral_puntos %||% 0
  magnitud <- if (umbral > 0) sprintf(" y de al menos %s puntos", .sig_num(umbral)) else ""
  base_min <- if (.sig_por_conglomerado(regla)) {
    sprintf("menos de %s casos o de %s %ss", .sig_num(regla$base_minima), regla$conglomerados_minimos,
            .sig_nombre_conglomerado(regla$conglomerado))
  } else {
    sprintf("menos de %s casos", .sig_num(regla$base_minima))
  }
  if (.sig_sin_prueba(regla)) {
    lineas <- c(
      "Cada grupo lleva una letra (A, B, C…) junto a su nombre, en la leyenda o en el rótulo de su fila.",
      sprintf("▲A junto a un porcentaje indica que ese valor supera al del grupo A en al menos %s puntos.", .sig_num(umbral)),
      "Un porcentaje sin marca no se aleja tanto de los de los demás grupos.",
      sprintf("Los grupos con %s no se comparan y la nota del gráfico los nombra.", base_min),
      "Cómo se decide: la muestra no es aleatoria, así que no se aplica una prueba de significancia; se marca la diferencia en puntos."
    )
    return(paste(lineas, collapse = "\n\n"))
  }
  prueba <- if (.sig_falta_conglomerado(regla)) {
    "una prueba que no considera las manzanas o las aulas, porque la base no las trae, y puede marcar diferencias de más"
  } else if (!.sig_por_conglomerado(regla) && identical(regla$prueba, "rao_scott")) {
    "una prueba con la varianza del diseño de la muestra"
  } else if (identical(regla$prueba, "rao_scott")) {
    sprintf(paste0("la prueba de Rao-Scott, que considera que las personas fueron encuestadas por %s y que quienes ",
                   "comparten %s tienden a responder de forma parecida"),
            .sig_nombre_conglomerado(regla$conglomerado), .sig_nombre_conglomerado(regla$conglomerado))
  } else {
    "una prueba z de diferencia de proporciones"
  }
  correccion <- if (identical(regla$correccion, "bh_informe")) {
    "la corrección de Benjamini-Hochberg sobre todas las comparaciones del informe"
  } else {
    "la corrección de Bonferroni dentro de cada fila"
  }
  lineas <- c(
    "Cada grupo lleva una letra (A, B, C…) junto a su nombre, en la leyenda o en el rótulo de su fila.",
    sprintf("▲A junto a un porcentaje indica que ese valor es mayor que el del grupo A: la diferencia es significativa%s.",
            magnitud),
    "Un porcentaje sin marca no se distingue de los de los demás grupos con esta muestra.",
    if (!identical(regla$fragiles, "ocultar")) sprintf(paste0(
      "△A, con contorno punteado, indica una diferencia frágil: cumple las dos condiciones por un margen estrecho ",
      "(p ajustado entre 0.01 y %s) y se lee con prudencia."), .sig_num(regla$alfa %||% 0.05)),
    sprintf("Los grupos con %s no se comparan y la nota del gráfico los nombra.", base_min),
    sprintf("Cómo se decide: las diferencias se evalúan con %s, y con %s (p < %s).", prueba, correccion,
            .sig_num(regla$alfa %||% 0.05))
  )
  paste(lineas[!is.na(lineas) & nzchar(lineas)], collapse = "\n\n")
}

#' El plan con el texto de «Cómo leer las diferencias» generado desde la regla vigente
#'
#' Reconoce la lámina por su título. Sin regla vigente, el plan queda igual.
#' @keywords internal
.sig_plan_como_leer <- function(plan) {
  .tarjetas_plan_lectura(plan)   # ADR 0129: con tarjetas, la lámina se dibuja nativa (graficos_tarjetas_lectura.R)
  ctx <- .sig_informe_vigente()
  if (is.null(ctx) || !is.list(plan)) return(plan)
  slides <- plan$slides %||% NULL
  if (!is.list(slides)) return(plan)
  plan$slides <- lapply(slides, .sig_slide_como_leer, regla = ctx$regla)
  plan
}

#' Una lámina con el texto de «Cómo leer las diferencias» desde la regla (sin regla, la lámina tal cual)
#' @keywords internal
.sig_slide_como_leer <- function(slide, regla = (.sig_informe_vigente() %||% list())$regla) {
  if (!is.list(slide) || !is.list(regla)) return(slide)
  titulo <- as.character(slide$payload$titulo %||% "")[1]
  if (is.na(titulo) || !grepl(.SIG_COMO_LEER_RX, titulo, ignore.case = TRUE, perl = TRUE)) return(slide)
  if (is.null(slide$payload$texto) && is.null(slide$payload$bullets)) return(slide)
  slide$payload$texto <- .sig_texto_como_leer(regla)
  slide$payload$bullets <- NULL
  slide
}

#' Enumeración en prosa: «a», «a y b», «a, b y c» (el registro de la casa no usa punto y coma en la lámina)
#' @keywords internal
.sig_lista_y <- function(x) {
  x <- as.character(x)
  n <- length(x)
  if (n <= 1L) return(paste(x, collapse = ""))
  paste(paste(x[-n], collapse = ", "), x[n], sep = " y ")
}

# Etiquetas de valor, tipo, nivel de medida y valores perdidos de la base que se
# entrega, desde el formulario.
#
# Polarización 2026 (entregas del 8 y 10 de julio): la base llegó con los códigos
# estándar de la casa (el NS/NR del cuestionario, 0, pasó a 94) y las opciones del
# formulario siguieron con el 0. El exportador sólo convertía a numérico las
# columnas que ya traían `labels` pegadas, así que 142 de 305 variables salieron
# como Cadena, sin etiquetas, sin nivel de medida ni perdidos, y nadie se enteró.
# El libro de códigos de la misma entrega sí rotulaba el 94: leía la lista del
# formulario, no la columna. Dos fuentes para la misma pregunta.
#
# Aquí vive la fuente única, `.bases_pares_de_valor()`: la lista del formulario
# más los códigos del estándar que la base trae y la lista no. La usan el .sav,
# el Excel y el CSV (`.aplicar_etiquetas`) y el libro de códigos. Antes de
# escribir el .sav:
# - una select_one toma esas etiquetas y, si todos sus valores son números, se
#   escribe numérica; si no puede, se avisa, nunca en silencio;
# - un código que no está en la lista ni en el estándar se avisa, con la
#   variable y el código;
# - el nivel de medida sale de la lista: escala numérica, lista ordenada u
#   opciones sin orden;
# - NS/NR, "No responde", "No aplica" y el valor perdido se declaran perdidos.

.SAV_ESTANDAR_ETIQUETAS <- c(
  "90" = "No aplica", "94" = "NS/NR", "95" = "No piensa votar", "96" = "Blanco/Viciado",
  "97" = "No votó", "98" = "No sabe", "99" = "No responde"
)

.SAV_ATTRS_DE_AVISO <- c(
  "sav_codigos_sin_etiqueta", "sav_codigos_del_estandar", "sav_cerradas_como_texto",
  "sav_perdidos_no_declarados", "sav_etiquetas_abreviadas"
)

.sav_norm <- function(x) {
  z <- tolower(enc2utf8(as.character(x)))
  z <- chartr("áéíóúüñ", "aeiouun", z)
  gsub("\\s+", " ", trimws(z))
}

# Etiquetas que SPSS debe tratar como perdido: NS/NR (no sabe y no responde
# juntos), no responde o rechaza, no aplica y el valor perdido de digitación.
# "No sabe" solo es una respuesta: no se declara perdido.
.sav_etiqueta_es_perdido <- function(label) {
  z <- .sav_norm(label)
  grepl(paste0(
    "^ns ?/ ?n[rc]\\b|^nsnr$|no sabe ?(/|,|o|y) ?no (responde|contesta|opina|precisa)|",
    "^no (responde|contesta)$|prefiere no (responder|decir)|prefiero no (responder|decir)|",
    "^rechaza( responder| contestar)?$|valor perdido|^perdido$|sin informacion|^sin inf\\b|",
    "^no aplica\\b"
  ), z, perl = TRUE)
}

# Etiquetas que no son un punto de la lista: las de perdido y los valores
# especiales del estándar (No sabe, No piensa votar, Blanco/Viciado).
.sav_etiqueta_es_especial <- function(label) {
  .sav_etiqueta_es_perdido(label) | .bases_is_missingish_label(label) |
    .sav_norm(label) %in% .sav_norm(.SAV_ESTANDAR_ETIQUETAS)
}

.sav_es_numero <- function(x) {
  x <- trimws(as.character(x))
  ok <- !is.na(x) & nzchar(x)
  !is.na(suppressWarnings(as.numeric(x))) | !ok
}

# Un lógico (el indicador de presencia del panel: TRUE/FALSE con 0 = No, 1 = Sí)
# es 0/1: como texto sería "TRUE" y al escribirse quedaba vacío.
.sav_datos_crudos <- function(x) {
  if (inherits(x, "haven_labelled")) x <- vctrs::vec_data(x)
  if (is.logical(x)) as.integer(x) else x
}

# Código como texto comparable: sin espacios, sin ".0" y sin ceros a la izquierda
# ("01" de los datos es el 1 de la lista).
.sav_codigo_canonico <- function(x) {
  z <- trimws(as.character(x))
  z <- sub("\\.0+$", "", z)
  sub("^0+(?=[0-9])", "", z, perl = TRUE)
}

.sav_df_vacio <- function(...) {
  cols <- c(...)
  as.data.frame(stats::setNames(replicate(length(cols), character(0), simplify = FALSE), cols),
                stringsAsFactors = FALSE)
}

#' Pares código y etiqueta de una variable de la base que se entrega.
#'
#' Fuente única de las etiquetas de valor del .sav, del Excel, del CSV y del
#' libro de códigos. Parte de la lista del formulario (o de las etiquetas de la
#' columna cuando la variable no tiene lista) y, en una pregunta de opción única,
#' suma los códigos del estándar de valores especiales que la base trae y la
#' lista no.
#'
#' @return lista con `pares` (code, label, origen: "instrumento", "columna" o
#'   "estandar"), `sin_etiqueta` (códigos observados que no están en la lista ni
#'   en el estándar), `no_numericos` (valores observados que no son números) y
#'   `cerrada` (si la variable es de opción única en el formulario).
#' @keywords internal
.bases_pares_de_valor <- function(df, rp_inst, var) {
  rp_inst <- rp_inst %||% list()
  col <- df[[var]]
  ch <- .bases_choice_pairs_for_var(df, rp_inst, var)
  pares <- if (nrow(ch)) {
    data.frame(code = as.character(ch$name), label = as.character(ch$label),
               origen = "instrumento", stringsAsFactors = FALSE)
  } else {
    p <- .bases_label_pairs(attr(col, "labels", exact = TRUE))
    data.frame(code = p$code, label = p$label, origen = rep("columna", nrow(p)), stringsAsFactors = FALSE)
  }
  row <- .bases_survey_row(rp_inst$survey, var)
  cerrada <- nrow(row) > 0L && identical(.bases_xlsform_base_type(row$type[1L]), "select_one")
  out <- list(pares = pares, sin_etiqueta = character(0), no_numericos = character(0), cerrada = cerrada)
  if (!cerrada) return(out)

  crudo <- .sav_codigo_canonico(.sav_datos_crudos(col))
  obs <- unique(crudo[!is.na(crudo) & nzchar(crudo)])
  if (!length(obs)) return(out)
  obs_num <- suppressWarnings(as.numeric(obs))
  lista_num <- suppressWarnings(as.numeric(pares$code))
  # Por valor, no por texto: 94.0 de los datos es el 94 de la lista.
  en_lista <- obs %in% pares$code | (!is.na(obs_num) & obs_num %in% lista_num[!is.na(lista_num)])
  faltan <- obs[!en_lista]
  estandar <- intersect(faltan, names(.SAV_ESTANDAR_ETIQUETAS))
  if (length(estandar)) {
    out$pares <- rbind(pares, data.frame(code = estandar, label = unname(.SAV_ESTANDAR_ETIQUETAS[estandar]),
                                         origen = "estandar", stringsAsFactors = FALSE))
  }
  out$sin_etiqueta <- setdiff(faltan, estandar)
  out$no_numericos <- obs[is.na(obs_num)]
  out
}

# Suma a los pares que usa `.aplicar_etiquetas` (Excel y CSV) los códigos del
# estándar que la base trae: el 94 sale "NS/NR" igual que en el .sav.
.bases_pares_sumar_estandar <- function(pairs, df, rp_inst, var) {
  est <- .bases_pares_de_valor(df, rp_inst, var)$pares
  est <- est[est$origen == "estandar", , drop = FALSE]
  col_codigo <- if ("code" %in% names(pairs)) "code" else "name"
  est <- est[!est$code %in% as.character(pairs[[col_codigo]]), , drop = FALSE]
  if (!nrow(est)) return(pairs)
  nuevo <- stats::setNames(data.frame(est$code, est$label, stringsAsFactors = FALSE), c(col_codigo, "label"))
  rbind(pairs[, c(col_codigo, "label"), drop = FALSE], nuevo)
}

# Deja en `labels` de cada pregunta de opción única los códigos del estándar que
# la base trae. Es lo que lee el libro de códigos.
.bases_etiquetas_de_valor_en_attr <- function(df, rp_inst) {
  survey <- (rp_inst %||% list())$survey
  if (!is.data.frame(survey) || !nrow(survey)) return(df)
  for (v in intersect(names(df), as.character(survey$name))) {
    res <- .bases_pares_de_valor(df, rp_inst, v)
    est <- res$pares[res$pares$origen == "estandar", , drop = FALSE]
    if (!res$cerrada || !nrow(est)) next
    actuales <- .bases_label_pairs(attr(df[[v]], "labels", exact = TRUE))
    if (!nrow(actuales)) actuales <- res$pares[res$pares$origen != "estandar", c("code", "label"), drop = FALSE]
    est <- est[!est$code %in% actuales$code, , drop = FALSE]
    attr(df[[v]], "labels") <- stats::setNames(c(actuales$label, est$label), c(actuales$code, est$code))
  }
  df
}

# ---- Avisos ---------------------------------------------------------------

.sav_listar <- function(x, max = 12L) {
  x <- unique(as.character(x))
  if (length(x) <= max) return(paste(x, collapse = ", "))
  sprintf("%s y %d más", paste(x[seq_len(max)], collapse = ", "), length(x) - max)
}

.sav_por_variable <- function(d, col) {
  partes <- vapply(split(d[[col]], factor(d$variable, levels = unique(d$variable))),
                   function(x) .sav_listar(x), character(1))
  paste(sprintf("%s (%s)", names(partes), partes), collapse = "; ")
}

.sav_aviso_sin_etiqueta <- function(d) {
  if (!is.data.frame(d) || !nrow(d)) return(character(0))
  sprintf("Códigos de la base sin etiqueta en el formulario ni en el estándar de valores especiales: %s.",
          .sav_por_variable(d, "codigo"))
}

.sav_aviso_del_estandar <- function(d) {
  if (!is.data.frame(d) || !nrow(d)) return(character(0))
  por_codigo <- split(d, factor(d$codigo, levels = unique(d$codigo)))
  partes <- vapply(por_codigo, function(x) {
    sprintf("%s = %s en %s", x$codigo[1L], x$etiqueta[1L], .sav_listar(x$variable))
  }, character(1))
  sprintf("Códigos de la base que no están en las opciones del formulario, rotulados con el estándar de valores especiales: %s.",
          paste(partes, collapse = "; "))
}

.sav_aviso_como_texto <- function(d) {
  if (!is.data.frame(d) || !nrow(d)) return(character(0))
  sprintf("Preguntas de opción única que salen como texto porque traen valores que no son números: %s.",
          .sav_por_variable(d, "valor"))
}

.sav_aviso_perdidos_fuera <- function(d) {
  if (!is.data.frame(d) || !nrow(d)) return(character(0))
  sprintf("SPSS admite tres valores perdidos por variable; quedan como válidos: %s.",
          .sav_por_variable(d, "codigo"))
}

.sav_aviso_abreviadas <- function(vars) {
  n <- length(vars)
  if (!n) return(character(0))
  sprintf("%s de variable se %s para caber en los 256 bytes de SPSS: %s.",
          if (n == 1L) "1 etiqueta" else sprintf("%d etiquetas", n),
          if (n == 1L) "abrevió" else "abreviaron", .sav_listar(vars))
}

#' Avisos de la exportación a .sav, en frases.
#'
#' @param df data frame devuelto por `.bases_export_sav()`.
#' @return vector de texto, vacío si no hay nada que avisar.
#' @keywords internal
.bases_sav_avisos <- function(df) {
  a <- function(nombre) attr(df, nombre, exact = TRUE)
  c(.sav_aviso_como_texto(a("sav_cerradas_como_texto")),
    .sav_aviso_sin_etiqueta(a("sav_codigos_sin_etiqueta")),
    .sav_aviso_del_estandar(a("sav_codigos_del_estandar")),
    .sav_aviso_perdidos_fuera(a("sav_perdidos_no_declarados")),
    .sav_aviso_abreviadas(a("sav_etiquetas_abreviadas")))
}

# Los pasos del export dejan sus hallazgos en atributos del data frame, que el
# paso siguiente puede perder: se recogen tras cada paso y se adjuntan al final.
.sav_recoger_avisos <- function(acum, df) {
  for (a in .SAV_ATTRS_DE_AVISO) {
    val <- attr(df, a, exact = TRUE)
    if (!is.null(val)) acum[[a]] <- val
  }
  acum
}

.sav_adjuntar_avisos <- function(df, acum) {
  for (a in names(acum)) attr(df, a) <- acum[[a]]
  attr(df, "sav_avisos") <- .bases_sav_avisos(df)
  df
}

# ---- Tipo y etiquetas de las preguntas de opción única ---------------------

# Completa `labels` de las select_one desde la fuente única y las deja numéricas
# cuando todos sus valores son números. Anota en atributos del data frame lo que
# hay que avisar: códigos sin etiqueta, códigos rotulados con el estándar y
# preguntas que quedan como texto.
.bases_sav_etiquetas_del_instrumento <- function(df, rp_inst) {
  survey <- (rp_inst %||% list())$survey
  sin <- .sav_df_vacio("variable", "codigo")
  est <- .sav_df_vacio("variable", "codigo", "etiqueta")
  texto <- .sav_df_vacio("variable", "valor")
  if (is.data.frame(survey) && nrow(survey)) {
    for (v in names(df)) {
      res <- .bases_pares_de_valor(df, rp_inst, v)
      if (!res$cerrada) next
      pares <- res$pares
      # Lista con códigos de texto ("si", "no"): la variable es texto por diseño.
      lista_de_texto <- nrow(pares) > 0L && !all(.sav_es_numero(pares$code))
      # Un valor que no es número se avisa una vez, como texto, no también como código.
      sin_v <- if (lista_de_texto) res$sin_etiqueta else setdiff(res$sin_etiqueta, res$no_numericos)
      if (length(sin_v)) sin <- rbind(sin, data.frame(variable = v, codigo = sin_v, stringsAsFactors = FALSE))
      if (lista_de_texto) next
      if (length(res$no_numericos)) {
        texto <- rbind(texto, data.frame(variable = v, valor = res$no_numericos, stringsAsFactors = FALSE))
        next
      }
      del_estandar <- pares[pares$origen == "estandar", , drop = FALSE]
      if (nrow(del_estandar)) {
        est <- rbind(est, data.frame(variable = v, codigo = del_estandar$code,
                                     etiqueta = del_estandar$label, stringsAsFactors = FALSE))
      }
      x <- df[[v]]
      num <- suppressWarnings(as.numeric(.sav_codigo_canonico(.sav_datos_crudos(x))))
      attr(num, "label") <- attr(x, "label", exact = TRUE)
      if (nrow(pares)) attr(num, "labels") <- stats::setNames(as.character(pares$label), as.character(pares$code))
      # Los perdidos que la columna ya traía (un .sav releído) se conservan.
      for (a in c("measure", "format.spss", "display_width", "na_values", "na_range")) attr(num, a) <- attr(x, a, exact = TRUE)
      df[[v]] <- num
    }
  }
  for (m in c(.sav_aviso_como_texto(texto), .sav_aviso_sin_etiqueta(sin), .sav_aviso_del_estandar(est))) message(m)
  attr(df, "sav_codigos_sin_etiqueta") <- sin
  attr(df, "sav_codigos_del_estandar") <- est
  attr(df, "sav_cerradas_como_texto") <- texto
  df
}

# ---- Nivel de medida --------------------------------------------------------

# Puntos de la lista sin los valores especiales, ordenados por código.
.sav_pares_sustantivos <- function(col) {
  pairs <- .bases_label_pairs(attr(col, "labels", exact = TRUE))
  if (!nrow(pairs)) return(pairs)
  pairs <- pairs[!.sav_etiqueta_es_especial(pairs$label), , drop = FALSE]
  cod <- suppressWarnings(as.numeric(pairs$code))
  if (!any(is.na(cod))) pairs <- pairs[order(cod), , drop = FALSE]
  pairs
}

# Escala numérica: enteros consecutivos cuyos puntos no llevan texto propio
# (2 = "2"). Con siete puntos o más basta que los interiores sean números: es
# la escala de 1 a 10 con los extremos rotulados. Con menos puntos, todos.
.sav_es_escala_numerica <- function(col) {
  pairs <- .sav_pares_sustantivos(col)
  if (nrow(pairs) < 3L) return(FALSE)
  cod <- suppressWarnings(as.numeric(pairs$code))
  if (any(is.na(cod)) || any(cod != round(cod)) || any(diff(cod) != 1)) return(FALSE)
  lab <- trimws(pairs$label)
  sin_texto <- lab == as.character(cod) | !nzchar(lab)
  if (all(sin_texto)) return(TRUE)
  nrow(pairs) >= 7L && all(sin_texto[-c(1L, length(cod))])
}

# Lista ordenada: se decide sobre los puntos sustantivos en orden de código. Un
# 94 agregado después del 99, o un 0 = NS/NR antes del 1, no rompen el orden.
.sav_es_lista_ordenada <- function(col) {
  pairs <- .sav_pares_sustantivos(col)
  if (nrow(pairs) < 3L) return(FALSE)
  tmp <- 0
  attr(tmp, "labels") <- stats::setNames(as.character(pairs$label), as.character(pairs$code))
  .is_ordinal_choice_list(tmp)
}

# `rp_inst` trae lo que el analista declaró a mano en "Es ordinal" de Analítica,
# Categorías (`listas_ordinales_declaradas` y `listas_nominales`, que estampa
# `.analitica_apply_data_review`). Eso decide entre ordinal y nominal; sin
# declarar, decide la lista. Una escala numérica es escala en los dos casos.
.bases_sav_medida <- function(name, col, survey, rp_inst = NULL) {
  row <- .bases_survey_row(survey, name)
  base <- if (nrow(row)) .bases_xlsform_base_type(row$type[1L]) else ""
  if (identical(base, "select_one")) {
    if (.sav_es_escala_numerica(col)) return("scale")
    lista <- .bases_survey_list_name(row)
    if (lista %in% as.character(unlist((rp_inst %||% list())$listas_nominales))) return("nominal")
    if (lista %in% as.character(unlist((rp_inst %||% list())$listas_ordinales_declaradas))) return("ordinal")
    return(if (.sav_es_lista_ordenada(col)) "ordinal" else "nominal")
  }
  # Un identificador numérico (número de encuesta, folio) nombra casos: nominal.
  if (base %in% c("integer", "decimal", "calculate", "") &&
      grepl("^(num|numero|nro|n)_?(de_)?(encuesta|cuestionario|ficha)$|^id$|^id_|_id$|^folio|^uuid$",
            tolower(name), perl = TRUE)) return("nominal")
  .infer_measure(name, col, survey)
}

# Medida que el export escribiría para una variable de la base tal como está,
# antes de pegarle las etiquetas: la usa la vista previa de la pestaña Bases.
.bases_sav_medida_prevista <- function(df, rp_inst, var) {
  col <- df[[var]]
  pares <- .bases_pares_de_valor(df, rp_inst, var)$pares
  if (nrow(pares)) attr(col, "labels") <- stats::setNames(as.character(pares$label), as.character(pares$code))
  .bases_sav_medida(var, col, (rp_inst %||% list())$survey, rp_inst)
}

# ---- Valores perdidos -------------------------------------------------------

# Códigos que se declaran perdidos según sus etiquetas.
.bases_sav_codigos_perdidos <- function(col) {
  pairs <- .bases_label_pairs(attr(col, "labels", exact = TRUE))
  if (!nrow(pairs)) return(numeric(0))
  cod <- suppressWarnings(as.numeric(pairs$code[.sav_etiqueta_es_perdido(pairs$label)]))
  sort(unique(cod[!is.na(cod)]))
}

# Declara perdidos en las columnas labelled_spss. SPSS admite hasta tres valores
# discretos; con más, un rango que los cubra si no atrapa códigos válidos, y si
# no, los tres primeros empezando por los que la base trae.
.bases_sav_declarar_perdidos <- function(df) {
  fuera <- .sav_df_vacio("variable", "codigo")
  for (v in names(df)) {
    x <- df[[v]]
    if (!inherits(x, "haven_labelled_spss")) next
    if (!is.null(attr(x, "na_values", exact = TRUE)) || !is.null(attr(x, "na_range", exact = TRUE))) next
    perd <- .bases_sav_codigos_perdidos(x)
    if (!length(perd)) next
    labs <- attr(x, "labels", exact = TRUE)
    datos <- vctrs::vec_data(x)
    validos <- setdiff(c(unname(labs), datos[!is.na(datos)]), perd)
    keep <- attributes(x)[setdiff(names(attributes(x)), c("class", "labels", "na_values", "na_range", "label"))]
    if (length(perd) <= 3L) {
      y <- haven::labelled_spss(datos, labels = labs, na_values = perd,
                                label = attr(x, "label", exact = TRUE))
    } else if (!any(validos >= min(perd) & validos <= max(perd))) {
      y <- haven::labelled_spss(datos, labels = labs, na_range = range(perd),
                                label = attr(x, "label", exact = TRUE))
    } else {
      observados <- perd[perd %in% datos]
      declarados <- c(observados, setdiff(perd, observados))[seq_len(3L)]
      y <- haven::labelled_spss(datos, labels = labs, na_values = sort(declarados),
                                label = attr(x, "label", exact = TRUE))
      # Sólo importa el que la base trae: ese queda contando como respuesta.
      quedan <- setdiff(observados, declarados)
      if (length(quedan)) {
        fuera <- rbind(fuera, data.frame(variable = v, codigo = as.character(quedan), stringsAsFactors = FALSE))
      }
    }
    for (a in names(keep)) attr(y, a) <- keep[[a]]
    df[[v]] <- y
  }
  for (m in .sav_aviso_perdidos_fuera(fuera)) message(m)
  attr(df, "sav_perdidos_no_declarados") <- fuera
  df
}

# Líneas MISSING VALUES de la sintaxis de respaldo: lo mismo que lleva el .sav.
.bases_sps_lineas_perdidos <- function(df) {
  num <- function(x) format(x, trim = TRUE, scientific = FALSE, drop0trailing = TRUE)
  spec <- vapply(names(df), function(v) {
    vals <- attr(df[[v]], "na_values", exact = TRUE)
    rng <- attr(df[[v]], "na_range", exact = TRUE)
    partes <- c(if (length(vals)) paste(num(sort(vals)), collapse = ", "),
                if (length(rng) >= 2L) sprintf("%s THRU %s", num(min(rng)), num(max(rng))))
    if (length(partes)) paste(partes, collapse = ", ") else ""
  }, character(1))
  spec <- spec[nzchar(spec)]
  if (!length(spec)) return(character(0))
  por_spec <- split(names(spec), factor(spec, levels = unique(spec)))
  vapply(names(por_spec), function(s) {
    sprintf("MISSING VALUES %s (%s).", paste(por_spec[[s]], collapse = " "), s)
  }, character(1), USE.NAMES = FALSE)
}

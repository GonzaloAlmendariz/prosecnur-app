# Motor del formulario en papel — que es cada fila del survey en el papel.
#
# Item 44 (tercera tanda) con la regla vigente de
# `docs/qa/reglas-papel-numeracion-saltos-2026-10-15.md` §44. Antes los campos
# sin rotulo o automaticos salian como preguntas numeradas vacias (22 en 12
# instrumentos del corpus). Cada fila recibe un ROL:
#
#   pregunta     numerable, se imprime como siempre
#   control      fecha / hora de inicio y termino / N.º de cuestionario: se anota
#                a mano en papel aunque en CAPI sea automatico. Sin numero, con
#                etiqueta `[var]`
#   cabecera     el N.º de cuestionario cuando la cabecera ya trae sus casillas:
#                se vincula a ellas y no se repite
#   especifique  «Otro, especifique» estructural: va en linea junto a la opcion
#                de la pregunta anterior, sin numero, con `[var]`
#   omitida      no tiene lugar en el papel: filas `appearance=label` (cabecera
#                de table-list, en silencio), geopuntos y variables de proceso
#                (`_recod`, `_cod`, agrupaciones `edadg`), con aviso
#   otra         el resto (estructura, notas, calculados): sin cambio

.FORM_CAMPOS_GEO <- c("geopoint", "geotrace", "geoshape", "start-geopoint",
                      "background-geopoint")
# Evidencias que toma el teléfono: en una hoja no se puede tomar una foto ni grabar, así que tampoco van al papel
# (capacitación del 2026-12-04: "Tome una foto de la fachada" salía con un recuadro vacío).
.FORM_CAMPOS_CAPTURA <- c("image", "audio", "video")

# Palabras que no dicen nada de una pregunta «Especifique»: si el rotulo solo
# tiene estas, es generico.
.FORM_CAMPOS_GENERICAS <- c("por", "favor", "especifique", "especifica", "especificar",
                            "especifiquen", "especifico", "otro", "otra", "otros", "otras",
                            "cual", "cuales", "indique", "other", "specify", "please")

.form_campos_sin_tildes <- function(x) {
  tolower(iconv(enc2utf8(as.character(x)), "UTF-8", "ASCII//TRANSLIT", sub = ""))
}

.form_campos_rotulo_generico <- function(label) {
  t <- .form_campos_sin_tildes(.form_pdf_clean_text(label))
  palabras <- strsplit(gsub("[^a-z ]", " ", t), "\\s+")[[1]]
  palabras <- palabras[nzchar(palabras)]
  !length(palabras) || all(palabras %in% .FORM_CAMPOS_GENERICAS)
}

# ¿El rotulo, sin las palabras genericas, sólo repite el de la opcion?
.form_campos_rotulo_de_la_opcion <- function(label, etiqueta_opcion) {
  palabras <- function(x) {
    t <- .form_campos_sin_tildes(.form_pdf_clean_text(x))
    p <- strsplit(gsub("[^a-z ]", " ", t), "\\s+")[[1]]
    p[nzchar(p) & !p %in% .FORM_CAMPOS_GENERICAS]
  }
  propias <- palabras(label)
  length(propias) > 0L && all(propias %in% palabras(etiqueta_opcion))
}

# ¿El rotulo PIDE especificar? «Especifica la otra instancia interna…», «Otro cargo
# (especifica)» (HSyVbG 2026, P23/P29/P58: salían como sub-preguntas con letra
# dispareja; decisión de Gonzalo 2026-10-22: en línea bajo su opción).
.form_campos_rotulo_pide_especificar <- function(label) {
  t <- trimws(.form_campos_sin_tildes(.form_pdf_clean_text(label)))
  grepl("^(por favor,?\\s*)?(especifica|especifique|especificar|especifiquen|indica cual|indique cual)\\b", t, perl = TRUE) ||
    grepl("\\((por favor,?\\s*)?(especifica|especifique|especificar)\\)\\s*[.:]?$", t, perl = TRUE)
}

.form_campos_es_n_cuestionario <- function(name, label) {
  n <- .form_campos_sin_tildes(name)
  l <- .form_campos_sin_tildes(.form_pdf_clean_text(label))
  grepl("^(n|nro|num|numero|no)_?(de_)?(cu?e?s?i?t?i?o?n?ario|cuest|encuesta|enc)$", n) ||
    grepl("^(n|nro|no|num|numero)\\.?\\s*(o\\s*)?(de\\s+)?(cuestionario|encuesta)\\s*:?$", l)
}

# Clasifica las filas. Devuelve list(rol, control (rotulo del campo de control),
# especifique (data.frame fila -> origen, codigo), avisos).
# Grupos que arma el traductor de SurveyMonkey para la plataforma
# (surveymonkey_traduccion.R): no tienen lugar en el papel (L36 · D-L36-1).
.FORM_CAMPOS_GRUPOS_PLATAFORMA <- c("survey_monkey_metadata", "survey_monkey_auxiliary", "MetaSM", "AuxSM")

.form_pdf_clasificar <- function(survey, choices_by_list, cabecera_n_cuestionario = TRUE) {
  n <- nrow(survey)
  rol <- rep("otra", n)
  control <- rep("", n)
  esp <- data.frame(fila = integer(0), origen = integer(0), codigo = character(0),
                    stringsAsFactors = FALSE)
  if (!n) return(list(rol = rol, control = control, especifique = esp, avisos = character(0)))
  tipo <- vapply(survey$type, .form_pdf_type_base, character(1), USE.NAMES = FALSE)
  nombres <- as.character(survey$name)
  calc <- if ("calculation" %in% names(survey)) as.character(survey$calculation) else rep("", n)
  calc[is.na(calc)] <- ""
  apar <- tolower(as.character(survey$appearance)); apar[is.na(apar)] <- ""
  omit_geo <- character(0); omit_proc <- character(0); vinc <- character(0); omit_meta <- character(0)
  omit_captura <- character(0)

  for (i in seq_len(n)) {
    t <- tipo[i]; nm <- nombres[i]; lab <- survey$label[i]
    # Metadatos que la plataforma registra sola (hora de inicio y de término,
    # fecha del día): no se preguntan ni se anotan en el papel, se omiten.
    if (t %in% c("start", "end", "today")) {
      rol[i] <- "omitida"; omit_meta <- c(omit_meta, nm); next
    }
    # Una pregunta de fecha visible que solo trae el día por defecto sí se anota.
    if (identical(t, "date") && grepl("today\\(\\)", calc[i])) {
      rol[i] <- "control"; control[i] <- "Fecha de entrevista"; next
    }
    if (t %in% .FORM_CAMPOS_GEO) { rol[i] <- "omitida"; omit_geo <- c(omit_geo, nm); next }
    if (t %in% .FORM_CAMPOS_CAPTURA) { rol[i] <- "omitida"; omit_captura <- c(omit_captura, nm); next }
    # Grupo de un tratamiento y control: se anota a mano, "Grupo asignado: ____" (reporte_formulario_experimento.R).
    if (nzchar(.form_experimento_grupo_lista(nm, t, choices_by_list))) {
      rol[i] <- "control"
      control[i] <- if (nzchar(.form_pdf_clean_text(lab %||% ""))) .form_pdf_clean_text(lab) else .FORM_EXPERIMENTO_ROTULO_GRUPO
      next
    }
    if (!t %in% .form_pdf_question_bases()) next
    if (grepl("(^|\\s)label(\\s|$)", apar[i])) { rol[i] <- "omitida"; next }
    if (grepl("(_recod|_cod)$", nm, ignore.case = TRUE) ||
        (grepl("g$", nm) && sub("g$", "", nm) %in% nombres[-i])) {
      rol[i] <- "omitida"; omit_proc <- c(omit_proc, nm); next
    }
    if (.form_campos_es_n_cuestionario(nm, lab)) {
      if (isTRUE(cabecera_n_cuestionario)) { rol[i] <- "cabecera"; vinc <- c(vinc, nm) }
      else { rol[i] <- "control"; control[i] <- "N.º de cuestionario" }
      next
    }
    rol[i] <- "pregunta"
  }

  # «Otro, especifique» estructural: `text` con relevant simple sobre la
  # pregunta inmediatamente anterior y rotulo vacio o generico, o que sólo
  # repite el rotulo de la opcion que lo activa («Otra identidad de genero
  # (especifica)» bajo la opcion 88 «Otra identidad de genero»; HSyVbG 2026).
  for (i in seq_len(n)) {
    if (!identical(rol[i], "pregunta") || !identical(tipo[i], "text")) next
    ant <- i - 1L
    while (ant >= 1L && !identical(rol[ant], "pregunta") &&
           tipo[ant] %in% c("calculate", "hidden", "")) ant <- ant - 1L
    if (ant < 1L || !identical(rol[ant], "pregunta") ||
        !tipo[ant] %in% c("select_one", "select_multiple")) next
    ast <- .form_logica_parse(survey$relevant[i])
    at <- .form_logica_atomo_simple(ast)
    if (is.null(at) || !identical(at$var, nombres[ant]) || !isTRUE(at$positivo)) next
    opciones <- choices_by_list[[.form_pdf_type_list(survey$type[ant])]] %||% list()
    codigos <- vapply(opciones, function(o) .form_pdf_chr(o$code), character(1))
    if (!at$valor %in% codigos) next
    etiqueta_opcion <- .form_pdf_chr(opciones[[match(at$valor, codigos)]]$label)
    if (!.form_campos_rotulo_generico(survey$label[i]) &&
        !.form_campos_rotulo_de_la_opcion(survey$label[i], etiqueta_opcion) &&
        !.form_campos_rotulo_pide_especificar(survey$label[i])) next
    rol[i] <- "especifique"
    esp <- rbind(esp, data.frame(fila = i, origen = ant, codigo = at$valor, stringsAsFactors = FALSE))
  }

  # L36 · D-L36-1: los bloques que existen sólo para la plataforma (metadatos y
  # variables auxiliares que arma el traductor de SurveyMonkey) no se preguntan
  # en papel. Se omite el grupo entero, con su begin y su end, para que la
  # estructura del cuestionario quede balanceada.
  omit_plat <- character(0)
  pila <- character(0)
  for (i in seq_len(n)) {
    t <- tipo[i]
    if (t %in% c("begin_group", "begin_repeat")) {
      pila <- c(pila, nombres[i])
      if (any(pila %in% .FORM_CAMPOS_GRUPOS_PLATAFORMA)) {
        rol[i] <- "omitida"
        if (nombres[i] %in% .FORM_CAMPOS_GRUPOS_PLATAFORMA) {
          omit_plat <- c(omit_plat, .form_pdf_first_nonempty(survey$label[i], nombres[i]))
        }
      }
      next
    }
    if (t %in% c("end_group", "end_repeat")) {
      if (any(pila %in% .FORM_CAMPOS_GRUPOS_PLATAFORMA)) rol[i] <- "omitida"
      pila <- pila[-length(pila)]
      next
    }
    if (any(pila %in% .FORM_CAMPOS_GRUPOS_PLATAFORMA)) rol[i] <- "omitida"
  }

  avisos <- character(0)
  if (length(omit_plat)) avisos <- c(avisos, sprintf(
    "Bloques de la plataforma que no se preguntan en papel (se omiten): %s.", paste(unique(omit_plat), collapse = ", ")))
  if (length(omit_meta)) avisos <- c(avisos, sprintf(
    "Metadatos que registra la plataforma y no van en el papel (se omiten): %s.", paste(unique(omit_meta), collapse = ", ")))
  if (length(omit_geo)) avisos <- c(avisos, sprintf(
    "Campos de ubicación que no tienen lugar en el papel (se omiten): %s.", paste(unique(omit_geo), collapse = ", ")))
  if (length(omit_captura)) avisos <- c(avisos, sprintf(
    "Fotos, audios y videos que toma el teléfono y no van en el papel (se omiten): %s.", paste(unique(omit_captura), collapse = ", ")))
  if (length(omit_proc)) avisos <- c(avisos, sprintf(
    "Variables de proceso que no se preguntan (se omiten del papel): %s.", paste(unique(omit_proc), collapse = ", ")))
  if (length(vinc)) avisos <- c(avisos, sprintf(
    "El número de cuestionario (%s) se anota en las casillas de la cabecera.", paste(unique(vinc), collapse = ", ")))
  list(rol = rol, control = control, especifique = esp, avisos = avisos)
}

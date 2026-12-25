# collection_telefonica_guion.R — Material de campo › Telefónica › Material › Guion de llamada.
#
# El guion es lo que el operador dice en cada llamada, en pasos (presentación, confirmación, objetivo,
# consentimiento, encuesta y cierre), y las respuestas preparadas a las objeciones frecuentes. Se guarda por
# campaña en `material_telefonica_guion` (state.rds), aparte de la configuración del barrido: el PUT de la
# configuración reescribe su registro entero y no debe arrastrar el guion. No lleva datos personales: los campos
# ({{Nombre}}, {{Operador}}, {{Estudio}} y los estratos de la campaña que el operador ve en su hoja) se reemplazan en
# la vista previa y en el impreso, nunca en el estado.
#
# Sin guion guardado, la campaña lee el guion de partida (`propio = FALSE`), que el analista ajusta y guarda.

.MTG_CAMPOS <- c("Nombre", "Operador", "Estudio")
.MTG_PASOS_MAX <- 20L
.MTG_OBJECIONES_MAX <- 20L
.MTG_TITULO_MAX <- 80L
.MTG_TEXTO_MAX <- 1200L
.MTG_OBJECION_MAX <- 200L
.MTG_ESTUDIO_MAX <- 120L

# Los campos del guion de una campaña: los fijos y los estratos que el operador tiene a la vista en la hoja Barrido.
# Un estrato sensible o fuera del libro no se ofrece, porque el operador no lo podría leer.
.mtg_campos <- function(s, id) {
  cfg <- .mtel_config(s, id)
  e <- setdiff(.mbp_textos(cfg$estratos), c(.mbp_textos(cfg$sensibles), .mbp_textos(cfg$columnas_excluidas)))
  e <- e[!grepl("[{}]", e) & !.monitoreo_text_key(e) %in% .monitoreo_text_key(.MTG_CAMPOS)]
  c(.MTG_CAMPOS, e)
}

# `indicacion`: el paso es para el operador y no se lee en voz alta.
.mtg_paso <- function(id, titulo, texto, indicacion = FALSE) list(id = id, titulo = titulo, texto = texto, indicacion = indicacion)

# Un guion guardado antes de que existiera la marca no la lleva: solo el paso "encuesta" de partida era una indicación.
.mtg_es_indicacion <- function(p) if (is.null(p$indicacion)) identical(.mtf_txt(p$id), "encuesta") else isTRUE(as.logical(.mtf_txt(p$indicacion)))
.mtg_objecion <- function(id, objecion, respuesta) list(id = id, objecion = objecion, respuesta = respuesta)

# El guion de partida: la estructura habitual de una llamada de encuesta, con frases neutras que el estudio
# reemplaza por las suyas. Lo que solo el estudio sabe (tema, duración) va entre corchetes, como en las plantillas de
# correo: la pestaña lo marca como pendiente y no deja imprimir hasta completarlo. Nada de cifras inventadas.
.mtg_guion_defecto <- function() {
  list(
    pasos = list(
      .mtg_paso("presentacion", "Presentación",
                "Buenos días (buenas tardes). ¿Hablo con {{Nombre}}? Mi nombre es {{Operador}} y le llamo por el estudio \"{{Estudio}}\"."),
      .mtg_paso("confirmacion", "Confirmación de la persona",
                "Antes de seguir, ¿me confirma que usted es {{Nombre}}? La encuesta es para esa persona."),
      .mtg_paso("objetivo", "Objetivo y duración",
                "Estamos conversando con algunas personas para conocer su opinión sobre [tema del estudio]. La encuesta toma unos [minutos] minutos."),
      .mtg_paso("consentimiento", "Consentimiento",
                "Su participación es voluntaria y sus respuestas son confidenciales: solo se usan de forma agregada. ¿Podemos empezar?"),
      .mtg_paso("encuesta", "Encuesta",
                "Abra la encuesta con el enlace de la hoja Información del libro y anote el código del caso antes de la primera pregunta.",
                indicacion = TRUE),
      .mtg_paso("cierre", "Cierre",
                "Esas fueron todas las preguntas. Muchas gracias por su tiempo, {{Nombre}}. Que tenga un buen día.")
    ),
    objeciones = list(
      .mtg_objecion("tiempo", "No tengo tiempo ahora",
                    "Entiendo. ¿Le parece si le llamo en otro momento? ¿Qué día y a qué hora le acomoda? (Status \"Contactar después\", con la fecha y la hora de rellamada)."),
      .mtg_objecion("numero", "¿Cómo consiguieron mi número?",
                    "Su número forma parte de la base que nos entregó la institución que encarga el estudio, solo para esta encuesta."),
      .mtg_objecion("obligatoria", "¿Es obligatorio responder?",
                    "No, es voluntario. Su opinión nos ayuda mucho y puede dejar cualquier pregunta sin responder."),
      .mtg_objecion("interes", "No me interesa",
                    "Lo entiendo. Son pocas preguntas y su opinión cuenta igual que la de los demás. ¿Me permite intentarlo? (Si insiste, agradezca y registre Rechazo).")
    )
  )
}

# Lo guardado de una campaña; NULL si no hay.
.mtg_guardado <- function(s, campaign_id) {
  todos <- s[["material_telefonica_guion"]]
  if (!is.list(todos)) return(NULL)
  g <- todos[[campaign_id]]
  if (is.list(g)) g else NULL
}

.mtg_entero <- function(v, defecto = 0L) {
  n <- suppressWarnings(as.integer(.mtf_txt(v)))
  if (length(n) != 1L || is.na(n) || n < 0L) defecto else n
}

# Los campos {{X}} de un texto.
.mtg_campos_de <- function(texto) {
  m <- regmatches(texto, gregexpr("\\{\\{\\s*([^{}]*?)\\s*\\}\\}", texto, perl = TRUE))[[1]]
  trimws(gsub("^\\{\\{|\\}\\}$", "", m))
}

.mtg_problema <- function(donde, indice, campo, mensaje) list(donde = donde, indice = indice, campo = campo, mensaje = mensaje)

.mtg_validar_texto <- function(valor, max, donde, indice, campo, nombre, obligatorio = TRUE,
                               campos = .MTG_CAMPOS) {
  t <- .mtf_txt(valor)
  if (obligatorio && !nzchar(trimws(t))) return(list(valor = t, problema = .mtg_problema(donde, indice, campo, sprintf("Falta %s.", nombre))))
  if (nchar(t) > max) {
    return(list(valor = t, problema = .mtg_problema(donde, indice, campo, sprintf("%s admite hasta %d caracteres.", .mtg_mayuscula(nombre), max))))
  }
  ajenos <- setdiff(.mtg_campos_de(t), campos)
  if (length(ajenos)) {
    return(list(valor = t, problema = .mtg_problema(donde, indice, campo, sprintf(
      "El campo {{%s}} no existe: los campos son %s.", ajenos[[1]], paste0("{{", campos, "}}", collapse = ", ")))))
  }
  list(valor = trimws(t), problema = NULL)
}

.mtg_mayuscula <- function(x) paste0(toupper(substr(x, 1L, 1L)), substr(x, 2L, nchar(x)))

# Normaliza y valida lo pedido; devuelve la lista limpia o problemas.
.mtg_validar <- function(pasos, objeciones, campos = .MTG_CAMPOS) {
  problemas <- list()
  lista <- function(x) if (is.data.frame(x)) lapply(seq_len(nrow(x)), function(i) as.list(x[i, , drop = FALSE])) else if (is.list(x)) x else list()
  pasos <- lista(pasos)
  objeciones <- lista(objeciones)
  if (!length(pasos)) problemas[[1L]] <- .mtg_problema("pasos", 0L, "pasos", "El guion necesita al menos un paso.")
  if (length(pasos) > .MTG_PASOS_MAX) problemas[[length(problemas) + 1L]] <- .mtg_problema("pasos", 0L, "pasos", sprintf("El guion admite hasta %d pasos.", .MTG_PASOS_MAX))
  if (length(objeciones) > .MTG_OBJECIONES_MAX) {
    problemas[[length(problemas) + 1L]] <- .mtg_problema("objeciones", 0L, "objeciones", sprintf("El guion admite hasta %d objeciones.", .MTG_OBJECIONES_MAX))
  }
  if (length(problemas)) return(list(problemas = problemas))
  ids <- character()
  id_de <- function(x, prefijo, i) {
    id <- gsub("[^a-z0-9_-]", "", tolower(.mtf_txt(x$id)))
    if (!nzchar(id) || id %in% ids) id <- sprintf("%s-%d", prefijo, i)
    while (id %in% ids) id <- paste0(id, "x")
    ids <<- c(ids, id)
    id
  }
  limpios_p <- lapply(seq_along(pasos), function(i) {
    p <- pasos[[i]]
    t <- .mtg_validar_texto(p$titulo, .MTG_TITULO_MAX, "pasos", i, "titulo", "el título del paso", campos = campos)
    x <- .mtg_validar_texto(p$texto, .MTG_TEXTO_MAX, "pasos", i, "texto", "el texto del paso", campos = campos)
    problemas <<- c(problemas, Filter(Negate(is.null), list(t$problema, x$problema)))
    .mtg_paso(id_de(p, "paso", i), t$valor, x$valor, .mtg_es_indicacion(p))
  })
  limpias_o <- lapply(seq_along(objeciones), function(i) {
    o <- objeciones[[i]]
    t <- .mtg_validar_texto(o$objecion, .MTG_OBJECION_MAX, "objeciones", i, "objecion", "la objeción", campos = campos)
    x <- .mtg_validar_texto(o$respuesta, .MTG_TEXTO_MAX, "objeciones", i, "respuesta", "la respuesta", campos = campos)
    problemas <<- c(problemas, Filter(Negate(is.null), list(t$problema, x$problema)))
    .mtg_objecion(id_de(o, "objecion", i), t$valor, x$valor)
  })
  list(pasos = limpios_p, objeciones = limpias_o, problemas = problemas)
}

.mtg_publico <- function(s, hit) {
  g <- .mtg_guardado(s, hit$entry$id)
  # Restaurar deja un registro sin pasos (`restaurado`) para que la revisión siga subiendo: así una pestaña que
  # leyó una revisión anterior recibe el 409 y no pisa lo guardado después.
  propio <- !is.null(g) && !isTRUE(g$restaurado)
  base <- if (propio) g else .mtg_guion_defecto()
  list(
    campaign_id = hit$entry$id,
    campana = .mtf_txt(hit$entry$name),
    propio = propio,
    revision = .mtg_entero(g$revision, 0L),
    actualizado_en = if (propio) .mtf_txt(g$actualizado_en) else NULL,
    campos = as.list(.mtg_campos(s, hit$entry$id)),
    pasos = lapply(base$pasos %||% list(), function(p) {
      p$indicacion <- .mtg_es_indicacion(p)
      p
    }),
    objeciones = base$objeciones %||% list(),
    # El nombre con que se menciona el estudio en la llamada; vacío, el de la Ficha.
    estudio = if (propio) .mtf_txt(g$estudio) else ""
  )
}

#' El guion de llamada de la campaña telefónica (el de partida si no hay uno guardado).
#' @keywords internal
collection_telefonica_guion_get <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  .mtg_publico(s, .mtel_campana(s, campaign_id))
}

#' Guarda el guion de llamada; `restaurar = TRUE` vuelve al guion de partida.
#' @keywords internal
collection_telefonica_guion_put <- function(sid, campaign_id = NULL, expected_revision = NULL, pasos = NULL,
                                            objeciones = NULL, restaurar = FALSE, estudio = NULL) {
  s <- session_get(sid)
  hit <- .mtel_campana(s, campaign_id)
  id <- hit$entry$id
  actual <- .mtg_guardado(s, id)
  revision <- .mtg_entero(actual$revision, 0L)
  esperada <- suppressWarnings(as.integer(.mtf_txt(expected_revision)))
  if (length(esperada) != 1L || is.na(esperada) || !identical(esperada, revision)) {
    stop_api(409, "E_COLLECTION_TELEFONICA_GUION_STALE", "El guion cambió desde que se abrió la pantalla.",
             details = list(expected = if (length(esperada) == 1L && !is.na(esperada)) esperada else NULL, current = revision))
  }
  todos <- s[["material_telefonica_guion"]]
  if (!is.list(todos)) todos <- list()
  if (isTRUE(as.logical(.mtf_txt(restaurar)))) {
    todos[[id]] <- list(restaurado = TRUE, revision = revision + 1L, actualizado_en = .collection_now_iso())
    session_set(sid, "material_telefonica_guion", todos)
    return(.mtg_publico(session_get(sid), hit))
  }
  base <- if (is.null(actual) || isTRUE(actual$restaurado)) .mtg_guion_defecto() else actual
  campos <- .mtg_campos(s, id)
  v <- .mtg_validar(if (is.null(pasos)) base$pasos else pasos, if (is.null(objeciones)) base$objeciones else objeciones, campos)
  nombre <- .mtg_validar_texto(if (is.null(estudio)) base$estudio else estudio, .MTG_ESTUDIO_MAX, "estudio", 0L, "estudio",
                               "el nombre del estudio", obligatorio = FALSE)
  if (!is.null(nombre$problema)) v$problemas <- c(v$problemas, list(nombre$problema))
  if (length(v$problemas)) {
    stop_api(422, "E_COLLECTION_TELEFONICA_GUION_INVALIDO", v$problemas[[1L]]$mensaje, details = list(problemas = v$problemas))
  }
  todos[[id]] <- list(pasos = v$pasos, objeciones = v$objeciones, estudio = nombre$valor, revision = revision + 1L,
                      actualizado_en = .collection_now_iso())
  session_set(sid, "material_telefonica_guion", todos)
  .mtg_publico(session_get(sid), hit)
}

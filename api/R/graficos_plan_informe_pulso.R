# =============================================================================
# graficos_plan_informe_pulso.R — lo que arma el plan sugerido con el estilo Pulso
# =============================================================================
#
# Práctica de la capacitación de Procesamiento (2026-12-06), formulario sin grupos de 29 preguntas: la plantilla
# "Informe Pulso" prometía portada, ficha técnica, índice y una sección, y "Crear láminas" armaba otra cosa:
#   1. sin portada, ficha técnica ni índice, y todas las láminas "Sin capítulo" (las preguntas sin grupo no tenían
#      separador);
#   2. las baterías de 4 en 4 por firma de escala, aunque cambiara el tema ("Costos y presupuestos" con biblioteca,
#      bienestar y salud);
#   3. la lámina de una batería sin título;
#   4. el Top Two Box encendido y sin respuestas elegidas, aunque la lista fuera de acuerdo o de satisfacción.
#
# Reglas de este archivo (las llama `.graficos_suggested_plan`, graficos_plan_coverage.R, sólo fuera del perfil ACNUR):
#   - Apertura: portada y ficha técnica; el índice sólo con dos capítulos o más (con uno, repetiría el separador).
#     La ficha técnica toma cada cifra de la función única (`estudio_ficha_tecnica`, ADR 0020); lo que la app dedujo
#     (`declarado = FALSE`) no se publica, como en la ficha del Word (ficha_tecnica_consumidores.R).
#   - Capítulos: las preguntas sin grupo confiable van a un capítulo con nombre ("Resultados" con una base; el rótulo
#     de la base cuando el informe junta varias). Nunca quedan sin separador.
#   - Baterías: preguntas de escala SEGUIDAS que comparten la lista de opciones del formulario y el prefijo del nombre
#     ("gestion_1" a "gestion_6"), la misma definición de batería que la validación (reglas_custom_semilla_bateria.R).
#     Se agrupa por identificador, nunca por vecindad: una pregunta sin prefijo ("tutoria", "satisf_general") es su
#     propio tema y va en su lámina aunque comparta lista con la batería de al lado (el indicador "Gestión de la Unidad"
#     de la práctica suma "gestion_1" a "gestion_6", sin "tutoria").
#     Un tema no se corta salvo que pase de seis barras (`.MULTIAPILADAS_MAX_BARRAS`), y entonces en partes parejas
#     con "(1 de 2)"; dos temas no se juntan aunque compartan lista.
#   - Título de la batería: el de la sección si es su única batería, el enunciado común de sus preguntas (el comienzo
#     que comparten o, si no alcanza, comienzo y final: "El servicio responde a mis necesidades"), el de la sección, o
#     el tema de la escala ("Grado de acuerdo").
#   - Top Two Box: sólo cuando la lista es una escala bipolar de opinión con sentido reconocido (la lectura de escalas
#     del ADR 0135: `.escala_arm_forma`, temas de `.ESCALA_ARM_TEMAS_ALINEABLES`) y al menos cuatro opciones
#     sustantivas; elige las dos del polo positivo. Vale igual para una batería y para una pregunta suelta en barras
#     apiladas. Si no, el gráfico declara la barra extra apagada: el estilo Pulso la enciende en toda apilada y, sin
#     respuestas elegidas, avisaba en cada lámina de Sexo, Grupo de edad o Nivel curricular.
#   - Preguntas sueltas: de a dos sólo cuando el par tiene un título propio (su enunciado común, la sección o, si los
#     dos enunciados son cortos y no son preguntas, "Sexo y Grupo de edad"); si no, cada una en su lámina con su
#     enunciado. Nunca el nombre del capítulo ("Resultados").
#   - Sólo para el plan de un estudio: el consolidado y el perfil ACNUR conservan su plan (graficos_plan_coverage.R).

#' Prefijo de batería de un nombre de pregunta ("p29_1" es "p29"; "tutoria", NA)
#'
#' La definición de batería de la casa: nombre "<prefijo>_<n>" o "<prefijo>.<n>". La usan la siembra de reglas de
#' batería de Validación y el plan sugerido de Gráficos.
#' @keywords internal
.bateria_prefijo_nombre <- function(nombres) {
  nm <- as.character(nombres)
  m <- regmatches(nm, regexec("^(.*[^_.])[_.]([0-9]+)$", nm))
  vapply(m, function(z) if (length(z) == 3L) z[2] else NA_character_, character(1))
}

#' Las dos opciones del polo positivo de una escala de opinión, o `character(0)` si la lista no lo es
#'
#' @param v Variable de la cobertura (`choices` con `name` y `label`, en el orden del formulario).
#' @return Las etiquetas tal como las escribe el formulario, en su orden.
#' @keywords internal
.graficos_plan_positivos_escala <- function(v) {
  ch <- (v %||% list())$choices %||% list()
  if (length(ch) < 4L) return(character(0))
  et <- vapply(ch, function(x) .graficos_scalar_chr((x %||% list())$label %||% (x %||% list())$name, ""), character(1))
  if (any(!nzchar(et))) return(character(0))
  forma <- .escala_arm_forma(et, .graficos_no_sustantivos_rotulo(et, residuales = FALSE))
  if (forma$k < 4L || is.na(forma$sentido) || is.na(forma$tema) || !forma$tema %in% .ESCALA_ARM_TEMAS_ALINEABLES) {
    return(character(0))
  }
  s <- forma$sustantivas
  if (identical(forma$sentido, "negativo_positivo")) s[c(forma$k - 1L, forma$k)] else s[c(1L, 2L)]
}

#' Título de una escala por su tema ("Grado de acuerdo"), o sus extremos si el tema no se reconoce
#' @keywords internal
.graficos_plan_titulo_de_escala <- function(v) {
  ch <- (v %||% list())$choices %||% list()
  et <- vapply(ch, function(x) .graficos_scalar_chr((x %||% list())$label %||% (x %||% list())$name, ""), character(1))
  et <- et[nzchar(et)]
  if (length(et) < 2L) return("")
  forma <- .escala_arm_forma(et, .graficos_no_sustantivos_rotulo(et, residuales = FALSE))
  tema <- forma$tema
  if (!is.na(tema) && tema %in% c("acuerdo", "satisfacción")) return(paste("Grado de", tema))
  if (!is.na(tema)) return(paste0(toupper(substr(tema, 1L, 1L)), substring(tema, 2L)))
  s <- forma$sustantivas
  if (length(s) < 2L) return("")
  # Sin comillas: el título se cita entre comillas en otros textos y quedaban anidadas ("De "Diariamente" a ...").
  minuscula <- function(t) if (grepl("^.[[:lower:]]", t)) paste0(tolower(substr(t, 1L, 1L)), substring(t, 2L)) else t
  sprintf("De %s a %s", minuscula(s[[1]]), minuscula(s[[length(s)]]))
}

#' Clave de lista de una variable: la `list_name` del formulario o, sin ella, la firma de su escala
#' @keywords internal
.graficos_plan_clave_lista <- function(v) {
  ln <- .graficos_scalar_chr(v$list_name, "")
  if (nzchar(ln)) return(paste0("lista:", ln))
  sig <- .graficos_scalar_chr(v$scale_signature, "")
  if (nzchar(sig)) paste0("firma:", sig) else ""
}

#' TRUE si el enunciado es una pregunta (lleva signos de interrogación), no una afirmación de batería
#' @keywords internal
.graficos_plan_es_pregunta <- function(etiquetas) grepl("[\u00bf?]", as.character(etiquetas), perl = TRUE)

#' Enunciado común de varias preguntas: el comienzo que comparten o, si no alcanza, el comienzo y el final juntos
#'
#' "El servicio de biblioteca responde a mis necesidades." y "El servicio de salud responde a mis necesidades." dan
#' "El servicio responde a mis necesidades". NA si no comparten al menos tres palabras.
#' @keywords internal
.graficos_plan_enunciado_comun <- function(etiquetas) {
  comun <- .tablero_enunciado_comun(etiquetas)
  if (!is.na(comun)) return(comun)
  et <- .tablero_sin_markdown(etiquetas)
  et <- et[!is.na(et) & nzchar(et)]
  if (length(et) < 2L) return(NA_character_)
  palabras <- strsplit(trimws(gsub("\\s+", " ", et)), " ", fixed = TRUE)
  menor <- min(lengths(palabras))
  igual <- function(pos) length(unique(tolower(vapply(palabras, function(p) p[[pos(p)]], "")))) == 1L
  ini <- 0L
  while (ini < menor && igual(function(p) ini + 1L)) ini <- ini + 1L
  fin <- 0L
  while (fin < menor - ini && igual(function(p) length(p) - fin)) fin <- fin + 1L
  colgante <- function(w) tolower(gsub("[[:punct:]]+$", "", w)) %in% .TABLERO_COLGANTES_DEL_COMUN
  cabeza <- palabras[[1]][seq_len(ini)]
  while (length(cabeza) && colgante(cabeza[[length(cabeza)]])) cabeza <- cabeza[-length(cabeza)]
  cola <- utils::tail(palabras[[1]], fin)
  while (length(cola) && colgante(cola[[1]])) cola <- cola[-1L]
  # Sin comienzo común, el final solo ("a mis necesidades") no nombra a nadie.
  if (!length(cabeza) || length(cola) < 2L || length(cabeza) + length(cola) < 3L) return(NA_character_)
  gsub("[[:space:][:punct:]]+$", "", paste(c(cabeza, cola), collapse = " "))
}

#' Baterías de una sección: tramos de preguntas de escala seguidas con la misma lista y el mismo tema
#'
#' @param vars Variables de la sección, en el orden del cuestionario.
#' @param minimo Preguntas mínimas para dibujar el tema como batería.
#' @param maximo Barras máximas por lámina (`.MULTIAPILADAS_MAX_BARRAS`).
#' @return Lista de `list(idx, parte, partes, tema)`: índices en `vars`; un tema de más de `maximo` preguntas sale en
#'   partes parejas.
#' @keywords internal
.graficos_plan_baterias <- function(vars, minimo = 3L, maximo = .MULTIAPILADAS_MAX_BARRAS) {
  n <- length(vars)
  if (n < minimo) return(list())
  ordinal <- vapply(vars, .graficos_is_ordinal_signature, logical(1))
  lista <- vapply(vars, .graficos_plan_clave_lista, character(1))
  prefijo <- .bateria_prefijo_nombre(vapply(vars, function(v) .graficos_scalar_chr(v$name, ""), character(1)))
  temas <- list()
  i <- 1L
  while (i <= n) {
    if (!ordinal[i] || !nzchar(lista[i])) { i <- i + 1L; next }
    j <- i
    while (j < n && ordinal[j + 1L] && identical(lista[j + 1L], lista[i])) j <- j + 1L
    tramo <- i:j
    # Sin ningún nombre con prefijo, el tramo entero es un tema (formularios que no numeran sus ítems). Con prefijos,
    # cada prefijo es un tema y una pregunta sin prefijo ("tutoria", "satisf_general") va sola.
    clave <- if (all(is.na(prefijo[tramo]))) rep("", length(tramo)) else ifelse(is.na(prefijo[tramo]), paste0("#", tramo), prefijo[tramo])
    cortes <- c(TRUE, clave[-1L] != clave[-length(clave)])
    for (seg in split(tramo, cumsum(cortes))) temas[[length(temas) + 1L]] <- seg
    i <- j + 1L
  }
  out <- list()
  for (t in seq_along(temas)) {
    seg <- temas[[t]]
    if (length(seg) < minimo) next
    partes <- as.integer(ceiling(length(seg) / maximo))
    trozos <- split(seg, rep(seq_len(partes), times = diff(round(seq(0, length(seg), length.out = partes + 1L)))))
    for (k in seq_along(trozos)) out[[length(out) + 1L]] <- list(idx = trozos[[k]], parte = k, partes = partes, tema = t)
  }
  out
}

#' Título de una batería
#'
#' @param vars Variables de la batería (el tema entero, no la parte).
#' @param seccion Título del grupo confiable del formulario, o "" si las preguntas no tienen grupo.
#' @param baterias_en_la_seccion Temas de batería de la sección.
#' @keywords internal
.graficos_plan_titulo_bateria <- function(vars, seccion = "", baterias_en_la_seccion = 1L) {
  seccion <- .graficos_scalar_chr(seccion, "")
  if (nzchar(seccion) && baterias_en_la_seccion <= 1L) return(seccion)
  comun <- .graficos_plan_enunciado_comun(vapply(vars, function(v) .graficos_scalar_chr(v$label, v$name), character(1)))
  if (!is.na(comun) && nzchar(comun)) return(comun)
  if (nzchar(seccion)) return(seccion)
  .graficos_plan_titulo_de_escala(vars[[1]])
}

#' Láminas de las baterías de una sección con el estilo Pulso
#'
#' @param section_vars Variables de la sección.
#' @param source Fuente (base) de las variables.
#' @param seccion Título del grupo confiable, o "".
#' @param base_label Base de la fuente para la lámina.
#' @return `list(slides, inicio, used)`: `inicio` es la posición en `section_vars` de la primera pregunta de cada lámina
#'   y `used` marca las variables que entraron en una batería.
#' @keywords internal
.graficos_plan_pulso_baterias <- function(section_vars, source, seccion = "", base_label = "") {
  used <- rep(FALSE, length(section_vars))
  baterias <- .graficos_plan_baterias(section_vars)
  if (!length(baterias)) return(list(slides = list(), inicio = integer(0), used = used))
  n_temas <- length(unique(vapply(baterias, `[[`, integer(1), "tema")))
  titulos <- list()
  slides <- list()
  inicio <- integer(0)
  for (b in baterias) {
    clave <- as.character(b$tema)
    if (is.null(titulos[[clave]])) {
      tema_idx <- unlist(lapply(Filter(function(x) identical(x$tema, b$tema), baterias), `[[`, "idx"))
      titulos[[clave]] <- .graficos_plan_titulo_bateria(section_vars[tema_idx], seccion, n_temas)
    }
    titulo <- titulos[[clave]]
    if (b$partes > 1L) titulo <- sprintf("%s (%d de %d)", titulo, b$parte, b$partes)
    chunk_vars <- section_vars[b$idx]
    refs <- vapply(chunk_vars, function(v) .graficos_ref_for_source(source, .graficos_scalar_chr(v$name)), character(1))
    positivos <- .graficos_plan_positivos_escala(chunk_vars[[1]])
    args <- list(modo = "var", vars = as.list(refs), titulo = titulo, wrap_y = 60)
    if (length(positivos)) {
      args$top2box_labels <- as.list(positivos)
      args$overrides <- list(barra_extra = list("top2box"))   # barra extra: graficos_barra_extra.R
    } else {
      args$overrides <- list(barra_extra = FALSE)   # sin polo: apagada, no "sin respuestas elegidas"
    }
    slides[[length(slides) + 1L]] <- list(
      id = .graficos_plan_slide_id("auto"),
      tipo = "p_slide_1_grafico_narrativo",
      payload = list(
        titulo = titulo,
        texto = "",
        grafico = list(graficador = "p_barras_multiapiladas", args = args),
        base = .graficos_scalar_chr(base_label, ""),
        pie = "",
        etiqueta = ""
      )
    )
    inicio <- c(inicio, min(b$idx))
    used[b$idx] <- TRUE
  }
  list(slides = slides, inicio = inicio, used = used)
}

#' Láminas de una sección en el orden del cuestionario: cada batería en su lugar y las preguntas sueltas entre ellas
#'
#' Las sueltas se juntan de a dos (`.graficos_plan_pulso_sueltas`) sólo con sus vecinas: una batería en medio corta el
#' par, así dos preguntas separadas por una batería no comparten lámina.
#' @param pack Resultado de `.graficos_plan_pulso_baterias()`.
#' @param simple Gráficos de las preguntas sueltas, cada uno con `var_idx` (su posición en la sección).
#' @param seccion Título del grupo confiable del formulario, o "" (el capítulo "Resultados" no titula láminas).
#' @keywords internal
.graficos_plan_pulso_intercalar <- function(pack, simple, seccion = "", base_label = "") {
  inicio <- (pack %||% list())$inicio %||% integer(0)
  pos_simple <- vapply(simple, function(g) as.integer(g$var_idx %||% NA_integer_), integer(1))
  pos_simple[is.na(pos_simple)] <- .Machine$integer.max - 1L   # sin posición, al final de la sección (no se pierde)
  cortes <- sort(unique(inicio))
  slides <- list()
  vaciar <- function(desde, hasta) {
    tramo <- simple[pos_simple >= desde & pos_simple < hasta]
    if (length(tramo)) slides <<- c(slides, .graficos_plan_pulso_sueltas(tramo, seccion = seccion, base_label = base_label))
  }
  desde <- 1L
  for (c0 in cortes) {
    vaciar(desde, c0)
    slides <- c(slides, pack$slides[inicio == c0])
    desde <- c0
  }
  vaciar(desde, .Machine$integer.max)
  slides
}

#' Barra extra de una pregunta suelta en barras apiladas: el Top Two Box con el polo positivo de su escala o apagada
#'
#' El estilo Pulso enciende el Top Two Box en toda apilada (`.PRESETS_DEFAULT_PULSO`); sin respuestas elegidas el
#' gráfico avisaba "sin respuestas" en Sexo o Nivel curricular. Los otros gráficos (torta, agrupadas) no lo llevan.
#' @param graf Gráfico de `.graficos_chart_for_var()`.
#' @param v Variable de la cobertura.
#' @keywords internal
.graficos_plan_pulso_barra_extra <- function(graf, v) {
  if (!identical(graf$graficador, "p_barras_apiladas")) return(graf)
  positivos <- .graficos_plan_positivos_escala(v)
  ov <- graf$args$overrides %||% list()
  if (length(positivos)) {
    ov$barra_extra <- list("top2box")   # barra extra: graficos_barra_extra.R
    ov$top2box_labels <- as.list(positivos)
  } else {
    ov$barra_extra <- FALSE
  }
  graf$args$overrides <- ov
  graf
}

#' Título de una lámina con dos preguntas sueltas, o "" si el par no tiene uno propio
#'
#' Como en las baterías: el enunciado común, la sección del formulario, o los dos enunciados juntos cuando son cortos y
#' ninguno es una pregunta ("Sexo y Grupo de edad"). Dos preguntas largas no comparten lámina: cada una lleva el suyo.
#' @keywords internal
.graficos_plan_titulo_par <- function(a, b, seccion = "", max_chars = 60L) {
  comun <- .graficos_plan_enunciado_comun(c(a, b))
  if (!is.na(comun) && nzchar(comun)) return(comun)
  seccion <- .graficos_scalar_chr(seccion, "")
  if (nzchar(seccion)) return(seccion)
  limpio <- gsub("[[:space:].:;,]+$", "", trimws(c(a, b)))
  if (any(!nzchar(limpio)) || any(.graficos_plan_es_pregunta(limpio))) return("")
  par <- paste(limpio[[1]], "y", limpio[[2]])
  if (nchar(par) > max_chars) "" else par
}

#' Láminas de preguntas sueltas seguidas: de a dos cuando el par tiene título, si no una por lámina
#'
#' @param graphs Gráficos de las sueltas (`title` es el enunciado, `graf` el gráfico), en el orden del cuestionario.
#' @param seccion Título del grupo confiable, o "".
#' @keywords internal
.graficos_plan_pulso_sueltas <- function(graphs, seccion = "", base_label = "") {
  lamina <- function(tipo, titulo, cuerpo) list(
    id = .graficos_plan_slide_id("auto"), tipo = tipo,
    payload = c(list(titulo = titulo, texto = ""), cuerpo,
                list(base = base_label, pie = "", etiqueta = "",
                     meta = c(list(suppress_base_placeholder = FALSE), if (identical(tipo, "p_slide_2_graficos_narrativo")) .graficos_plan_base_de_dos(base_label)))))
  slides <- list()
  i <- 1L
  while (i <= length(graphs)) {
    titulo_par <- if (i < length(graphs)) .graficos_plan_titulo_par(graphs[[i]]$title, graphs[[i + 1L]]$title, seccion) else ""
    if (nzchar(titulo_par)) {
      slides[[length(slides) + 1L]] <- lamina("p_slide_2_graficos_narrativo", titulo_par,
                                              list(izquierda = graphs[[i]]$graf, derecha = graphs[[i + 1L]]$graf))
      i <- i + 2L
    } else {
      slides[[length(slides) + 1L]] <- lamina("p_slide_1_grafico_narrativo", .graficos_scalar_chr(graphs[[i]]$title, ""),
                                              list(grafico = graphs[[i]]$graf))
      i <- i + 1L
    }
  }
  slides
}

#' Nombre del capítulo de las preguntas sin grupo confiable
#'
#' Con una sola base, "Resultados"; cuando el informe junta varias, el rótulo de la base (`.tablero_rotulo_base`), para
#' que cada base tenga su capítulo.
#' @keywords internal
.graficos_plan_capitulo_sin_grupo <- function(sid, source, varias_bases = FALSE) {
  if (!isTRUE(varias_bases)) return("Resultados")
  s <- session_get(sid, required = FALSE)
  rotulo <- tryCatch(.tablero_rotulo_base(s, list(), source)$rotulo, error = function(e) NULL)   # sin sesión: el nombre
  rotulo <- .graficos_scalar_chr(rotulo, "")
  if (nzchar(rotulo)) rotulo else tools::toTitleCase(gsub("_+", " ", .graficos_scalar_chr(source, "Resultados")))
}

#' Ventana de campo declarada en la Ficha del estudio, en prosa ("Del 23 al 31 de oct. 2026"), o ""
#' @keywords internal
.graficos_plan_campo_declarado <- function(ficha) {
  campo <- ((ficha %||% list())$piezas %||% list())$campo
  if (!isTRUE(campo$declarado)) return("")
  periodo <- .graficos_acnur_period_from_dates(campo$valor$inicio, campo$valor$fin)
  .graficos_scalar_chr((periodo %||% list())$label, "")
}

#' Ficha técnica de una base desde la función única, o NULL si la base aún no está preparada en Analítica
#' @keywords internal
.graficos_plan_ficha_de_base <- function(sid, base) {
  tryCatch(estudio_ficha_tecnica(sid, base = base), api_error = function(e) {
    if (identical(e$code, "E_TABLERO_SIN_BASE") || identical(e$code, "E_NO_RP_DATA")) return(NULL)
    stop(e)
  })
}

#' Filas de la ficha técnica del informe Pulso (`list(criterio, detalle)`)
#'
#' Estudio y cliente de la Ficha del estudio; universo y campo sólo si están declarados; casos por base (peso > 0,
#' nivel: la base) y el margen con la muestra lograda, cada cifra de su pieza.
#' @param fichas Lista nombrada por base de resultados de `estudio_ficha_tecnica()` (NULL: base sin preparar).
#' @param rotulos Rótulo visible de cada base, nombrado por base (sólo cuando el informe junta varias).
#' @keywords internal
.graficos_plan_filas_ficha <- function(nombre, cliente = "", fichas = list(), rotulos = NULL) {
  filas <- list()
  add <- function(criterio, detalle) {
    detalle <- .graficos_scalar_chr(detalle, "")
    if (nzchar(detalle)) filas[[length(filas) + 1L]] <<- list(criterio = criterio, detalle = detalle)
  }
  add("Estudio", nombre)
  add("Cliente", cliente)
  primera <- Filter(Negate(is.null), fichas)
  primera <- if (length(primera)) primera[[1]] else NULL
  universo <- ((primera %||% list())$piezas %||% list())$universo
  if (isTRUE(universo$declarado)) {
    pob <- universo$valor$poblacion
    add("Universo", paste0(universo$valor$etiqueta, if (length(pob)) sprintf(" (%s)", .ficha_tecnica_fmt_int(pob)) else ""))
  }
  add("Trabajo de campo", .graficos_plan_campo_declarado(primera))
  casos <- vapply(names(fichas), function(b) {
    n <- ((fichas[[b]] %||% list())$piezas %||% list())$casos$valor
    if (is.null(n)) NA_character_ else .ficha_tecnica_fmt_int(n)
  }, character(1))
  casos <- casos[!is.na(casos)]
  if (length(casos) == 1L && is.null(rotulos)) {
    add("Casos", casos[[1]])
  } else if (length(casos)) {
    add("Casos", paste(sprintf("%s: %s", rotulos[names(casos)] %||% names(casos), casos), collapse = "\n"))
  }
  ml <- (((primera %||% list())$piezas %||% list())$margen_logrado %||% list())$valor
  if (length(fichas) == 1L && !is.null(ml$valor)) {
    conf <- primera$piezas$confianza$valor$nivel
    add("Margen con la muestra lograda", sprintf("%s, con %s casos%s", .ficha_tecnica_fmt_margen(ml$valor), .ficha_tecnica_fmt_int(ml$n),
                                                 if (is.null(conf)) "" else sprintf(" y un nivel de confianza de %s", .ficha_tecnica_fmt_pct(conf))))
  }
  filas
}

#' Mes y año de la portada, como en los entregables finales de Pulso PUCP ("Diciembre, 2026")
#' @keywords internal
.graficos_plan_fecha_portada <- function(fecha = Sys.Date()) {
  meses <- c("Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre",
             "Noviembre", "Diciembre")
  fecha <- as.Date(fecha)
  sprintf("%s, %s", meses[as.integer(format(fecha, "%m"))], format(fecha, "%Y"))
}

#' Portada, objetivo y ficha técnica del informe Pulso
#'
#' La apertura sigue la de los informes finales de Pulso PUCP (Arte y Contabilidad, 2026): portada con el tipo de
#' informe, "Por encargo de" el cliente de la Ficha y el mes del informe; el objetivo del estudio cuando la Ficha lo
#' declara; la ficha técnica. El periodo de campo va en la ficha técnica, no en la portada.
#' @param fuentes Nombres de las bases que entran al informe, en su orden.
#' @keywords internal
.graficos_plan_pulso_apertura <- function(sid, fuentes, hoy = Sys.Date()) {
  s <- session_get(sid, required = FALSE)
  nombre <- .graficos_acnur_project_name(sid)
  estudio <- tryCatch(.planner_leer(s)$secciones$estudio$valor, error = function(e) NULL)   # sin Ficha: sin cliente
  cliente <- .graficos_scalar_chr((estudio %||% list())$cliente, "")
  objetivo <- trimws(.graficos_scalar_chr((estudio %||% list())$objetivo, ""))
  fuentes <- unique(as.character(fuentes))
  fichas <- stats::setNames(lapply(fuentes, function(b) .graficos_plan_ficha_de_base(sid, b)), fuentes)
  rotulos <- if (length(fuentes) > 1L) {
    stats::setNames(vapply(fuentes, function(b) .graficos_plan_capitulo_sin_grupo(sid, b, TRUE), character(1)), fuentes)
  } else NULL
  portada <- list(id = .graficos_plan_slide_id("pulso"), tipo = "p_slide_portada",
                  payload = list(titulo = nombre, subtitulo = "Informe de resultados", fecha = .graficos_plan_fecha_portada(hoy),
                                 subtexto = if (nzchar(trimws(cliente))) paste("Por encargo de", trimws(cliente)) else ""))
  objetivo_lamina <- if (nzchar(objetivo)) {
    list(list(id = .graficos_plan_slide_id("pulso"), tipo = "p_slide_objetivo_icono",
              payload = list(titulo = "Objetivo del estudio", texto = objetivo, icono = NULL,
                             # Panel azul con la diana a la izquierda (27 del recetario): la composición de la lámina de
                             # objetivo de los informes finales. Con varias bases, cada público es un actor.
                             meta = c(list(variante = "panel"), if (length(rotulos)) list(actores = unname(as.list(rotulos))) else list()))))
  } else list()
  c(
    list(portada),
    objetivo_lamina,
    list(list(id = .graficos_plan_slide_id("pulso"), tipo = "p_slide_tabla_tecnica",
              payload = list(titulo = "Ficha técnica",
                             filas = .graficos_plan_filas_ficha(nombre, cliente, fichas, rotulos),
                             pie = "")))
  )
}

#' Pone el índice detrás de la portada cuando el informe tiene dos capítulos o más
#'
#' Va segundo, antes del objetivo y la ficha técnica, como en los informes finales. El índice se arma con los
#' separadores del plan (`p_slide_indice` sin capítulos escritos toma los del informe).
#' @param n_apertura Láminas de la apertura al inicio de `slides` (sin apertura no hay índice).
#' @keywords internal
.graficos_plan_pulso_indice <- function(slides, n_apertura) {
  capitulos <- sum(vapply(slides, function(s) identical(s$tipo, "p_slide_seccion"), logical(1)))
  if (capitulos < 2L || n_apertura < 1L) return(slides)
  indice <- list(id = .graficos_plan_slide_id("pulso"), tipo = "p_slide_indice", payload = list(titulo = "Índice"))
  append(slides, list(indice), after = 1L)
}

#' Contraportada al final del informe Pulso: el logo y el contacto de PULSO PUCP, como cierran los informes finales
#' @keywords internal
.graficos_plan_pulso_cierre <- function(slides) {
  if (any(vapply(slides, function(s) identical(s$tipo, "p_slide_cierre"), logical(1)))) return(slides)
  c(slides, list(list(id = .graficos_plan_slide_id("pulso"), tipo = "p_slide_cierre", payload = list(variante = "contraportada"))))
}

#' Título de una pregunta sin etiqueta: su nombre legible ("publico_padron" es "Publico padron"), nunca el identificador
#'
#' En la prueba multiactor de 2026-12-20 las láminas de variables creadas en la app (sin enunciado) se titulaban con el
#' nombre de la columna. Sin etiqueta no hay enunciado que copiar: se quita el guion bajo y el prefijo de base.
#' @keywords internal
.graficos_plan_titulo_sin_etiqueta <- function(nombre, ref = "") {
  nm <- .graficos_scalar_chr(nombre, "")
  if (!nzchar(nm)) nm <- sub("^.*\\$", "", .graficos_scalar_chr(ref, ""))
  if (!nzchar(nm)) return(.graficos_scalar_chr(ref, ""))
  txt <- trimws(gsub("[_.]+", " ", nm))
  if (!nzchar(txt)) return(nm)
  paste0(toupper(substr(txt, 1L, 1L)), substring(txt, 2L))
}

# =============================================================================
# graficos_mediciones_leer.R: leer una medición anterior desde otra base (ADR 0171)
# =============================================================================
#
# De dónde sale: otro estudio (`.pulso`), un archivo de SPSS con sus etiquetas (`.sav`) u otra base de este estudio. La
# base se lee una vez en un trabajo aparte y queda en la carpeta temporal de la sesión mientras se empareja; al proyecto
# solo pasan los porcentajes y los casos. El otro archivo no se modifica.
#
# El emparejamiento se propone por texto y nombre de la pregunta, y por rótulo de cada opción y público. Nunca por
# posición ni por código solo: lo que no coincide queda sin equivalente hasta que lo decida el analista.

.MED_PARECIDO_MIN <- 0.55

.med_leer_err <- function(..., status = 422) stop_api(status, "E_MEDICIONES_LECTURA", sprintf(...))

#' Carpeta temporal de las lecturas de una sesión
#' @keywords internal
.med_lectura_path <- function(sid, id) {
  if (!grepl("^[A-Za-z0-9-]+$", id %||% "")) .med_leer_err("La lectura no existe: vuelve a elegir la base.", status = 404)
  dir <- file.path(session_get(sid)$dir, "jobs", "mediciones"); dir.create(dir, recursive = TRUE, showWarnings = FALSE)
  file.path(dir, paste0(id, ".rds"))
}

#' Fuentes de un `.pulso`: las que ve su propio módulo de Gráficos, o todas sus bases si cada una va por separado
#' @keywords internal
.med_fuentes_de_pulso <- function(path) {
  s <- load_pulso(path); sid <- s$session_id %||% s$sid
  on.exit(try(session_delete(sid), silent = TRUE), add = TRUE)
  src <- .graficos_processing_sources(sid)
  if (isTRUE(estudio_is_independent_siblings(sid))) {
    # Con bases separadas Gráficos ve una a la vez: cada una pasa por su propio peso y sus casos válidos.
    for (b in setdiff(names(estudio_data_sources(sid)), names(src$data_sources))) {
      estudio_active_base_set(sid, b); una <- .graficos_processing_sources(sid)
      src$data_sources[[b]] <- una$data_sources[[b]]; src$inst_sources[[b]] <- una$inst_sources[[b]]
    }
  }
  list(sources = src[c("data_sources", "inst_sources")], publicos = .graficos_config_get(sid)$informe$publicos)
}

#' Fuentes de un `.sav`, con el instrumento que se arma de sus etiquetas
#' @keywords internal
.med_fuentes_de_sav <- function(path) {
  crudo <- .read_data_from_path(path, "sav"); xls <- tempfile(fileext = ".xlsx")
  on.exit(unlink(xls), add = TRUE)
  writeBin(.carga_sav_xlsform_bytes(carga_sav_sintetizar_xlsform(crudo, titulo = "medicion")), xls)
  inst <- reporte_instrumento(path = xls)
  dat <- reporte_data(normalize_data_for_xlsform(crudo, inst), instrumento = inst)
  list(sources = list(data_sources = list(default = dat), inst_sources = list(default = inst)), publicos = NULL)
}

#' Worker del trabajo `graficos.leer_medicion`: lee la base y la deja en la carpeta temporal
#' @keywords internal
.med_leer_worker <- function(origen, path, salida, progress_path = NULL) {
  progreso <- job_progress_writer(progress_path)
  progreso("running", current = 0L, total = 1L, message = "Leyendo la base")
  r <- tryCatch({
    f <- if (identical(origen, "sav")) .med_fuentes_de_sav(path) else .med_fuentes_de_pulso(path)
    if (!length(.med_preguntas(f$sources))) .med_leer_err("La base no tiene preguntas de opción única ni múltiple con respuestas.")
    saveRDS(f, salida, version = 3)
    list(ok = TRUE)
  }, error = function(e) {
    if (!inherits(e, "api_error")) return(.propuesta_error_resultado(e))
    list(ok = FALSE, error = list(code = e$code, status = as.integer(e$status), message = conditionMessage(e)))
  })
  progreso("done", current = 1L, total = 1L, percent = 100, message = "Lectura terminada")
  r
}

#' Lanza la lectura; una base de este estudio ya está en memoria y termina en el acto
#' @return `list(ok, job_id, kind, lectura)`.
#' @keywords internal
.med_leer <- function(sid, origen, path = NULL, file_id = NULL, base = NULL) {
  id <- uuid::UUIDgenerate(); salida <- .med_lectura_path(sid, id); kind <- "graficos.leer_medicion"
  resultado <- function(job) list(ok = TRUE, job_id = job, kind = kind, lectura = id)
  if (identical(origen, "estudio")) {
    src <- .graficos_processing_sources(sid); base <- .informe_chr1(base)
    if (!is.data.frame(src$data_sources[[base]])) .med_leer_err("La base \"%s\" no está en el estudio.", base, status = 404)
    if (length(src$data_sources) < 2L) .med_leer_err("El estudio tiene una sola base: no hay con qué compararla.")
    f <- list(sources = list(data_sources = src$data_sources[base], inst_sources = src$inst_sources[base]), publicos = NULL)
    saveRDS(c(f, list(origen = origen, fuente = base)), salida, version = 3)
    return(resultado(job_submit_completed(sid, kind, result_data = list(ok = TRUE))))
  }
  if (identical(origen, "sav")) {
    meta <- get_file(sid, .informe_chr1(file_id)); fuente <- meta$original_name %||% "base.sav"; path <- meta$path
    if (!identical(tolower(tools::file_ext(fuente)), "sav")) .med_leer_err("Elige un archivo .sav.")
  } else if (identical(origen, "pulso")) {
    if (isTRUE(is_public_mode())) .med_leer_err("Otro estudio solo se lee en la aplicación de escritorio.", status = 403)
    path <- .cmail_import_path(path); fuente <- basename(path)
    if (identical(normalizePath(session_get(sid)$project_path %||% "", mustWork = FALSE), path)) {
      .med_leer_err("Ese archivo es el estudio que tienes abierto: elige otro.")
    }
  } else .med_leer_err("El origen \"%s\" no se conoce.", .informe_chr1(origen), status = 400)
  func <- function(origen, path, salida, progress_path = NULL) {
    get(".med_leer_worker", envir = asNamespace("prosecnurapp"), inherits = FALSE)(origen, path, salida, progress_path)
  }
  environment(func) <- globalenv()
  resultado(job_submit(sid, kind, func, args = list(origen = origen, path = path, salida = salida),
    on_complete = function(j) {
      if (isTRUE(j$result_data$ok)) saveRDS(c(readRDS(salida), list(origen = origen, fuente = fuente)), salida, version = 3)
      j$result_data
    }))
}

#' La lectura guardada
#' @keywords internal
.med_lectura <- function(sid, id) {
  p <- .med_lectura_path(sid, id)
  if (!file.exists(p)) .med_leer_err("La lectura ya no está disponible: vuelve a elegir la base.", status = 404)
  readRDS(p)
}

# --- Emparejamiento ---------------------------------------------------------------------------------------------------

#' Parecido de dos textos por sus palabras (0 a 1)
#' @keywords internal
.med_parecido <- function(a, b) {
  pal <- function(x) { w <- unique(strsplit(.med_clave_texto(x), " ", fixed = TRUE)[[1]]); w[nchar(w) > 2L] }
  a <- pal(a); b <- pal(b)
  if (!length(a) || !length(b)) return(0)
  length(intersect(a, b)) / length(union(a, b))
}

#' La pregunta de la otra base que corresponde a una de este estudio, o ""
#' @keywords internal
.med_proponer_pregunta <- function(actual, otras) {
  otras <- Filter(function(o) identical(o$tipo, actual$tipo), otras)
  if (!length(otras)) return("")
  igual <- vapply(otras, function(o) identical(.med_clave_texto(o$rotulo), .med_clave_texto(actual$rotulo)), TRUE)
  nombre <- names(otras) == actual$variable
  if (any(igual & nombre)) return(actual$variable)
  if (sum(igual) == 1L) return(names(otras)[igual])
  par <- vapply(otras, function(o) .med_parecido(o$rotulo, actual$rotulo), 0)
  # El mismo nombre con otro texto se propone solo si el texto se parece: "p5" de otro año suele ser otra pregunta.
  if (any(nombre) && par[nombre] >= .MED_PARECIDO_MIN / 2) return(actual$variable)
  if (max(par) >= .MED_PARECIDO_MIN && sum(par == max(par)) == 1L) names(otras)[which.max(par)] else ""
}

#' Equivalencia de cada opción de la otra base con una de la actual, por su rótulo; "" si no hay
#' @keywords internal
.med_proponer_opciones <- function(otra, actual) {
  k <- .med_clave_texto(actual$opciones$rotulo); k[k %in% k[duplicated(k)] | !nzchar(k)] <- NA_character_
  o <- .med_clave_texto(otra$opciones$rotulo); m <- ifelse(nzchar(o), match(o, k), NA_integer_)
  stats::setNames(ifelse(is.na(m), "", actual$opciones$codigo[m]), otra$opciones$codigo)
}

#' Variables que separan públicos en la otra base
#' @keywords internal
.med_variables_publico <- function(lectura) {
  v <- .informe_variables_candidatas(lectura$sources)
  Filter(function(x) length(x$categorias) <= 15L, v)
}

#' La variable cuyas categorías se llaman como los públicos del estudio: dos o más, y la que más tenga; "" si no hay una sola
#' @keywords internal
.med_proponer_variable <- function(candidatas, publicos) {
  k <- .med_clave_texto(publicos)
  n <- vapply(candidatas, function(v) sum(.med_clave_texto(vapply(v$categorias, `[[`, "", "rotulo")) %in% k), 0L)
  if (length(n) && max(n) >= 2L && sum(n == max(n)) == 1L) candidatas[[which.max(n)]]$variable else ""
}

#' Columnas de un `.sav` que pueden ser su ponderación: por su nombre, o números con decimales que no son negativos
#' @keywords internal
.med_pesos <- function(lectura) {
  if (!identical(lectura$origen, "sav")) return(list(candidatas = character(0), propuesta = ""))   # un estudio ya trae su peso
  dat <- lectura$sources$data_sources[[1]]; nombre <- grepl("^(peso|pond|factor|fexp|fact_|weight|wt)", names(dat), ignore.case = TRUE)
  es <- vapply(seq_along(dat), function(i) {
    x <- suppressWarnings(as.numeric(as.character(dat[[i]]))); x <- x[!is.na(x)]
    length(x) > 0L && length(x) >= sum(!is.na(dat[[i]])) && all(x >= 0) && (nombre[i] || any(x != round(x)))
  }, TRUE)
  list(candidatas = names(dat)[es], propuesta = c(names(dat)[es & nombre], "")[1])
}

#' La lectura con la ponderación elegida; `""` la deja sin ponderar
#' @keywords internal
.med_con_peso <- function(lectura, peso) {
  if (!identical(lectura$origen, "sav")) return(lectura)
  dat <- lectura$sources$data_sources[[1]]
  if (nzchar(peso)) attr(dat, "var_peso") <- peso else { attr(dat, "var_peso") <- NULL; dat$peso <- NULL }
  lectura$sources$data_sources[[1]] <- dat
  lectura
}

#' Emparejamiento completo: lo que eligió el analista y, en lo demás, la propuesta
#'
#' @param eleccion `list(peso, variable, publicos = list(clave = clave), preguntas = list(id = list(variable, opciones)))`.
#' @keywords internal
.med_emparejar <- function(lectura, informe, sources, eleccion = list()) {
  med <- informe$mediciones; if (!length(med$preguntas)) .med_leer_err("Agrega primero las preguntas que se comparan.", status = 409)
  # Al leer una base del propio estudio, esa base deja de ser un público de la medición actual.
  fuera <- unique(c(.med_bases_anteriores(med), if (identical(lectura$origen, "estudio")) lectura$fuente))
  pesos <- .med_pesos(lectura); peso <- if (is.null(eleccion$peso)) pesos$propuesta else .informe_chr1(eleccion$peso)
  if (!peso %in% pesos$candidatas) peso <- ""
  actuales <- .med_preguntas(sources, fuera); otras <- .med_preguntas(lectura$sources)
  candidatas <- .med_variables_publico(lectura)
  variable <- eleccion$variable
  if (is.null(variable)) {
    pide <- lectura$publicos$variable %||% informe$publicos$variable %||% ""
    variable <- if (pide %in% vapply(candidatas, `[[`, "", "variable")) pide else ""
    if (!nzchar(variable)) variable <- .med_proponer_variable(candidatas, vapply(.med_publicos(sources, informe$publicos, fuera), `[[`, "", "rotulo"))
  }
  variable <- .informe_chr1(variable)
  pub_otros <- .med_publicos(lectura$sources, if (nzchar(variable)) list(origen = "variable", variable = variable, base = ""))
  pub_act <- .med_publicos(sources, informe$publicos, fuera)
  clave_rot <- vapply(pub_otros, function(p) .med_clave_texto(p$rotulo), ""); claves_otros <- vapply(pub_otros, `[[`, "", "clave")
  publicos <- lapply(pub_act, function(p) {
    e <- (eleccion$publicos %||% list())[[p$clave]]
    con <- if (!is.null(e)) .informe_chr1(e) else {
      i <- which(clave_rot == .med_clave_texto(p$rotulo))
      # El total solo se propone con el total: una base entera no es el público de una categoría.
      if (length(i) == 1L) claves_otros[i] else if (length(pub_act) == 1L && length(pub_otros) == 1L) claves_otros else ""
    }
    list(clave = p$clave, rotulo = p$rotulo, total = p$total, con = if (con %in% claves_otros) con else "")
  })
  preguntas <- lapply(med$preguntas, function(q) {
    act <- actuales[[q$variable]]; e <- (eleccion$preguntas %||% list())[[q$id]]
    con <- if (is.null(act)) "" else if (!is.null(e$variable)) .informe_chr1(e$variable) else .med_proponer_pregunta(act, otras)
    otra <- if (nzchar(con)) otras[[con]] else NULL
    if (!is.null(otra) && !identical(otra$tipo, act$tipo)) otra <- NULL
    base <- list(id = q$id, rotulo = if (nzchar(q$rotulo)) q$rotulo else act$rotulo %||% q$variable, texto_actual = act$rotulo %||% "",
                 con = "", texto = "", opciones = I(list()),
                 estado = "sin_pregunta", avisos = I(character(0)))
    if (is.null(otra)) return(base)
    mapa <- .med_proponer_opciones(otra, act)
    for (k in intersect(names(e$opciones %||% list()), names(mapa))) {
      v <- .informe_chr1(e$opciones[[k]]); mapa[[k]] <- if (v %in% act$opciones$codigo) v else ""
    }
    detalle <- .med_detalle_leido(otra, mapa)
    celda <- list(opciones = as.list(stats::setNames(rep(0, sum(nzchar(mapa))), mapa[nzchar(mapa)])))
    # Una sola opción de más ("No precisa") sin equivalente no cambia lo que se suma: se avisa, y decide el analista.
    r <- .med_comparabilidad(q, act, detalle, if (length(celda$opciones)) list(celda) else list(list(opciones = list(` ` = 0))))
    base$con <- con; base$texto <- otra$rotulo; base$estado <- r$estado; base$avisos <- I(r$avisos)
    base$opciones <- I(lapply(seq_along(mapa), function(i) list(codigo = names(mapa)[i], rotulo = otra$opciones$rotulo[i], con = unname(mapa[i]))))
    base
  })
  listar <- function(p) lapply(unname(p), function(x) list(variable = x$variable, rotulo = x$rotulo, tipo = x$tipo))
  list(origen = lectura$origen, fuente = lectura$fuente, variable = variable, peso = peso, pesos = I(as.list(pesos$candidatas)),
       variables = I(lapply(candidatas, function(v) list(variable = v$variable, rotulo = v$rotulo))),
       publicos_leidos = I(lapply(pub_otros, function(p) list(clave = p$clave, rotulo = p$rotulo))),
       publicos = I(publicos), preguntas = I(preguntas), preguntas_leidas = I(listar(otras)),
       opciones_actuales = lapply(stats::setNames(med$preguntas, vapply(med$preguntas, `[[`, "", "id")), function(q) {
         op <- actuales[[q$variable]]$opciones
         I(lapply(seq_len(NROW(op)), function(i) list(codigo = op$codigo[i], rotulo = op$rotulo[i])))
       }))
}

#' Lo que se guarda de la pregunta leída: su texto, el número de opciones de su escala y las que no tienen equivalente
#' @keywords internal
.med_detalle_leido <- function(otra, mapa) {
  sin <- otra$opciones$rotulo[!nzchar(mapa) & otra$opciones$sustantiva]
  list(texto = otra$rotulo, opciones = sum(otra$opciones$sustantiva), sin_equivalente = as.list(sin), no_sustantivas = otra$no_sustantivas,
       ponderada = otra$ponderada, respuestas = lapply(split(otra$opciones$rotulo[nzchar(mapa)], mapa[nzchar(mapa)]), paste, collapse = " + "))
}

#' La medición anterior que resulta de una lectura emparejada: solo porcentajes y casos
#' @keywords internal
.med_desde_lectura <- function(lectura, informe, sources, eleccion, id, rotulo) {
  emp <- .med_emparejar(lectura, informe, sources, eleccion)
  lectura <- .med_con_peso(lectura, emp$peso)
  pub_otros <- .med_publicos(lectura$sources, if (nzchar(emp$variable)) list(origen = "variable", variable = emp$variable, base = ""))
  names(pub_otros) <- vapply(pub_otros, `[[`, "", "clave")
  otras <- .med_preguntas(lectura$sources); detalles <- list(); cifras <- list()
  for (q in emp$preguntas) {
    if (!nzchar(q$con)) next
    otra <- otras[[q$con]]
    mapa <- stats::setNames(vapply(q$opciones, `[[`, "", "con"), vapply(q$opciones, `[[`, "", "codigo"))
    detalles[[q$id]] <- .med_detalle_leido(otra, mapa)
    destinos <- unique(unname(mapa[nzchar(mapa)]))
    if (!length(destinos)) next
    for (p in emp$publicos) {
      if (!nzchar(p$con)) next
      b <- pub_otros[[p$con]]$base
      if (!b %in% otra$bases) next   # en esa base la pregunta es otra o no está
      dat <- .med_datos_de(pub_otros[[p$con]], lectura$sources)
      # Varias opciones que pasan a una se juntan antes de calcular, con la misma cuenta de la medición actual.
      r <- lapply(destinos, function(d) .med_resultado(dat, otra$variable, .med_codigos_en(otra, b, names(mapa)[mapa == d])))
      if (!all(vapply(r, function(x) is.finite(x$valor), TRUE))) next   # sin respuestas, o con todos los pesos en cero
      cifras[[length(cifras) + 1L]] <- list(pregunta = q$id, publico = p$clave, n = r[[1]]$n,
        opciones = stats::setNames(lapply(r, function(x) round(x$valor, 4)), destinos))
    }
  }
  if (!length(cifras)) .med_leer_err("Ninguna pregunta quedó emparejada con un público: revisa las correspondencias.")
  list(id = id, rotulo = rotulo, origen = lectura$origen, fuente = lectura$fuente, detalles = detalles, cifras = cifras)
}

#' Una medición leída otra vez: lo nuevo reemplaza a lo anterior de la misma pregunta y público, y lo demás queda
#' @keywords internal
.med_unir <- function(previa, nueva) {
  llave <- function(c_) paste(c_$pregunta, c_$publico, sep = "\r"); ya <- vapply(nueva$cifras, llave, "")
  nueva$cifras <- c(nueva$cifras, Filter(function(c_) !llave(c_) %in% ya, previa$cifras))
  for (k in setdiff(names(previa$detalles), names(nueva$detalles))) nueva$detalles[[k]] <- previa$detalles[[k]]
  nueva
}

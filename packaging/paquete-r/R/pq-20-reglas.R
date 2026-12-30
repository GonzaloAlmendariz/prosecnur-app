# Validación: las reglas propias. Cada regla_*() solo describe la regla; se
# comprueba contra la base y se evalúa en revisar_reglas().

.pq_regla <- function(tipo, variables, params = list(), cuando = NULL, mensaje = NULL, gravedad = "inconsistencia", condiciones = list()) {
  gravedad <- .pq_opcion(gravedad, c("inconsistencia", "revisar"), "gravedad")
  if (!is.null(mensaje)) .pq_texto(mensaje, "mensaje")
  structure(list(tipo = tipo, variables = variables, params = params, cuando = cuando, mensaje = mensaje,
                 gravedad = gravedad, condiciones = condiciones), class = "pq_regla")
}

#' @export
print.pq_regla <- function(x, ...) {
  cat("Regla: ", .pq_regla_texto(x), "\n", sep = "")
  if (!is.null(x$cuando)) cat("  Cuando: ", .pq_condicion_texto(x$cuando), "\n", sep = "")
  invisible(x)
}

.pq_regla_texto <- function(r) {
  if (!is.null(r$mensaje)) return(r$mensaje)
  v <- .pq_lista(r$variables)
  p <- r$params
  lim <- function(a, b) paste0(if (length(a)) paste0(" desde ", a), if (length(b)) paste0(" hasta ", b))
  switch(r$tipo,
    obligatoria = paste(v, "sin respuesta"),
    rango = paste0(v, " fuera del rango", lim(p$minimo, p$maximo)),
    lista = paste("Código fuera de la lista en", v),
    formato = paste("Formato no válido en", v),
    fechas = if (length(p$minimo) || length(p$maximo)) paste0("Duración entre ", paste(r$variables, collapse = " y "), " fuera del rango", lim(p$minimo, p$maximo), " ", c(dias = "días", minutos = "minutos")[[p$unidad]])
             else paste(r$variables[2], "anterior a", r$variables[1]),
    unica = paste("Valor repetido en", v),
    coherencia = paste0("Si ", .pq_condicion_texto(r$condiciones$condicion), ", se espera ", .pq_condicion_texto(r$condiciones$esperado)),
    condicion = .pq_condicion_texto(r$condiciones$condicion),
    bateria = switch(p$patron, iguales = paste("Misma respuesta en", v), codigo = paste0("Código ", .pq_lista(p$codigos), " repetido en ", v), paste("Preguntas vacías en", v)),
    opuestas = paste("Respuestas opuestas en el mismo extremo:", v),
    grupo = paste("Valor de", r$variables, "distinto al más frecuente de su grupo en", p$cruces),
    lugar = "Lugar que no existe en el catálogo de ubigeo",
    cantidad = paste0("Cantidad de opciones en ", v, " fuera del rango", lim(p$minimo, p$maximo)),
    excluyente = paste0("La opción ", .pq_lista(p$codigos), " de ", v, " no admite otras"),
    juntas = paste0("En ", v, ", ", .pq_lista(paste("la opción", names(p$codigos), "sin la", unlist(p$codigos)))),
    esperada = paste0("Selección no esperada en ", v), r$tipo)
}

#' @export
regla_obligatoria <- function(variables, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  .pq_regla("obligatoria", variables, cuando = .pq_captura(substitute(cuando), parent.frame()), mensaje = mensaje, gravedad = gravedad)
}

#' @export
regla_rango <- function(variables, minimo = NULL, maximo = NULL, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (is.null(minimo) && is.null(maximo)) .pq_error("regla_rango() necesita `minimo`, `maximo` o los dos.")
  .pq_regla("rango", variables, list(minimo = minimo, maximo = maximo), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_lista <- function(variables, codigos = NULL, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  .pq_regla("lista", variables, list(codigos = codigos), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_formato <- function(variables, formato = "digitos", digitos = NULL, inicio = NULL, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  .pq_texto(formato, "formato")
  .pq_regla("formato", variables, list(formato = formato, digitos = digitos, inicio = inicio), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_fechas <- function(variables, minimo = NULL, maximo = NULL, unidad = "dias", cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (length(variables) != 2L) .pq_error("regla_fechas() compara dos variables: primero el inicio y luego el fin.")
  .pq_regla("fechas", variables, list(minimo = .pq_numero(minimo, "minimo"), maximo = .pq_numero(maximo, "maximo"), unidad = .pq_opcion(unidad, c("dias", "minutos"), "unidad")),
            .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_unica <- function(variables, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  .pq_regla("unica", variables, cuando = .pq_captura(substitute(cuando), parent.frame()), mensaje = mensaje, gravedad = gravedad)
}

#' @export
regla_coherencia <- function(condicion, esperado, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (missing(condicion) || missing(esperado)) .pq_error("regla_coherencia() necesita `condicion` y `esperado`, por ejemplo regla_coherencia(trabaja == 1, !is.na(horas)).")
  .pq_regla("coherencia", character(), cuando = .pq_captura(substitute(cuando), parent.frame()), mensaje = mensaje, gravedad = gravedad,
            condiciones = list(condicion = .pq_captura(substitute(condicion), parent.frame()), esperado = .pq_captura(substitute(esperado), parent.frame())))
}

#' @export
regla_condicion <- function(condicion, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (missing(condicion)) .pq_error("Falta `condicion`: lo que marca un caso, por ejemplo edad < 18 & ciclo >= 4.")
  .pq_regla("condicion", character(), cuando = .pq_captura(substitute(cuando), parent.frame()), mensaje = mensaje, gravedad = gravedad,
            condiciones = list(condicion = .pq_captura(substitute(condicion), parent.frame())))
}

#' @export
regla_bateria <- function(variables, patron = "iguales", codigos = NULL, minimo = NULL, cuando = NULL, mensaje = NULL, gravedad = "revisar") {
  patron <- .pq_opcion(patron, c("iguales", "codigo", "vacias"), "patron")
  if (patron == "codigo" && is.null(codigos)) .pq_error("Con patron = \"codigo\" falta `codigos`: los códigos que se cuentan.")
  .pq_regla("bateria", variables, list(patron = patron, codigos = codigos, minimo = .pq_numero(minimo, "minimo")),
            .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_opuestas <- function(variables, escala = NULL, cuando = NULL, mensaje = NULL, gravedad = "revisar") {
  if (length(variables) < 2L) .pq_error("regla_opuestas() necesita al menos dos variables: la de referencia y su opuesta.")
  .pq_regla("opuestas", variables, list(escala = escala), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_grupo <- function(variables, cruces, minimo = 60, cuando = NULL, mensaje = NULL, gravedad = "revisar") {
  if (missing(cruces)) .pq_error("Falta `cruces`: la variable que forma los grupos, por ejemplo cruces = \"distrito\".")
  .pq_regla("grupo", variables, list(cruces = cruces, minimo = .pq_numero(minimo, "minimo", FALSE)), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_lugar <- function(departamento = NULL, provincia = NULL, distrito = NULL, ubigeo = NULL, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  roles <- Filter(Negate(is.null), list(departamento = departamento, provincia = provincia, distrito = distrito, ubigeo = ubigeo))
  if (length(roles) < 1L) .pq_error("regla_lugar() necesita al menos una variable: `departamento`, `provincia`, `distrito` o `ubigeo`.")
  .pq_regla("lugar", unname(unlist(roles)), list(roles = roles), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_cantidad <- function(variables, minimo = NULL, maximo = NULL, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (is.null(minimo) && is.null(maximo)) .pq_error("regla_cantidad() necesita `minimo`, `maximo` o los dos.")
  .pq_regla("cantidad", variables, list(minimo = .pq_numero(minimo, "minimo"), maximo = .pq_numero(maximo, "maximo")), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_excluyente <- function(variables, codigos, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (missing(codigos)) .pq_error("Falta `codigos`: las opciones que no admiten otras, por ejemplo \"Ninguno\".")
  .pq_regla("excluyente", variables, list(codigos = codigos), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_juntas <- function(variables, codigos, cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (missing(codigos) || is.null(names(codigos))) .pq_error("`codigos` dice qué opción incluye a cuál: c(\"3\" = \"1\") pide la opción 1 a quien marcó la 3.")
  .pq_regla("juntas", variables, list(codigos = codigos), .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

#' @export
regla_esperada <- function(variables, codigos, sentido = "alguna", cuando = NULL, mensaje = NULL, gravedad = "inconsistencia") {
  if (missing(codigos)) .pq_error("Falta `codigos`: las opciones que se esperan.")
  .pq_regla("esperada", variables, list(codigos = codigos, sentido = .pq_opcion(sentido, c("alguna", "todas", "ninguna"), "sentido")),
            .pq_captura(substitute(cuando), parent.frame()), mensaje, gravedad)
}

# --- Paso al motor ------------------------------------------------------------

# Una regla sobre varias variables se reparte en una por variable, salvo las que
# miran el conjunto.
.PQ_REGLAS_DE_CONJUNTO <- c("fechas", "unica", "coherencia", "condicion", "bateria", "opuestas", "lugar", "condiciones")

.pq_reglas_motor <- function(estudio, reglas) {
  if (inherits(reglas, "pq_regla")) reglas <- list(reglas)
  if (!is.list(reglas) || !all(vapply(reglas, inherits, NA, "pq_regla"))) {
    .pq_error("`reglas` es una lista de reglas: list(horas = regla_rango(\"horas\", 0, 60)).")
  }
  nombres <- names(reglas) %||% rep("", length(reglas))
  salida <- list(); usados <- character()
  for (i in seq_along(reglas)) {
    r <- reglas[[i]]
    partes <- if (r$tipo %in% .PQ_REGLAS_DE_CONJUNTO) list(r) else lapply(.pq_variables(estudio, r$variables), function(v) { r$variables <- v; r })
    for (p in partes) {
      ast_gate <- .pq_ast(estudio, p$cuando)
      base <- if (nzchar(nombres[i])) { if (length(partes) > 1L) paste0(nombres[i], "_", p$variables) else nombres[i] }
              else paste0(.pq_regla_ancla(estudio, p), "_", p$tipo)
      id <- .pq_id_unico(.pq_id(base), usados)
      usados <- c(usados, id)
      m <- .pq_regla_motor(estudio, p, ast_gate)
      m$id <- id
      m$flag_name <- .derive_flag_name(paste0("propia_", id))
      salida[[id]] <- m
    }
  }
  salida
}

.pq_id <- function(x) gsub("^_+|_+$", "", gsub("[^a-z0-9]+", "_", tolower(iconv(x, to = "ASCII//TRANSLIT", sub = ""))))
.pq_id_unico <- function(id, usados) { base <- id; k <- 1L; while (id %in% usados) { k <- k + 1L; id <- paste0(base, "_", k) }; id }

.pq_regla_ancla <- function(estudio, r) {
  if (length(r$variables)) return(r$variables[1])
  v <- all.vars(r$condiciones[[length(r$condiciones)]]$expr)
  v <- c(v[v %in% names(estudio$datos)], "regla")
  v[1]
}

.pq_regla_motor <- function(estudio, r, gate) {
  e <- estudio
  texto <- .pq_regla_texto(r)
  sev <- if (r$gravedad == "revisar") "advertencia" else "error"
  p <- r$params
  v <- if (length(r$variables)) .pq_variables(e, r$variables) else character()
  multiple <- function() if (!grepl("^select_multiple", .pq_tipo(e, v))) .pq_error("\"", v, "\" no admite varias respuestas: esta regla es para preguntas de respuesta múltiple.")
  puente <- function(tipo, params) .pq_motor(bridge_regla_custom(list(id = "", nombre = texto, tipo = tipo, variables = as.list(v),
                                                                      params = params, mensaje = texto, severidad = sev)))
  regla <- switch(r$tipo,
    obligatoria = puente("no_nulo", list()),
    rango = {
      fecha <- function(x) inherits(x, c("Date", "POSIXt")) || is.character(x)
      if (fecha(p$minimo) || fecha(p$maximo)) {
        f <- function(x) if (is.null(x)) NULL else if (is.character(x)) x else format(x, "%Y-%m-%d")
        for (x in c(f(p$minimo), f(p$maximo))) if (is.na(as.Date(x, optional = TRUE))) .pq_error("La fecha \"", x, "\" va como \"2026-10-08\".")
        puente("rango_fecha", list(min = f(p$minimo), max = f(p$maximo)))
      } else puente("rango_num", list(min = .pq_numero(p$minimo, "minimo"), max = .pq_numero(p$maximo, "maximo"), inclusive = TRUE))
    },
    lista = {
      k <- if (is.null(p$codigos)) names(.pq_opciones(e, v)) else .pq_codigos(e, v, p$codigos, libres = TRUE)
      if (!length(k)) .pq_error("\"", v, "\" no tiene opciones en el formulario: indica `codigos`.")
      puente("fuera_catalogo", list(valores = as.list(as.character(k))))
    },
    formato = {
      n <- p$digitos
      if (p$formato == "correo") puente("formato", list(modo = "correo"))
      else if (p$formato == "digitos") puente("formato", list(modo = "digitos", largo_min = if (length(n)) min(n), largo_max = if (length(n)) max(n), empieza_con = as.list(as.character(p$inicio))))
      else puente("formato", list(modo = "expresion", expresion = p$formato))
    },
    fechas = {
      dura <- length(p$minimo) || length(p$maximo)
      puente("comparar_fechas", list(unidad = if (p$unidad == "minutos") "hora" else "fecha", patron = if (dura) "duracion" else "orden",
        inicio = list(variables = v[1]), fin = list(variables = v[2]), minimo = p$minimo, maximo = p$maximo))
    },
    unica = puente("duplicados", list()),
    coherencia = {
      cuando <- .pq_ast(e, r$condiciones$condicion)
      .pq_motor(rule_coherence(when = if (is.null(gate)) cuando else ast_and(gate, cuando), then_must = .pq_ast(e, r$condiciones$esperado),
                               nombre = texto, objetivo = texto, severidad = sev))
    },
    condicion = {
      m <- .pq_motor(make_rule(nombre = texto, tipo_regla = "coherence", fuente = "custom", predicate = .pq_ast(e, r$condiciones$condicion),
                               severidad = sev, objetivo = texto))
      .rule_apply_metadata(m, primary_var = m$variables[1], variable_roles = list(target = m$variables[1], drivers = m$variables[-1], compare = character(), gate = character()),
                           presentation = list(subtipo_semantico = "condiciones"))
    },
    bateria = {
      if (length(v) < 2L) .pq_error("regla_bateria() necesita al menos dos variables.")
      k <- if (!is.null(p$codigos)) .pq_codigos(e, v[1], p$codigos, libres = TRUE)
      puente("bateria", list(patron = p$patron, minimo = p$minimo %||% length(v), codigos = as.list(k)))
    },
    opuestas = {
      esc <- lapply(stats::setNames(v, v), function(x) {
        s <- p$escala
        if (is.null(s)) {
          s <- suppressWarnings(as.numeric(names(.pq_opciones(e, x))))
          s <- s[!is.na(s) & s < 80]
          if (length(s) < 2L) .pq_error("No pude leer la escala de \"", x, "\" en el formulario: indica `escala`, por ejemplo c(1, 5).")
        }
        list(min = min(s), max = max(s))
      })
      puente("items_opuestos", list(tramo = 1L, escalas = esc))
    },
    grupo = {
      .pq_variables(e, p$cruces, "cruces", una = TRUE)
      puente("moda_en_grupo", list(grupo = p$cruces, valor = v, apoyo_min = p$minimo))
    },
    lugar = puente("combinacion_catalogo", list(roles = p$roles, catalogo = "ubigeo_peru")),
    cantidad = { multiple(); puente("select_multiple_cardinality", list(min = p$minimo, max = p$maximo)) },
    excluyente = { multiple(); puente("select_multiple_exclusive", list(exclusive_codes = as.list(.pq_codigos(e, v, p$codigos)))) },
    juntas = {
      multiple()
      mapa <- lapply(p$codigos, function(k) as.list(.pq_codigos(e, v, k)))
      names(mapa) <- .pq_codigos(e, v, names(p$codigos))
      puente("select_multiple_hierarchy", list(hierarchy_map = mapa))
    },
    esperada = { multiple(); puente("select_multiple_selection", list(op = c(alguna = "contains_any", todas = "contains_all", ninguna = "not_contains")[[p$sentido]], codes = as.list(.pq_codigos(e, v, p$codigos)))) }
  )
  if (!is.null(gate) && r$tipo != "coherencia") {
    regla$gate <- ast_normalize(gate)
    regla$gate_hash <- ast_hash(regla$gate)
    regla$variables <- unique(c(regla$variables, ast_variables(regla$gate)))
    regla$variable_roles$gate <- ast_variables(regla$gate)
  }
  regla
}

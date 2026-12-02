# collection_territorial_formatos.R — los códigos de resultado del estudio y cómo salen
# las hojas de campo (checklist-formatos-campo D1; plan conjunto aprobado por Gonzalo el
# 31 oct). Campo anota cada visita con un código; salen impresos en la hoja de ruteo y se
# cuentan en la de consolidados.
#
# Núcleo con número y grupo fijos (igual en todos los estudios) y cuatro códigos propios:
#   1 No quiso participar · 4 Nadie en casa · 6 Fuera de cuota · 7 Inconclusa · 8 Efectiva
#   2, 3, 5 y 99 (ACNUR acogida usó el 3 para «miembros del hogar migrantes o refugiados»;
#   Ser Adolescente el 5 para «no hay persona de 18 a 25 años»).
# Todos los rótulos se editan (K1 del informe de brechas): el papel de acogida dice
# «Miembros del hogar ausentes» donde el núcleo decía «Nadie en casa». Lo que no cambia es
# qué número significa qué: el 8 es siempre la efectiva y el 99 la manzana no elegible.
# Además: si se usa el 99, la columna del criterio de elegibilidad del estudio (vacía = no
# hay) y cuántas caras lleva la hoja de ruteo. Nacen aquí y se mudan al Planner cuando
# exista (ADR del Planner, P9); por eso la lectura es pura y la expone un GET.
#
# Etapa 10 (prototipo de Material, columna Tipo): los cinco del núcleo son fijos y siempre se usan; los cuatro
# propios (2, 3, 5 y 99) llevan "Se usa" (`en_uso`; el 99 era `con_99`, que se conserva como alias). El estudio
# puede agregar resultados propios (`propios`) desde el 10, con rótulo de hasta 60 caracteres: se anotan en las
# hojas y Monitoreo los cuenta como no aplicadas, nunca como efectiva (la efectiva es sólo el 8). Un formato
# guardado antes se lee con los defectos: los cuatro en uso salvo el 99 apagado, y sin resultados propios.

MATERIAL_TERRITORIAL_FORMATOS_SCHEMA <- "material_territorial_formatos/v1"

.MTF_ROTULO_6_FABRICA <- "Fuera de cuota (sexo o edad)"
.MTF_NUCLEO <- list(
  list(codigo = "1", rotulo = "No quiso participar", grupo = "no_aplicada"),
  list(codigo = "4", rotulo = "Nadie en casa", grupo = "no_aplicada"),
  list(codigo = "6", rotulo = .MTF_ROTULO_6_FABRICA, grupo = "no_aplicada"),
  list(codigo = "7", rotulo = "Encuesta inconclusa", grupo = "no_aplicada"),
  list(codigo = "8", rotulo = "Encuesta efectiva", grupo = "efectiva")
)
.MTF_EDITABLES <- c(`2` = "Vivienda desocupada", `3` = "Vivienda inaccesible",
                    `5` = "No hay persona elegible", `99` = "Manzana no elegible (terreno, parque)")
.MTF_ORDEN <- c("1", "2", "3", "4", "5", "6", "7", "8", "99")
.MTF_ROTULOS_DEFECTO <- c(stats::setNames(vapply(.MTF_NUCLEO, `[[`, "", "rotulo"), vapply(.MTF_NUCLEO, `[[`, "", "codigo")),
                          .MTF_EDITABLES)[.MTF_ORDEN]
.MTF_ROTULO_MAX <- 60L
.MTF_FIJOS <- vapply(.MTF_NUCLEO, `[[`, "", "codigo")
.MTF_PROPIO_MIN <- 10L
.MTF_PROPIO_MAX <- 98L  # el 99 es la manzana no elegible
# Columnas opcionales del registro de la hoja de consolidados (acogida las usa; Ser Adolescente no).
.MTF_EXTRAS_CONSOLIDADO <- c(manzana = "Mz.", nse = "NSE", hora_final = "Hora final")
# Columnas opcionales de la hoja de ruteo: la de seguimiento de ACNUR lleva "MZ" y el número de
# encuesta. "SUP. (Sí / No)" no sale por defecto: nació de leer como supervisión el "Cursa estudios
# sup." de Ser Adolescente, que es el criterio de elegibilidad (`columna_criterio`). Queda elegible
# para el estudio que sí anote la supervisión en el ruteo.
.MTF_EXTRAS_RUTEO <- c(manzana = "Mz.", cuestionario = "N.º de encuesta", supervision = "SUP. (Sí / No)")
.MTF_CRITERIO_MAX <- 40L

.mtf_txt <- function(x) {
  v <- if (is.null(x) || !length(x)) "" else as.character(unlist(x)[1])
  if (is.na(v)) "" else trimws(v)
}

# Lo guardado, normalizado al leer: lo que no tiene forma vuelve al valor por defecto.
.mtf_guardado <- function(s, campaign_id) {
  x <- s$material_territorial_formatos
  base <- list(rotulos = as.list(.MTF_ROTULOS_DEFECTO), con_99 = TRUE, en_uso = .mtf_en_uso_defecto(TRUE), propios = list(),
               columna_criterio = "", caras_ruteo = 2L, extras_consolidado = list(), extras_ruteo = list(), revision = 0L)
  if (!is.list(x) || !identical(.mtf_txt(x$schema), MATERIAL_TERRITORIAL_FORMATOS_SCHEMA) ||
      !identical(.mtf_txt(x$campaign_id), campaign_id)) return(base)
  rot <- base$rotulos
  for (k in names(.MTF_ROTULOS_DEFECTO)) {
    v <- .mtf_txt(x$rotulos[[k]])
    if (nzchar(v) && nchar(v) <= .MTF_ROTULO_MAX) rot[[k]] <- v
  }
  caras <- suppressWarnings(as.integer(.mtf_txt(x$caras_ruteo)))
  crit <- .mtf_txt(x$columna_criterio)
  con_99 <- !identical(x$con_99, FALSE)
  en_uso <- .mtf_en_uso_defecto(con_99)
  for (k in intersect(names(x$en_uso %||% list()), names(en_uso))) en_uso[[k]] <- !identical(x$en_uso[[k]], FALSE)
  list(rotulos = rot, con_99 = en_uso[["99"]], en_uso = en_uso, propios = .mtf_propios_leer(x$propios),
       columna_criterio = if (nchar(crit) <= .MTF_CRITERIO_MAX) crit else "",
       caras_ruteo = if (!is.na(caras) && caras %in% c(1L, 2L)) caras else 2L,
       extras_consolidado = as.list(intersect(names(.MTF_EXTRAS_CONSOLIDADO), as.character(unlist(x$extras_consolidado)))),
       # Sin la clave (guardado anterior) vale el defecto, sin columnas opcionales; lo elegido se conserva.
       extras_ruteo = as.list(intersect(names(.MTF_EXTRAS_RUTEO), as.character(unlist(x$extras_ruteo)))),
       revision = max(0L, suppressWarnings(as.integer(.mtf_txt(x$revision))), na.rm = TRUE))
}

# "Se usa" de los cuatro propios del núcleo: todos en uso, el 99 según `con_99`.
.mtf_en_uso_defecto <- function(con_99 = TRUE) {
  out <- as.list(rep(TRUE, length(.MTF_EDITABLES)))
  names(out) <- names(.MTF_EDITABLES)
  out[["99"]] <- isTRUE(con_99)
  out
}

# Los resultados propios guardados, normalizados al leer: lo que no tiene forma se ignora.
.mtf_propios_leer <- function(x) {
  out <- list()
  for (p in Filter(is.list, x %||% list())) {
    v <- .mtf_validar_propio(p, vapply(out, `[[`, "", "codigo"))
    if (is.null(v$motivo)) out[[length(out) + 1L]] <- v$propio
  }
  out[order(as.integer(vapply(out, `[[`, "", "codigo")))]
}

# Un resultado propio pedido: código entero del 10 al 98 que no se repite, rótulo de 1 a 60 caracteres.
.mtf_validar_propio <- function(p, ya = character(0)) {
  crudo <- .mtf_txt(p$codigo)
  n <- suppressWarnings(as.integer(crudo))
  rot <- .mtf_txt(p$rotulo)
  motivo <- if (is.na(n) || !grepl("^[0-9]+$", crudo) || n < .MTF_PROPIO_MIN || n > .MTF_PROPIO_MAX) {
    sprintf("Un resultado propio lleva un código del %d al %d", .MTF_PROPIO_MIN, .MTF_PROPIO_MAX)
  } else if (as.character(n) %in% ya) {
    "Ese código ya está en la lista"
  } else if (!nzchar(rot) || nchar(rot) > .MTF_ROTULO_MAX) {
    sprintf("El rótulo debe tener entre 1 y %d caracteres", .MTF_ROTULO_MAX)
  }
  list(motivo = motivo, propio = list(codigo = if (is.na(n)) crudo else as.character(n), rotulo = rot))
}

# Tipo de un código en la tabla de la pantalla: fijo (núcleo), editable (2, 3, 5, 99) o propio (desde el 10).
.mtf_tipo <- function(k) if (k %in% .MTF_FIJOS) "fijo" else if (k %in% names(.MTF_EDITABLES)) "editable" else "propio"

# Todos los códigos con su "Se usa", en orden numérico: la tabla de la pantalla.
.mtf_tabla <- function(g) {
  nucleo <- stats::setNames(.MTF_NUCLEO, .MTF_FIJOS)
  filas <- lapply(.MTF_ORDEN, function(k) {
    grupo <- if (!is.null(nucleo[[k]])) nucleo[[k]]$grupo else if (identical(k, "99")) "manzana" else "no_aplicada"
    list(codigo = k, rotulo = g$rotulos[[k]], grupo = grupo, editable = TRUE, tipo = .mtf_tipo(k),
         se_usa = if (k %in% .MTF_FIJOS) TRUE else isTRUE(g$en_uso[[k]]))
  })
  # Un resultado propio nunca es efectiva: se cuenta con las no aplicadas.
  propios <- lapply(g$propios %||% list(), function(p) list(codigo = p$codigo, rotulo = p$rotulo, grupo = "no_aplicada",
                                                            editable = TRUE, tipo = "propio", se_usa = TRUE))
  filas <- c(filas, propios)
  filas[order(as.integer(vapply(filas, `[[`, "", "codigo")))]
}

# El catálogo efectivo, en orden: lo que leen las hojas y Monitoreo (sólo los que se usan).
.mtf_catalogo <- function(g) Filter(function(k) isTRUE(k$se_usa), .mtf_tabla(g))

# ¿Material ya guardó su catálogo para esta campaña? (ADR 0123 §2: «el dueño tiene el dato»
# cuando el catálogo está guardado, no el de fábrica.)
.mtf_tiene_guardado <- function(s, campaign_id) {
  x <- s$material_territorial_formatos
  is.list(x) && identical(.mtf_txt(x$schema), MATERIAL_TERRITORIAL_FORMATOS_SCHEMA) && identical(.mtf_txt(x$campaign_id), campaign_id)
}

# Respaldo de lectura (ADR 0123 §2, Q3): el catálogo que un `.pulso` ya tenía declarado en el
# Planner, para cuando Material todavía no guardó el suyo. Material es el dueño de los códigos;
# esto sólo evita que un estudio que los declaró allá vuelva a los de fábrica. NULL si no lo
# declaró o está vacío. Se lee la sección declarada directamente: la proyección del Planner se
# siembra de Material y leerla aquí sería circular. Los retirados no se ofrecen; «otro» se
# cuenta como no aplicada. Se retira en la Q6.
.mtf_catalogo_planner <- function(s) {
  decl <- tryCatch(.planner_leer(s)$secciones$codigos, error = function(e) NULL)
  res <- if (is.list(decl) && is.list(decl$valor)) decl$valor$resultado else NULL
  vigentes <- Filter(function(k) is.list(k) && is.null(k$retirado_en_version) && nzchar(k$codigo %||% ""), res %||% list())
  if (!length(vigentes)) return(NULL)
  lapply(vigentes, function(k) {
    grupo <- if (k$grupo %in% c("efectiva", "no_aplicada", "manzana")) k$grupo else "no_aplicada"
    # La efectiva es sólo el 8 del núcleo: un código del Planner fuera del núcleo se cuenta como no aplicada.
    if (!k$codigo %in% .MTF_ORDEN && identical(grupo, "efectiva")) grupo <- "no_aplicada"
    list(codigo = k$codigo, rotulo = k$rotulo %||% "", grupo = grupo, editable = k$codigo %in% .MTF_ORDEN,
         tipo = .mtf_tipo(k$codigo), se_usa = TRUE)
  })
}

# Los rótulos y el 99 del respaldo del Planner sobre el formato de Material. Un código del Planner del 10 al 98
# entra como resultado propio (no efectivo); uno que no cabe en ninguna de las dos listas (el 9, uno con letras)
# no se trae: el número y el grupo del núcleo son fijos.
.mtf_sembrar_de_planner <- function(g, respaldo) {
  for (k in respaldo) {
    if (k$codigo %in% .MTF_ORDEN && nzchar(k$rotulo) && nchar(k$rotulo) <= .MTF_ROTULO_MAX) {
      g$rotulos[[k$codigo]] <- k$rotulo
    } else if (!k$codigo %in% .MTF_ORDEN) {
      v <- .mtf_validar_propio(k, vapply(g$propios, `[[`, "", "codigo"))
      if (is.null(v$motivo)) g$propios[[length(g$propios) + 1L]] <- v$propio
    }
  }
  g$con_99 <- any(vapply(respaldo, function(k) identical(k$codigo, "99"), TRUE))
  g$en_uso[["99"]] <- g$con_99
  g
}

# El 6 de fábrica nombra sexo y edad, las cuotas de siempre. Con dimensiones declaradas (ADR 0147) nombra
# las que se exigen al entrevistado: las de las celdas de las unidades que se asignan y el estrato de la ficha
# cuando lo hay (el lugar de nacimiento en una ficha urbana o periurbana), en el orden del catálogo
# ("Fuera de cuota (sexo o condición de estudio)"). Si la lista no cabe en el rótulo, cae a "Fuera de cuota de
# la ficha" cuando el campo va en fichas, o a "Fuera de cuota". Un rótulo que el estudio editó no se toca.
.mtf_rotulo_fuera_de_cuota <- function(envio) {
  lectura <- tryCatch(collection_territorial_cuotas_lectura(envio), error = function(e) NULL)
  if (is.null(lectura) || !isTRUE(lectura$canon$declarado)) return(NULL)
  usadas <- unique(unlist(lapply(lectura$asignables, function(u) {
    c(vapply(u$dimensiones %||% list(), function(d) as.character(d$clave), ""), names(u$estrato %||% list()))
  })))
  dims <- Filter(function(d) as.character(d$clave) %in% usadas, lectura$canon$dimensiones %||% list())
  if (!length(dims)) return(NULL)
  et <- tolower(vapply(dims, function(d) as.character(d$etiqueta %||% d$clave), ""))
  lista <- if (length(et) == 1L) et else paste(paste(et[-length(et)], collapse = ", "), "o", et[[length(et)]])
  rot <- sprintf("Fuera de cuota (%s)", lista)
  if (nchar(rot) <= .MTF_ROTULO_MAX) return(rot)
  en_fichas <- any(vapply(lectura$asignables, function(u) identical(u$role, "ficha"), logical(1)))
  if (en_fichas) "Fuera de cuota de la ficha" else "Fuera de cuota"
}

.mtf_con_rotulo_declarado <- function(g, s, entry) {
  if (!identical(g$rotulos[["6"]], .MTF_ROTULO_6_FABRICA)) return(g)
  envio <- tryCatch(.mcamp_territorial_envio(s, .mcamp_territorial_fase_of(entry)), error = function(e) NULL)
  rot <- .mtf_rotulo_fuera_de_cuota(envio)
  if (!is.null(rot)) g$rotulos[["6"]] <- rot
  g
}

#' Códigos de resultado y formato de las hojas de la campaña territorial (lectura pura).
#' @keywords internal
collection_territorial_formatos_get <- function(sid, campaign_id = NULL) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  g <- .mtf_guardado(s, hit$entry$id)
  respaldo <- if (.mtf_tiene_guardado(s, hit$entry$id)) NULL else .mtf_catalogo_planner(s)
  if (!is.null(respaldo)) g <- .mtf_sembrar_de_planner(g, respaldo)
  g <- .mtf_con_rotulo_declarado(g, s, hit$entry)
  if (!is.null(respaldo)) respaldo <- lapply(respaldo, function(k) if (identical(k$codigo, "6")) utils::modifyList(k, list(rotulo = g$rotulos[["6"]])) else k)
  list(ok = TRUE, campaign_id = hit$entry$id, schema = MATERIAL_TERRITORIAL_FORMATOS_SCHEMA,
       codigos = respaldo %||% .mtf_catalogo(g),
       # Etapa 10: todos los códigos con Tipo y "Se usa" (la tabla de la pantalla), el "Se usa" de los editables
       # y los resultados propios. `codigos` es el catálogo efectivo, sólo los que se usan.
       tabla = .mtf_tabla(g), en_uso = g$en_uso, propios = g$propios,
       propio_min = .MTF_PROPIO_MIN, propio_max = .MTF_PROPIO_MAX, rotulo_max = .MTF_ROTULO_MAX,
       # «planner»: Material todavía no guardó su catálogo y muestra el que el `.pulso` tenía
       # declarado en el Planner (respaldo, ADR 0123). Al guardar aquí pasa a ser de Material.
       origen_codigos = if (is.null(respaldo)) "material" else "planner",
       editables = as.list(.MTF_ORDEN),
       # Todos los rótulos aunque el 99 esté apagado: la pantalla lo vuelve a prender con el suyo.
       rotulos = g$rotulos,
       con_99 = g$con_99, columna_criterio = g$columna_criterio, caras_ruteo = g$caras_ruteo,
       extras_consolidado = g$extras_consolidado,
       extras_disponibles = lapply(names(.MTF_EXTRAS_CONSOLIDADO), function(k) list(id = k, rotulo = .MTF_EXTRAS_CONSOLIDADO[[k]])),
       extras_ruteo = g$extras_ruteo,
       extras_ruteo_disponibles = lapply(names(.MTF_EXTRAS_RUTEO), function(k) list(id = k, rotulo = .MTF_EXTRAS_RUTEO[[k]])),
       revision = g$revision)
}

#' Guarda los rótulos, el 99, la columna del criterio y las caras del ruteo; desde la etapa 10, el "Se usa"
#' de los editables (`en_uso`, por código) y la lista entera de resultados propios (`propios`, cada uno con
#' `codigo` y `rotulo`; `NULL` la conserva). Un código que no existe es 422; el número y el grupo no se cambian.
#' @keywords internal
collection_territorial_formatos_put <- function(sid, campaign_id = NULL, rotulos = list(), con_99 = NULL,
                                                columna_criterio = NULL, caras_ruteo = NULL, expected_revision = NULL,
                                                extras_consolidado = NULL, extras_ruteo = NULL, en_uso = NULL, propios = NULL) {
  s <- session_get(sid)
  hit <- .mta_campana(s, campaign_id)
  g <- .mtf_guardado(s, hit$entry$id)
  if (!is.null(expected_revision) && length(expected_revision)) {
    esperada <- suppressWarnings(as.integer(unlist(expected_revision)[1]))
    if (is.na(esperada) || !identical(esperada, g$revision)) {
      stop_api(409, "E_COLLECTION_TERRITORIAL_FORMATOS_STALE", "Los códigos cambiaron desde que se abrió la pantalla.",
               details = list(expected = if (is.na(esperada)) NULL else esperada, current = g$revision))
    }
  }
  # El primer guardado de un estudio que tenía los códigos en el Planner parte de esos rótulos,
  # no de los de fábrica: editar uno no borra los demás (ADR 0123, Q3).
  if (!.mtf_tiene_guardado(s, hit$entry$id)) {
    respaldo <- .mtf_catalogo_planner(s)
    if (!is.null(respaldo)) g <- .mtf_sembrar_de_planner(g, respaldo)
  }
  problemas <- list()
  rotulos <- if (is.list(rotulos)) rotulos else list()
  for (k in names(rotulos)) {
    v <- .mtf_txt(rotulos[[k]])
    if (!k %in% .MTF_ORDEN) {
      problemas[[length(problemas) + 1L]] <- list(codigo = k, motivo = "Ese código no existe")
    } else if (!nzchar(v) || nchar(v) > .MTF_ROTULO_MAX) {
      problemas[[length(problemas) + 1L]] <- list(codigo = k, motivo = sprintf("El rótulo debe tener entre 1 y %d caracteres", .MTF_ROTULO_MAX))
    } else {
      g$rotulos[[k]] <- v
    }
  }
  if (!is.null(columna_criterio)) {
    crit <- .mtf_txt(columna_criterio)
    if (nchar(crit) > .MTF_CRITERIO_MAX) {
      problemas[[length(problemas) + 1L]] <- list(campo = "columna_criterio", motivo = sprintf("Máximo %d caracteres", .MTF_CRITERIO_MAX))
    } else g$columna_criterio <- crit
  }
  if (!is.null(caras_ruteo)) {
    caras <- suppressWarnings(as.integer(.mtf_txt(caras_ruteo)))
    if (is.na(caras) || !caras %in% c(1L, 2L)) {
      problemas[[length(problemas) + 1L]] <- list(campo = "caras_ruteo", motivo = "La hoja de ruteo lleva 1 o 2 caras")
    } else g$caras_ruteo <- caras
  }
  if (!is.null(con_99)) g$en_uso[["99"]] <- isTRUE(as.logical(unlist(con_99)[1]))
  # Etapa 10: "Se usa" sólo en los editables; un fijo siempre se usa y un propio se quita de la lista.
  if (!is.null(en_uso)) {
    en_uso <- if (is.data.frame(en_uso)) as.list(en_uso) else en_uso
    if (!is.list(en_uso) || (length(en_uso) && is.null(names(en_uso)))) {
      problemas[[length(problemas) + 1L]] <- list(campo = "en_uso", motivo = "\"Se usa\" llega por código")
    } else for (k in names(en_uso)) {
      v <- as.logical(unlist(en_uso[[k]])[1])
      if (k %in% names(.MTF_EDITABLES) && length(v) == 1L && !is.na(v)) {
        g$en_uso[[k]] <- v
      } else if (k %in% names(.MTF_EDITABLES)) {
        problemas[[length(problemas) + 1L]] <- list(campo = "en_uso", codigo = k, motivo = "\"Se usa\" es sí o no")
      } else if (k %in% .MTF_FIJOS) {
        problemas[[length(problemas) + 1L]] <- list(campo = "en_uso", codigo = k, motivo = "Es un código fijo: siempre se usa")
      } else {
        problemas[[length(problemas) + 1L]] <- list(campo = "en_uso", codigo = k, motivo = "Sólo los códigos 2, 3, 5 y 99 se dejan de usar")
      }
    }
  }
  g$con_99 <- isTRUE(g$en_uso[["99"]])
  if (!is.null(propios)) {
    filas <- if (is.data.frame(propios)) lapply(seq_len(nrow(propios)), function(i) as.list(propios[i, , drop = FALSE])) else propios
    nuevos <- list()
    for (p in if (is.list(filas)) filas else list(filas)) {
      v <- .mtf_validar_propio(if (is.list(p)) p else list(), vapply(nuevos, `[[`, "", "codigo"))
      if (is.null(v$motivo)) nuevos[[length(nuevos) + 1L]] <- v$propio
      else problemas[[length(problemas) + 1L]] <- list(campo = "propios", codigo = v$propio$codigo, motivo = v$motivo)
    }
    g$propios <- nuevos[order(as.integer(vapply(nuevos, `[[`, "", "codigo")))]
  }
  if (!is.null(extras_consolidado)) {
    pedidos <- as.character(unlist(extras_consolidado))
    raros <- setdiff(pedidos, names(.MTF_EXTRAS_CONSOLIDADO))
    if (length(raros)) {
      problemas[[length(problemas) + 1L]] <- list(campo = "extras_consolidado", motivo = sprintf("\"%s\" no es una columna opcional del consolidado", raros[[1]]))
    } else g$extras_consolidado <- as.list(intersect(names(.MTF_EXTRAS_CONSOLIDADO), pedidos))
  }
  if (!is.null(extras_ruteo)) {
    pedidos <- as.character(unlist(extras_ruteo))
    raros <- setdiff(pedidos, names(.MTF_EXTRAS_RUTEO))
    if (length(raros)) {
      problemas[[length(problemas) + 1L]] <- list(campo = "extras_ruteo", motivo = sprintf("\"%s\" no es una columna opcional de la hoja de ruteo", raros[[1]]))
    } else g$extras_ruteo <- as.list(intersect(names(.MTF_EXTRAS_RUTEO), pedidos))
  }
  if (length(problemas)) {
    stop_api(422, "E_COLLECTION_TERRITORIAL_FORMATOS_INVALIDOS",
             sprintf("%d cambio(s) no se pueden guardar.", length(problemas)), details = list(problemas = problemas))
  }
  session_set(sid, "material_territorial_formatos", list(
    schema = MATERIAL_TERRITORIAL_FORMATOS_SCHEMA, campaign_id = hit$entry$id, rotulos = g$rotulos,
    con_99 = g$con_99, en_uso = g$en_uso, propios = g$propios, columna_criterio = g$columna_criterio, caras_ruteo = g$caras_ruteo,
    extras_consolidado = g$extras_consolidado, extras_ruteo = g$extras_ruteo, revision = g$revision + 1L, updated_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC")
  ))
  collection_territorial_formatos_get(sid, hit$entry$id)
}

# Analítica: ajustes que valen para todas las tablas, archivos y gráficos.
# Se guardan en la misma configuración que usa la aplicación (`estudio$cfg`).

# `etiquetas = c(sexo = "Sexo de la persona")`: un nombre por variable o código.
.pq_rotulos <- function(x, argumento, ejemplo) {
  x <- unlist(x)
  if (!is.character(x) || !length(x) || is.null(names(x)) || any(!nzchar(names(x))) || anyNA(x) || any(!nzchar(trimws(x)))) {
    .pq_error("`", argumento, "` lleva un nombre por cada etiqueta: ", ejemplo, ".")
  }
  x
}

.pq_comparten_lista <- function(estudio, variable) {
  s <- .pq_encuesta(estudio)
  setdiff(s$name[!is.na(s$list_name) & s$list_name == .pq_lista_de(estudio, variable)], variable)
}

.pq_con_opciones <- function(estudio, variables) {
  sin <- variables[!vapply(variables, function(v) length(.pq_opciones(estudio, v)) > 0L, NA)]
  if (length(sin)) .pq_error(.pq_lista(paste0("\"", sin, "\"")), if (length(sin) == 1L) " no es una pregunta con opciones." else " no son preguntas con opciones.")
  variables
}

#' @export
etiquetar_variables <- function(estudio, etiquetas) {
  e <- .pq_estudio(estudio)
  if (missing(etiquetas)) .pq_error("Falta `etiquetas`: c(sexo = \"Sexo de la persona\").")
  x <- .pq_rotulos(etiquetas, "etiquetas", "c(sexo = \"Sexo de la persona\")")
  .pq_variables(e, names(x), "etiquetas")
  for (v in names(x)) e$cfg$datos$variable_labels[[v]] <- x[[v]]
  e
}

#' @export
etiquetar_opciones <- function(estudio, variables, etiquetas) {
  e <- .pq_estudio(estudio)
  variables <- .pq_variables(e, variables)
  if (missing(etiquetas)) .pq_error("Falta `etiquetas`: c(\"1\" = \"Sí\", \"2\" = \"No\").")
  x <- .pq_rotulos(etiquetas, "etiquetas", "c(\"1\" = \"Sí\", \"2\" = \"No\")")
  for (v in variables) {
    if (length(.pq_opciones(e, v))) {
      codigos <- .pq_codigos(e, v, names(x), "etiquetas")
      for (i in seq_along(codigos)) e$cfg$datos$value_labels[[v]][[codigos[i]]] <- unname(x[i])
      next
    }
    # Una columna con códigos que el formulario no declara como pregunta con
    # opciones pasa a tenerlas.
    hay <- unique(trimws(as.character(e$datos[[v]])))
    hay <- hay[!is.na(hay) & nzchar(hay)]
    sin <- setdiff(hay, names(x))
    if (length(sin)) .pq_error("Faltan etiquetas para ", .pq_lista(sin), " en \"", v, "\".")
    e$formulario <- .pq_declarar_opciones(e, v, x)
  }
  e
}

# Cambia en el formulario el tipo de una variable sin opciones por el de una
# pregunta de respuesta única con las opciones dadas.
.pq_declarar_opciones <- function(estudio, variable, opciones) {
  ruta <- .pq_ruta(estudio)
  hojas <- .pq_motor(readxl::excel_sheets(ruta))
  libro <- .pq_motor(lapply(stats::setNames(hojas, hojas), function(h) as.data.frame(readxl::read_excel(ruta, sheet = h, col_types = "text"), check.names = FALSE)))
  s <- libro$survey
  i <- which(s$name == variable)
  lista <- paste0("lista_", variable)
  etiqueta <- grep("^label", names(s), value = TRUE)[1]
  if (length(i)) {
    s$type[i] <- paste("select_one", lista)
  } else {
    nueva <- s[NA_integer_, , drop = FALSE]
    nueva$type <- paste("select_one", lista)
    nueva$name <- variable
    if (!is.na(etiqueta)) nueva[[etiqueta]] <- variable
    s <- rbind(s, nueva)
  }
  if ("list_name" %in% names(s)) s$list_name[s$name %in% variable] <- lista
  ch <- libro$choices
  filas <- ch[rep(NA_integer_, length(opciones)), , drop = FALSE]
  filas$list_name <- lista
  filas$name <- names(opciones)
  filas[[grep("^label", names(ch), value = TRUE)[1]]] <- unname(opciones)
  libro$survey <- s
  libro$choices <- rbind(ch, filas)
  salida <- tempfile(fileext = ".xlsx")
  on.exit(unlink(salida))
  .pq_motor(openxlsx::write.xlsx(libro, salida, na.string = ""))
  .pq_bytes(salida)
}

#' @export
excluir_variables <- function(estudio, variables) {
  e <- .pq_estudio(estudio)
  variables <- .pq_variables(e, variables)
  e$cfg$variables_excluidas <- as.list(unique(c(unlist(e$cfg$variables_excluidas), variables)))
  e
}

#' @export
ordenar_opciones <- function(estudio, variables, orden = NULL, ordinal = NULL) {
  e <- .pq_estudio(estudio)
  variables <- .pq_con_opciones(e, .pq_variables(e, variables))
  if (is.null(orden) && is.null(ordinal)) .pq_error("Indica `orden`, con las opciones en el orden que quieres, u `ordinal`, TRUE o FALSE.")
  if (!is.null(ordinal)) .pq_logico(ordinal, "ordinal")
  for (v in variables) {
    l <- .pq_lista_de(e, v)
    if (!is.null(orden)) e$cfg$orden_categorias[[l]] <- as.list(.pq_codigos(e, v, orden, "orden"))
    if (!is.null(ordinal)) e$cfg$listas_ordinales[[l]] <- ordinal
    otras <- setdiff(.pq_comparten_lista(e, v), variables)
    if (length(otras)) .pq_aviso("El orden también vale para ", .pq_lista(otras), ": usa", if (length(otras) == 1L) " las mismas opciones." else "n las mismas opciones.")
  }
  e
}

#' @export
unir_opciones <- function(estudio, variables, grupos = NULL, minimo = NULL) {
  e <- .pq_estudio(estudio)
  variables <- .pq_con_opciones(e, .pq_variables(e, variables))
  if (is.null(grupos) && is.null(minimo)) .pq_error("Indica `grupos`, por ejemplo list(\"De acuerdo\" = c(4, 5)), o `minimo`, el porcentaje por debajo del cual una opción pasa a \"Otras respuestas\".")
  if (!is.null(minimo)) .pq_numero(minimo, "minimo")
  escalas <- .orden_categorias_ordinal_set(.pq_inst(e), e$cfg)
  for (v in variables) {
    l <- .pq_lista_de(e, v)
    if (l %in% escalas) .pq_error("\"", v, "\" es una escala y sus opciones no se unen, porque cambiaría su promedio. Usa codificar_grupos() para tener los grupos en otra variable, o declara que no es una escala con ordenar_opciones(ordinal = FALSE).")
    cfg <- e$cfg$uniones_opciones[[l]] %||% list(uniones = list(), otras = list(activo = FALSE))
    if (!is.null(grupos)) {
      if (!is.list(grupos) || is.null(names(grupos)) || any(!nzchar(names(grupos)))) .pq_error("`grupos` es una lista con el nombre de cada grupo y sus opciones: list(\"De acuerdo\" = c(4, 5)).")
      k <- lapply(grupos, function(g) .pq_codigos(e, v, g, "grupos"))
      if (any(lengths(k) < 2L)) .pq_error("El grupo \"", names(k)[lengths(k) < 2L][1], "\" necesita al menos dos opciones.")
      if (anyDuplicated(unlist(k))) .pq_error("La opción ", unlist(k)[duplicated(unlist(k))][1], " está en dos grupos.")
      cfg$uniones <- unname(Map(function(n, g) list(etiqueta = n, codigos = as.list(g)), names(k), k))
    }
    if (!is.null(minimo)) cfg$otras <- list(activo = TRUE, umbral = minimo, unidad = "porcentaje")
    e$cfg$uniones_opciones[[l]] <- cfg
    otras <- setdiff(.pq_comparten_lista(e, v), variables)
    if (length(otras)) .pq_aviso("La unión también vale para ", .pq_lista(otras), ": usa", if (length(otras) == 1L) " las mismas opciones." else "n las mismas opciones.")
  }
  e
}

#' @export
marcar_especiales <- function(estudio, codigos) {
  e <- .pq_estudio(estudio)
  if (missing(codigos)) .pq_error("Falta `codigos`: los códigos que significan que no hay respuesta, por ejemplo c(98, 99).")
  n <- suppressWarnings(as.integer(as.character(unlist(codigos))))
  if (!length(n) || anyNA(n)) .pq_error("`codigos` lleva números, por ejemplo c(98, 99).")
  e$cfg$codebook$codigos_solo_si_presentes <- as.list(unique(n))
  e
}

# --- Ponderación --------------------------------------------------------------

# Aplica la ponderación configurada. Un aviso del motor de que no se aplicó es un
# error: el análisis no puede seguir sin peso por accidente.
.pq_pesar <- function(estudio, datos = .pq_datos_reporte(estudio)) {
  if (!.pq_ponderado(estudio)) return(datos)
  d <- .pq_motor(.analitica_ponderacion_apply(datos, estudio$cfg))
  estado <- attr(d, "ponderacion_estado")
  if (!"peso" %in% names(d) || !identical(as.character(estado$estado %||% "aplicada"), "aplicada")) {
    .pq_error("No se pudo ponderar: ", estado$motivo %||% "revisa las variables y sus metas", ".")
  }
  d
}

# Tipos de muestra con el nombre que les da el motor.
.PQ_MUESTRAS <- c(conglomerados = "conglomerados", aleatoria = "probabilistico", no_probabilistica = "no_probabilistico")

#' @export
declarar_muestra <- function(estudio, muestra, conglomerado = NULL, estrato = NULL) {
  e <- .pq_estudio(estudio)
  if (missing(muestra)) .pq_error("Falta `muestra`: ", .pq_lista(paste0("\"", names(.PQ_MUESTRAS), "\"")), ".")
  muestra <- .pq_opcion(muestra, names(.PQ_MUESTRAS), "muestra")
  if (muestra != "conglomerados" && !is.null(conglomerado)) .pq_error("`conglomerado` solo se usa con muestra = \"conglomerados\".")
  if (muestra == "no_probabilistica" && !is.null(estrato)) .pq_error("Una muestra no probabilística no lleva `estrato`.")
  if (!is.null(conglomerado)) .pq_variables(e, conglomerado, "conglomerado", una = TRUE)
  if (!is.null(estrato)) .pq_variables(e, estrato, "estrato", una = TRUE)
  e$muestra <- list(tipo = muestra, clase = .PQ_MUESTRAS[[muestra]], conglomerado = conglomerado, estrato = estrato)
  if (muestra == "conglomerados" && is.null(conglomerado)) {
    .pq_aviso("Sin `conglomerado`, la prueba no recoge que las personas de un mismo grupo se parecen, y el margen de error no se calcula.")
  }
  e
}

#' @export
ponderar_margenes <- function(estudio, margenes, tope = NULL) {
  e <- .pq_estudio(estudio)
  mal <- "`margenes` lleva el porcentaje de cada opción en la población: list(sexo = c(\"Mujer\" = 52, \"Hombre\" = 48))."
  if (missing(margenes) || !is.list(margenes) || is.data.frame(margenes) || is.null(names(margenes)) || any(!nzchar(names(margenes)))) .pq_error(mal)
  .pq_variables(e, names(margenes), "margenes")
  if (!is.null(tope)) {
    .pq_numero(tope, "tope")
    if (tope <= 1) .pq_error("`tope` es el peso más alto que puede tener un caso y va por encima de 1, por ejemplo 4.")
  }
  m <- lapply(names(margenes), function(v) {
    x <- margenes[[v]]
    # Una parte de tabla_censo() sirve tal cual.
    if (is.data.frame(x)) x <- stats::setNames(x$poblacion, x$opcion)
    if (!is.numeric(x) || is.null(names(x)) || anyNA(x) || any(x <= 0)) .pq_error(mal)
    if (!length(.pq_opciones(e, v))) .pq_error("\"", v, "\" no es una pregunta con opciones. Si es un número, primero usa codificar_rangos().")
    k <- vapply(names(x), function(o) .pq_codigos(e, v, o, "margenes"), "")
    hay <- unique(as.character(e$datos[[v]]))
    sin <- setdiff(intersect(names(.pq_opciones(e, v)), hay), k)
    if (length(sin)) .pq_aviso("\"", v, "\" tiene casos en ", .pq_lista(paste0(sin, " (", .pq_opciones(e, v)[sin], ")")), ", que no está en `margenes`: revisa sus pesos con tabla_ponderacion().")
    nadie <- setdiff(k, hay)
    if (length(nadie)) .pq_error("No hay casos de \"", v, "\" en ", .pq_lista(paste0(nadie, " (", .pq_opciones(e, v)[nadie], ")")), ": no se puede llegar a esa meta.")
    list(var = v, targets = as.list(stats::setNames(100 * as.numeric(x) / sum(x), k)))
  })
  e$cfg$ponderacion <- list(enabled = TRUE, rake = list(margins = m), trim = if (!is.null(tope)) list(cap = tope))
  .pq_pesar(e)
  e
}

#' @export
ponderar_columna <- function(estudio, variables) {
  e <- .pq_estudio(estudio)
  .pq_variables(e, variables, una = TRUE)
  x <- suppressWarnings(as.numeric(as.character(e$datos[[variables]])))
  if (all(is.na(x))) .pq_error("\"", variables, "\" no tiene números: no sirve como peso.")
  if (any(x < 0, na.rm = TRUE)) .pq_error("\"", variables, "\" tiene pesos negativos.")
  if (anyNA(x)) .pq_aviso(.pq_plural(sum(is.na(x)), "caso sin peso queda", "casos sin peso quedan"), " fuera de las tablas.")
  e$cfg$ponderacion <- list(enabled = TRUE, modo = "columna", peso_columna = variables)
  .pq_pesar(e)
  e
}

#' @export
tabla_ponderacion <- function(estudio) {
  e <- .pq_estudio(estudio)
  if (!.pq_ponderado(e)) .pq_error("El estudio no está ponderado. Usa ponderar_margenes() o ponderar_columna().")
  w <- .pq_pesar(e)$peso
  p <- w[w > 0]
  message("Peso mínimo ", format(round(min(p), 2)), ", máximo ", format(round(max(p), 2)), ". ",
          length(p), " casos con peso equivalen a ", round(sum(p)^2 / sum(p^2)), " casos efectivos.")
  m <- e$cfg$ponderacion$rake$margins
  if (!length(m)) return(.pq_tabla(caso = e$filas, peso = w))
  do.call(rbind, lapply(m, function(x) {
    k <- names(x$targets)
    v <- as.character(e$datos[[x$var]])
    en <- !is.na(v) & v %in% k
    .pq_tabla(variable = x$var, codigo = k, opcion = unname(.pq_opciones(e, x$var)[k]),
      casos = vapply(k, function(z) sum(v[en] == z), 1L),
      sin_ponderar = round(100 * vapply(k, function(z) sum(v[en] == z), 1) / sum(en), 1),
      ponderado = round(100 * vapply(k, function(z) sum(w[en][v[en] == z]), 1) / sum(w[en]), 1),
      meta = round(unname(unlist(x$targets)), 1))
  }))
}

#' @export
tabla_censo <- function(distritos = NULL, edades = NULL) {
  censo <- .pq_motor(ponderacion_cpv2025_distritos())$distritos
  codigos <- NULL
  if (!is.null(distritos)) {
    pedidos <- trimws(as.character(distritos))
    plano <- function(x) .normalize_text(x)
    codigos <- unlist(lapply(pedidos, function(d) {
      hit <- which(censo$ubigeo == d | plano(censo$distrito) == plano(d))
      if (!length(hit)) .pq_error("El censo que trae el paquete no tiene el distrito \"", d, "\". Usa tabla_censo() con otro distrito o sin `distritos` para ver el total.")
      if (length(hit) > 1L) .pq_error("Hay más de un distrito \"", d, "\": usa su código (", .pq_lista(paste0(censo$ubigeo[hit], " en ", censo$provincia[hit])), ").")
      censo$ubigeo[hit]
    }))
  }
  g <- NULL
  if (!is.null(edades)) {
    .pq_rangos(edades, "edades")
    g <- unname(Map(function(n, r) list(etiqueta = n, min = min(r), max = if (is.finite(max(r))) max(r)), names(edades), edades))
  }
  r <- .pq_motor(ponderacion_cpv2025_metas(list(distritos = codigos, grupos_edad = g)))
  message(r$fuente, ". ", r$universo, ".")
  do.call(rbind, lapply(r$margenes, function(m) {
    pob <- vapply(m$categorias, function(x) x$poblacion, 1)
    .pq_tabla(margen = m$variable, opcion = vapply(m$categorias, function(x) as.character(x$etiqueta), ""), poblacion = pob, porcentaje = round(100 * pob / sum(pob), 1))
  }))
}

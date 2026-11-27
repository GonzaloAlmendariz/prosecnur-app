# Territorio del tablero: áreas, emparejamiento por ubigeo y bloques de mapa
# (plan del Dashboard, etapa E6; ADR 0151; contrato de E6, sección 12).
#
# El estudio declara su variable territorial en el documento (`territorio`:
# variable, nivel y ámbitos `{codigo, ubigeo}`, validada por
# `.tablero_norm_territorio`). Cada categoría de la variable se empareja con su
# área por el ubigeo que el analista declaró para su CÓDIGO; nunca por rótulo.
#
# Cartografía (la que ya está en el repositorio; procedencia en
# api/inst/cartografia/LEEME.md):
#   departamento  cartografia/peru_departamentos.geojson (25, Natural Earth, dominio público)
#   provincia     cartografia/peru_provincias.geojson (196, IGN vía OCHA, CC BY 3.0 IGO)
#   distrito      hojas_ruta/contornos/<dd>.json.gz (164 distritos de 19 departamentos: límites
#                 del IMP en Lima y Callao, huella urbana INEI 2017 en las demás ciudades)
# Un ubigeo sin geometría no se dibuja y se avisa; si ninguna categoría tiene
# área, el mapa no se ofrece (E_TABLERO_TERRITORIO 409 con la causa).
#
# Lo que nunca se descarta en silencio:
#   - una categoría de la variable sin ubigeo declarado: va en `sin_area` con
#     motivo "sin_ubigeo" y aviso `categorias_sin_area` (sus casos siguen en la base);
#   - un ubigeo declarado sin geometría: `sin_area` con motivo "sin_poligono" y
#     aviso `areas_sin_poligono`;
#   - un ámbito cuyo código no es categoría de la variable, o cuyo ubigeo no está
#     en el catálogo del INEI para su nivel: falla con E_TABLERO_TERRITORIO 400.
#
# Bloques de mapa (`mapa_cobertura`, `mapa_resultado`), por `POST /resolver`:
#   cobertura  frecuencia de la variable territorial: por área, la proporción de
#              casos de su categoría (`valor`) sobre la base de la tabla (`base`).
#   resultado  la pregunta del bloque partida por la variable territorial (un
#              cruce, o el promedio por segmento): por área, la cifra que elige el
#              bloque (`aspecto.codigo`, una opción o una agrupación; o el
#              promedio) sobre la base de su columna (`base`).
# Las cifras salen del resolver con las reglas de siempre (modo aviso o estricto,
# dashboard_tablero_modo.R): este archivo no calcula ninguna, solo las ubica.
# Un filtro del lector sobre la variable territorial no se aplica: el mapa
# muestra todas las áreas y marca la elegida (aviso `filtro_territorial_marcado`).
# Con dos filtros el mapa responde al primero (decisión C3: "Un filtro en
# mapas"; aviso `mapa_un_filtro` con el que no se aplicó).
# Áreas ordenadas (`areas`) son la misma cifra en lista: de cobertura si su
# consulta no nombra pregunta o nombra la territorial; si nombra otra, de
# resultado (`.tablero_geo_forma`).

TABLERO_TIPOS_MAPA <- c("mapa_cobertura", "mapa_resultado", "areas")

#' Qué cifra ubica un bloque territorial: "cobertura" o "resultado"
#'
#' `mapa_cobertura` y `mapa_resultado` lo dicen por su tipo. `areas` lo dice su
#' consulta: sin preguntas o con la variable territorial es cobertura; con otra
#' pregunta, resultado.
#' @keywords internal
.tablero_geo_forma <- function(bloque, var) {
  if (identical(bloque$tipo, "mapa_cobertura")) return("cobertura")
  if (identical(bloque$tipo, "mapa_resultado")) return("resultado")
  vars <- as.character(unlist(bloque$consulta$variables))
  if (!length(vars) || identical(vars, var)) "cobertura" else "resultado"
}

.TABLERO_GEO_FUENTES <- list(
  departamento = list(archivo = "cartografia/peru_departamentos.geojson",
                      fuente = "Natural Earth, Admin 1, escala 1:10m (v5.1.2)", licencia = "Dominio público"),
  provincia = list(archivo = "cartografia/peru_provincias.geojson",
                   fuente = "Instituto Geográfico Nacional (IGN) vía OCHA ROLAC", licencia = "CC BY 3.0 IGO"),
  distrito = list(archivo = "hojas_ruta/contornos",
                  fuente = "IMP PlanMet 2040 en Lima Metropolitana y el Callao; huella urbana de manzanas INEI 2017 en las demás ciudades",
                  licencia = "Sin licencia anotada")
)

# Margen alrededor de las áreas del estudio y finura de la simplificación (la
# vista dividida en tantas partes): lo mismo que el prototipo aprobado.
.TABLERO_GEO_MARGEN <- 0.22
.TABLERO_GEO_FINURA <- 800

.tablero_geo_cache <- new.env(parent = emptyenv())

.tablero_geo_error <- function(status, mensaje, ...) {
  stop_api(status, "E_TABLERO_TERRITORIO", mensaje, details = list(...))
}

.tablero_geo_inst <- function(...) {
  ruta <- system.file(..., package = "prosecnurapp")
  if (!nzchar(ruta)) stop_internal(sprintf("Falta la cartografía '%s' en el paquete.", file.path(...)))
  ruta
}

# Anillos de una geometría GeoJSON como matrices lon/lat (sin huecos: cada anillo es un polígono).
.tablero_geo_anillos <- function(g) {
  pol <- switch(g$type %||% "", Polygon = list(g$coordinates), MultiPolygon = g$coordinates, list())
  out <- unlist(lapply(pol, function(p) lapply(p, function(r) {
    m <- matrix(as.numeric(unlist(r)), ncol = 2L, byrow = TRUE)
    if (nrow(m) >= 4L) m else NULL
  })), recursive = FALSE)
  Filter(Negate(is.null), out)
}

.tablero_geo_area_anillo <- function(m) abs(sum(m[-nrow(m), 1] * m[-1, 2] - m[-1, 1] * m[-nrow(m), 2])) / 2

# Centroide del anillo de mayor superficie (para la burbuja de un área sin punto de rótulo).
.tablero_geo_centroide <- function(anillos) {
  m <- anillos[[which.max(vapply(anillos, .tablero_geo_area_anillo, numeric(1)))]]
  x <- m[, 1]; y <- m[, 2]; n <- nrow(m)
  cr <- x[-n] * y[-1] - x[-1] * y[-n]
  a <- sum(cr) / 2
  if (abs(a) < 1e-12) return(c(mean(x), mean(y)))
  c(sum((x[-n] + x[-1]) * cr) / (6 * a), sum((y[-n] + y[-1]) * cr) / (6 * a))
}

.tablero_geo_area <- function(ubigeo, nombre, anillos, centro = NULL, contorno = "limite") {
  todos <- do.call(rbind, anillos)
  list(ubigeo = ubigeo, nombre = nombre, anillos = anillos, contorno = contorno,
       centro = if (length(centro) == 2L && all(is.finite(centro))) centro else .tablero_geo_centroide(anillos),
       caja = c(min(todos[, 1]), min(todos[, 2]), max(todos[, 1]), max(todos[, 2])))
}

.tablero_geo_leer_departamentos <- function() {
  g <- jsonlite::fromJSON(.tablero_geo_inst(.TABLERO_GEO_FUENTES$departamento$archivo), simplifyVector = FALSE)
  lapply(g$features, function(f) .tablero_geo_area(f$properties$ubigeo, toupper(f$properties$departamento),
                                                   .tablero_geo_anillos(f$geometry)))
}

.tablero_geo_leer_provincias <- function() {
  g <- jsonlite::fromJSON(.tablero_geo_inst(.TABLERO_GEO_FUENTES$provincia$archivo), simplifyVector = FALSE)
  lapply(g$features, function(f) .tablero_geo_area(f$properties$ubigeo, f$properties$provincia,
                                                   .tablero_geo_anillos(f$geometry)))
}

.tablero_geo_leer_distritos <- function() {
  dir <- .tablero_geo_inst(.TABLERO_GEO_FUENTES$distrito$archivo)
  archivos <- sort(list.files(dir, pattern = "^[0-9]{2}\\.json\\.gz$", full.names = TRUE))
  unlist(lapply(archivos, function(f) {
    con <- gzfile(f, "rt", encoding = "UTF-8")
    on.exit(close(con), add = TRUE)
    g <- jsonlite::fromJSON(paste(readLines(con, warn = FALSE), collapse = "\n"), simplifyVector = FALSE)
    lapply(g$distritos$features %||% list(), function(ft) {
      p <- ft$properties
      .tablero_geo_area(sprintf("%06d", as.integer(p$ubigeo)), p$distrito, .tablero_geo_anillos(ft$geometry),
                        centro = suppressWarnings(as.numeric(c(p$label_lon %||% NA, p$label_lat %||% NA))),
                        contorno = if (grepl("^Huella urbana", p$fuente %||% "")) "huella_urbana" else "limite")
    })
  }), recursive = FALSE)
}

#' Áreas de la cartografía de un nivel, leídas una vez por sesión de R
#' @return Lista con nombres (ubigeo) de áreas `{ubigeo, nombre, anillos, contorno, centro, caja}`.
#' @keywords internal
.tablero_geo_catalogo <- function(nivel) {
  if (!is.null(.tablero_geo_cache[[nivel]])) return(.tablero_geo_cache[[nivel]])
  areas <- switch(nivel, departamento = .tablero_geo_leer_departamentos(), provincia = .tablero_geo_leer_provincias(),
                  distrito = .tablero_geo_leer_distritos())
  areas <- Filter(function(a) length(a$anillos) > 0L, areas)
  out <- stats::setNames(areas, vapply(areas, `[[`, "", "ubigeo"))
  assign(nivel, out, envir = .tablero_geo_cache)
  out
}

# Ubigeos del INEI de un nivel (2, 4 o 6 dígitos).
.tablero_geo_ubigeos_inei <- function(nivel) {
  clave <- paste0("inei_", nivel)
  if (!is.null(.tablero_geo_cache[[clave]])) return(.tablero_geo_cache[[clave]])
  ub <- utils::read.csv(gzfile(.tablero_geo_inst("catalogos", "ubigeo_peru.csv.gz")), colClasses = "character",
                        encoding = "UTF-8")
  out <- unique(substr(ub$ubigeo, 1L, TABLERO_NIVELES_TERRITORIO[[nivel]]))
  assign(clave, out, envir = .tablero_geo_cache)
  out
}

# --- Emparejamiento ------------------------------------------------------------------------

#' Categorías de la variable territorial emparejadas con sus áreas, por código y ubigeo
#'
#' @param fuente Fuente del tablero (base analítica activa).
#' @param territorio `documento$territorio` ya normalizado, o NULL.
#' @param sugerir Con TRUE (`GET /geo`), `sugeridas`: el ubigeo propuesto por nombre para las
#'   opciones sin código (dashboard_tablero_geo_sugerencias.R), también en el detalle del 409.
#' @return `list(variable, nivel, emparejadas = [{codigo, etiqueta, ubigeo}], sin_area =
#'   [{codigo, etiqueta, ubigeo, motivo}], avisos, sugeridas)`.
#' @keywords internal
.tablero_geo_emparejar <- function(fuente, territorio, sugerir = FALSE) {
  if (is.null(territorio)) {
    .tablero_geo_error(409, "El tablero no declara su variable territorial: el mapa necesita la variable, su nivel y el ubigeo de cada categoría (Datos, Territorio).",
                       motivo = "sin_territorio")
  }
  var <- territorio$variable
  nivel <- territorio$nivel
  if (!var %in% names(fuente$data)) {
    .tablero_geo_error(400, sprintf("La variable territorial '%s' no está en la base analítica.", var),
                       motivo = "variable", variable = var, base = fuente$base)
  }
  codigos <- .tablero_ee_categorias(fuente, var)
  entrada <- .freq_orders_entry(fuente$orders_list, var)
  rotulo <- function(cod) {
    if (is.null(entrada)) return(NA_character_)
    i <- match(cod, as.character(entrada$names))
    if (is.na(i)) NA_character_ else as.character(entrada$labels[[i]])
  }
  amb_cod <- vapply(territorio$ambitos, `[[`, "", "codigo")
  amb_ubi <- vapply(territorio$ambitos, `[[`, "", "ubigeo")
  ajenos <- setdiff(amb_cod, codigos)
  if (length(ajenos)) {
    .tablero_geo_error(400, sprintf("El territorio declara %s que '%s' no tiene: %s.",
                                    if (length(ajenos) == 1L) "un código" else "códigos", var, paste(ajenos, collapse = ", ")),
                       motivo = "codigo", variable = var, codigos = as.list(ajenos))
  }
  # En departamento, una opción puede ir a una provincia (dashboard_tablero_geo_recorte.R).
  fuera <- setdiff(amb_ubi, .tablero_geo_ubigeos_admitidos(nivel))
  if (length(fuera)) {
    .tablero_geo_error(400, sprintf("El territorio declara ubigeos que no están en el catálogo del INEI para el nivel %s: %s.",
                                    nivel, paste(fuera, collapse = ", ")),
                       motivo = "ubigeo", nivel = nivel, ubigeos = as.list(fuera))
  }
  catalogo <- .tablero_geo_catalogo_territorio(nivel, amb_ubi)
  sugeridas <- if (sugerir) .tablero_geo_sugeridas(fuente, var, nivel, amb_cod) else list()
  emparejadas <- list(); sin_area <- list()
  for (cod in codigos) {
    j <- match(cod, amb_cod)
    if (is.na(j)) {
      sin_area[[length(sin_area) + 1L]] <- list(codigo = cod, etiqueta = rotulo(cod), ubigeo = NA_character_, motivo = "sin_ubigeo")
    } else if (is.null(catalogo[[amb_ubi[[j]]]])) {
      sin_area[[length(sin_area) + 1L]] <- list(codigo = cod, etiqueta = rotulo(cod), ubigeo = amb_ubi[[j]], motivo = "sin_poligono")
    } else {
      emparejadas[[length(emparejadas) + 1L]] <- list(codigo = cod, etiqueta = rotulo(cod), ubigeo = amb_ubi[[j]])
    }
  }
  if (!length(emparejadas)) {
    .tablero_geo_error(409, sprintf("Ninguna categoría de '%s' tiene un área que dibujar en el nivel %s: la cartografía del repositorio no cubre sus ubigeos.",
                                    var, nivel),
                       motivo = "sin_cartografia", variable = var, nivel = nivel,
                       ubigeos = as.list(unique(amb_ubi)), sugeridas = sugeridas)
  }
  avisos <- list()
  sin_ubigeo <- Filter(function(x) identical(x$motivo, "sin_ubigeo"), sin_area)
  sin_poligono <- Filter(function(x) identical(x$motivo, "sin_poligono"), sin_area)
  if (length(sin_ubigeo)) {
    cods <- vapply(sin_ubigeo, `[[`, "", "codigo")
    avisos[[length(avisos) + 1L]] <- list(codigo = "categorias_sin_area",
      mensaje = sprintf("%s de '%s' sin ubigeo declarado no %s en el mapa; sus casos siguen en la base: %s.",
                        if (length(cods) == 1L) "1 categoría" else sprintf("%d categorías", length(cods)), var,
                        if (length(cods) == 1L) "aparece" else "aparecen", paste(cods, collapse = ", ")),
      codigos = as.list(cods))
  }
  if (length(sin_poligono)) {
    ubis <- vapply(sin_poligono, `[[`, "", "ubigeo")
    avisos[[length(avisos) + 1L]] <- list(codigo = "areas_sin_poligono",
      mensaje = sprintf("La cartografía del repositorio no tiene el contorno de %s del nivel %s: %s.",
                        if (length(ubis) == 1L) "1 área" else sprintf("%d áreas", length(ubis)), nivel, paste(ubis, collapse = ", ")),
      ubigeos = as.list(ubis), codigos = as.list(vapply(sin_poligono, `[[`, "", "codigo")))
  }
  list(variable = var, nivel = nivel, emparejadas = emparejadas, sin_area = sin_area, avisos = avisos, sugeridas = sugeridas)
}

# --- Geometría para dibujar ------------------------------------------------------------------

# Douglas-Peucker sobre un anillo lon/lat.
.tablero_geo_dp <- function(m, tol) {
  n <- nrow(m); if (n <= 4L) return(m)
  keep <- rep(FALSE, n); keep[c(1L, n)] <- TRUE; pila <- list(c(1L, n))
  while (length(pila)) {
    s <- pila[[length(pila)]]; pila[[length(pila)]] <- NULL; i <- s[1]; j <- s[2]
    if (j <= i + 1L) next
    a <- m[i, ]; b <- m[j, ]; ix <- (i + 1L):(j - 1L); dx <- b[1] - a[1]; dy <- b[2] - a[2]; L <- sqrt(dx^2 + dy^2)
    d <- if (L == 0) sqrt((m[ix, 1] - a[1])^2 + (m[ix, 2] - a[2])^2) else abs(dy * m[ix, 1] - dx * m[ix, 2] + b[1] * a[2] - b[2] * a[1]) / L
    k <- which.max(d)
    if (d[k] > tol) { keep[ix[k]] <- TRUE; pila <- c(pila, list(c(i, ix[k]), c(ix[k], j))) }
  }
  m[keep, , drop = FALSE]
}

# Anillos simplificados a la escala de la vista, como arreglos planos [lon, lat, lon, lat, ...].
.tablero_geo_simplificar <- function(anillos, tol, decimales) {
  rs <- lapply(anillos, function(m) .tablero_geo_dp(m, tol))
  rs <- Filter(function(m) nrow(m) >= 4L && .tablero_geo_area_anillo(m) > (tol * 3)^2, rs)
  if (!length(rs)) rs <- list(anillos[[which.max(vapply(anillos, .tablero_geo_area_anillo, numeric(1)))]])
  lapply(rs, function(m) round(as.vector(t(m)), decimales))
}

#' Geometría del mapa del estudio: áreas del nivel pedido con su procedencia
#'
#' Las áreas son las del estudio y, como contexto, las del mismo nivel que
#' tocan la vista (la caja de las áreas del estudio con un margen). En un nivel
#' más grueso que el declarado, un área es del estudio si contiene alguna.
#' @param nivel NULL (el declarado) o uno de `names(TABLERO_NIVELES_TERRITORIO)`.
#' @param sugerir Con TRUE (`GET /geo`) el territorio trae `sugeridas`; el paquete no las lleva.
#' @return `list(nivel, procedencia, vista, areas, territorio, avisos)` (forma de la sección 12 del contrato).
#' @keywords internal
.tablero_geo_mapa <- function(fuente, territorio, nivel = NULL, sugerir = TRUE) {
  emp <- .tablero_geo_emparejar(fuente, territorio, sugerir = sugerir)
  nivel <- nivel %||% emp$nivel
  if (!(is.character(nivel) && length(nivel) == 1L && nivel %in% names(TABLERO_NIVELES_TERRITORIO))) {
    .tablero_geo_error(400, "El nivel del mapa debe ser departamento, provincia o distrito.", motivo = "nivel",
                       admitidos = as.list(names(TABLERO_NIVELES_TERRITORIO)))
  }
  dig <- TABLERO_NIVELES_TERRITORIO[[nivel]]
  if (dig > TABLERO_NIVELES_TERRITORIO[[emp$nivel]]) {
    .tablero_geo_error(400, sprintf("El territorio está declarado por %s: el mapa no se puede dibujar por %s.", emp$nivel, nivel),
                       motivo = "nivel", nivel = nivel, declarado = emp$nivel)
  }
  ubi_est <- vapply(emp$emparejadas, `[[`, "", "ubigeo")
  propio <- emp$nivel == nivel
  catalogo <- .tablero_geo_catalogo_territorio(nivel, if (propio) ubi_est else character())
  # Varias opciones pueden ir a la misma área (dashboard_tablero_geo_areas.R): el área lleva
  # el código de la primera y, en `codigos`, el de todas.
  cod_est <- vapply(emp$emparejadas, `[[`, "", "codigo")
  codigo_de <- stats::setNames(cod_est, ubi_est)
  # Una provincia declarada en un mapa por departamento es un área propia: no se corta a 2 dígitos.
  del_estudio <- unique(if (propio) ubi_est else substr(ubi_est, 1L, dig))
  faltan <- setdiff(del_estudio, names(catalogo))
  cajas <- do.call(rbind, lapply(catalogo[intersect(del_estudio, names(catalogo))], `[[`, "caja"))
  if (is.null(cajas)) {
    .tablero_geo_error(409, sprintf("La cartografía del repositorio no tiene las áreas del estudio en el nivel %s.", nivel),
                       motivo = "sin_cartografia", nivel = nivel, ubigeos = as.list(del_estudio))
  }
  x0 <- min(cajas[, 1]); y0 <- min(cajas[, 2]); x1 <- max(cajas[, 3]); y1 <- max(cajas[, 4])
  px <- max((x1 - x0) * .TABLERO_GEO_MARGEN, 0.02); py <- max((y1 - y0) * .TABLERO_GEO_MARGEN, 0.02)
  vista <- c(x0 - px, y0 - py, x1 + px, y1 + py)
  tol <- max(vista[3] - vista[1], vista[4] - vista[2]) / .TABLERO_GEO_FINURA
  decimales <- if (identical(nivel, "distrito")) 5L else 4L
  toca <- function(a) !(a$caja[3] < vista[1] || a$caja[1] > vista[3] || a$caja[4] < vista[2] || a$caja[2] > vista[4])
  areas <- lapply(Filter(toca, unname(catalogo)), function(a) {
    list(ubigeo = a$ubigeo, nombre = a$nombre, estudio = a$ubigeo %in% del_estudio,
         codigo = if (propio && a$ubigeo %in% ubi_est) unname(codigo_de[[a$ubigeo]]) else NA_character_,
         codigos = if (propio && a$ubigeo %in% ubi_est) as.list(unname(cod_est[ubi_est == a$ubigeo])) else list(),
         contorno = a$contorno, centro = round(a$centro, decimales),
         # Provincia recortada de su departamento: el departamento al que pertenece (el recuadro las amplía juntas).
         parte_de = a$parte_de %||% (if (isTRUE(a$partido)) a$ubigeo else NA_character_),
         anillos = .tablero_geo_simplificar(a$anillos, tol, decimales))
  })
  # Las del estudio primero, en el orden de las categorías; después el contexto, por ubigeo.
  orden <- order(!vapply(areas, `[[`, logical(1), "estudio"), vapply(areas, `[[`, "", "ubigeo"))
  areas <- areas[orden]
  fuente_geo <- .TABLERO_GEO_FUENTES[[nivel]]
  list(nivel = nivel,
       procedencia = list(fuente = fuente_geo$fuente, licencia = fuente_geo$licencia, archivo = fuente_geo$archivo),
       vista = round(vista, decimales),
       areas = areas,
       territorio = c(list(variable = emp$variable, nivel = emp$nivel, emparejadas = emp$emparejadas, sin_area = emp$sin_area),
                      # Lo que el editor propone por nombre; el paquete no lo lleva.
                      if (sugerir) list(sugeridas = emp$sugeridas)),
       avisos = emp$avisos) -> out
  # Contornos de las zonas declaradas, con la zona de cada área (dashboard_tablero_zonas.R).
  zonas <- .tablero_zonas_geo(territorio$zonas)
  if (!is.null(zonas)) out$zonas <- zonas
  # Códigos de área que el editor propone por nombre para las preguntas de las zonas; el paquete no los lleva.
  if (sugerir && length(territorio$zonas$preguntas)) out$zonas_sugeridas <- .tablero_zonas_sugeridas(fuente, territorio$zonas)
  out
}

# --- Bloques de mapa ---------------------------------------------------------------------------

.tablero_geo_es_mapa <- function(bloque) isTRUE(bloque$tipo %in% TABLERO_TIPOS_MAPA)

# Corte que responde un mapa: sin la variable territorial (se marca) y con un solo filtro.
.tablero_geo_corte <- function(corte, var) {
  avisos <- list()
  propio <- Filter(function(p) identical(p$variable, var), corte %||% list())
  resto <- Filter(function(p) !identical(p$variable, var), corte %||% list())
  if (length(propio)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "filtro_territorial_marcado",
      mensaje = sprintf("El mapa muestra todas las áreas de '%s' y marca la del filtro.", var),
      variables = list(var), codigos = lapply(propio, `[[`, "codigo"))
  }
  if (length(resto) > 1L) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "mapa_un_filtro",
      mensaje = sprintf("El mapa responde a un filtro a la vez: se aplica '%s' y no '%s'.", resto[[1]]$variable,
                        paste(vapply(resto[-1], `[[`, "", "variable"), collapse = "', '")),
      variables = lapply(resto[-1], `[[`, "variable"))
    resto <- resto[1]
  }
  list(corte = resto, avisos = avisos)
}

# Consulta que calcula el mapa: la frecuencia de la variable territorial (cobertura)
# o la pregunta del bloque partida por ella (resultado).
.tablero_geo_consulta <- function(bloque, var) {
  q <- .tablero_norm_consulta(bloque$consulta %||% list(medida = "frecuencia", variables = list(var)))
  vars <- unlist(q$variables)
  if (identical(.tablero_geo_forma(bloque, var), "cobertura")) {
    if (length(vars) && !identical(vars, var)) {
      .tablero_consulta_error(sprintf("El mapa de cobertura cuenta los casos de la variable territorial '%s', no de otra pregunta.", var),
                              bloque = bloque$id, variable = var, variables = as.list(vars))
    }
    # Un segmento que el mapa de cobertura no usa falla; no se descarta callado (S6 de la segunda prueba).
    if (!is.null(q$cruce) && !identical(q$cruce, var)) {
      .tablero_consulta_error("El mapa de cobertura cuenta los casos por área y no se parte por otra pregunta.",
                              bloque = bloque$id, variable = var, cruce = q$cruce, motivo = "medida_sin_segmento")
    }
    return(.tablero_norm_consulta(Filter(Negate(is.null), list(medida = "frecuencia", variables = list(var), comparar_total = isTRUE(q$comparar_total), filtro = q$filtro))))
  }
  if (length(vars) != 1L || !q$medida %in% c("frecuencia", "promedio", "cruce")) {
    .tablero_consulta_error("El mapa de resultado muestra una pregunta de una opción (frecuencia o promedio) partida por la variable territorial.",
                            bloque = bloque$id, medida = q$medida, variables = as.list(vars))
  }
  if (!is.null(q$cruce) && !identical(q$cruce, var)) {
    .tablero_consulta_error(sprintf("El mapa de resultado se parte por la variable territorial '%s', no por '%s'.", var, q$cruce),
                            bloque = bloque$id, variable = var, cruce = q$cruce)
  }
  # El filtro fijo del bloque viaja: sin él, dos mapas filtrados (madre y padre) salían iguales.
  .tablero_norm_consulta(Filter(Negate(is.null), list(medida = if (identical(q$medida, "promedio")) "promedio" else "cruce",
                              variables = list(vars), cruce = var, comparar_total = isTRUE(q$comparar_total), filtro = q$filtro)))
}

# Qué cifra ubica el mapa en cada área.
.tablero_geo_cifra <- function(bloque, consulta, res) {
  if (identical(.tablero_geo_forma(bloque, unlist(consulta$cruce %||% consulta$variables)), "cobertura")) return(list(tipo = "cobertura", codigo = NA_character_))
  if (identical(consulta$medida, "promedio")) return(list(tipo = "promedio", codigo = "promedio"))
  cod <- bloque$aspecto$codigo
  if (is.null(cod) || (is.character(cod) && !nzchar(trimws(cod)))) return(NULL)
  cod <- trimws(as.character(cod)[1])
  conocidos <- unique(c(vapply(res$celdas, function(c) as.character(c$codigo %||% NA), ""),
                        vapply(res$grupos %||% list(), `[[`, "", "codigo")))
  if (length(res$celdas) && !cod %in% conocidos) {
    .tablero_consulta_error(sprintf("El mapa elige la opción '%s', que '%s' no tiene ni es una de sus agrupaciones.",
                                    cod, unlist(consulta$variables)),
                            bloque = bloque$id, codigo = cod, variable = unlist(consulta$variables))
  }
  list(tipo = "codigo", codigo = cod)
}

#' Resultado de un bloque de mapa con la forma común de un resultado más `territorio`
#'
#' Las áreas, su orden y las cuentas del territorio salen de dashboard_tablero_geo_areas.R;
#' varias opciones con el mismo ubigeo se calculan juntas en su área.
#' @param documento Documento normalizado (da `territorio` y el modo de las cifras).
#' @param corte Corte del lector ya declarado.
#' @keywords internal
.tablero_geo_resolver_bloque <- function(fuente, bloque, corte, minimo, documento, filtro_pagina = NULL) {
  territorio <- documento$territorio
  emp <- .tablero_geo_emparejar(fuente, territorio)
  var <- emp$variable
  consulta <- .tablero_geo_consulta(bloque, var)
  gc <- .tablero_geo_corte(if (isFALSE(bloque$consulta$cortes)) NULL else corte, var)
  grupos <- .tablero_geo_grupos(emp)
  fus <- .tablero_geo_fuente_fusionada(fuente, var, grupos, con_cruces = !is.null(consulta$cruce))
  # La base de cada área es la de su columna: se lee con los casos y se quitan al final
  # si el documento no los muestra (dashboard_tablero_modo.R).
  modo <- .tablero_modo(fuente, .tablero_minimo_normalizar(minimo))
  con_casos <- fus$fuente; con_casos$mostrar_casos <- TRUE
  res <- .tablero_resolver_consulta(con_casos, consulta, gc$corte, minimo, filtros = documento$cortes,
                                    agrupaciones = documento$agrupaciones,
                                    filtro_pagina = .tablero_geo_filtro_fusionado(filtro_pagina, var, fus$mapa),
                                    bloque = bloque$id)
  cifra <- .tablero_geo_cifra(bloque, consulta, res)
  excl <- .tablero_geo_excluidas(con_casos, consulta, var, gc$corte, minimo, documento,
                                 .tablero_geo_filtro_fusionado(filtro_pagina, var, fus$mapa))   # dashboard_tablero_geo_areas.R
  ag <- .tablero_geo_areas_de_grupos(res, grupos, emp, cifra, modo,
                                    .tablero_geo_catalogo_territorio(emp$nivel, vapply(emp$emparejadas, `[[`, "", "ubigeo")), excl)
  areas <- ag$areas
  if (!modo$mostrar_casos) {
    res$celdas <- .tablero_modo_sin_casos(res$celdas)
    if (!is.null(res$grupos)) res$grupos <- .tablero_modo_sin_casos(res$grupos)
    if (!is.null(res$total)) {
      res$total$celdas <- .tablero_modo_sin_casos(res$total$celdas)
      if (!is.null(res$total$grupos)) res$total$grupos <- .tablero_modo_sin_casos(res$total$grupos)
    }
  }
  avisos <- c(res$avisos, gc$avisos, emp$avisos)
  if (is.null(cifra)) {
    avisos[[length(avisos) + 1L]] <- list(codigo = "mapa_sin_cifra",
      mensaje = "El mapa de resultado no tiene elegida la opción, la agrupación o el promedio que muestra en cada área.")
  }
  res$avisos <- avisos
  res$territorio <- list(variable = var, nivel = emp$nivel, cifra = cifra, areas = areas, sin_area = emp$sin_area,
                         umbral = if (modo$estricta) NA_integer_ else as.integer(modo$umbral),
                         # Las cuentas de áreas y opciones, y los casos del territorio (dashboard_tablero_geo_casos.R).
                         cuentas = c(.tablero_geo_cuentas(fuente, territorio, emp, areas, ag$con_casos, modo),
                                     .tablero_geo_casos(con_casos, var, res$corte, grupos, emp, modo)))
  # Zonas declaradas: sus cifras van con el mapa de cobertura, que las pinta si su forma es "zonas"
  # (dashboard_tablero_zonas.R). No dependen del aspecto del bloque: la clave de caché no cambia.
  if (identical(bloque$tipo, "mapa_cobertura")) {
    con_casos_z <- fuente; con_casos_z$mostrar_casos <- TRUE
    zonas <- .tablero_zonas_resultado(con_casos_z, territorio$zonas, if (isFALSE(bloque$consulta$cortes)) NULL else corte,
                                      minimo, documento, filtro_pagina, modo, bloque$id)
    if (!is.null(zonas)) res$territorio$zonas <- zonas
  }
  res
}

#' Lo que el paquete necesita para dibujar los mapas: `recursos/geo.json`
#'
#' La geometría del nivel declarado (forma de `/geo`), o NULL si el documento no
#' declara territorio o ningún bloque es un mapa.
#' @keywords internal
.tablero_geo_recurso <- function(fuente, documento) {
  if (is.null(documento$territorio)) return(NULL)
  hay_mapa <- any(vapply(unlist(lapply(documento$paginas, `[[`, "bloques"), recursive = FALSE), .tablero_geo_es_mapa, logical(1)))
  if (!hay_mapa) return(NULL)
  .tablero_geo_mapa(fuente, documento$territorio, sugerir = FALSE)
}

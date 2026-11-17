#!/usr/bin/env Rscript
# =============================================================================
# Proyectos de demostración: territorial probabilístico con campo en curso
# (checklist `docs/qa/checklist-proyectos-demo-campo-2026-11-16.md`, ítems 1 a 3)
# =============================================================================
#
# Arma dos proyectos sintéticos con los servicios de la app, en el mismo orden en que los recorre el equipo:
#
#   Ficha del estudio (perfil territorial con selección aleatoria de UMP, etapa de campo)
#   -> Cálculo de muestra (estudio territorial, modo territorial-handoff)
#   -> Hojas de ruta, fase de campo: territorio, población, tamaño y reparto, cuotas sexo x edad, selección PPS de
#      manzanas titulares con un reemplazo pareado por titular, marco elegible y decisión de cobertura
#   -> envío a Material de campo, campaña territorial y asignación UMP -> encuestador (con el Estado que declara campo)
#   -> Monitoreo territorial: padrón, fuente de respuestas simulada, fuente de ocurrencias de visita y manzana en uso.
#
#   demo_lima      Encuesta de opinión pública, Lima Metropolitana 2026. Ocho distritos, 800 entrevistas en rutas de 8,
#                  reparto proporcional a la población adulta urbana 2025 con el distrito como estrato y PPS dentro del
#                  distrito. Campo en la jornada 8 de 12.
#   demo_nacional  Encuesta nacional urbana 2026. Las 27 provincias del registro con la provincia como estrato y Lima en
#                  cinco áreas, base de reparto 2025, 1.800 entrevistas, mínimo de 6 rutas por ciudad visitada, ciudades
#                  de inclusión forzosa y ciudades sorteadas por macrorregión. Campo en la jornada 5 de 14.
#
# El campo simulado tiene desvíos a propósito para que el control tenga qué mostrar: avance desigual por distrito o
# ciudad, UMP completas, en curso y sin iniciar, titulares sustituidas por su reemplazo (declaradas en Monitoreo,
# inferidas y una con casos en la titular y en el reemplazo, ADR 0149), GPS fuera de su manzana concentrado en dos
# encuestadores, un encuestador con entrevistas cortas, casos con una UMP que no está en la muestra, envíos
# duplicados por `_uuid`, casos sin consentimiento, menores de 18 años y una cuota sexo x edad con hombres jóvenes por
# debajo de la meta.
#
# El oráculo (`reference-project.json`, `oraculo`) se cuenta aquí sobre la tabla de casos, sin llamar al motor:
# `test-reference-project-demo-territorial.R` compara contra él lo que guarda el proyecto.
#
# Personas: nombres ficticios del catálogo de seudónimos del anonimizador (`.PULSO_PII_NOMBRES` y
# `.PULSO_PII_APELLIDOS`, sin tildes), sin DNI ni teléfono; el gate de PII sólo acepta nombres de ese catálogo.
#
#   Rscript api/scripts/demo_campo_territorial.R [--solo lima|nacional] [--out-root <dir>]
#
# Los datos y el oráculo son deterministas (semilla fija). El .pulso no es idéntico byte a byte entre corridas porque
# guarda la fecha del envío y del guardado; por eso su sha256 vive en el manifiesto y se regenera con él.

script_path <- local({
  a <- commandArgs(trailingOnly = FALSE)
  hit <- a[startsWith(a, "--file=")]
  if (length(hit)) sub("--file=", "", hit[[1]]) else "api/scripts/demo_campo_territorial.R"
})
repo_root <- normalizePath(file.path(dirname(script_path), "..", ".."), mustWork = FALSE)
api_dir <- file.path(repo_root, "api")
Sys.setenv(PULSO_REPO_ROOT = repo_root, PULSO_API_DIR = api_dir)
suppressMessages(pkgload::load_all(api_dir, quiet = TRUE))

args <- commandArgs(trailingOnly = TRUE)
arg_valor <- function(nombre, default = NULL) {
  eq <- paste0("--", nombre, "=")
  hit <- args[startsWith(args, eq)]
  if (length(hit)) return(sub(eq, "", hit[[1]], fixed = TRUE))
  idx <- match(paste0("--", nombre), args)
  if (!is.na(idx) && idx < length(args)) return(args[[idx + 1L]])
  default
}

DCT_FUENTE <- "demo_kobo_hogares"
DCT_FUENTE_OCURRENCIAS <- "demo_kobo_ocurrencias"
DCT_GENERADOR <- "api/scripts/demo_campo_territorial.R"

# -----------------------------------------------------------------------------------------------------------
# Diseño de cada demo
# -----------------------------------------------------------------------------------------------------------

DCT_LIMA_DISTRITOS <- c(`150110` = "Comas", `150135` = "San Martín de Porres", `150132` = "San Juan de Lurigancho",
                        `150103` = "Ate", `150140` = "Santiago de Surco", `150142` = "Villa El Salvador",
                        `150122` = "Miraflores", `150101` = "Cercado de Lima")

# Equipo de Lima: 14 encuestadores, cada uno con sus distritos (orden de las UMP dentro del distrito).
DCT_LIMA_EQUIPO <- data.frame(
  codigo = sprintf("P%03d", 101:114),
  nombre = c("Ana Ramirez", "Javier Huaman", "Milagros Paredes", "Ricardo Salazar", "Patricia Flores", "Luis Mendoza",
             "Gabriela Navarro", "Manuel Caceres", "Rosa Valdivia", "Eduardo Quispe", "Fiorella Guzman", "Andres Ochoa",
             "Norma Espinoza", "Felipe Tapia"),
  unidad = c("150132", "150132", "150132", "150135", "150135", "150135", "150103", "150103", "150110", "150110",
             "150140", "150122", "150142", "150101"),
  stringsAsFactors = FALSE
)

DCT_NACIONAL_NOMBRES <- c(
  "Ana Ramirez", "Javier Huaman", "Milagros Paredes", "Ricardo Salazar", "Patricia Flores", "Luis Mendoza",
  "Gabriela Navarro", "Manuel Caceres", "Rosa Valdivia", "Eduardo Quispe", "Fiorella Guzman", "Andres Ochoa",
  "Norma Espinoza", "Felipe Tapia", "Beatriz Alvarado", "Carlos Bustamante", "Diana Delgado", "Diego Ibarra",
  "Elena Jimenez", "Hugo Palacios", "Ines Urbina", "Ivan Zambrano", "Julia Cardenas", "Karina Rojas",
  "Nestor Vargas", "Lucia Espinoza", "Oscar Quispe", "Olga Mendoza", "Pablo Flores", "Carla Salazar"
)

dct_demos <- function() {
  list(
    lima = list(
      slug = "demo_lima", semilla = 20261116L,
      nombre = "Encuesta de opinión pública, Lima Metropolitana 2026", codigo = "DEMO-LIMA",
      cliente = "Cliente de demostración",
      objetivo = "Opinión pública de la población de 18 años a más que vive en hogares de ocho distritos de Lima Metropolitana",
      poblacion = "Personas de 18 años a más en hogares",
      territorios = names(DCT_LIMA_DISTRITOS), n = 800L, estrato = "distrito", minimo_viviendas = 16L,
      inicio = "2026-11-09", dias = 12L, jornada = 8L,
      campana = "Campo Lima Metropolitana",
      # Fracción de la meta levantada por distrito al corte (Comas y SJL adelantados, Miraflores y Surco atrasados).
      avance = c(`150110` = 0.86, `150132` = 0.80, `150135` = 0.66, `150103` = 0.60, `150142` = 0.58,
                 `150101` = 0.50, `150140` = 0.30, `150122` = 0.30),
      # No respuesta de hogar (visitas sin entrevista por cada entrevista lograda), por distrito.
      no_respuesta = c(`150122` = 2.6, `150140` = 2.1),
      no_respuesta_base = 0.7
    ),
    nacional = list(
      slug = "demo_nacional", semilla = 20261117L,
      nombre = "Encuesta nacional urbana 2026", codigo = "DEMO-NAC",
      cliente = "Cliente de demostración",
      objetivo = "Opinión pública de la población urbana de 18 años a más en las principales ciudades del país",
      poblacion = "Personas de 18 años a más en hogares urbanos",
      territorios = NULL, n = 1800L, estrato = "provincia_lima_areas", minimo_viviendas = 10L,
      inicio = "2026-11-12", dias = 14L, jornada = 5L,
      campana = "Campo nacional urbano",
      avance = NULL, no_respuesta = c(`1501` = 1.2), no_respuesta_base = 0.6
    )
  )
}

dct_registro_ubigeos <- function() {
  reg <- jsonlite::fromJSON(.hojas_ruta_inst_path("hojas_ruta", "territorios.json"), simplifyVector = FALSE)
  unname(unlist(lapply(reg$provincias, function(p) unlist(p$distritos))))
}

dct_config <- function(demo) {
  list(
    territorios = as.list(demo$territorios),
    sampling_method = "pps", measure_var = "viviendas", subquota_var = "sexo",
    sample_size_mode = "external_total", n_objetivo = demo$n,
    entrevistas_por_manzana = 8L, max_per_manzana = 8L, seed = demo$semilla,
    replacement_policy = "paired_by_titular_zone", replacements_per_titular = 1L,
    age_range_mode = "manual", age_ranges = .hojas_ruta_age_defs_default(),
    marco_elegible = list(declarado = TRUE, minimo_viviendas = demo$minimo_viviendas, areas_excluidas = list()),
    sample_size = list(design_effect = 1.5, confidence_level = 0.95, expected_proportion = 0.5, response_rate = 0.9,
                       base_reparto = "cpv2025_adultos_urbanos", estrato = demo$estrato, rutas_minimas_ciudad = 6L)
  )
}

# -----------------------------------------------------------------------------------------------------------
# Ficha del estudio y Cálculo de muestra
# -----------------------------------------------------------------------------------------------------------

dct_declarar_estudio <- function(sid, demo) {
  fin <- format(as.Date(demo$inicio) + demo$dias - 1L, "%Y-%m-%d")
  pasos <- list(
    estudio = list(nombre = demo$nombre, codigo = demo$codigo, cliente = demo$cliente, objetivo = demo$objetivo),
    perfiles = list(list(tipo = "territorial", seleccion = "ump_aleatoria", canales = list("presencial"),
                         poblaciones = list(list(id = "principal", etiqueta = demo$poblacion)))),
    etapa = "campo",
    ventana = list(inicio = demo$inicio, fin = fin)
  )
  for (k in names(pasos)) {
    rev <- .planner_leer(session_get(sid))$revision
    .planner_declarar(sid, k, pasos[[k]], rev)
  }
}

# Lo mismo que POST /api/calc-muestra/iniciar-estudio (router_calc_muestra.R): el tipo lo fija el perfil del Planner.
dct_calc_muestra <- function(sid) {
  tipo <- .cm_familia_del_planner(session_get(sid))
  iniciado <- calc_muestra_iniciar_estudio(tipo, "vacio")
  s <- session_get(sid)
  estudio <- s$calc_muestra_estudio %||% calc_muestra_normalize_estudio(list())
  estudio$macro_familia <- iniciado$macro_familia
  estudio$componentes <- iniciado$componentes
  estudio$workspace <- .cm_workspace_para_familia(iniciado$macro_familia)
  session_set(sid, "calc_muestra_estudio", estudio)
  session_set(sid, "calc_muestra_reporte", calc_muestra_reporte_meta_marcar_stale(s$calc_muestra_reporte))
  estado <- .cm_iniciar_aulas_estado(NULL)
  for (clave in names(estado)) session_set(sid, clave, estado[[clave]])
  invisible(estudio)
}

# -----------------------------------------------------------------------------------------------------------
# Hojas de ruta: los pasos del router en su orden (router_hojas_ruta.R), cada salida guardada como si el
# usuario hubiera pulsado el botón.
# -----------------------------------------------------------------------------------------------------------

dct_hojas_ruta <- function(sid, demo) {
  .hojas_ruta_ensure_runs(sid)
  cfg <- hojas_ruta_integrada_normalize_config(dct_config(demo))
  .hojas_ruta_save_run(sid, "field", config = cfg)

  pob <- hojas_ruta_population_preview_integrado(cfg)
  .hojas_ruta_bitacora_intentar(sid, "poblacion_calculada", sprintf("Población objetivo: %s personas en %d rango(s) de edad.",
    format(round(as.numeric(pob$total_poblacion %||% 0)), big.mark = ","), length(cfg$age_ranges %||% list())))
  .hojas_ruta_workspace_outputs_update(sid, patch = list(population = pob), clear = c("sample_size_preview", "quota", "sample"))

  cfg$sample_size <- hojas_ruta_icc_reconciliar(cfg$sample_size, .hojas_ruta_route_size(cfg))
  .hojas_ruta_save_run(sid, "field", config = cfg)
  tam <- hojas_ruta_tamano_extras_completar(hojas_ruta_sample_size_preview(cfg), cfg)
  .hojas_ruta_bitacora_intentar(sid, "tamano_calculado", sprintf("Tamaño: N = %d, margen total %s, DEFF %s (%s).",
    as.integer(tam$n_used %||% 0L), .hojas_ruta_bitacora_margen(tam$margin_total_estimated),
    format(cfg$sample_size$design_effect %||% 1), as.character(cfg$sample_size$design_effect_fuente %||% "legado")))
  .hojas_ruta_workspace_outputs_update(sid, patch = list(sample_size_preview = tam), clear = c("quota", "sample"))

  cfg <- hojas_ruta_n_calculado(hojas_ruta_integrada_normalize_config(cfg), declarado = TRUE)
  .hojas_ruta_save_run(sid, "field", config = cfg)
  cuota <- hojas_ruta_quota_preview_integrado(cfg)
  .hojas_ruta_workspace_outputs_update(sid, patch = list(quota = cuota), clear = "sample")

  muestra <- dct_sortear(sid, cfg, marco_anterior = NULL)
  # Decisión de cobertura del marco elegible (ADR 0115 §4): los distritos que pierden el 10 % o más de su población
  # con el mínimo de viviendas. Se registra como en la interfaz y se vuelve a seleccionar con la misma semilla.
  est <- .hojas_ruta_decision_cobertura_sesion(sid)
  if (length(est$exigida)) {
    nombres <- vapply(est$exigida, function(d) dct_titulo(d$distrito), "")
    resumen <- sprintf("Se acepta la pérdida de cobertura en %s: las manzanas con menos de %d viviendas no alcanzan para una ruta de 8 entrevistas con salto sistemático.",
                       if (length(nombres) <= 3L) paste(nombres, collapse = ", ") else sprintf("%d distritos", length(nombres)),
                       as.integer(cfg$marco_elegible$minimo_viviendas))
    hojas_ruta_bitacora_registrar(sid, "decision_cobertura", resumen, list(
      decision = "aceptar",
      distritos = lapply(est$exigida, function(d) list(ubigeo = d$ubigeo, cobertura_poblacion = round(1 - d$excluida, 4))),
      marco_elegible = list(minimo_viviendas = as.integer(cfg$marco_elegible$minimo_viviendas), areas_excluidas = 0L),
      marco_hash = est$huella,
      ubigeos = as.list(vapply(est$exigida, `[[`, "", "ubigeo"))
    ))
    muestra <- dct_sortear(sid, cfg, marco_anterior = cfg$marco_elegible)
  }
  envio <- hojas_ruta_enviar(sid, "field")
  if (isTRUE(envio$envio_meta$desactualizado)) stop("El envío recién hecho sale desactualizado.", call. = FALSE)
  list(config = cfg, population = pob, tamano = tam, cuota = cuota, muestra = muestra, envio = envio,
       decision = length(est$exigida))
}

dct_sortear <- function(sid, cfg, marco_anterior) {
  .hojas_ruta_save_run(sid, "field", config = cfg)
  efectiva <- .hojas_ruta_effective_config_for_phase(sid, cfg, "field")
  r <- hojas_ruta_sample_preview_integrado(efectiva)
  avisos <- c(attr(hojas_ruta_marco_elegible_normalizar(cfg$marco_elegible), "alertas"),
              hojas_ruta_marco_elegible_aviso_adopcion(marco_anterior, cfg$marco_elegible))
  r <- hojas_ruta_marco_elegible_completar(r, efectiva, avisos = avisos)
  r <- hojas_ruta_tamano_extras_salto_muestra(r, efectiva)
  r <- hojas_ruta_decision_cobertura_en_muestra(r, efectiva$marco_elegible, session_get(sid)$hojas_ruta_bitacora)
  if (any(vapply(avisos, function(a) identical(a$code, "W_FRAME_CHANGED_BY_ELIGIBILITY"), logical(1)))) {
    .hojas_ruta_bitacora_intentar(sid, "marco_elegible_adoptado", "Se adopta el marco elegible.", hojas_ruta_bitacora_detalle_marco(cfg$marco_elegible))
  }
  .hojas_ruta_bitacora_intentar(sid, "sorteo", hojas_ruta_bitacora_resumen_sorteo(r, efectiva), list(seed = r$seed, n_blocks = r$n_blocks))
  r$sample_fingerprint <- .hojas_ruta_sample_fingerprint(r)
  .hojas_ruta_workspace_outputs_update(sid, patch = list(sample = r))
  r
}

# -----------------------------------------------------------------------------------------------------------
# Plan del campo: equipo, UMP por encuestador y casos por UMP al corte
# -----------------------------------------------------------------------------------------------------------

dct_titulo <- function(x) {
  x <- tolower(as.character(x))
  out <- tools::toTitleCase(x)
  out <- gsub("\\bDe\\b", "de", out); out <- gsub("\\bDel\\b", "del", out); out <- gsub("\\bLa\\b", "la", out)
  paste0(toupper(substr(out, 1L, 1L)), substring(out, 2L))
}

# Unidad de avance: el distrito en Lima, la ciudad (provincia, 4 dígitos) en el nacional.
dct_unidad <- function(demo, ubigeo) if (identical(demo$slug, "demo_lima")) as.character(ubigeo) else substr(as.character(ubigeo), 1L, 4L)

# Equipo nacional: 30 encuestadores repartidos por ciudad en proporción a sus rutas, al menos uno por ciudad.
dct_equipo_nacional <- function(rutas_por_ciudad) {
  ciudades <- names(rutas_por_ciudad)
  n_eq <- length(DCT_NACIONAL_NOMBRES)
  base <- rep(1L, length(ciudades))
  resto <- n_eq - sum(base)
  extra <- floor(resto * rutas_por_ciudad / sum(rutas_por_ciudad))
  faltan <- resto - sum(extra)
  orden <- order(-(resto * rutas_por_ciudad / sum(rutas_por_ciudad) - extra))
  extra[orden[seq_len(faltan)]] <- extra[orden[seq_len(faltan)]] + 1L
  por <- base + extra
  data.frame(codigo = sprintf("P%03d", 200L + seq_len(n_eq)), nombre = DCT_NACIONAL_NOMBRES,
             unidad = rep(ciudades, times = por), stringsAsFactors = FALSE)
}

# Avance nacional por ciudad: Lima y Callao en marcha, unas ciudades avanzadas y otras sin iniciar.
dct_avance_nacional <- function(ciudades, semilla) {
  set.seed(semilla + 7L)
  otras <- setdiff(ciudades, c("1501", "0701"))
  niveles <- c(0, 0, 0.12, 0.25, 0.40, 0.55)
  av <- stats::setNames(sample(niveles, length(otras), replace = TRUE), otras)
  if (length(otras) >= 2L) av[otras[1:2]] <- c(0.55, 0)  # al menos una ciudad avanzada y una sin iniciar
  c(`1501` = 0.40, `0701` = 0.45, av)
}

# UMP de la muestra con su encuestador (por posición dentro de su unidad) y su meta.
dct_plan_ump <- function(demo, muestra, equipo) {
  b <- .hojas_ruta_rows_df(muestra$blocks)
  b <- b[order(as.integer(b$hoja_num)), , drop = FALSE]
  b$unidad <- dct_unidad(demo, b$ubigeo)
  b$codigo <- NA_character_
  for (u in unique(b$unidad)) {
    idx <- which(b$unidad == u)
    enc <- equipo$codigo[equipo$unidad == u]
    if (!length(enc)) next
    # Bloques contiguos por encuestador: la UMP j de la unidad va al encuestador ceiling(j * k / n).
    b$codigo[idx] <- enc[pmin(length(enc), ceiling(seq_along(idx) * length(enc) / length(idx)))]
  }
  b
}

# Casos por UMP al corte: la fracción de avance de su unidad, repartida en UMP completas, una o dos en curso y el
# resto sin iniciar. Las UMP de cada encuestador avanzan en su orden.
dct_casos_por_ump <- function(plan, avance, semilla) {
  set.seed(semilla + 11L)
  plan$casos <- 0L
  for (u in unique(plan$unidad)) {
    idx <- which(plan$unidad == u & !is.na(plan$codigo))
    if (!length(idx)) next
    meta <- 8L * length(idx)
    a <- unname(avance[u])
    total <- round(meta * if (length(a) && !is.na(a)) a else 0)
    for (enc in unique(plan$codigo[idx])) {
      mios <- idx[plan$codigo[idx] == enc]
      cuota_enc <- round(total * length(mios) / length(idx))
      for (i in mios) {
        if (cuota_enc <= 0L) break
        n <- if (cuota_enc >= 8L) 8L else cuota_enc
        if (n == 8L && stats::runif(1) < 0.18) n <- sample(5:7, 1L)  # UMP en curso entre completas
        plan$casos[[i]] <- as.integer(n)
        cuota_enc <- cuota_enc - n
      }
    }
  }
  plan
}

# -----------------------------------------------------------------------------------------------------------
# Puntos GPS: dentro del polígono INEI de la manzana en uso
# -----------------------------------------------------------------------------------------------------------

dct_poligonos <- function(manzanas) {
  out <- list()
  for (ub in unique(as.character(manzanas$ubigeo))) {
    sf_obj <- .monitoreo_territorial_read_block_sf(ub)
    if (is.null(sf_obj) || !nrow(sf_obj)) next
    local <- manzanas[as.character(manzanas$ubigeo) == ub, c("id_manzana", "ubigeo", "zona", "manzana"), drop = FALSE]
    res <- .monitoreo_territorial_resolve_blocks(local, sf::st_drop_geometry(sf_obj))
    ok <- !res$geometry_unresolved & nzchar(res$resolved_id_manzana)
    idx <- match(res$resolved_id_manzana[ok], sf_obj$.__id_manzana)
    for (k in seq_along(idx)) {
      if (is.na(idx[[k]])) next
      out[[as.character(res$id_manzana[ok][[k]])]] <- sf::st_geometry(sf_obj[idx[[k]], ])
    }
  }
  out
}

# n puntos dentro del polígono (muestreo por rechazo en su caja); si no hay polígono, NA.
dct_puntos_en <- function(poly, n) {
  if (is.null(poly) || !n) return(matrix(NA_real_, nrow = n, ncol = 2))
  bb <- sf::st_bbox(poly)
  puntos <- matrix(numeric(0), ncol = 2)
  for (intento in 1:12) {
    cand <- cbind(stats::runif(60, bb[["xmin"]], bb[["xmax"]]), stats::runif(60, bb[["ymin"]], bb[["ymax"]]))
    pts <- sf::st_sfc(lapply(seq_len(nrow(cand)), function(i) sf::st_point(cand[i, ])), crs = sf::st_crs(poly))
    dentro <- lengths(sf::st_within(pts, poly)) > 0
    puntos <- rbind(puntos, cand[dentro, , drop = FALSE])
    if (nrow(puntos) >= n) break
  }
  if (nrow(puntos) < n) {
    c0 <- sf::st_coordinates(sf::st_point_on_surface(poly))[1, 1:2]
    puntos <- rbind(puntos, matrix(rep(c0, n - nrow(puntos)), ncol = 2, byrow = TRUE))
  }
  puntos[seq_len(n), , drop = FALSE]  # columnas lon, lat
}

# Desplaza un punto `metros` en un rumbo al azar.
dct_desplazar <- function(lon, lat, metros) {
  ang <- stats::runif(length(lon), 0, 2 * pi)
  dlat <- metros * cos(ang) / 111320
  dlon <- metros * sin(ang) / (111320 * cos(lat * pi / 180))
  cbind(lon + dlon, lat + dlat)
}

# -----------------------------------------------------------------------------------------------------------
# Casos simulados
# -----------------------------------------------------------------------------------------------------------

# Identificador con la forma de la plataforma (8-4-4-4-12 en hexadecimal) sin ocho cifras seguidas, que el gate de
# PII leería como un DNI.
dct_uuid <- function(pref, i) {
  for (sal in 0:50) {
    h <- digest::digest(paste(pref, i, sal), algo = "md5", serialize = FALSE)
    u <- paste(substr(h, 1, 8), substr(h, 9, 12), substr(h, 13, 16), substr(h, 17, 20), substr(h, 21, 32), sep = "-")
    if (!grepl("[0-9]{8}", u)) return(u)
  }
  stop("No se pudo generar un identificador sin ocho cifras seguidas.", call. = FALSE)
}

DCT_EDADES <- list(`18_24` = 18:24, `25_34` = 25:34, `35_44` = 35:44, `45_54` = 45:54, `55_64` = 55:64, `65_plus` = 65:84)

# Meta de sexo y de grupo de edad de cada manzana enviada (titulares y reemplazos), de la misma función con que
# Monitoreo arma las metas por manzana (`.monitoreo_territorial_route_quota_marginals_payload` llama a
# `.hojas_ruta_reference_quota_marginals` con la fila del bloque y la config del envío). Por id de manzana.
dct_metas_manzana <- function(muestra, cfg) {
  filas <- c(.hojas_ruta_envio_rows(muestra$blocks), .hojas_ruta_envio_rows(muestra$replacement_blocks))
  out <- list()
  for (f in filas) {
    m <- .hojas_ruta_reference_quota_marginals(f, cfg)
    ids <- vapply(m$defs, function(d) as.character(d$id), "")
    if (!identical(ids, names(DCT_EDADES))) stop("Los grupos de edad de la cuota no son los del demo.", call. = FALSE)
    out[[as.character(f$id_manzana)]] <- list(sexo = c(`1` = m$hombre_total, `2` = m$mujer_total),
                                              edad = stats::setNames(as.integer(m$age_totals), ids))
  }
  out
}

# Los lugares de la cuota de una manzana como pares sexo y grupo de edad: los dos marginales exactos.
dct_lugares_cuota <- function(meta) {
  sexo <- rep(names(meta$sexo), as.integer(meta$sexo))
  edad <- rep(names(meta$edad), as.integer(meta$edad))
  n <- min(length(sexo), length(edad))
  data.frame(sexo = sample(sexo)[seq_len(n)], grupo = sample(edad)[seq_len(n)], stringsAsFactors = FALSE)
}

# Sexo y edad de los k casos levantados en una manzana, como lo hace el encuestador que llena su cuota: con la
# manzana completa, todos sus lugares; en curso, los que logró, y le faltan sobre todo hombres jóvenes.
dct_demografia_manzana <- function(meta, k) {
  lugares <- dct_lugares_cuota(meta)
  if (k >= nrow(lugares)) {
    elegidos <- c(seq_len(nrow(lugares)), sample.int(nrow(lugares), k - nrow(lugares), replace = TRUE))
  } else {
    peso <- ifelse(lugares$sexo == "1" & lugares$grupo == "18_24", 0.08, ifelse(lugares$sexo == "1" & lugares$grupo == "25_34", 0.45, 1))
    elegidos <- sample.int(nrow(lugares), k, prob = peso)
  }
  x <- lugares[elegidos, , drop = FALSE]
  x$edad <- vapply(x$grupo, function(g) { v <- DCT_EDADES[[g]]; v[sample.int(length(v), 1L)] }, 0L)
  x[sample.int(nrow(x)), c("sexo", "edad"), drop = FALSE]
}

# Reemplazos al corte, por UMP titular: "declarada" (coordinación lo declaró en Monitoreo y hay casos sólo en el
# reemplazo), "inferida" (casos sólo en el reemplazo, sin declaración) y "ambas" (casos en la titular y en el
# reemplazo, declarada: ADR 0149 la deja como consulta).
dct_elegir_reemplazos <- function(plan, demo) {
  iniciadas <- plan[plan$casos > 0L, , drop = FALSE]
  if (identical(demo$slug, "demo_lima")) {
    pedido <- list(c("150122", "declarada"), c("150140", "declarada"), c("150140", "inferida"), c("150132", "ambas"),
                   c("150103", "declarada"), c("150101", "inferida"))
  } else {
    pedido <- list(c("1501", "declarada"), c("1501", "ambas"), c("0701", "inferida"), c("0401", "declarada"))
  }
  out <- list()
  usados <- character(0)
  for (p in pedido) {
    cand <- iniciadas$id_manzana[iniciadas$unidad == p[[1]] & !iniciadas$id_manzana %in% usados]
    if (!length(cand)) next
    id <- cand[[length(cand)]]
    usados <- c(usados, id)
    out[[id]] <- p[[2]]
  }
  out
}

dct_casos <- function(demo, plan, reemplazos, rem_df, equipo, poligonos, metas) {
  set.seed(demo$semilla + 23L)
  inicio <- as.Date(demo$inicio)
  filas <- list()
  agregar <- function(ump, distrito, manzana_id, codigo, n, motivo, dias) {
    if (n <= 0L) return(invisible())
    filas[[length(filas) + 1L]] <<- data.frame(ump = ump, distrito = distrito, manzana_id = manzana_id, codigo_pulso = codigo,
                                              motivo = motivo, dia = dias, stringsAsFactors = FALSE)
  }
  # Días de trabajo de cada encuestador: sus casos en orden, repartidos en las jornadas hasta el corte.
  for (enc in unique(stats::na.omit(plan$codigo))) {
    mios <- which(plan$codigo == enc & plan$casos > 0L)
    total <- sum(plan$casos[mios])
    if (!total) next
    pos <- 0L
    for (i in mios) {
      b <- plan[i, ]
      n <- b$casos
      dias <- 1L + floor((pos + seq_len(n) - 1L) * demo$jornada / max(total, demo$jornada))
      pos <- pos + n
      tipo <- reemplazos[[b$id_manzana]] %||% ""
      rem <- rem_df[rem_df$titular_id_manzana == b$id_manzana, , drop = FALSE]
      ump_rem <- paste0("R ", b$hoja_num)
      if (tipo %in% c("declarada", "inferida") && nrow(rem)) {
        agregar(ump_rem, b$ubigeo, rem$id_manzana[[1]], enc, n, paste0("reemplazo_", tipo), dias)
      } else if (identical(tipo, "ambas") && nrow(rem)) {
        k <- 3L
        agregar(as.character(b$hoja_num), b$ubigeo, b$id_manzana, enc, k, "titular_y_reemplazo", dias[seq_len(k)])
        agregar(ump_rem, b$ubigeo, rem$id_manzana[[1]], enc, n - k, "titular_y_reemplazo", dias[-seq_len(k)])
      } else {
        agregar(as.character(b$hoja_num), b$ubigeo, b$id_manzana, enc, n, "regular", dias)
      }
    }
  }
  casos <- do.call(rbind, filas)
  n <- nrow(casos)
  casos$sexo <- NA_character_
  casos$edad <- NA_integer_
  for (id in unique(casos$manzana_id)) {
    idx <- which(casos$manzana_id == id)
    meta <- metas[[id]]
    if (is.null(meta)) stop(sprintf("La manzana %s no tiene meta de sexo y edad en el envío.", id), call. = FALSE)
    x <- dct_demografia_manzana(meta, length(idx))
    casos$sexo[idx] <- x$sexo
    casos$edad[idx] <- x$edad
  }
  casos$consent <- "1"

  # Desvíos a propósito sobre casos regulares de UMP en curso (las completas quedan completas).
  por_manzana <- table(casos$manzana_id)
  regulares <- which(casos$motivo == "regular" & as.integer(por_manzana[casos$manzana_id]) < 8L)
  pick <- function(k, pool = regulares) { s <- if (length(pool) > k) sample(pool, k) else pool; regulares <<- setdiff(regulares, s); s }
  # Menores de 18 años (fuera de la población objetivo).
  menores <- pick(2L); casos$edad[menores] <- c(16L, 17L); casos$motivo[menores] <- "menor_de_edad"
  # UMP que no está en la muestra: dos casos en un número de hoja que no existe.
  fuera <- pick(2L)
  casos$ump[fuera] <- as.character(max(as.integer(plan$hoja_num)) + 37L)
  casos$manzana_id[fuera] <- ""
  casos$motivo[fuera] <- "ump_fuera_de_muestra"

  # Sin consentimiento: formularios abiertos que se cierran al no aceptar (sin sexo ni edad).
  sin <- casos[sample(which(casos$motivo == "regular"), if (identical(demo$slug, "demo_lima")) 9L else 12L), , drop = FALSE]
  sin$consent <- "0"; sin$sexo <- NA_character_; sin$edad <- NA_integer_; sin$motivo <- "sin_consentimiento"
  casos <- rbind(casos, sin)
  n <- nrow(casos)

  # Tiempos: entrevistas de 14 a 35 minutos; un encuestador con entrevistas de 2.5 a 4.8 minutos.
  corto <- if (identical(demo$slug, "demo_lima")) "P108" else equipo$codigo[equipo$unidad == "1501"][[3]]
  hora <- as.POSIXct(paste(format(inicio + casos$dia - 1L), "08:30:00"), tz = "America/Lima") + sample(0:28800, n, replace = TRUE)
  dur <- sample(840:2100, n, replace = TRUE)
  es_corto <- casos$codigo_pulso == corto & casos$consent == "1"
  dur[es_corto] <- sample(150:290, sum(es_corto), replace = TRUE)
  dur[casos$consent == "0"] <- sample(60:150, sum(casos$consent == "0"), replace = TRUE)
  casos$motivo[es_corto & casos$motivo == "regular"] <- "duracion_corta"

  # GPS: dentro de la manzana en uso; dos encuestadores con un 4 % del total fuera (más de 300 m).
  gps <- matrix(NA_real_, nrow = n, ncol = 2)
  for (id in unique(casos$manzana_id[nzchar(casos$manzana_id)])) {
    idx <- which(casos$manzana_id == id)
    gps[idx, ] <- dct_puntos_en(poligonos[[id]], length(idx))
  }
  # Los casos con una UMP que no está en la muestra se levantaron en la manzana de su encuestador: el número de
  # UMP se digitó mal, el GPS está bien.
  for (i in which(!nzchar(casos$manzana_id))) {
    ref <- which(casos$codigo_pulso == casos$codigo_pulso[[i]] & nzchar(casos$manzana_id))[[1]]
    gps[i, ] <- gps[ref, ]
  }
  gps_lejos <- if (identical(demo$slug, "demo_lima")) c("P105", "P112") else equipo$codigo[equipo$unidad == "1501"][c(1, 5)]
  cand <- which(casos$codigo_pulso %in% gps_lejos & nzchar(casos$manzana_id) & casos$consent == "1" & casos$motivo != "titular_y_reemplazo")
  k_lejos <- round(0.04 * n)
  lejos <- if (length(cand) > k_lejos) sample(cand, k_lejos) else cand
  gps[lejos, ] <- dct_desplazar(gps[lejos, 1], gps[lejos, 2], stats::runif(length(lejos), 420, 1300))
  casos$motivo[lejos] <- ifelse(casos$motivo[lejos] == "regular", "gps_fuera", paste0(casos$motivo[lejos], "+gps_fuera"))

  # Orden de llegada e identificadores de la plataforma.
  ord <- order(casos$dia, hora)
  casos <- casos[ord, , drop = FALSE]; hora <- hora[ord]; dur <- dur[ord]; gps <- gps[ord, , drop = FALSE]
  rownames(casos) <- NULL
  n <- nrow(casos)
  pref <- if (identical(demo$slug, "demo_lima")) "lim" else "nac"
  uuid <- vapply(seq_len(n), function(i) dct_uuid(pref, i), "")
  fin <- hora + dur
  usuario <- tolower(gsub("P", "campo_", casos$codigo_pulso))
  datos <- data.frame(
    `_id` = (if (identical(demo$slug, "demo_lima")) 410000L else 520000L) + seq_len(n),
    `_uuid` = uuid,
    start = format(hora, "%Y-%m-%dT%H:%M:%S-05:00"),
    end = format(fin, "%Y-%m-%dT%H:%M:%S-05:00"),
    `_submission_time` = format(fin + sample(120:5400, n, replace = TRUE), "%Y-%m-%dT%H:%M:%S", tz = "UTC"),
    `_status` = "submitted_via_web",
    `_submitted_by` = usuario,
    codigo_pulso = casos$codigo_pulso,
    distrito = casos$distrito,
    ump = casos$ump,
    consent = casos$consent,
    sexo = casos$sexo,
    edad = casos$edad,
    tamano_hogar = ifelse(casos$consent == "1", sample(1:8, n, replace = TRUE, prob = c(8, 16, 20, 22, 15, 10, 6, 3)), NA_integer_),
    p01_situacion_economica = ifelse(casos$consent == "1", sample(c(1:5, 98), n, replace = TRUE, prob = c(6, 18, 44, 22, 8, 2)), NA_integer_),
    p02_aprobacion_gestion = ifelse(casos$consent == "1", sample(c(1:4, 98, 99), n, replace = TRUE, prob = c(5, 21, 38, 26, 7, 3)), NA_integer_),
    p03_problema_principal = ifelse(casos$consent == "1", sample(1:8, n, replace = TRUE, prob = c(34, 22, 12, 9, 8, 6, 5, 4)), NA_integer_),
    `_geolocation` = ifelse(is.na(gps[, 1]), "", sprintf("%.6f %.6f", gps[, 2], gps[, 1])),
    .source_id = DCT_FUENTE,
    .source_role = "respuestas",
    .source_label = "Encuesta de hogares (simulada)",
    .motivo_simulado = casos$motivo,
    .manzana_simulada = casos$manzana_id,
    check.names = FALSE, stringsAsFactors = FALSE
  )
  # Envíos duplicados: tres formularios que la plataforma recibió dos veces (mismo `_uuid`, otro `_id`).
  en_curso <- as.integer(table(datos$.manzana_simulada)[datos$.manzana_simulada]) < 8L
  dup <- datos[sample(which(datos$.motivo_simulado == "regular" & en_curso), 3L), , drop = FALSE]
  dup$`_id` <- max(datos$`_id`) + seq_len(nrow(dup))
  dup$`_submission_time` <- format(as.POSIXct(dup$`_submission_time`, tz = "UTC", format = "%Y-%m-%dT%H:%M:%S") + 3600, "%Y-%m-%dT%H:%M:%S", tz = "UTC")
  dup$.motivo_simulado <- "duplicado"
  datos <- rbind(datos, dup)
  datos[order(datos$`_submission_time`), , drop = FALSE] -> datos
  rownames(datos) <- NULL
  datos
}

# -----------------------------------------------------------------------------------------------------------
# Ocurrencias de visita: un reporte por UMP y jornada con las visitas sin entrevista
# -----------------------------------------------------------------------------------------------------------

dct_ocurrencias <- function(demo, datos, plan) {
  set.seed(demo$semilla + 31L)
  ok <- datos$consent == "1" & nzchar(datos$.manzana_simulada) & datos$.motivo_simulado != "duplicado"
  dia <- as.Date(substr(datos$start, 1L, 10L))
  # La UMP del reporte es el número de la titular (en ocurrencias el reemplazo se reporta con el número titular).
  ump_num <- sub("^R ", "", datos$ump)
  clave <- paste(ump_num, datos$codigo_pulso, dia, sep = "|")
  grupos <- split(which(ok), clave[ok])
  filas <- list()
  k <- 0L
  for (g in names(grupos)) {
    idx <- grupos[[g]]
    partes <- strsplit(g, "|", fixed = TRUE)[[1]]
    # Uno de cada diez reportes no llega (UMP iniciada sin reporte).
    if (stats::runif(1) < 0.1) next
    ub <- datos$distrito[idx[[1]]]
    tasa <- unname(demo$no_respuesta[dct_unidad(demo, ub)]) %||% NA_real_
    if (is.na(tasa)) tasa <- demo$no_respuesta_base
    no_ef <- stats::rpois(1, tasa * length(idx))
    reparto <- if (no_ef) as.integer(table(factor(sample(1:5, no_ef, replace = TRUE, prob = c(45, 30, 12, 8, 5)), levels = 1:5))) else rep(0L, 5)
    k <- k + 1L
    h0 <- min(datos$start[idx]); h1 <- max(datos$end[idx])
    filas[[k]] <- data.frame(
      `_id` = 900000L + k, `_uuid` = sprintf("occ-%s-%05d", demo$codigo, k),
      fecha = partes[[3]], codigo_pulso = partes[[2]], ump = partes[[1]],
      hora_inicio = substr(h0, 12L, 16L), hora_final = substr(h1, 12L, 16L),
      hogar_ausente = reparto[[1]], no_queria_participar = reparto[[2]], vivienda_abandonada_inaccesible = reparto[[3]],
      no_cumple_criterios = reparto[[4]], encuesta_inconclusa = reparto[[5]], hogar_migrante_refugiado = 0L, fuera_cuota = 0L,
      total_no_efectivas = as.integer(no_ef), encuestas_efectivas = length(idx), total_intentos = as.integer(no_ef + length(idx)),
      observaciones = "",
      .source_id = DCT_FUENTE_OCURRENCIAS, .source_role = "ocurrencias_campo", .source_label = "Ocurrencias de visita (simuladas)",
      check.names = FALSE, stringsAsFactors = FALSE
    )
  }
  do.call(rbind, filas)
}

# -----------------------------------------------------------------------------------------------------------
# Monitoreo, Material y manzana en uso
# -----------------------------------------------------------------------------------------------------------

dct_crosswalk <- function(blocks, territorios) {
  frame <- hojas_ruta_inei_frame("current")
  nom <- frame$distrito[match(territorios, as.character(frame$ubigeo))]
  lapply(seq_along(territorios), function(i) {
    etiqueta <- unname(DCT_LIMA_DISTRITOS[territorios[[i]]])
    if (is.na(etiqueta)) etiqueta <- dct_titulo(nom[[i]])
    list(kobo_code = territorios[[i]], kobo_label = etiqueta, ubigeo = territorios[[i]],
         distrito = toupper(iconv(as.character(nom[[i]]), to = "ASCII//TRANSLIT")))
  })
}

dct_monitoreo <- function(sid, demo, datos, equipo, territorios, synced_at) {
  limpio <- datos
  limpio$.motivo_simulado <- NULL
  limpio$.manzana_simulada <- NULL
  cfg <- monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial", status = "active")), limpio)
  cfg$project_name <- demo$nombre
  cfg$monitoreo_profile$status <- "active"
  cfg$monitoreo_profile$route_selected <- TRUE
  t <- cfg$territorial
  t$district_var <- "distrito"; t$ump_var <- "ump"; t$sex_var <- "sexo"; t$age_var <- "edad"
  t$consent_var <- "consent"; t$pulso_code_var <- "codigo_pulso"; t$gps_var <- "_geolocation"
  t$id_var <- "_uuid"; t$submitted_by_var <- "_submitted_by"; t$submission_time_var <- "_submission_time"
  t$start_var <- "start"; t$end_var <- "end"
  t$platform_effective_var <- "consent"
  t$platform_effective_values <- as.list("1")
  t$variable_refs$valid_filter_question <- list(name = "consent", label = "Consentimiento informado")
  t$district_crosswalk <- dct_crosswalk(NULL, territorios)
  t$enumerator_roster <- list(code_format = "PXXX", file_name = "padron_encuestadores.xlsx", uploaded_at = synced_at,
                              assignments = lapply(seq_len(nrow(equipo)), function(i) list(codigo_pulso = equipo$codigo[[i]], nombre = equipo$nombre[[i]])))
  t$active_route_phase <- "field"
  t$phase_windows$field$start_at <- paste0(demo$inicio, "T00:00:00-05:00")
  t$phase_sources$field$source_id <- DCT_FUENTE
  t$phase_sources$field$kobo_asset_name <- "Encuesta de hogares (simulada)"
  t$phase_sources$field$inspected_at <- synced_at
  t$field_occurrences$enabled <- TRUE
  t$field_occurrences$source_id <- DCT_FUENTE_OCURRENCIAS
  t$field_occurrences$asset_name <- "Ocurrencias de visita (simuladas)"
  t$field_occurrences$route_phase <- "field"
  t$field_occurrences$status <- "synced"
  t$field_occurrences$last_sync_at <- synced_at
  cfg$territorial <- t
  cfg <- monitoreo_normalize_config(cfg, limpio)
  session_set(sid, "monitoreo_config", cfg)
  session_set(sid, "monitoreo_sources", list(
    list(id = DCT_FUENTE, kind = "kobo", role = "respuestas", label = "Encuesta de hogares (simulada)", enabled = TRUE, updated_at = synced_at),
    list(id = DCT_FUENTE_OCURRENCIAS, kind = "kobo", role = "ocurrencias_campo", label = "Ocurrencias de visita (simuladas)", enabled = TRUE, updated_at = synced_at)
  ))
  session_set(sid, "monitoreo_snapshot", list(
    synced_at = synced_at, data = limpio, config = cfg, dashboard = NULL,
    variables = monitoreo_variables(limpio), errors = list()
  ))
  invisible(cfg)
}

dct_material <- function(sid, demo, plan, rem_df, reemplazos, datos) {
  camp <- collection_campaign_create(sid, "territorial", demo$campana, fase = "field")
  campaign_id <- camp$id %||% camp$campaign$id %||% camp$entry$id
  asignadas <- plan[!is.na(plan$codigo), , drop = FALSE]
  asignacion <- lapply(seq_len(nrow(asignadas)), function(i) list(id_manzana = asignadas$id_manzana[[i]], codigo = asignadas$codigo[[i]]))
  # Estado que declara campo en el Excel de asignación (C7): Finalizada, En campo, Reemplazada o Pendiente, con
  # la fecha de salida. Una UMP declarada "Finalizada" con menos de 8 casos en la plataforma queda a la vista.
  ok <- datos$consent == "1" & nzchar(datos$.manzana_simulada) & datos$.motivo_simulado != "duplicado"
  primer_dia <- tapply(substr(datos$start[ok], 1L, 10L), datos$.manzana_simulada[ok], min)
  estados <- list()
  for (i in seq_len(nrow(asignadas))) {
    b <- asignadas[i, ]
    if (b$casos <= 0L) next
    tipo <- reemplazos[[b$id_manzana]] %||% ""
    rem_id <- rem_df$id_manzana[rem_df$titular_id_manzana == b$id_manzana]
    salida <- unname(primer_dia[b$id_manzana]) %||% NA_character_
    if (is.na(salida) && length(rem_id)) salida <- unname(primer_dia[rem_id[[1]]]) %||% NA_character_
    if (tipo %in% c("declarada", "ambas")) {
      estados[[length(estados) + 1L]] <- list(id_manzana = b$id_manzana, estado_declarado = "Reemplazada",
                                              fecha_salida = salida %||% "", se_reemplaza = "Sí")
      next
    }
    est <- if (b$casos >= 8L) "Finalizada" else "En campo"
    estados[[length(estados) + 1L]] <- list(id_manzana = b$id_manzana, estado_declarado = est, fecha_salida = salida %||% "")
  }
  # Una UMP en curso que campo ya declaró finalizada.
  en_curso <- which(vapply(estados, function(e) identical(e$estado_declarado, "En campo") && !e$id_manzana %in% names(reemplazos), TRUE))
  if (length(en_curso)) estados[[en_curso[[1]]]]$estado_declarado <- "Finalizada"
  collection_territorial_asignacion_put(sid, campaign_id = campaign_id, asignacion = asignacion, estados = estados)
  list(campaign_id = campaign_id, asignadas = nrow(asignadas), sin_encuestador = sum(is.na(plan$codigo)),
       estados = length(estados),
       finalizada_en_curso = if (length(en_curso)) estados[[en_curso[[1]]]]$id_manzana else NA_character_)
}

# Lo que hace POST /api/monitoreo/territorial/manzana-en-uso con accion = "declarar", una vez por UMP: la validación
# de `monitoreo_territorial_manzana_uso_aplicar` contra las titulares de la fase, que se leen una sola vez (cada
# lectura arma el contexto territorial entero).
dct_manzana_uso <- function(sid, reemplazos) {
  motivos <- c("Rechazo de la junta vecinal al ingreso del equipo.", "Manzana con acceso restringido por vigilancia privada.",
               "Viviendas desocupadas en la mayor parte de la manzana.", "Manzana convertida en uso comercial.")
  umps <- .mtmu_umps_de_la_fase(sid, "field")
  todo <- monitoreo_territorial_manzana_uso_normalizar(session_get(sid)$monitoreo_territorial_manzana_uso)
  k <- 0L
  for (id in names(reemplazos)) {
    if (!reemplazos[[id]] %in% c("declarada", "ambas")) next
    k <- k + 1L
    todo$field <- monitoreo_territorial_manzana_uso_aplicar(todo$field, list(
      accion = "declarar", ump_id = id, sustituir = TRUE, motivo = motivos[[(k - 1L) %% length(motivos) + 1L]]), umps)
  }
  session_set(sid, "monitoreo_territorial_manzana_uso", todo)
  .monitoreo_invalidate_dashboard_caches(sid)
  invisible(k)
}

# -----------------------------------------------------------------------------------------------------------
# Oráculo: conteo directo sobre la tabla de casos
# -----------------------------------------------------------------------------------------------------------

dct_oraculo <- function(demo, datos, plan, rem_df, reemplazos, ocurrencias, poligonos, material, metas) {
  hojas <- as.character(plan$hoja_num)
  ump_num <- sub("^R ", "", datos$ump)
  en_muestra <- ump_num %in% hojas
  # Un `_uuid` repetido deja fuera a todas sus copias hasta que se revise cuál vale (la regla del motor).
  dup <- duplicated(datos$`_uuid`) | duplicated(datos$`_uuid`, fromLast = TRUE)
  edad <- suppressWarnings(as.integer(datos$edad))
  valida <- datos$consent == "1" & !dup & en_muestra & !is.na(edad) & edad >= 18L
  unidad <- dct_unidad(demo, datos$distrito)
  meta_u <- tapply(rep(8L, nrow(plan)), plan$unidad, sum)
  por_unidad <- lapply(names(meta_u), function(u) {
    v <- sum(valida & unidad == u)
    list(id = u, meta = as.integer(meta_u[[u]]), validas = as.integer(v), avance_pct = round(100 * v / meta_u[[u]], 1),
         ump = as.integer(sum(plan$unidad == u)))
  })
  # Estado por UMP con la regla del motor (`quota_status`, monitoreo_engine.R): la UMP se lee en su manzana en uso
  # (el reemplazo si se sustituyó, declarado o inferido; ADR 0149) y está completa si esa manzana tiene sus 8 casos
  # válidos y no le falta ninguna celda de sexo ni de grupo de edad. En curso = con formularios y sin completar.
  # "Con su meta de casos" cuenta aparte las UMP con 8 válidos entre titular y reemplazo, sin mirar las celdas.
  valida_ump <- tapply(valida, factor(ump_num, levels = hojas), sum)
  valida_ump[is.na(valida_ump)] <- 0L
  sexo_v <- datos$sexo; grupo_v <- vapply(edad, function(e) {
    if (is.na(e)) return(NA_character_)
    hit <- names(DCT_EDADES)[vapply(DCT_EDADES, function(r) e %in% r, TRUE)]
    if (length(hit)) hit[[1]] else NA_character_
  }, "")
  falta_sexo <- 0L; falta_edad <- 0L
  estado <- vapply(seq_len(nrow(plan)), function(i) {
    tit <- plan$id_manzana[[i]]
    rem <- rem_df$id_manzana[rem_df$titular_id_manzana == tit]
    en_uso <- if (nzchar(reemplazos[[tit]] %||% "") && length(rem)) rem[[1]] else tit
    meta <- metas[[en_uso]]
    v <- valida & datos$.manzana_simulada == en_uso
    fs <- sum(pmax(0L, meta$sexo - vapply(names(meta$sexo), function(k) sum(sexo_v[v] == k, na.rm = TRUE), 0L)))
    fe <- sum(pmax(0L, meta$edad - vapply(names(meta$edad), function(k) sum(grupo_v[v] == k, na.rm = TRUE), 0L)))
    falta_sexo <<- falta_sexo + fs; falta_edad <<- falta_edad + fe
    if (sum(v) >= sum(meta$sexo) && fs == 0L && fe == 0L) return("completa")
    if (any(datos$.manzana_simulada == en_uso)) "en_curso" else "sin_iniciar"
  }, "")
  # GPS fuera: distancia al polígono de la manzana en uso mayor a 300 m.
  dist <- rep(NA_real_, nrow(datos))
  con_gps <- nzchar(datos$`_geolocation`) & nzchar(datos$.manzana_simulada)
  if (any(con_gps)) {
    ll <- do.call(rbind, strsplit(datos$`_geolocation`[con_gps], " ", fixed = TRUE))
    pts <- sf::st_transform(sf::st_sfc(lapply(seq_len(nrow(ll)), function(i) sf::st_point(as.numeric(ll[i, 2:1]))), crs = 4326), 3857)
    ids <- datos$.manzana_simulada[con_gps]
    d <- vapply(seq_along(ids), function(i) {
      p <- poligonos[[ids[[i]]]]
      if (is.null(p)) return(NA_real_)
      as.numeric(sf::st_distance(pts[i], sf::st_transform(p, 3857)))
    }, 0)
    dist[con_gps] <- d
  }
  fuera <- is.finite(dist) & dist > 300
  segundos <- as.numeric(difftime(as.POSIXct(datos$end, format = "%Y-%m-%dT%H:%M:%S"), as.POSIXct(datos$start, format = "%Y-%m-%dT%H:%M:%S"), units = "secs"))
  corta <- is.finite(segundos) & segundos < 300
  tipo_rem <- unlist(reemplazos)
  list(
    grano = "formulario recibido; válido = con consentimiento, _uuid sin repetir, UMP de la muestra y 18 años a más",
    corte = list(jornada = demo$jornada, de = demo$dias, inicio = demo$inicio),
    formularios = nrow(datos),
    por_motivo = as.list(table(datos$.motivo_simulado)),
    validas = as.integer(sum(valida)),
    meta = as.integer(8L * nrow(plan)),
    avance_pct = round(100 * sum(valida) / (8L * nrow(plan)), 1),
    titulares = nrow(plan), reemplazos = nrow(rem_df),
    ump = list(completas = as.integer(sum(estado == "completa")), en_curso = as.integer(sum(estado == "en_curso")),
               sin_iniciar = as.integer(sum(estado == "sin_iniciar")),
               con_meta_de_casos = as.integer(sum(valida_ump >= 8L)),
               faltan_por_sexo = as.integer(falta_sexo), faltan_por_edad = as.integer(falta_edad),
               completas_por_unidad = as.list(table(factor(plan$unidad[estado == "completa"], levels = sort(unique(plan$unidad)))))),
    por_unidad = por_unidad,
    reemplazos_en_uso = list(
      declarados = as.integer(sum(tipo_rem %in% c("declarada", "ambas"))),
      inferidos = as.integer(sum(tipo_rem == "inferida")),
      con_casos_en_titular_y_reemplazo = as.integer(sum(tipo_rem == "ambas")),
      ump = lapply(names(reemplazos), function(id) list(titular = id, hoja = as.character(plan$hoja_num[plan$id_manzana == id]), tipo = reemplazos[[id]]))
    ),
    gps_fuera_300m = list(n = as.integer(sum(fuera)), por_encuestador = as.list(table(datos$codigo_pulso[fuera]))),
    duplicados_uuid = list(uuid = as.integer(sum(duplicated(datos$`_uuid`))), formularios = as.integer(sum(dup))),
    sin_consentimiento = as.integer(sum(datos$consent == "0")),
    menores_de_18 = as.integer(sum(!is.na(edad) & edad < 18L)),
    ump_fuera_de_muestra = list(n = as.integer(sum(!en_muestra)), ump = as.list(unique(datos$ump[!en_muestra]))),
    # Duración de fin menos inicio en todos los formularios (también los que se cierran sin consentimiento): menos
    # de 5 minutos es "corta" en el motor y de 2 minutos, "muy corta".
    duracion_menor_5_min = list(n = as.integer(sum(corta)), por_encuestador = as.list(table(datos$codigo_pulso[corta]))),
    ocurrencias = list(reportes = nrow(ocurrencias), visitas_sin_entrevista = as.integer(sum(ocurrencias$total_no_efectivas)),
                       por_motivo = list(hogar_ausente = sum(ocurrencias$hogar_ausente), rechazo = sum(ocurrencias$no_queria_participar),
                                         vivienda_desocupada_o_inaccesible = sum(ocurrencias$vivienda_abandonada_inaccesible),
                                         no_cumple_criterios = sum(ocurrencias$no_cumple_criterios),
                                         encuesta_inconclusa = sum(ocurrencias$encuesta_inconclusa))),
    material = material
  )
}

# -----------------------------------------------------------------------------------------------------------
# Construcción
# -----------------------------------------------------------------------------------------------------------

# Direcciones canónicas para recorrer el demo (catálogos de `frontend/src/lib/modules.ts`,
# `frontend/src/lib/navegacion/catalogos/monitoreo.ts` y `direccionTerritorial.ts`). `foco` en Selección y en la ficha de
# Material es el id de la manzana titular; en el panel UMP de Monitoreo, su número de hoja.
dct_direcciones <- function(clave, plan, reemplazos) {
  material <- "/material-campo?modo=territorial&campana=territorial.principal"
  ambas <- names(reemplazos)[vapply(reemplazos, function(x) identical(x, "ambas"), TRUE)][1]
  hoja_ambas <- if (is.na(ambas)) NA_character_ else as.character(plan$hoja_num[plan$id_manzana == ambas])
  d <- function(vista, direccion, ver) list(vista = vista, direccion = direccion, que_ver = ver)
  out <- Filter(Negate(is.null), list(
    d("Ficha del estudio", "/?panel=estudio", "Nombre, código, cliente y objetivo; perfil territorial con selección aleatoria de UMP; etapa de campo y ventana."),
    d("Cálculo de muestra, diseño de rutas", "/calc-muestra?modo=territorial-handoff&seccion=hojas-ruta", "El estudio territorial entrega el diseño a Hojas de ruta."),
    d("Hojas de ruta, territorio", if (identical(clave, "nacional")) "/hojas-ruta?seccion=territorio" else "/hojas-ruta?seccion=territorio&foco=lima",
      if (identical(clave, "nacional")) "Atlas de las ciudades del registro; las visitadas y su condición (forzosa o sorteada)." else "Los ocho distritos sobre el mapa de Lima."),
    d("Hojas de ruta, población", "/hojas-ruta?seccion=poblacion", "Población por distrito, sexo y grupo de edad."),
    d("Hojas de ruta, muestra", "/hojas-ruta?seccion=muestra", "Tamaño, margen, DEFF, estrato y reparto de rutas."),
    d("Hojas de ruta, manzanas", "/hojas-ruta?seccion=manzanas", "Manzanas seleccionadas por PPS y el marco elegible con su mínimo de viviendas."),
    d("Hojas de ruta, selección: titulares", "/hojas-ruta?seccion=seleccion&pestana=titulares", "Titulares con su probabilidad de inclusión y la decisión de cobertura en la bitácora."),
    d("Hojas de ruta, selección: reemplazos", "/hojas-ruta?seccion=seleccion&pestana=reemplazos", "Un reemplazo pareado por titular, en su misma zona."),
    d("Material de campo, unidades", paste0(material, "&seccion=unidades&pestana=lista"), "UMP enviadas con su encuestador; las que no tienen asignación y el Estado que declaró campo."),
    d("Material de campo, plan de campo", paste0(material, "&seccion=entrega&pestana=plan"), "Plan de campo por encuestador."),
    d("Monitoreo, avance: resumen", "/monitoreo?modo=territorial&seccion=avance&pestana=resumen", "Válidas contra la meta y motivos de no validez."),
    d("Monitoreo, avance: distritos", "/monitoreo?modo=territorial&seccion=avance&pestana=resumen&panel=distritos",
      if (identical(clave, "nacional")) "Avance desigual por ciudad, con ciudades sin iniciar." else "Comas y San Juan de Lurigancho adelantados; Miraflores y Santiago de Surco atrasados."),
    d("Monitoreo, avance: ritmo diario", "/monitoreo?modo=territorial&seccion=avance&pestana=resumen&panel=ritmo", "Producción por jornada hasta el corte."),
    d("Monitoreo, avance: faltante", "/monitoreo?modo=territorial&seccion=avance&pestana=faltante", "Celdas sexo por edad bajo la meta (hombres de 18 a 24 años)."),
    d("Monitoreo, avance: recorrido por GPS", "/monitoreo?modo=territorial&seccion=avance&pestana=recorrido", "UMP completas, en curso y sin iniciar sobre el mapa."),
    if (identical(clave, "lima")) d("Monitoreo, recorrido por GPS en Miraflores", "/monitoreo?modo=territorial&seccion=avance&pestana=recorrido&foco=distrito:150122", "Un distrito atrasado, con su UMP sustituida por el reemplazo."),
    d("Monitoreo, control: bandeja", "/monitoreo?modo=territorial&seccion=control&pestana=bandeja", "Casos por revisar: GPS, duración, duplicados, sin consentimiento, menores y UMP no reconocida."),
    d("Monitoreo, control: señales GPS", "/monitoreo?modo=territorial&seccion=control&pestana=senales", "GPS fuera de su manzana concentrado en dos encuestadores."),
    d("Monitoreo, control: señales de duración", "/monitoreo?modo=territorial&seccion=control&pestana=senales&panel=duracion", "Un encuestador con entrevistas de menos de 5 minutos."),
    d("Monitoreo, control: GPS de la jornada", "/monitoreo?modo=territorial&seccion=control&pestana=recorrido", "Puntos de cada encuestador agrupados por la UMP reportada."),
    d("Monitoreo, control: equipo", "/monitoreo?modo=territorial&seccion=control&pestana=equipo", "Producción por encuestador."),
    d("Monitoreo, control: ocurrencias", "/monitoreo?modo=territorial&seccion=control&pestana=ocurrencias", "Visitas sin entrevista por motivo (ausencia, rechazo, vivienda desocupada)."),
    d("Monitoreo, control: ocurrencias por distrito", "/monitoreo?modo=territorial&seccion=control&pestana=ocurrencias&panel=distritos", "No respuesta por distrito y UMP iniciadas sin reporte."),
    d("Monitoreo, control: reportes UMP", "/monitoreo?modo=territorial&seccion=control&pestana=reportes", "UMP sin reporte de visita."),
    d("Monitoreo, control: conciliación", "/monitoreo?modo=territorial&seccion=control&pestana=conciliacion", "Dos casos con una UMP que no está en la muestra."),
    d("Monitoreo, modelo: metas y muestra", "/monitoreo?modo=territorial&seccion=modelo&pestana=metas", "La muestra enviada que mide Monitoreo."),
    d("Monitoreo, insumos: padrón", "/monitoreo?modo=territorial&seccion=insumos&pestana=padron", "Encuestadores con su código.")
  ))
  if (!is.na(hoja_ambas)) {
    out <- c(out, list(
      d("Hojas de ruta, selección: UMP con titular y reemplazo", paste0("/hojas-ruta?seccion=seleccion&pestana=titulares&foco=", ambas), "La titular y su reemplazo pareado en el mapa."),
      d("Monitoreo, UMP con casos en titular y reemplazo", paste0("/monitoreo?modo=territorial&seccion=avance&pestana=recorrido&foco=", hoja_ambas), "Casos en la titular y en su reemplazo: consulta pendiente a coordinación (ADR 0149)."),
      d("Material de campo, ficha de esa UMP", paste0(material, "&seccion=unidades&pestana=lista&panel=hoja&foco=", ambas), "Ficha de la UMP con su reemplazo.")
    ))
  }
  out
}

dct_construir <- function(clave, out_root) {
  demo <- dct_demos()[[clave]]
  t0 <- Sys.time()
  if (is.null(demo$territorios)) demo$territorios <- dct_registro_ubigeos()
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  synced_at <- sprintf("%sT23:10:00Z", format(as.Date(demo$inicio) + demo$jornada - 1L))
  marca <- function(paso) message(sprintf("[demo] %s, %s: %.1f s", demo$slug, paso, as.numeric(difftime(Sys.time(), t0, units = "secs"))))

  dct_declarar_estudio(sid, demo)
  dct_calc_muestra(sid)
  hr <- dct_hojas_ruta(sid, demo)
  t_hojas <- as.numeric(difftime(Sys.time(), t0, units = "secs"))
  marca("Hojas de ruta y envío")

  b <- .hojas_ruta_rows_df(hr$muestra$blocks)
  rem_df <- .hojas_ruta_rows_df(hr$muestra$replacement_blocks)
  unidades <- dct_unidad(demo, b$ubigeo)
  if (identical(clave, "lima")) {
    equipo <- DCT_LIMA_EQUIPO
    avance <- demo$avance
  } else {
    rutas <- table(unidades)
    rutas <- rutas[order(-as.integer(rutas))]
    equipo <- dct_equipo_nacional(stats::setNames(as.integer(rutas), names(rutas)))
    avance <- dct_avance_nacional(names(rutas), demo$semilla)
  }
  plan <- dct_plan_ump(demo, hr$muestra, equipo)
  if (identical(clave, "lima")) {
    # Dos UMP de Ate quedan sin encuestador: la asignación las muestra pendientes.
    ate <- which(plan$unidad == "150103")
    plan$codigo[tail(ate, 2L)] <- NA_character_
  }
  plan <- dct_casos_por_ump(plan, avance, demo$semilla)
  reemplazos <- dct_elegir_reemplazos(plan, demo)
  manzanas <- rbind(b[, c("id_manzana", "ubigeo", "zona", "manzana")], rem_df[, c("id_manzana", "ubigeo", "zona", "manzana")])
  usadas <- unique(c(plan$id_manzana[plan$casos > 0L], rem_df$id_manzana[rem_df$titular_id_manzana %in% names(reemplazos)]))
  poligonos <- dct_poligonos(manzanas[manzanas$id_manzana %in% usadas, , drop = FALSE])
  metas <- dct_metas_manzana(hr$muestra, hr$config)
  datos <- dct_casos(demo, plan, reemplazos, rem_df, equipo, poligonos, metas)
  ocurrencias <- dct_ocurrencias(demo, datos, plan)
  marca("casos y ocurrencias")

  # Monitoreo antes de Material: la asignación valida los códigos contra el padrón de Monitoreo.
  dct_monitoreo(sid, demo, datos, equipo, demo$territorios, synced_at)
  material <- dct_material(sid, demo, plan, rem_df, reemplazos, datos)
  session_set(sid, "monitoreo_territorial_occurrences_snapshot", list(
    synced_at = synced_at, data = ocurrencias, source_id = DCT_FUENTE_OCURRENCIAS, asset_uid = ""
  ))
  marca("Monitoreo y Material")
  dct_manzana_uso(sid, reemplazos)
  marca("manzana en uso")
  # Tablero de Monitoreo precalculado, como lo deja el warm start de la app (project_warmup.R): los reportes por
  # alcance y la cache de mapa viajan en el .pulso a propósito, para que el proyecto abra con Monitoreo listo.
  prewarm <- .monitoreo_territorial_prewarm_scopes(sid, phase = "field")
  estados_prewarm <- vapply(prewarm$scopes %||% list(), function(x) as.character(x$status %||% ""), "")
  if (!length(estados_prewarm) || any(estados_prewarm != "ready")) {
    warning(sprintf("El tablero de Monitoreo no quedó precalculado en todos sus alcances: %s.",
                    paste(sprintf("%s=%s", vapply(prewarm$scopes %||% list(), function(x) as.character(x$scope %||% ""), ""), estados_prewarm), collapse = ", ")),
            call. = FALSE)
  }
  marca("tablero precalculado")

  oraculo <- dct_oraculo(demo, datos, plan, rem_df, reemplazos, ocurrencias, poligonos, material, metas)
  oraculo$equipo <- list(encuestadores = nrow(equipo), por_unidad = as.list(table(equipo$unidad)))
  oraculo$envio <- list(n_titulares = as.integer(hr$envio$envio_meta$n_titulares %||% nrow(b)),
                        n_reemplazos = as.integer(hr$envio$envio_meta$n_reemplazos %||% nrow(rem_df)),
                        n_entrevistas = as.integer(sum(as.integer(b$entrevistas))),
                        decision_cobertura_distritos = as.integer(hr$decision))
  if (identical(clave, "nacional")) {
    oraculo$ciudades <- list(visitadas = length(unique(unidades)),
                             condicion = as.list(table(b$ciudad_condicion[!duplicated(unidades)])),
                             sin_iniciar = as.list(names(avance)[avance == 0]))
  }

  out_dir <- file.path(out_root, demo$slug)
  dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)
  destino <- file.path(out_dir, paste0(demo$slug, ".pulso"))
  if (file.exists(destino)) Sys.chmod(destino, mode = "0644")
  # Los módulos del proyecto se declaran: sin la lista, el Home los deduce del avance y Material de campo no
  # aparece en la barra (QA de la demo, 17/11).
  session_set(sid, "project_modules", list("calc-muestra", "hojas-ruta", "material-campo", "monitoreo"))
  s <- session_get(sid); s$project_dirty <- TRUE; .session_env[[sid]] <- s
  build_pulso(sid, destino, project_name = demo$nombre, allow_empty_overwrite = TRUE)
  t_total <- as.numeric(difftime(Sys.time(), t0, units = "secs"))
  marca("guardado")
  hallazgos <- pulso_detectar_pii(destino)
  if (nrow(hallazgos)) {
    print(hallazgos)
    stop("El proyecto sintético quedó con hallazgos de PII; no se publica.", call. = FALSE)
  }
  cobertura <- reference_project_cobertura(.reference_project_leer_state(destino))
  meta <- .reference_project_meta(demo$slug)
  manifest <- list(
    schema = REFERENCE_PROJECT_MANIFEST_SCHEMA,
    reference_project_schema = REFERENCE_PROJECT_SCHEMA,
    slug = demo$slug, title = meta$title, family = meta$family, aporta = meta$aporta, description = meta$description,
    anonimizado = FALSE, sintetico = TRUE,
    generador = DCT_GENERADOR, semilla = demo$semilla,
    project_sha256 = digest::digest(file = destino, algo = "sha256"),
    cobertura = as.list(cobertura),
    modulos_cubiertos = names(cobertura)[cobertura],
    canonical_flow = list("ficha_del_estudio", "calculo_de_muestra", "hojas_ruta_ump", "envio", "material_campo", "monitoreo"),
    demo = list(estudio = demo$nombre, codigo = demo$codigo, direcciones = dct_direcciones(clave, plan, reemplazos)),
    oraculo = oraculo
  )
  writeLines(jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE, null = "null", digits = NA),
             file.path(out_dir, "reference-project.json"))
  Sys.chmod(destino, mode = "0444")
  invisible(list(path = destino, oraculo = oraculo, segundos_hojas = t_hojas, segundos = t_total,
                 bytes = file.size(destino)))
}

if (sys.nframe() == 0L) {
  solo <- arg_valor("solo", "")
  out_root <- arg_valor("out-root", file.path(api_dir, "inst", "reference_projects"))
  claves <- if (nzchar(solo)) solo else c("lima", "nacional")
  if (!all(claves %in% c("lima", "nacional"))) stop("--solo acepta lima o nacional.", call. = FALSE)
  for (k in claves) {
    r <- dct_construir(k, out_root)
    o <- r$oraculo
    cat(sprintf("[demo] %s: %.1f s (Hojas de ruta %.1f s), %.1f MB; %d formularios, %d válidos de %d (%.1f %%), %d titulares, %d reemplazos\n",
                r$path, r$segundos, r$segundos_hojas, r$bytes / 1e6, o$formularios, o$validas, o$meta, o$avance_pct,
                o$titulares, o$reemplazos))
  }
}

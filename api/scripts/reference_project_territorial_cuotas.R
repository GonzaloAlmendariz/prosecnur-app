#!/usr/bin/env Rscript
# =============================================================================
# Proyecto de referencia sintético: territorial por cuotas (checklist de zonas, Z13; ADR 0147)
# =============================================================================
#
# Los demás proyectos de referencia son estudios reales anonimizados. Este no: ningún .pulso de cliente trae un
# territorial por cuotas con Ficha del estudio, Hojas de ruta, envío, Material y Monitoreo a la vez, así que se
# arma desde cero con el diseño del estudio que motivó el ADR 0147 y datos simulados con semilla fija:
#
#   - Ficha del estudio: perfil territorial por conveniencia (modo cuotas), etapa de campo.
#   - Hojas de ruta, fase de campo: Lima con Rímac (150128), San Juan de Miraflores (150133) y Comas (150110),
#     200 encuestas por distrito y cuota sexo × condición de estudio con reparto igual; filtro de edad de 18 a 25;
#     fichas de 8 encuestas con 2 por celda (25 por distrito). Sede Cusco con la cuota en la sede: Cusco (080101),
#     San Jerónimo (080104), San Sebastián (080105) y Wanchaq (080108), 50 por distrito; lugar de nacimiento
#     urbano o periurbano 0.76 y 0.24; 19 fichas urbanas repartidas 5, 5, 5 y 4 por distrito, y 6 periurbanas
#     sobre 6 centros poblados con tope de 10. Los ubigeos salen de `inst/catalogos/ubigeo_peru.csv.gz`. El repo
#     no trae un catálogo de centros poblados: sus nombres son genéricos ("Centro poblado 1").
#   - Envío a Material con huella vigente; campaña territorial; asignación encuestador ↔ ficha con 4 fichas sin
#     encuestador a propósito.
#   - Monitoreo: una fuente con los casos simulados, el mapeo de dimensiones (condición, ficha, centro poblado),
#     `sex_var` y `age_var`, y anomalías a propósito (valores no declarados, fuera del filtro de edad, fuera de
#     toda zona, sin edad, celdas sobre y bajo la meta, ficha con excedente, centro poblado sobre el tope y un
#     caso periurbano sin centro).
#
# El oráculo (`reference-project.json`, `oraculo`) se calcula aquí contando sobre la tabla de casos con las reglas
# del ADR 0147 (§6, §9, §10, §11), sin llamar al motor: es la vara contra la que
# `test-reference-project-territorial-cuotas.R` compara lo que el motor publica.
#
# Personas: nombres ficticios del catálogo de seudónimos del anonimizador, sin DNI ni teléfono.
#
#   Rscript api/scripts/reference_project_territorial_cuotas.R [--out-dir <dir>]
#
# Los datos y el oráculo son deterministas (semilla fija). El .pulso no es idéntico byte a byte entre corridas
# porque guarda la fecha del envío y del guardado; por eso su sha256 vive en el manifiesto y se regenera con él.

script_path <- local({
  a <- commandArgs(trailingOnly = FALSE)
  hit <- a[startsWith(a, "--file=")]
  if (length(hit)) sub("--file=", "", hit[[1]]) else "api/scripts/reference_project_territorial_cuotas.R"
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

TC_SLUG <- "territorial_cuotas"
TC_SEMILLA <- 20261115L
TC_FUENTE <- "tc_campo_respuestas"
out_dir <- arg_valor("out-dir", file.path(api_dir, "inst", "reference_projects", TC_SLUG))

# -----------------------------------------------------------------------------------------------------------
# Diseño
# -----------------------------------------------------------------------------------------------------------

TC_LIMA <- c(`150128` = "Rímac", `150133` = "San Juan de Miraflores", `150110` = "Comas")
TC_CUSCO <- c(`080101` = "Cusco", `080104` = "San Jerónimo", `080105` = "San Sebastián", `080108` = "Wanchaq")
TC_FICHAS_URBANAS <- list(`080101` = 5L, `080104` = 5L, `080105` = 5L, `080108` = 4L)
TC_CENTROS <- sprintf("cp%02d", 1:6)

tc_config <- function() {
  condicion <- list(clave = "condicion", etiqueta = "Condición de estudio", tipo = "categorica", reparto = "igual",
                    niveles = list(list(codigo = "cursa", etiqueta = "Cursa estudios superiores"),
                                   list(codigo = "no_cursa", etiqueta = "No cursa estudios superiores")))
  lugar <- list(clave = "lugar_nacimiento", etiqueta = "Lugar de nacimiento", tipo = "categorica", reparto = "proporciones",
                niveles = list(list(codigo = "urbano", etiqueta = "Urbano"), list(codigo = "periurbano", etiqueta = "Periurbano")),
                proporciones_por = list(`0801` = list(urbano = 0.76, periurbano = 0.24)),
                aplica_en = list(ciudades = list("0801")))
  n <- c(as.list(stats::setNames(rep(200L, 3), names(TC_LIMA))), as.list(stats::setNames(rep(50L, 4), names(TC_CUSCO))))
  list(
    territorios = as.list(c(names(TC_LIMA), names(TC_CUSCO))),
    sample_size_mode = "external_district",
    n_por_distrito = n,
    dimensiones_cuota = list(
      schema = "cuotas_dimensiones_v1",
      dimensiones = list(list(clave = "sexo", tipo = "sexo", reparto = "igual"), condicion, lugar),
      filtro_edad = list(min = 18L, max = 25L),
      sedes = list(list(
        id = "cusco", nombre = "Cusco", cuota_en = "sede", zonas = as.list(names(TC_CUSCO)),
        ambitos = list(
          list(id = "urbano", nombre = "Ciudad", tipo = "zonas", estrato = list(lugar_nacimiento = "urbano"),
               zonas = as.list(names(TC_CUSCO)), fichas_por_zona = TC_FICHAS_URBANAS),
          list(id = "periurbano", nombre = "Centros poblados", tipo = "area", estrato = list(lugar_nacimiento = "periurbano"),
               centros_poblados = lapply(seq_along(TC_CENTROS), function(i) list(codigo = TC_CENTROS[[i]], nombre = sprintf("Centro poblado %d", i))),
               tope_por_punto = 10L)
        )
      )),
      fichas = list(meta_por_celda = 2L, dimensiones = list("sexo", "condicion"), encuestas = 8L)
    )
  )
}

# Equipo: 12 encuestadores con código del aplicador y nombre ficticio (sin DNI).
tc_equipo <- function() {
  nombres <- c("Lucia Quispe", "Bruno Salazar", "Rosa Huaman", "Diego Paredes", "Karina Rojas", "Pablo Delgado",
               "Milagros Tapia", "Hugo Mendoza", "Elena Vargas", "Oscar Ochoa", "Julia Cardenas", "Ivan Loayza")
  data.frame(codigo = sprintf("P%03d", 101:112), nombre = nombres, stringsAsFactors = FALSE)
}

# Plan de cada ficha por su posición j dentro de su zona o área: "completa" (2 por celda), un vector de 4 conteos
# (Hombre cursa, Hombre no cursa, Mujer cursa, Mujer no cursa) o NULL (sin iniciar). Encuestador por posición;
# NA = ficha sin encuestador.
TC_CELDAS <- list(c("1", "cursa"), c("1", "no_cursa"), c("2", "cursa"), c("2", "no_cursa"))
tc_plan <- function(destino, j) {
  completa <- c(2L, 2L, 2L, 2L)
  plan <- switch(destino,
    `150128` = if (j <= 24) completa else c(1L, 1L, 1L, 1L),
    `150133` = if (j <= 20) completa else switch(as.character(j), `21` = c(2L, 1L, 0L, 0L), `22` = c(2L, 2L, 1L, 0L), `23` = c(1L, 0L, 1L, 0L), NULL),
    `150110` = if (j <= 22) completa else if (j == 23) c(2L, 2L, 2L, 0L) else NULL,
    `080101` = if (j <= 4) completa else c(1L, 1L, 1L, 1L),
    `080104` = completa,
    `080105` = if (j <= 4) completa else NULL,
    `080108` = if (j <= 2) completa else if (j == 3) c(2L, 2L, 0L, 2L) else NULL,
    periurbano = if (j <= 4) completa else if (j == 5) c(1L, 1L, 1L, 0L) else NULL
  )
  enc <- switch(destino,
    `150128` = if (j <= 13) "P101" else "P102",
    `150133` = if (j <= 13) "P103" else "P104",
    `150110` = if (j <= 12) "P105" else if (j <= 23) "P106" else NA_character_,
    `080101` = "P107", `080104` = "P108", `080105` = "P109",
    `080108` = if (j <= 3) "P110" else NA_character_,
    periurbano = if (j <= 3) "P111" else if (j <= 5) "P112" else NA_character_
  )
  list(conteos = plan, encuestador = enc)
}

# Centroides aproximados (para un GPS verosímil, no para cruzar): grados decimales.
TC_GPS <- list(`150128` = c(-12.030, -77.035), `150133` = c(-12.160, -76.970), `150110` = c(-11.935, -77.050),
               `080101` = c(-13.520, -71.975), `080104` = c(-13.545, -71.885), `080105` = c(-13.530, -71.935),
               `080108` = c(-13.525, -71.960), periurbano = c(-13.560, -71.850), `150101` = c(-12.045, -77.030))

# -----------------------------------------------------------------------------------------------------------
# Casos simulados
# -----------------------------------------------------------------------------------------------------------

tc_casos <- function(fichas) {
  set.seed(TC_SEMILLA)
  filas <- list()
  agregar <- function(distrito, sexo, condicion, lugar, ficha, centro, encuestador, edad, dia, motivo) {
    filas[[length(filas) + 1L]] <<- list(distrito = distrito, sexo = sexo, edad = edad, condicion = condicion,
                                         lugar_nac = lugar, n_ficha = ficha, centro_poblado = centro,
                                         codigo_pulso = encuestador, dia = dia, motivo = motivo)
  }
  destino_de <- vapply(fichas, function(f) as.character(f$zona_o_area), "")
  posicion <- as.integer(stats::ave(seq_along(destino_de), destino_de, FUN = seq_along))
  plan_ficha <- list()
  for (i in seq_along(fichas)) {
    f <- fichas[[i]]
    dst <- destino_de[[i]]
    p <- tc_plan(dst, posicion[[i]])
    plan_ficha[[as.character(f$ump)]] <- list(destino = dst, j = posicion[[i]], encuestador = p$encuestador,
                                              conteos = p$conteos, lugar = as.character(f$estrato$lugar_nacimiento %||% ""))
    if (is.null(p$conteos)) next
    for (k in seq_along(TC_CELDAS)) {
      for (r in seq_len(p$conteos[[k]])) {
        distrito <- if (identical(dst, "periurbano")) sample(names(TC_CUSCO), 1L) else dst
        agregar(distrito, TC_CELDAS[[k]][1], TC_CELDAS[[k]][2], plan_ficha[[as.character(f$ump)]]$lugar,
                as.character(f$ump), "", p$encuestador, sample(18:25, 1L), 1L + (f$ump %% 18L), "regular")
      }
    }
  }
  casos <- do.call(rbind, lapply(filas, as.data.frame, stringsAsFactors = FALSE))
  ump_de <- function(destino, j) {
    names(plan_ficha)[vapply(plan_ficha, function(x) identical(x$destino, destino) && identical(x$j, as.integer(j)), TRUE)][[1]]
  }
  enc_de <- function(ump) plan_ficha[[ump]]$encuestador
  # Ficha 1 de Rímac: 2 encuestas de más en "Hombre, cursa" (excedente; la celda de la zona pasa a 51 de 50).
  f <- ump_de("150128", 1L)
  for (r in 1:2) agregar("150128", "1", "cursa", "", f, "", enc_de(f), sample(18:25, 1L), 3L, "excedente_ficha")
  # Valores no declarados: 3 en condición (Lima) y 2 en lugar de nacimiento (Cusco), dentro de fichas reales.
  f <- ump_de("150133", 1L); agregar("150133", "2", "egresado", "", f, "", enc_de(f), 22L, 4L, "valor_no_declarado")
  f <- ump_de("150110", 1L); agregar("150110", "1", "egresado", "", f, "", enc_de(f), 24L, 4L, "valor_no_declarado")
  f <- ump_de("150110", 2L); agregar("150110", "2", "estudia", "", f, "", enc_de(f), 19L, 5L, "valor_no_declarado")
  f <- ump_de("080101", 1L); agregar("080101", "1", "cursa", "rural", f, "", enc_de(f), 21L, 6L, "valor_no_declarado")
  f <- ump_de("080104", 1L); agregar("080104", "2", "no_cursa", "rural", f, "", enc_de(f), 23L, 6L, "valor_no_declarado")
  # Fuera del filtro de edad (uno de 17 años y nueve de 26 a 33): 7 en Lima y 3 en Cusco. No cuentan en ninguna celda
  # ni zona. El de 17 prueba que con filtro declarado manda el filtro: es "fuera del filtro", no "menor de edad".
  fuera <- list(c("150128", 2L, "1", "cursa"), c("150128", 3L, "2", "no_cursa"), c("150133", 2L, "1", "no_cursa"),
                c("150133", 3L, "2", "cursa"), c("150133", 4L, "1", "cursa"), c("150110", 3L, "2", "cursa"),
                c("150110", 4L, "1", "no_cursa"), c("080101", 2L, "2", "cursa"), c("080105", 1L, "1", "no_cursa"),
                c("periurbano", 1L, "2", "cursa"))
  edades_fuera <- c(17L, 27L, 28L, 29L, 30L, 31L, 33L, 26L, 28L, 32L)
  for (i in seq_along(fuera)) {
    x <- fuera[[i]]
    f <- ump_de(x[[1]], as.integer(x[[2]]))
    dst <- x[[1]]
    lugar <- plan_ficha[[f]]$lugar
    distrito <- if (identical(dst, "periurbano")) "080104" else dst
    centro <- if (identical(dst, "periurbano")) "cp02" else ""
    agregar(distrito, x[[3]], x[[4]], lugar, f, centro, enc_de(f), edades_fuera[[i]], 7L, "fuera_del_filtro")
  }
  # Fuera de toda zona: Lima Cercado (150101) no está en el envío.
  for (k in 1:3) agregar("150101", c("1", "2", "2")[k], c("cursa", "no_cursa", "cursa")[k], "", "", "", "P103", 20L + k, 8L, "sin_zona")
  casos <- do.call(rbind, lapply(filas, as.data.frame, stringsAsFactors = FALSE))
  # Sin edad: 2 encuestas regulares de Lima y 2 de Cusco. No cuentan en su zona hasta que se corrija la edad y se
  # avisan con su conteo por unidad (precisión de Gonzalo al ADR 0147, 2026-11-15).
  regulares <- which(casos$motivo == "regular")
  lima <- regulares[casos$distrito[regulares] %in% names(TC_LIMA)]
  cusco <- regulares[casos$distrito[regulares] %in% names(TC_CUSCO) & casos$lugar_nac[regulares] == "urbano"]
  sin_edad <- c(lima[c(10L, 300L)], cusco[c(5L, 60L)])
  casos$edad[sin_edad] <- NA_integer_
  casos$motivo[sin_edad] <- "sin_edad"
  # Centros poblados del área periurbana: cp01 recibe 12 (tope 10), una encuesta sin centro, el resto repartido.
  peri <- which(casos$lugar_nac == "periurbano" & casos$motivo %in% c("regular", "sin_edad"))
  centros <- c(rep("cp01", 12L), "", rep("cp02", 5L), rep("cp03", 5L), rep("cp04", 4L), rep("cp05", 4L), rep("cp06", 4L))
  stopifnot(length(centros) == length(peri))
  casos$centro_poblado[peri] <- centros
  casos$motivo[peri[13L]] <- "periurbano_sin_centro"
  # Orden de llegada y columnas operativas de la plataforma.
  casos <- casos[order(casos$dia, sample.int(nrow(casos))), , drop = FALSE]
  rownames(casos) <- NULL
  n <- nrow(casos)
  inicio <- as.POSIXct("2026-10-05 08:30:00", tz = "America/Lima") + (casos$dia - 1L) * 86400 + sample(0:30000, n, replace = TRUE)
  fin <- inicio + sample(720:1500, n, replace = TRUE)
  gps <- t(vapply(seq_len(n), function(i) {
    clave <- if (identical(casos$lugar_nac[[i]], "periurbano")) "periurbano" else casos$distrito[[i]]
    TC_GPS[[clave]] + stats::runif(2, -0.008, 0.008)
  }, numeric(2)))
  data.frame(
    `_id` = 300000L + seq_len(n),
    `_uuid` = sprintf("tc-%04d", seq_len(n)),
    start = format(inicio, "%Y-%m-%dT%H:%M:%S-05:00"),
    end = format(fin, "%Y-%m-%dT%H:%M:%S-05:00"),
    `_submission_time` = format(fin + 60, "%Y-%m-%dT%H:%M:%S", tz = "UTC"),
    `_status` = "submitted_via_web",
    `_submitted_by` = tolower(ifelse(is.na(casos$codigo_pulso), "campo", casos$codigo_pulso)),
    codigo_pulso = casos$codigo_pulso,
    consent = "1",
    distrito = casos$distrito,
    sexo = casos$sexo,
    edad = casos$edad,
    condicion = casos$condicion,
    lugar_nac = casos$lugar_nac,
    n_ficha = casos$n_ficha,
    centro_poblado = casos$centro_poblado,
    `_geolocation` = sprintf("%.6f %.6f", gps[, 1], gps[, 2]),
    .source_id = TC_FUENTE,
    .motivo_simulado = casos$motivo,
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

# -----------------------------------------------------------------------------------------------------------
# Oráculo: conteo directo sobre la tabla de casos con las reglas del ADR 0147
# -----------------------------------------------------------------------------------------------------------

tc_oraculo <- function(casos, canon) {
  norm <- function(x) { v <- as.character(x); v[is.na(v)] <- ""; gsub("[[:space:]]+", "_", tolower(trimws(v))) }
  sexo <- c(`1` = "hombre", `2` = "mujer")[as.character(casos$sexo)]
  edad <- suppressWarnings(as.numeric(casos$edad))
  fuera <- is.finite(edad) & (edad < 18 | edad > 25)
  sin_edad <- !is.finite(edad)
  cuenta <- !fuera & !sin_edad
  unidad_de <- c(stats::setNames(names(TC_LIMA), names(TC_LIMA)), stats::setNames(rep("cusco", 4), names(TC_CUSCO)))
  unidad <- unname(unidad_de[casos$distrito])
  cod <- list(sexo = sexo, condicion = norm(casos$condicion), lugar_nacimiento = norm(casos$lugar_nac))
  casa <- function(celda, base) {
    m <- base
    for (k in names(celda)) m <- m & !is.na(cod[[k]]) & cod[[k]] == celda[[k]]
    m
  }
  clave_celda <- function(celda) paste(sprintf("%s=%s", names(celda), unlist(celda)), collapse = ",")
  unidades <- lapply(canon$unidades, function(u) {
    en_u <- cuenta & !is.na(unidad) & unidad == u$id
    celdas <- lapply(u$cuotas, function(q) {
      ef <- sum(casa(q$celda, en_u))
      list(celda = clave_celda(q$celda), meta = as.integer(q$n), efectivas = as.integer(ef),
           falta = as.integer(max(0L, q$n - ef)), excedente = as.integer(max(0L, ef - q$n)))
    })
    dims <- as.character(unlist(u$dimensiones))
    sin_celda <- en_u & Reduce(`|`, lapply(dims, function(k) {
      niveles <- vapply(Filter(function(d) identical(d$clave, k), canon$dimensiones)[[1]]$niveles, function(n) n$codigo, "")
      is.na(cod[[k]]) | !cod[[k]] %in% niveles
    }))
    list(id = u$id, tipo = u$tipo, meta = as.integer(u$n), efectivas = as.integer(sum(en_u)),
         falta = as.integer(sum(vapply(celdas, function(c) c$falta, 0L))),
         sin_edad = as.integer(sum(sin_edad & !is.na(unidad) & unidad == u$id)),
         sin_celda = as.integer(sum(sin_celda)), celdas = celdas,
         celdas_sobre_meta = as.integer(sum(vapply(celdas, function(c) c$efectivas > c$meta, TRUE))),
         celdas_bajo_meta = as.integer(sum(vapply(celdas, function(c) c$efectivas < c$meta, TRUE))))
  })
  names(unidades) <- vapply(unidades, function(u) u$id, "")
  sin_celda_dim <- list()
  for (u in canon$unidades) {
    en_u <- cuenta & !is.na(unidad) & unidad == u$id
    for (k in as.character(unlist(u$dimensiones))) {
      niveles <- vapply(Filter(function(d) identical(d$clave, k), canon$dimensiones)[[1]]$niveles, function(n) n$codigo, "")
      n_k <- sum(en_u & (is.na(cod[[k]]) | !cod[[k]] %in% niveles))
      if (n_k > 0) sin_celda_dim[[k]] <- as.integer((sin_celda_dim[[k]] %||% 0L) + n_k)
    }
  }
  # Fichas: la encuesta es de la ficha cuyo número trae; cuenta en la meta cuya celda y estrato casan.
  num <- suppressWarnings(as.integer(casos$n_ficha))
  fichas <- lapply(canon$fichas, function(f) {
    en_f <- cuenta & !is.na(num) & num == f$ump
    metas <- vapply(f$metas, function(mt) {
      sum(casa(c(lapply(mt$celda, as.character), lapply(f$estrato %||% list(), as.character)), en_f))
    }, 0)
    metas_n <- vapply(f$metas, function(mt) as.integer(mt$n), 0L)
    estado <- if (all(metas >= metas_n)) "completa" else if (sum(en_f) > 0) "en_curso" else "sin_iniciar"
    list(id = collection_territorial_ficha_id(f$ump), ump = as.integer(f$ump), zona_o_area = as.character(f$zona_o_area),
         estado = estado, efectivas = as.integer(sum(en_f)),
         excedente = as.integer(sum(pmax(0, metas - metas_n))), avance = as.integer(sum(pmin(metas, metas_n))))
  })
  estados <- vapply(fichas, function(f) f$estado, "")
  # Tope por centro poblado: encuestas de las fichas periurbanas, por su centro.
  umps_peri <- vapply(Filter(function(f) identical(as.character(f$zona_o_area), "periurbano"), canon$fichas), function(f) as.integer(f$ump), 0L)
  del_area <- cuenta & !is.na(num) & num %in% umps_peri
  centro <- norm(casos$centro_poblado)
  centros <- lapply(TC_CENTROS, function(cp) {
    ef <- sum(del_area & centro == cp)
    list(codigo = cp, efectivas = as.integer(ef), estado = if (ef > 10) "excede" else if (ef == 10) "en_tope" else "disponible")
  })
  list(
    grano = "encuesta efectiva con edad legible y dentro del filtro de edad, por unidad de cuota (zona en Lima, sede en Cusco), celda y ficha",
    filas = nrow(casos),
    por_motivo = as.list(table(casos$.motivo_simulado)),
    total = list(meta = as.integer(sum(vapply(unidades, function(u) u$meta, 0L))),
                 efectivas = as.integer(sum(vapply(unidades, function(u) u$efectivas, 0L))),
                 falta = as.integer(sum(vapply(unidades, function(u) u$falta, 0L)))),
    unidades = unname(unidades),
    sin_zona = as.integer(sum(cuenta & is.na(unidad))),
    sin_celda = as.integer(sum(vapply(unidades, function(u) u$sin_celda, 0L))),
    sin_celda_por_dimension = sin_celda_dim,
    fuera_del_filtro = list(n = as.integer(sum(fuera)), sin_edad = as.integer(sum(sin_edad))),
    # Clave hermana: las sin edad no cuentan y se avisan por unidad.
    sin_edad = list(n = as.integer(sum(sin_edad)),
                    por_unidad = lapply(names(unidades), function(id) list(id = id, n = unidades[[id]]$sin_edad))),
    # El mismo número en el avance y en el resumen de ruta (Modelo): una sola máscara de válidas.
    avance_general = list(validas = as.integer(sum(cuenta)), no_validas = as.integer(sum(fuera | sin_edad)),
                          report_scope = list("advance_summary", "route_summary")),
    fichas = list(total = length(fichas), completas = as.integer(sum(estados == "completa")),
                  en_curso = as.integer(sum(estados == "en_curso")), sin_iniciar = as.integer(sum(estados == "sin_iniciar")),
                  con_excedente = lapply(Filter(function(f) f$excedente > 0, fichas), function(f) list(id = f$id, excedente = f$excedente)),
                  items = fichas),
    topes = list(list(sede = "cusco", ambito = "periurbano", tope_por_punto = 10L, centros = centros,
                      excedidos = as.integer(sum(vapply(centros, function(c) identical(c$estado, "excede"), TRUE))),
                      sin_centro = as.integer(sum(del_area & !nzchar(centro))))),
    avisos = list("W_MONITOREO_CUOTA_VALOR_NO_DECLARADO", "W_MONITOREO_CUOTA_FILTRO_EDAD_SIN_DATO", "W_MONITOREO_CUOTA_TOPE_SIN_CENTRO")
  )
}

# -----------------------------------------------------------------------------------------------------------
# Armado de la sesión por los servicios de la app
# -----------------------------------------------------------------------------------------------------------

tc_declarar_estudio <- function(sid, equipo) {
  pasos <- list(
    estudio = list(nombre = "Jóvenes de 18 a 25 años, Lima y Cusco", codigo = "REF-TC",
                   cliente = "Cliente de referencia", objetivo = "Encuesta territorial por cuotas de sexo y condición de estudio"),
    perfiles = list(list(tipo = "territorial", seleccion = "conveniencia", canales = list("presencial"),
                         poblaciones = list(list(id = "principal", etiqueta = "Jóvenes de 18 a 25 años")))),
    etapa = "campo"
  )
  # El equipo ya no se declara en el Planner (ADR 0123 §2): es el padrón de Monitoreo (`tc_monitoreo`).
  for (k in names(pasos)) {
    rev <- .planner_leer(session_get(sid))$revision
    .planner_declarar(sid, k, pasos[[k]], rev)
  }
}

tc_monitoreo <- function(sid, casos, equipo) {
  datos <- casos
  datos$.motivo_simulado <- NULL
  cfg <- monitoreo_normalize_config(list(monitoreo_profile = list(family = "territorial", status = "active")), datos)
  cfg$project_name <- "Jóvenes de 18 a 25 años, Lima y Cusco"
  cfg$monitoreo_profile$status <- "active"
  cfg$monitoreo_profile$route_selected <- TRUE
  t <- cfg$territorial
  t$district_var <- "distrito"
  t$sex_var <- "sexo"
  t$age_var <- "edad"
  t$consent_var <- "consent"
  t$pulso_code_var <- "codigo_pulso"
  t$gps_var <- "_geolocation"
  t$platform_effective_var <- "consent"
  t$platform_effective_values <- as.list("1")
  # La clave en mayúsculas sin tildes con chartr: iconv ASCII//TRANSLIT deja "R'IMAC" en macOS (N28).
  t$district_crosswalk <- lapply(names(c(TC_LIMA, TC_CUSCO, `150101` = "Lima")), function(u) {
    nm <- c(TC_LIMA, TC_CUSCO, `150101` = "Lima")[[u]]
    list(kobo_code = u, kobo_label = nm, ubigeo = u, distrito = toupper(chartr("ÁÉÍÓÚÜÑáéíóúüñ", "AEIOUUNaeiouun", nm)))
  })
  t$enumerator_roster <- list(code_format = "PXXX", assignments = lapply(seq_len(nrow(equipo)), function(i) list(
    codigo_pulso = equipo$codigo[[i]], nombre = equipo$nombre[[i]])))
  t$active_route_phase <- "field"
  t$phase_sources$field$source_id <- TC_FUENTE
  t$phase_sources$field$kobo_asset_name <- "Encuesta de campo (simulada)"
  t$phase_sources$field$inspected_at <- "2026-10-25T12:00:00Z"
  cfg$territorial <- t
  cfg <- monitoreo_normalize_config(cfg, datos)
  session_set(sid, "monitoreo_config", cfg)
  session_set(sid, "monitoreo_sources", list(list(
    id = TC_FUENTE, kind = "kobo", role = "respuestas", label = "Encuesta de campo (simulada)",
    enabled = TRUE, updated_at = "2026-10-25T12:00:00Z"
  )))
  session_set(sid, "monitoreo_snapshot", list(
    synced_at = "2026-10-25T12:00:00Z", data = datos, config = cfg, dashboard = NULL,
    variables = monitoreo_variables(datos), errors = list()
  ))
  monitoreo_territorial_dimensiones_guardar(sid, list(fase = "field", mapeo = list(
    condicion = "condicion", lugar_nacimiento = "lugar_nac", `_ficha` = "n_ficha", `_centro_poblado` = "centro_poblado")))
  invisible(cfg)
}

tc_construir <- function(out_dir) {
  equipo <- tc_equipo()
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  tc_declarar_estudio(sid, equipo)
  .hojas_ruta_ensure_runs(sid)
  .hojas_ruta_save_run(sid, "field", config = tc_config())
  envio <- hojas_ruta_enviar_cuotas(sid, "field")
  if (isTRUE(envio$envio_meta$desactualizado)) stop("El envío recién hecho sale desactualizado.", call. = FALSE)
  # Monitoreo antes de Material: la asignación valida los códigos contra el padrón de Monitoreo.
  canon <- hojas_ruta_cuotas_canonicas(.mcamp_territorial_envio(session_get(sid), "field"))
  casos <- tc_casos(canon$fichas)
  tc_monitoreo(sid, casos, equipo)
  camp <- collection_campaign_create(sid, "territorial", "Campo Lima y Cusco", fase = "field")
  campaign_id <- camp$id %||% camp$campaign$id %||% camp$entry$id
  asignacion <- list()
  destino_de <- vapply(canon$fichas, function(f) as.character(f$zona_o_area), "")
  posicion <- as.integer(stats::ave(seq_along(destino_de), destino_de, FUN = seq_along))
  for (i in seq_along(canon$fichas)) {
    enc <- tc_plan(destino_de[[i]], posicion[[i]])$encuestador
    if (is.na(enc)) next
    asignacion[[length(asignacion) + 1L]] <- list(id_zona = collection_territorial_ficha_id(canon$fichas[[i]]$ump), codigo = enc)
  }
  collection_territorial_asignacion_put(sid, campaign_id = campaign_id, asignacion = asignacion)
  oraculo <- tc_oraculo(casos, canon)
  oraculo$material <- list(campana = "Campo Lima y Cusco", fichas = length(canon$fichas), asignadas = length(asignacion),
                           sin_encuestador = length(canon$fichas) - length(asignacion))
  oraculo$envio <- list(n_zonas = as.integer(envio$envio_meta$n_zonas), n_entrevistas = as.integer(envio$envio_meta$n_entrevistas),
                        desactualizado = FALSE, sedes = length(canon$sedes), fichas = length(canon$fichas))

  dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)
  destino <- file.path(out_dir, paste0(TC_SLUG, ".pulso"))
  if (file.exists(destino)) Sys.chmod(destino, mode = "0644")
  s <- session_get(sid); s$project_dirty <- TRUE; .session_env[[sid]] <- s
  build_pulso(sid, destino, project_name = "Jóvenes de 18 a 25 años, Lima y Cusco", allow_empty_overwrite = TRUE)
  hallazgos <- pulso_detectar_pii(destino)
  if (nrow(hallazgos)) {
    print(hallazgos)
    stop("El proyecto sintético quedó con hallazgos de PII; no se publica.", call. = FALSE)
  }
  cobertura <- reference_project_cobertura(.reference_project_leer_state(destino))
  meta <- .reference_project_meta(TC_SLUG)
  manifest <- list(
    schema = REFERENCE_PROJECT_MANIFEST_SCHEMA,
    reference_project_schema = REFERENCE_PROJECT_SCHEMA,
    slug = TC_SLUG, title = meta$title, family = meta$family, aporta = meta$aporta, description = meta$description,
    anonimizado = FALSE, sintetico = TRUE,
    generador = "api/scripts/reference_project_territorial_cuotas.R", semilla = TC_SEMILLA,
    project_sha256 = digest::digest(file = destino, algo = "sha256"),
    cobertura = as.list(cobertura),
    modulos_cubiertos = names(cobertura)[cobertura],
    canonical_flow = list("ficha_del_estudio", "hojas_ruta_cuotas", "envio", "material_campo", "monitoreo"),
    oraculo = oraculo
  )
  writeLines(jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE, null = "null", digits = NA),
             file.path(out_dir, "reference-project.json"))
  Sys.chmod(destino, mode = "0444")
  invisible(list(path = destino, oraculo = oraculo, cobertura = cobertura))
}

if (sys.nframe() == 0L) {
  r <- tc_construir(out_dir)
  cat(sprintf("[referencia] %s: %d casos, %d fichas (%d completas, %d en curso, %d sin iniciar)\n",
              r$path, r$oraculo$filas, r$oraculo$fichas$total, r$oraculo$fichas$completas,
              r$oraculo$fichas$en_curso, r$oraculo$fichas$sin_iniciar))
}

#!/usr/bin/env Rscript
# =============================================================================
# Proyecto de demostración sintético: encuesta telefónica con barrido en curso
# =============================================================================
#
# Recorre el telefónico de punta a punta con los servicios de la app, como lo haría el equipo:
#
#   - Ficha del estudio: perfil telefónico diseñado en Cálculo de muestra, etapa de campo y ventana de diez días
#     de llamadas (del lunes 9 al jueves 19 de noviembre de 2026, de lunes a sábado).
#   - Cálculo de muestra (marco disponible): una base de 4000 usuarios con región, sexo, grupo de edad y de uno
#     a tres teléfonos. Estratificado por región con meta contractual de 400 entrevistas, tasa de respuesta
#     esperada de 0.4 y piso de 50 por región: 1001 titulares a campo y 80 de respaldo por región (400).
#   - Material de campo: campaña telefónica con la llave, los estratos, tres teléfonos, reemplazo con respaldo,
#     los diez operadores, un catálogo de Status propio y la plantilla del barrido; campaña de supervisión del
#     lote que arma Monitoreo.
#   - Monitoreo telefónico: la hoja de barrido (una fila por caso, como la plantilla, con el código del caso
#     TEL0001 a TEL1401) y las respuestas de la plataforma al cierre del día 7 de 10, con desvíos a propósito que el control tiene que hacer evidentes:
#       T03 no barre su lista; T04 cierra "No contesta" con uno o dos intentos; T06 insiste mucho y logra pocas;
#       T08 es el más productivo y tiene entrevistas muy cortas; T10 declara efectivas en la hoja que no llegaron
#       a la plataforma; dos efectivas con un código tecleado que no existe en el barrido; un envío duplicado;
#       dos respuestas cuyo enlace abierto no coincide con el código escrito; tres envíos de prueba; cuatro sin
#       consentimiento; tres efectivas de la plataforma con la hoja sin actualizar; Oriente agota su muestra y
#       libera 40 casos del respaldo.
#
# El oráculo (`reference-project.json`, `oraculo`) se cuenta aquí sobre las tablas generadas, sin llamar al
# motor: es la vara contra la que `test-reference-project-demo-telefonico.R` y la evidencia comparan lo que
# publica `monitoreo_build_dashboard`.
#
# Personas: nombres ficticios del catálogo de seudónimos del anonimizador (`.PULSO_PII_NOMBRES` y
# `.PULSO_PII_APELLIDOS`). Teléfonos ficticios del rango "900 000 000", escritos con espacios, sin ninguno real.
#
#   Rscript api/scripts/demo_campo_telefonico.R [--out-dir <dir>]
#
# Los datos y el oráculo son deterministas (semilla fija). El .pulso no es idéntico byte a byte entre corridas
# porque guarda fechas de guardado; su sha256 vive en el manifiesto y se regenera con él.

script_path <- local({
  a <- commandArgs(trailingOnly = FALSE)
  hit <- a[startsWith(a, "--file=")]
  if (length(hit)) sub("--file=", "", hit[[1]]) else "api/scripts/demo_campo_telefonico.R"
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

DT_SLUG <- "demo_telefonico"
DT_SEMILLA <- 20261109L
DT_NOMBRE <- "Encuesta telefónica de satisfacción de usuarios 2026"
DT_FUENTE_BARRIDO <- "demo_tel_barrido"
DT_FUENTE_PLATAFORMA <- "demo_tel_plataforma"
out_dir <- arg_valor("out-dir", file.path(api_dir, "inst", "reference_projects", DT_SLUG))

# -----------------------------------------------------------------------------------------------------------
# Diseño
# -----------------------------------------------------------------------------------------------------------

# Base de contactos por región (N_h). Suma 4000.
DT_REGIONES <- c(Lima = 1520L, Norte = 960L, Sur = 720L, Centro = 520L, Oriente = 280L)
# Días de llamadas: lunes a sábado. El corte es el día 7 (lunes 16).
DT_DIAS <- as.Date(c("2026-11-09", "2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14",
                     "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19"))
DT_DIA_CORTE <- 7L
DT_CORTE <- DT_DIAS[[DT_DIA_CORTE]]
DT_SYNCED_AT <- "2026-11-16T23:30:00Z"
DT_RESPALDO_POR_REGION <- 80L
DT_META <- 400L

# Diez operadores y una supervisora. El código T es la cuenta de cada operador en la plataforma (en minúsculas);
# la hoja lo nombra por su nombre y la equivalencia confirmada de Monitoreo une las dos.
DT_EQUIPO <- data.frame(
  codigo = sprintf("T%02d", 1:10),
  nombre = c("Ana Flores", "Bruno Salazar", "Carla Mendoza", "Diego Paredes", "Elena Vargas",
             "Felipe Rojas", "Gabriela Tapia", "Hugo Quispe", "Julia Navarro", "Ines Cardenas"),
  region = c("Lima", "Lima", "Lima", "Norte", "Norte", "Sur", "Sur", "Centro", "Oriente", "Lima"),
  patron = c("muy productiva", "regular, con dos efectivas de la plataforma sin actualizar en la hoja",
             "no barre su lista", "cierra No contesta con uno o dos intentos", "regular",
             "muchos intentos y pocas efectivas", "regular", "el más productivo, con entrevistas muy cortas",
             "Oriente: números no válidos, libera respaldo", "declara efectivas que no llegaron a la plataforma"),
  stringsAsFactors = FALSE
)
DT_SUPERVISORA <- "Patricia Alvarado"

# Catálogo de Status del estudio (Material › Barrido › Status). `clase` es el vocabulario de la plantilla.
DT_STATUS <- list(
  list(codigo = "no_barrido", status = "No barrido", clase = "pendiente"),
  list(codigo = "efectiva", status = "Efectiva", clase = "efectiva"),
  list(codigo = "no_contesta", status = "No contesta", clase = "no_contacto"),
  list(codigo = "apagado", status = "Apagado", clase = "no_contacto"),
  list(codigo = "contactar_despues", status = "Contactar después", clase = "pendiente"),
  list(codigo = "informante_no_disponible", status = "Informante no disponible", clase = "pendiente"),
  list(codigo = "rechazo", status = "Rechazo", clase = "rechazo"),
  list(codigo = "numero_incorrecto", status = "Número incorrecto", clase = "invalido"),
  list(codigo = "fuera_de_servicio", status = "Fuera de servicio", clase = "invalido")
)

# El mismo vocabulario en familias de Monitoreo. Los id son los del modelo por defecto para que el normalizador
# no agregue reglas ajenas al estudio.
dt_state_rules <- function() {
  regla <- function(id, label, estado, valores, prioridad, stop = FALSE) {
    list(id = id, label = label, final_state = estado, priority = prioridad, outcome_values = as.list(valores),
         stop_contact = stop)
  }
  list(
    regla("valid_complete", "Efectiva", "complete", "Efectiva", 10L),
    regla("operational_pending", "Pendiente de llamada", "pending",
          c("No barrido", "Contactar después", "Informante no disponible"), 15L),
    regla("refusal", "Rechazo", "refusal", "Rechazo", 20L, TRUE),
    regla("non_effective_contact", "Sin contacto", "non_effective", c("No contesta", "Apagado"), 25L),
    regla("not_eligible", "Número no válido", "non_effective", c("Número incorrecto", "Fuera de servicio"), 30L, TRUE)
  )
}

# Resultado final de cada caso titular, por operador. Cada vector suma los casos que recibe el operador.
DT_ESTADOS <- c("Efectiva", "No contesta", "Apagado", "Contactar después", "Informante no disponible",
                "Rechazo", "Número incorrecto", "Fuera de servicio", "No barrido")
DT_PLAN <- list(
  T01 = c(36, 14, 6, 8, 4, 7, 4, 3, 8),
  T02 = c(24, 18, 8, 10, 3, 8, 5, 4, 10),
  T03 = c(6, 5, 2, 2, 0, 2, 1, 0, 72),
  T10 = c(22, 16, 7, 8, 4, 9, 4, 3, 15),
  T04 = c(20, 38, 10, 6, 4, 9, 6, 5, 15),
  T05 = c(24, 22, 8, 10, 5, 9, 6, 4, 24),
  T06 = c(10, 30, 10, 12, 6, 6, 4, 3, 3),
  T07 = c(22, 16, 6, 8, 4, 7, 4, 3, 14),
  T08 = c(52, 18, 6, 8, 4, 10, 5, 4, 18),
  T09 = c(14, 22, 14, 6, 5, 8, 22, 26, 8)
)
# Los 40 casos liberados del respaldo de Oriente, para T09.
DT_PLAN_RESPALDO <- c(2, 6, 2, 3, 1, 1, 2, 2, 21)
# Reparto de los titulares de cada región entre sus operadores (en el orden del sorteo).
DT_REPARTO <- list(Lima = c(T01 = 90L, T02 = 90L, T03 = 90L, T10 = 88L), Norte = c(T04 = 113L, T05 = 112L),
                   Sur = c(T06 = 84L, T07 = 84L), Centro = c(T08 = 125L), Oriente = c(T09 = 125L))

DT_OBSERVACIONES <- list(
  `No contesta` = c("Timbra y no contesta", "Buzón de voz", "Timbra y corta", ""),
  Apagado = c("Teléfono apagado en la mañana y en la tarde", ""),
  `Contactar después` = c("Pidió que lo llamen después de las 6 p. m.", "Está en el trabajo, llamar el sábado",
                          "Pidió que lo llamen la próxima semana"),
  `Informante no disponible` = c("Contestó un familiar; el usuario está de viaje", "Contestó la pareja; llamar en la noche"),
  Rechazo = c("No desea participar", "Dice que no tiene tiempo", "Colgó al presentar el estudio"),
  `Número incorrecto` = c("El número es de otra persona", "Número de un negocio"),
  `Fuera de servicio` = c("Mensaje de número fuera de servicio", "Mensaje de número no existe")
)

# -----------------------------------------------------------------------------------------------------------
# Base de contactos
# -----------------------------------------------------------------------------------------------------------

dt_nombre_completo <- function(n) {
  paste(sample(.PULSO_PII_NOMBRES, n, replace = TRUE), sample(.PULSO_PII_APELLIDOS, n, replace = TRUE),
        sample(.PULSO_PII_APELLIDOS, n, replace = TRUE))
}

dt_telefono <- function(i) sprintf("900 %03d %03d", i %/% 1000L, i %% 1000L)

dt_base_contactos <- function() {
  set.seed(DT_SEMILLA)
  region <- rep(names(DT_REGIONES), DT_REGIONES)
  n <- length(region)
  region <- region[sample.int(n)]
  n_tel <- sample(1:3, n, replace = TRUE, prob = c(0.45, 0.37, 0.18))
  numeros <- sample.int(899999L, sum(n_tel)) + 100000L
  pos <- cumsum(c(0L, n_tel[-n]))
  tel <- function(k) ifelse(n_tel >= k, dt_telefono(numeros[pos + k]), "")
  data.frame(
    `Código de usuario` = sprintf("U-%05d", seq_len(n)),
    Nombre = dt_nombre_completo(n),
    `Teléfono 1` = tel(1L), `Teléfono 2` = tel(2L), `Teléfono 3` = tel(3L),
    Región = region,
    Sexo = sample(c("Mujer", "Hombre"), n, replace = TRUE, prob = c(0.52, 0.48)),
    `Grupo de edad` = sample(c("18 a 29", "30 a 44", "45 a 59", "60 a más"), n, replace = TRUE,
                             prob = c(0.24, 0.31, 0.27, 0.18)),
    check.names = FALSE, stringsAsFactors = FALSE
  )
}

# -----------------------------------------------------------------------------------------------------------
# Ficha del estudio y Cálculo de muestra
# -----------------------------------------------------------------------------------------------------------

dt_declarar_estudio <- function(sid) {
  pasos <- list(
    estudio = list(nombre = DT_NOMBRE, codigo = "DEMO-TEL", cliente = "Cliente de demostración",
                   objetivo = "Medir la satisfacción de los usuarios del servicio con una muestra estratificada por región"),
    perfiles = list(list(tipo = "telefonico", canales = list("telefono"), diseno = "calc-muestra",
                         poblaciones = list(list(id = "usuarios", etiqueta = "Usuarios del servicio")))),
    etapa = "campo",
    ventana = list(inicio = format(DT_DIAS[[1]]), fin = format(DT_DIAS[[length(DT_DIAS)]]))
  )
  for (k in names(pasos)) {
    rev <- .planner_leer(session_get(sid))$revision
    .planner_declarar(sid, k, pasos[[k]], rev)
  }
}

dt_componente <- function() {
  list(
    actor = "Usuarios del servicio", actor_id = "usuarios", actor_categoria = "otros", canal_recojo = "telefonico",
    tecnica = "prob_estratificado", origen_tamano = "meta_contractual",
    marco = list(universo_bruto = 0L, marco_validado = 0L, marco_contactable = 0L, estado = "no_definido"),
    meta = list(tipo = "contractual", valor = DT_META),
    parametros = list(z = 1.96, p = 0.5, e = 0.05, deff = 1, oversample_pct = 0, tasa_respuesta = 0.4,
                      tasa_contacto = 1, tasa_elegibilidad = 1, n_minimo_estrato = 50L, asignacion = "proporcional")
  )
}

dt_calc_muestra <- function(sid, base) {
  path <- tempfile("base_contactos_", fileext = ".xlsx")
  on.exit(unlink(path), add = TRUE)
  openxlsx::write.xlsx(list(Contactos = base), path, overwrite = TRUE)
  meta <- save_upload(sid, "data", "base_contactos_usuarios.xlsx", readBin(path, "raw", file.size(path)))
  datos <- .cm_general_leer_marco(sid, meta$file_id, "")
  estudio <- calc_muestra_normalize_estudio(list(
    modo_trabajo = "diseno_validado", macro_familia = "estudio_propio",
    componentes = list(calc_muestra_normalize_componente(dt_componente())),
    workspace = .cm_workspace_para_familia("estudio_propio")
  ))
  cid <- estudio$componentes[[1]]$id
  dec <- calc_muestra_general_declarar_marco(estudio, NULL, cid, datos, file_id = meta$file_id, hoja = "",
                                            columnas = list(id = "Código de usuario", estrato = "Región"))
  estudio <- dec$estudio
  estudio$componentes[[1]]$resultado <- calc_muestra_calcular_componente(estudio$componentes[[1]])
  sel <- calc_muestra_general_seleccionar(estudio, dec$estado, cid, datos, metodo = "mas", semilla = DT_SEMILLA,
                                          reservas_por_estrato = DT_RESPALDO_POR_REGION)
  session_set(sid, "calc_muestra_estudio", estudio)
  session_set(sid, "calc_muestra_general", sel$estado)
  list(componente_id = cid, corrida = sel$corrida, resultado = estudio$componentes[[1]]$resultado,
       file_id = meta$file_id)
}

# -----------------------------------------------------------------------------------------------------------
# Hoja de barrido al cierre del día 7
# -----------------------------------------------------------------------------------------------------------

dt_intentos <- function(estado, codigo) {
  r <- function(v, p = NULL) if (length(v) == 1L) v else sample(v, 1L, prob = p)
  switch(estado,
    Efectiva = r(1:3, c(0.5, 0.3, 0.2)),
    `No contesta` = switch(codigo, T04 = r(1:2, c(0.8, 0.2)), T06 = r(7:12), r(4:6, c(0.5, 0.3, 0.2))),
    Apagado = switch(codigo, T04 = 1L, T06 = r(6:9), r(2:4)),
    `Contactar después` = if (identical(codigo, "T06")) r(5:9) else r(1:3),
    `Informante no disponible` = if (identical(codigo, "T06")) r(5:8) else r(2:4),
    Rechazo = r(1:2), `Número incorrecto` = 1L, `Fuera de servicio` = r(1:2),
    `No barrido` = 0L)
}

# Día del último intento. T03 dejó de llamar el día 3; el respaldo de Oriente entró el día 5.
dt_dia <- function(estado, codigo, intentos, respaldo) {
  if (identical(estado, "No barrido")) return(NA_integer_)
  desde <- if (respaldo) 5L else 1L
  hasta <- if (identical(codigo, "T03")) 3L else DT_DIA_CORTE
  if (intentos >= 4L) desde <- max(desde, min(hasta, 4L))
  dias <- desde:hasta
  if (length(dias) == 1L) dias else sample(dias, 1L)
}

# El correlativo de Pulso con el prefijo del estudio, como en los barridos reales ("MVH0001"). Con un número
# pelado de tres a seis cifras el motor sugiere reescribirlo con el prefijo de otro estudio (ver el reporte).
dt_cod <- function(n) sprintf("TEL%04d", as.integer(n))

dt_barrido <- function(corrida, base) {
  set.seed(DT_SEMILLA + 1L)
  u <- corrida$unidades
  u$region <- u$estrato
  # Muestra primero y respaldo después, por región en el orden de la base y por orden del sorteo (la plantilla
  # numera el "Cod pulso" en ese orden).
  u <- u[order(u$estado != "titular", match(u$region, names(DT_REGIONES)), u$orden), , drop = FALSE]
  u$cod <- seq_len(nrow(u))
  u$responsable <- ""
  u$codigo_op <- ""
  u$status <- "No barrido"
  u$plan <- ""
  for (reg in names(DT_REPARTO)) {
    idx <- which(u$estado == "titular" & u$region == reg)
    reparto <- DT_REPARTO[[reg]]
    stopifnot(sum(reparto) == length(idx))
    ops <- rep(names(reparto), reparto)
    for (op in names(reparto)) {
      mine <- idx[ops == op]
      estados <- rep(DT_ESTADOS, DT_PLAN[[op]])
      stopifnot(length(estados) == length(mine))
      u$status[mine] <- sample(estados)
      u$codigo_op[mine] <- op
    }
  }
  # Respaldo liberado en Oriente: los primeros 40 del lote, para T09; cada uno reemplaza a un titular de Oriente
  # con número no válido.
  resp_or <- which(u$estado == "reserva" & u$region == "Oriente" & u$lote_reserva <= 40L)
  u$status[resp_or] <- sample(rep(DT_ESTADOS, DT_PLAN_RESPALDO))
  u$codigo_op[resp_or] <- "T09"
  op_nombre <- stats::setNames(DT_EQUIPO$nombre, DT_EQUIPO$codigo)
  u$responsable <- ifelse(nzchar(u$codigo_op), unname(op_nombre[u$codigo_op]), "")
  invalidos <- which(u$estado == "titular" & u$region == "Oriente" & u$status %in% c("Número incorrecto", "Fuera de servicio"))
  reemplazados <- invalidos[seq_along(resp_or)]
  # Intentos y día del último intento.
  n <- nrow(u)
  u$intentos <- vapply(seq_len(n), function(i) as.integer(dt_intentos(u$status[[i]], u$codigo_op[[i]])), integer(1))
  u$dia <- vapply(seq_len(n), function(i) dt_dia(u$status[[i]], u$codigo_op[[i]], u$intentos[[i]], u$estado[[i]] == "reserva"), integer(1))
  b <- base[match(u$id, base[["Código de usuario"]]), , drop = FALSE]
  obs <- vapply(u$status, function(st) {
    opciones <- DT_OBSERVACIONES[[st]]
    if (is.null(opciones) || stats::runif(1) < 0.45) "" else sample(opciones, 1L)
  }, character(1), USE.NAMES = FALSE)
  tel_encuesta <- ifelse(u$status == "Efectiva",
                         ifelse(nzchar(b[["Teléfono 2"]]) & stats::runif(n) < 0.25, "Teléfono 2", "Teléfono 1"), "")
  reemplaza_a <- rep("", n); reemplazado_por <- rep("", n); se_reemplaza <- rep("", n)
  reemplaza_a[resp_or] <- dt_cod(u$cod[reemplazados])
  reemplazado_por[reemplazados] <- dt_cod(u$cod[resp_or])
  se_reemplaza[reemplazados] <- "Sí"
  se_reemplaza[u$estado == "titular" & u$status %in% c("Número incorrecto", "Fuera de servicio") & !seq_len(n) %in% reemplazados] <- "No"
  out <- data.frame(
    `Cod pulso` = dt_cod(u$cod),
    `Código de usuario` = u$id,
    Origen = ifelse(u$estado == "titular", "Muestra", "Backup"),
    Tanda = ifelse(u$estado == "titular", NA_integer_, as.integer(ceiling(u$lote_reserva / 40))),
    Nombre = b$Nombre,
    `Teléfono 1` = b[["Teléfono 1"]], `Teléfono 2` = b[["Teléfono 2"]], `Teléfono 3` = b[["Teléfono 3"]],
    Región = b$Región, Sexo = b$Sexo, `Grupo de edad` = b[["Grupo de edad"]],
    Responsable = u$responsable,
    Status = u$status,
    `Teléfono de la encuesta` = tel_encuesta,
    Intentos = ifelse(u$status == "No barrido", NA_integer_, u$intentos),
    Fecha = ifelse(is.na(u$dia), "", format(DT_DIAS[pmax(1L, u$dia)], "%d/%m/%Y")),
    `Observación` = ifelse(u$status == "No barrido", "", obs),
    `Reemplaza a` = reemplaza_a, `Reemplazado por` = reemplazado_por, `¿Se reemplaza con el Backup?` = se_reemplaza,
    check.names = FALSE, stringsAsFactors = FALSE
  )
  out$Tanda <- ifelse(is.na(out$Tanda), "", as.character(out$Tanda))
  out$Intentos <- ifelse(is.na(out$Intentos), "", as.character(out$Intentos))
  attr(out, "operador") <- u$codigo_op
  attr(out, "dia") <- u$dia
  out
}

# -----------------------------------------------------------------------------------------------------------
# Respuestas de la plataforma
# -----------------------------------------------------------------------------------------------------------

# Casos marcados a propósito; cada uno sale de una tabla y no del azar, para que el oráculo los nombre.
dt_marcas <- function(barrido) {
  set.seed(DT_SEMILLA + 2L)
  op <- attr(barrido, "operador")
  de <- function(codigo, status, n) {
    idx <- which(op == codigo & barrido$Status == status)
    sort(idx[sample.int(length(idx), n)])
  }
  list(
    sin_plataforma = de("T10", "Efectiva", 7L),
    tecleo_inexistente = c(de("T01", "Efectiva", 1L), de("T05", "Efectiva", 1L)),
    plataforma_sin_hoja = c(de("T02", "Contactar después", 2L), de("T05", "Contactar después", 1L)),
    enlace_distinto = de("T02", "Efectiva", 2L),
    enlace_codigo_escrito = de("T02", "No contesta", 2L),
    duplicada = de("T07", "Efectiva", 1L),
    sin_consentimiento = c(de("T06", "Rechazo", 2L), de("T09", "Rechazo", 2L)),
    cortas = de("T08", "Efectiva", 30L)
  )
}

dt_respuestas <- function(barrido, marcas) {
  set.seed(DT_SEMILLA + 3L)
  op <- attr(barrido, "operador")
  dia <- attr(barrido, "dia")
  op_nombre <- stats::setNames(DT_EQUIPO$nombre, DT_EQUIPO$codigo)
  filas <- list()
  cuenta_de <- stats::setNames(tolower(DT_EQUIPO$codigo), DT_EQUIPO$nombre)
  agregar <- function(caso, cod_escrito, cv, operador, fecha, segundos, consentimiento = "Sí", tipo = "Real", motivo = "efectiva") {
    cuenta <- if (operador %in% names(cuenta_de)) unname(cuenta_de[[operador]]) else "s01"
    filas[[length(filas) + 1L]] <<- list(caso = caso, CodPulso = cod_escrito, cv_id = cv, operador = operador, cuenta = cuenta,
                                         fecha = fecha, segundos = segundos, consentimiento = consentimiento,
                                         tipo_registro = tipo, motivo = motivo)
  }
  duracion <- function(codigo, corta = FALSE) {
    if (corta) return(sample(c(sample(150:290, 1L), sample(70:115, 1L)), 1L, prob = c(0.85, 0.15)))
    as.integer(round(stats::rnorm(1, if (identical(codigo, "T08")) 660 else 780, 140)))
  }
  enlace_general <- function() stats::runif(1) < 0.12
  efectivas <- which(barrido$Status == "Efectiva")
  for (i in efectivas) {
    if (i %in% marcas$sin_plataforma) next
    cod <- as.character(barrido[["Cod pulso"]][[i]])
    nombre <- unname(op_nombre[[op[[i]]]])
    fecha <- DT_DIAS[[dia[[i]]]]
    seg <- duracion(op[[i]], corta = i %in% marcas$cortas)
    if (i %in% marcas$tecleo_inexistente) {
      agregar(i, dt_cod(as.integer(sub("^TEL", "", cod)) + 3000L), "", nombre, fecha, seg, motivo = "codigo_inexistente")
    } else if (i %in% marcas$enlace_distinto) {
      j <- marcas$enlace_codigo_escrito[[match(i, marcas$enlace_distinto)]]
      agregar(i, as.character(barrido[["Cod pulso"]][[j]]), cod, nombre, fecha, seg, motivo = "enlace_distinto")
    } else {
      agregar(i, cod, if (enlace_general()) "" else cod, nombre, fecha, seg)
      if (i %in% marcas$duplicada) agregar(i, cod, cod, nombre, fecha, seg + 20L, motivo = "duplicada")
    }
  }
  for (i in marcas$plataforma_sin_hoja) {
    cod <- as.character(barrido[["Cod pulso"]][[i]])
    agregar(i, cod, cod, unname(op_nombre[[op[[i]]]]), DT_DIAS[[dia[[i]]]], duracion(op[[i]]), motivo = "plataforma_sin_hoja")
  }
  for (i in marcas$sin_consentimiento) {
    cod <- as.character(barrido[["Cod pulso"]][[i]])
    agregar(i, cod, cod, unname(op_nombre[[op[[i]]]]), DT_DIAS[[dia[[i]]]], sample(40:90, 1L), consentimiento = "No", motivo = "sin_consentimiento")
  }
  for (k in 1:3) {
    agregar(NA_integer_, "TEL0000", "", DT_SUPERVISORA, as.Date("2026-11-07"), sample(500:800, 1L), tipo = "Prueba", motivo = "prueba")
  }
  r <- do.call(rbind, lapply(filas, as.data.frame, stringsAsFactors = FALSE))
  r <- r[order(r$fecha, r$operador), , drop = FALSE]
  n <- nrow(r)
  inicio <- as.POSIXct(paste(format(r$fecha), "09:00:00"), tz = "America/Lima") + sample(0:32000, n, replace = TRUE)
  fin <- inicio + r$segundos
  envio <- fin + sample(20:240, n, replace = TRUE)
  out <- data.frame(
    start = format(inicio, "%Y-%m-%dT%H:%M:%S.000-05:00"),
    end = format(fin, "%Y-%m-%dT%H:%M:%S.000-05:00"),
    cv_id = r$cv_id,
    codigo_pulso = r$CodPulso,
    operador = r$operador,
    tipo_registro = r$tipo_registro,
    consentimiento = r$consentimiento,
    p01_satisfaccion_general = ifelse(r$consentimiento == "Sí", as.character(sample(1:5, n, TRUE, c(.06, .1, .24, .38, .22))), ""),
    p02_recomendaria = ifelse(r$consentimiento == "Sí", as.character(sample(0:10, n, TRUE)), ""),
    p03_canal_principal = ifelse(r$consentimiento == "Sí", sample(c("Oficina", "Teléfono", "Web", "Aplicativo"), n, TRUE), ""),
    `_id` = 410000L + seq_len(n),
    `_uuid` = sprintf("demo-tel-%04d", seq_len(n)),
    `_submission_time` = format(envio, "%Y-%m-%dT%H:%M:%S", tz = "UTC"),
    `_status` = "submitted_via_web",
    `_submitted_by` = r$cuenta,
    check.names = FALSE, stringsAsFactors = FALSE
  )
  rownames(out) <- NULL
  attr(out, "caso") <- r$caso
  attr(out, "motivo") <- r$motivo
  out
}

# -----------------------------------------------------------------------------------------------------------
# Monitoreo telefónico
# -----------------------------------------------------------------------------------------------------------

dt_fuentes <- function() {
  monitoreo_normalize_sources(list(
    list(id = DT_FUENTE_BARRIDO, kind = "google_sheets", role = "barrido", label = "Barrido telefónico",
         enabled = TRUE, integration_mode = "connected_read", dimensions = list(),
         sheet_binding = list(spreadsheet_id = "demo-barrido-telefonico", sheet_name = "Barrido", header_row = 1L,
                              range = "", last_read_at = DT_SYNCED_AT, snapshot_hash = "demo:barrido"),
         last_sync_at = DT_SYNCED_AT, last_sync_mode = "full", created_at = "2026-11-08T15:00:00Z"),
    list(id = DT_FUENTE_PLATAFORMA, kind = "kobo", role = "respuestas", label = "Encuesta de satisfacción",
         enabled = TRUE, integration_mode = "connected_read", dimensions = list(), asset_uid = "aDemoTelefonico2026",
         declared_person_code_var = "codigo_pulso",
         last_sync_at = DT_SYNCED_AT, last_sync_mode = "full", created_at = "2026-11-08T15:00:00Z")
  ))
}

dt_config <- function(datos, barrido, metas_region) {
  sexo_total <- table(barrido$Sexo[barrido$Origen == "Muestra"])
  meta_sexo <- round(DT_META * as.numeric(sexo_total) / sum(sexo_total))
  goals <- c(
    lapply(names(metas_region), function(r) list(filters = list(Región = r), meta = metas_region[[r]], caracter = "meta")),
    lapply(seq_along(sexo_total), function(k) list(filters = list(Sexo = names(sexo_total)[[k]]), meta = meta_sexo[[k]],
                                                   caracter = "referencial"))
  )
  # Cada operador entra a la plataforma con su cuenta (su código T en minúsculas): la equivalencia confirmada dice
  # quién es en la hoja. La cuenta de la supervisora queda sin par a propósito (sólo firma envíos de prueba).
  equivalencias <- lapply(seq_len(nrow(DT_EQUIPO)), function(i) list(kobo = tolower(DT_EQUIPO$codigo[[i]]), hoja = DT_EQUIPO$nombre[[i]]))
  spec <- list(
    objetivo_total = DT_META, start_var = "start", end_var = "end", duration_var = "",
    min_duration_seconds = 300L, max_duration_seconds = 3600L,
    supervision_n = 25L, supervision_seed = DT_SEMILLA,
    control_vars = list("Región", "Sexo"),
    goals = goals,
    strategy_phases = list(list(
      id = "campo-telefonico", stratum = "Usuarios del servicio", modality = "telefono", start_week = 1L, end_week = 2L,
      start_date = format(DT_DIAS[[1]]), end_date = format(DT_DIAS[[length(DT_DIAS)]]), client_report_weekday = "viernes",
      target_rule = "Cumplir la meta por región", kpi_focus = list("avance efectivo", "faltantes"), kpi_modules = list("progress")
    )),
    operational_model = list(
      cases = list(enabled = TRUE, case_id_var = "Cod pulso", person_label_var = "Nombre", status_var = "Status",
                   contact_vars = list("Teléfono 1", "Teléfono 2", "Teléfono 3"),
                   sensitive_vars = list("Nombre", "Teléfono 1", "Teléfono 2", "Teléfono 3"), roster_source = "barrido"),
      state_rules = dt_state_rules(),
      privacy = list(local_sensitive = TRUE, export_policy = "aggregate_or_redacted")
    ),
    monitoreo_profile = list(
      family = "telefonico", variant = "multi_actor", status = "active", route_selected = TRUE,
      status_from_rules = TRUE,
      platform_effective_filter = list(enabled = TRUE, variable = "consentimiento", values = list("Sí"),
                                       label = "Consentimiento informado", value_label = "Sí", source_kind = "kobo"),
      platform_test_filter = list(enabled = TRUE, variable = "tipo_registro", values = list("Prueba"),
                                  real_values = list("Real"), label = "Registro de prueba o real", value_label = "Prueba"),
      key_rules = list(universe_fields = list("Cod pulso"), response_fields = list("codigo_pulso", "cv_id"),
                       use_name_fallback = FALSE, automatic_detection = TRUE),
      alerts = list(no_answer_min_attempts = 4L, unassigned_cases_min = 3L, no_sweep_min_cases = 10L,
                    no_sweep_pct = 0.5, daily_effective_diff_min = 1L),
      sample_origin = list(column = "Origen", titular_values = list("Muestra"), reserva_values = list("Backup")),
      replacement_flag = list(column = "¿Se reemplaza con el Backup?", yes_values = list("Sí")),
      enumerator_equivalences = equivalencias
    )
  )
  cfg <- monitoreo_normalize_config(spec, datos)
  cfg$project_name <- DT_NOMBRE
  cfg$monitoreo_profile$status <- "active"
  cfg$monitoreo_profile$route_selected <- TRUE
  cfg$corte <- format(DT_CORTE)
  cfg
}

dt_monitoreo <- function(sid, barrido, respuestas, metas_region) {
  fuentes <- dt_fuentes()
  src <- function(id) Filter(function(f) identical(f$id, id), fuentes)[[1]]
  datos <- .monitoreo_bind_rows(list(
    .monitoreo_add_source_columns(barrido, src(DT_FUENTE_BARRIDO)),
    .monitoreo_add_source_columns(respuestas, src(DT_FUENTE_PLATAFORMA))
  ))
  cfg <- dt_config(datos, barrido, metas_region)
  dashboard <- monitoreo_build_dashboard(datos, cfg, include_reports = TRUE)
  # Mismo ensamblado que deja una sincronización (`monitoreo_sync_incremental.R`): datos, configuración, tablero y
  # los artefactos del corte (metadatos de fuente, reportes y modelos de gráficos).
  artefactos <- monitoreo_snapshot_artifacts(datos, cfg, sources = fuentes, dashboard = dashboard,
                                             synced_at = DT_SYNCED_AT, errors = list(), generated_at = DT_SYNCED_AT)
  if (!identical(artefactos$generation_status, "complete")) {
    stop("El corte de Monitoreo no quedó completo: revisa los errores de sus artefactos.", call. = FALSE)
  }
  session_set(sid, "monitoreo_sources", fuentes)
  session_set(sid, "monitoreo_config", cfg)
  session_set(sid, "monitoreo_snapshot", c(list(
    synced_at = DT_SYNCED_AT, data = datos, config = cfg, dashboard = dashboard,
    variables = monitoreo_variables(datos), errors = list()
  ), artefactos))
  list(datos = datos, cfg = cfg, dashboard = dashboard)
}

# Ronda 1 de supervisión: 10 % de las efectivas de la plataforma, por operador con mínimo 1.
dt_supervision <- function(sid) {
  ctx <- .monitoreo_supervision_contexto(sid)
  ronda <- .monitoreo_supervision_ronda_nueva(ctx$base, ctx$rondas, ctx$cfg, porcentaje = 10, semilla = DT_SEMILLA,
                                             ahora = DT_SYNCED_AT)
  .monitoreo_supervision_guardar_rondas(sid, c(ctx$rondas, list(ronda)))
  ronda
}

# -----------------------------------------------------------------------------------------------------------
# Material de campo
# -----------------------------------------------------------------------------------------------------------

dt_material <- function(sid, corrida) {
  camp <- collection_campaign_create(sid, "telefonica", "Barrido de usuarios 2026")
  cid <- camp$campaign$id %||% .MCAMP_TELEFONICA_ID
  cfg <- collection_telefonica_config_put(
    sid, campaign_id = cid, llave = "Código de usuario", estratos = list("Región", "Sexo", "Grupo de edad"),
    telefonos = 3L, reemplazo = TRUE, muestra = as.integer(corrida$corrida$n_titulares), backup = as.integer(corrida$corrida$n_reservas),
    responsables = as.list(DT_EQUIPO$nombre), status = DT_STATUS, expected_revision = 0L, observacion = "Observación"
  )
  plantilla <- collection_telefonica_plantilla(sid, cid)
  lotes <- monitoreo_supervision_lotes(.monitoreo_supervision_rondas_normalizar(session_get(sid)[["monitoreo_supervision_rondas"]]))
  sup <- collection_campaign_create(sid, "supervision", "Supervisión del lote 1", lote = lotes[[1]]$lote_id)
  list(campaign_id = cid, config = cfg, plantilla = plantilla, supervision_id = sup$campaign$id, lote = lotes[[1]])
}

# -----------------------------------------------------------------------------------------------------------
# Oráculo: conteo directo sobre la hoja y las respuestas, sin el motor
# -----------------------------------------------------------------------------------------------------------

dt_oraculo <- function(barrido, respuestas, marcas, metas_region, calc) {
  op <- attr(barrido, "operador")
  st <- barrido$Status
  barrido_ok <- st != "No barrido"
  intentos <- suppressWarnings(as.integer(barrido$Intentos))
  # Respuestas que cuentan: real, con consentimiento.
  valida <- respuestas$tipo_registro == "Real" & respuestas$consentimiento == "Sí"
  cods <- as.character(barrido[["Cod pulso"]])
  # El caso de cada respuesta: el del enlace si lo hay; si no, el código escrito.
  llave <- ifelse(nzchar(respuestas$cv_id), respuestas$cv_id, respuestas$codigo_pulso)
  caso <- match(llave, cods)
  completa <- rep(FALSE, nrow(barrido))
  completa[unique(caso[valida & !is.na(caso)])] <- TRUE
  fuera_de_base <- sum(valida & is.na(caso))
  repetidas <- sum(valida & !is.na(caso) & duplicated(caso))
  efectiva_hoja <- st == "Efectiva"
  no_final <- barrido_ok & st %in% c("No contesta", "Apagado", "Contactar después", "Informante no disponible")
  reintentable <- barrido_ok & st %in% c("No contesta", "Contactar después", "Informante no disponible")
  por_op <- lapply(DT_EQUIPO$codigo, function(codigo) {
    m <- op == codigo
    nc <- m & st == "No contesta"
    list(
      codigo = codigo, responsable = DT_EQUIPO$nombre[DT_EQUIPO$codigo == codigo],
      region = DT_EQUIPO$region[DT_EQUIPO$codigo == codigo],
      asignados = sum(m), barridos = sum(m & barrido_ok), no_barridos = sum(m & !barrido_ok),
      efectivas_hoja = sum(m & efectiva_hoja), efectivas_plataforma = sum(m & completa),
      conciliadas = sum(m & completa & efectiva_hoja),
      hoja_sin_plataforma = sum(m & efectiva_hoja & !completa), plataforma_sin_hoja = sum(m & completa & !efectiva_hoja),
      no_contesta = sum(nc), no_contesta_bajo_4 = sum(nc & intentos < 4L, na.rm = TRUE),
      promedio_intentos_no_contesta = if (any(nc)) round(mean(intentos[nc]), 2) else NA_real_,
      en_cola = sum(m & no_final), reintentos_bajos = sum(m & reintentable & intentos < 4L, na.rm = TRUE),
      ultimo_dia = if (any(m & barrido_ok)) format(DT_DIAS[[max(attr(barrido, "dia")[m & barrido_ok])]]) else ""
    )
  })
  region <- lapply(names(DT_REGIONES), function(r) {
    m <- barrido$Región == r
    ef <- sum(m & completa)
    list(region = r, meta = as.integer(metas_region[[r]]), efectivas = as.integer(ef),
         avance_pct = round(100 * ef / metas_region[[r]], 1), titulares = sum(m & barrido$Origen == "Muestra"),
         respaldo = sum(m & barrido$Origen == "Backup"), respaldo_asignado = sum(m & barrido$Origen == "Backup" & nzchar(barrido$Responsable)))
  })
  sexo <- lapply(sort(unique(barrido$Sexo)), function(x) list(sexo = x, efectivas = sum(barrido$Sexo == x & completa)))
  motivo <- attr(respuestas, "motivo")
  list(
    grano = "un caso del barrido (una fila por usuario de la muestra o del respaldo); efectiva = caso con una respuesta real y con consentimiento en la plataforma",
    corte = format(DT_CORTE), dia_de_campo = sprintf("%d de %d", DT_DIA_CORTE, length(DT_DIAS)),
    calculo = list(N = 4000L, n_objetivo = as.integer(calc$resultado$n_objetivo),
                   n_campo = as.integer(calc$corrida$corrida$n_titulares), respaldo = as.integer(calc$corrida$corrida$n_reservas),
                   por_region = lapply(calc$resultado$distribucion_estratos, function(d) {
                     list(region = d$estrato, N = as.integer(d$N), n = as.integer(d$n), n_campo = as.integer(d$n_campo))
                   })),
    barrido = list(casos = nrow(barrido), titulares = sum(barrido$Origen == "Muestra"), respaldo = sum(barrido$Origen == "Backup"),
                   barridos = sum(barrido_ok), no_barridos = sum(!barrido_ok),
                   no_barridos_sin_asignar = sum(!barrido_ok & !nzchar(barrido$Responsable)),
                   no_barridos_asignados = sum(!barrido_ok & nzchar(barrido$Responsable)),
                   por_status = as.list(table(st)[DT_ESTADOS])),
    plataforma = list(envios = nrow(respuestas), pruebas = sum(respuestas$tipo_registro == "Prueba"),
                      sin_consentimiento = sum(respuestas$consentimiento == "No"),
                      validas = sum(valida), fuera_de_base = as.integer(fuera_de_base), repetidas = as.integer(repetidas),
                      enlace_distinto = sum(motivo == "enlace_distinto")),
    efectivas = list(hoja = sum(efectiva_hoja), plataforma_con_caso = sum(completa),
                     conciliadas = sum(completa & efectiva_hoja), diario = sum(completa) + as.integer(fuera_de_base),
                     hoja_sin_plataforma = sum(efectiva_hoja & !completa), plataforma_sin_hoja = sum(completa & !efectiva_hoja),
                     meta = DT_META, avance_pct = round(100 * sum(completa) / DT_META, 1)),
    cola_insistencia = sum(no_final),
    por_operador = por_op,
    por_region = region,
    por_sexo = sexo,
    # Con todas las efectivas por la plataforma, las que no tienen caso se suman al diario y no generan el aviso
    # "Completas sin caso"; el envío duplicado sí se avisa.
    avisos_numerador = as.list(c(if (repetidas > 0L) "Respuestas repetidas"))
  )
}

# -----------------------------------------------------------------------------------------------------------
# Armado
# -----------------------------------------------------------------------------------------------------------

dt_direcciones <- function() {
  list(
    list(vista = "Ficha del estudio", direccion = "/?panel=estudio"),
    list(vista = "Cálculo: archivo del marco", direccion = "/calc-muestra?modo=marco-disponible&seccion=marco&pestana=marco-archivo"),
    list(vista = "Cálculo: estratos", direccion = "/calc-muestra?modo=marco-disponible&seccion=metodo&pestana=metodo-estratos"),
    list(vista = "Cálculo: selección aleatoria", direccion = "/calc-muestra?modo=marco-disponible&seccion=seleccion&pestana=seleccion-sorteo"),
    list(vista = "Cálculo: unidades seleccionadas", direccion = "/calc-muestra?modo=marco-disponible&seccion=seleccion&pestana=seleccion-unidades"),
    list(vista = "Material: configuración de la campaña telefónica", direccion = "/material-campo?modo=telefonica&seccion=casos&pestana=configuracion"),
    list(vista = "Material: plantilla del barrido", direccion = "/material-campo?modo=telefonica&seccion=barrido&pestana=plantilla"),
    list(vista = "Material: catálogo de Status", direccion = "/material-campo?modo=telefonica&seccion=barrido&pestana=status"),
    list(vista = "Material: supervisión del lote", direccion = "/material-campo?modo=supervision&campana=supervision.ronda-1&seccion=entrega&pestana=base"),
    list(vista = "Monitoreo: fuentes", direccion = "/monitoreo?modo=telefonico&seccion=insumos&pestana=fuentes"),
    list(vista = "Monitoreo: llave y filtros", direccion = "/monitoreo?modo=telefonico&seccion=insumos&pestana=llave"),
    list(vista = "Monitoreo: estados", direccion = "/monitoreo?modo=telefonico&seccion=insumos&pestana=estados"),
    list(vista = "Monitoreo: cuotas y calendario", direccion = "/monitoreo?modo=telefonico&seccion=modelo&pestana=cuotas"),
    list(vista = "Monitoreo: barrido", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=barrido"),
    list(vista = "Monitoreo: insistencia", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=insistencia"),
    list(vista = "Monitoreo: equipo", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=equipo"),
    list(vista = "Monitoreo: discrepancias", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=discrepancias"),
    list(vista = "Monitoreo: respuestas", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=respuestas"),
    list(vista = "Monitoreo: supervisión", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=supervision"),
    list(vista = "Monitoreo: avisos", direccion = "/monitoreo?modo=telefonico&seccion=control&pestana=avisos"),
    list(vista = "Monitoreo: avance por cuota", direccion = "/monitoreo?modo=telefonico&seccion=avance&pestana=cuotas"),
    list(vista = "Monitoreo: ritmo", direccion = "/monitoreo?modo=telefonico&seccion=avance&pestana=ritmo"),
    list(vista = "Monitoreo: entregas", direccion = "/monitoreo?modo=telefonico&seccion=avance&pestana=entregas")
  )
}

dt_construir <- function(out_dir) {
  t0 <- Sys.time()
  paso <- function(que) message(sprintf("[demo] %5.1f s  %s", as.numeric(difftime(Sys.time(), t0, units = "secs")), que))
  base <- dt_base_contactos()
  sid <- session_create()
  on.exit(session_delete(sid), add = TRUE)
  dt_declarar_estudio(sid)
  paso("Ficha del estudio declarada")
  calc <- dt_calc_muestra(sid, base)
  paso("Cálculo de muestra: marco declarado y selección aleatoria")
  metas_region <- vapply(calc$resultado$distribucion_estratos, function(d) as.integer(d$n), integer(1))
  names(metas_region) <- vapply(calc$resultado$distribucion_estratos, function(d) as.character(d$estrato), "")
  metas_region <- metas_region[names(DT_REGIONES)]
  barrido <- dt_barrido(calc$corrida, base)
  marcas <- dt_marcas(barrido)
  respuestas <- dt_respuestas(barrido, marcas)
  paso("Barrido y respuestas simulados")
  mon <- dt_monitoreo(sid, barrido, respuestas, metas_region)
  paso("Monitoreo: tablero construido")
  ronda <- dt_supervision(sid)
  paso("Monitoreo: ronda 1 de supervisión")
  material <- dt_material(sid, calc$corrida)
  paso("Material: campañas y plantilla")
  # El mismo precalentamiento que corre la app al abrir el proyecto (project_warmup.R): deja en la sesión los
  # tableros por alcance de Monitoreo, que viajan en el .pulso (decisión del dueño, 2026-07-23) y hacen que la
  # demostración abra sin recalcular.
  calor <- .project_warmup_monitoreo(sid)
  if (!identical(calor$status, "ready")) {
    stop(sprintf("El precalentamiento de Monitoreo no quedó listo (%s).", calor$status), call. = FALSE)
  }
  paso("Monitoreo: tableros por alcance precalentados")
  oraculo <- dt_oraculo(barrido, respuestas, marcas, metas_region, calc)
  oraculo$supervision <- list(ronda = 1L, porcentaje = 10, universo = as.integer(ronda$universo),
                              casos = nrow(ronda$casos), lote = material$lote$lote_id)
  oraculo$material <- list(campana = material$campaign_id, supervision = material$supervision_id,
                           muestra = as.integer(calc$corrida$corrida$n_titulares), respaldo = as.integer(calc$corrida$corrida$n_reservas),
                           plantilla_columnas = unlist(material$plantilla$columnas))

  dir.create(out_dir, recursive = TRUE, showWarnings = FALSE)
  destino <- file.path(out_dir, paste0(DT_SLUG, ".pulso"))
  if (file.exists(destino)) Sys.chmod(destino, mode = "0644")
  # Los módulos del proyecto se declaran: sin la lista, el Home los deduce del avance y Material de campo no
  # aparece en la barra (QA de la demo, 17/11), así que no se llegaba a la plantilla de barrido con clics.
  session_set(sid, "project_modules", list("calc-muestra", "material-campo", "monitoreo"))
  s <- session_get(sid); s$project_dirty <- TRUE; .session_env[[sid]] <- s
  build_pulso(sid, destino, project_name = DT_NOMBRE, allow_empty_overwrite = TRUE)
  hallazgos <- pulso_detectar_pii(destino)
  if (nrow(hallazgos)) {
    print(hallazgos)
    stop("El proyecto de demostración quedó con hallazgos de datos personales; no se publica.", call. = FALSE)
  }
  cobertura <- reference_project_cobertura(.reference_project_leer_state(destino))
  meta <- .reference_project_meta(DT_SLUG)
  manifest <- list(
    schema = REFERENCE_PROJECT_MANIFEST_SCHEMA,
    reference_project_schema = REFERENCE_PROJECT_SCHEMA,
    slug = DT_SLUG, title = meta$title, family = meta$family, aporta = meta$aporta, description = meta$description,
    anonimizado = FALSE, sintetico = TRUE,
    generador = "api/scripts/demo_campo_telefonico.R", semilla = DT_SEMILLA,
    project_sha256 = digest::digest(file = destino, algo = "sha256"),
    cobertura = as.list(cobertura),
    modulos_cubiertos = names(cobertura)[cobertura],
    canonical_flow = list("ficha_del_estudio", "calc_muestra_marco_disponible", "material_campo_telefonica",
                          "material_campo_supervision", "monitoreo_telefonico"),
    demo = list(
      estudio = list(nombre = DT_NOMBRE, codigo = "DEMO-TEL", cliente = "Cliente de demostración"),
      equipo = c(lapply(seq_len(nrow(DT_EQUIPO)), function(i) as.list(DT_EQUIPO[i, ])),
                 list(list(codigo = "S01", nombre = DT_SUPERVISORA, region = "", patron = "supervisora; firma los envíos de prueba"))),
      direcciones = dt_direcciones()
    ),
    oraculo = oraculo
  )
  writeLines(jsonlite::toJSON(manifest, auto_unbox = TRUE, pretty = TRUE, null = "null", digits = NA, na = "null"),
             file.path(out_dir, "reference-project.json"))
  Sys.chmod(destino, mode = "0444")
  invisible(list(path = destino, oraculo = oraculo, cobertura = cobertura, segundos = as.numeric(difftime(Sys.time(), t0, units = "secs")),
                 plantilla = material$plantilla, datos = mon$datos, cfg = mon$cfg, dashboard = mon$dashboard))
}

if (sys.nframe() == 0L) {
  r <- dt_construir(out_dir)
  cat(sprintf("[demo] %s: %.1f KB en %.1f s; barrido %d casos (%d barridos), %d envíos de la plataforma, %d efectivas con caso de %d\n",
              r$path, file.size(r$path) / 1024, r$segundos, r$oraculo$barrido$casos, r$oraculo$barrido$barridos,
              r$oraculo$plataforma$envios, r$oraculo$efectivas$plataforma_con_caso, r$oraculo$efectivas$meta))
}

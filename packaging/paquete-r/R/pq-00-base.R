# Piezas comunes de la capa pública: el objeto `estudio`, las comprobaciones de
# argumentos y el paso al motor. Todo nombre interno empieza con `.pq_` para no
# chocar con el motor de la aplicación, que viaja en el mismo paquete.

.pq_cache <- new.env(parent = emptyenv())

# --- Mensajes -----------------------------------------------------------------

.pq_error <- function(...) stop(paste0(...), call. = FALSE)
.pq_aviso <- function(...) warning(paste0(...), call. = FALSE)

.pq_lista <- function(x, max = 6L) {
  x <- as.character(x)
  extra <- length(x) - max
  if (extra > 0L) x <- c(x[seq_len(max)], paste0("y ", extra, " más"))
  paste(x, collapse = ", ")
}

.pq_plural <- function(n, uno, varios) paste(format(n, big.mark = ",", trim = TRUE), if (n == 1L) uno else varios)

# El motor escribe en pantalla y avisa de detalles de la aplicación. Aquí se
# callan, y un error del motor sale sin su código interno.
.pq_motor <- function(expr) {
  nulo <- file(nullfile(), open = "w")
  sink(nulo)
  on.exit({ sink(); close(nulo) }, add = TRUE)
  tryCatch(
    suppressMessages(suppressWarnings(force(expr))),
    error = function(e) .pq_error(.pq_texto_motor(conditionMessage(e)))
  )
}

.pq_texto_motor <- function(x) {
  x <- gsub("[\u00ab\u00bb]", "\"", x)
  x <- gsub("\u2014", "-", x)
  x
}

# --- Comprobaciones de argumentos ---------------------------------------------

.pq_estudio <- function(estudio) {
  if (!inherits(estudio, "estudio")) {
    .pq_error("El primer argumento debe ser un estudio, el que devuelve leer_estudio().")
  }
  estudio
}

.pq_parecidas <- function(x, opciones) {
  if (!length(opciones)) return(character())
  d <- utils::adist(x, opciones, ignore.case = TRUE)[1, ]
  opciones[order(d)][sort(d) <= max(2, nchar(x) %/% 3)]
}

# `variables` es siempre texto entre comillas. Un nombre mal escrito muestra
# los más parecidos.
.pq_variables <- function(estudio, variables, argumento = "variables", una = FALSE, minimo = 1L) {
  if (missing(variables) || is.null(variables)) {
    .pq_error("Falta `", argumento, "`: el nombre de la variable, entre comillas.")
  }
  if (!is.character(variables) || anyNA(variables)) {
    .pq_error("`", argumento, "` lleva nombres de variables entre comillas, por ejemplo \"edad\".")
  }
  variables <- unique(unname(variables))
  if (una && length(variables) != 1L) .pq_error("`", argumento, "` admite una sola variable en esta función.")
  if (length(variables) < minimo) .pq_error("`", argumento, "` necesita al menos ", minimo, " variables.")
  faltan <- setdiff(variables, names(estudio$datos))
  if (length(faltan)) {
    p <- utils::head(.pq_parecidas(faltan[1], names(estudio$datos)), 3L)
    .pq_error("La base no tiene ", if (length(faltan) == 1L) "la variable " else "las variables ", .pq_lista(faltan), ".",
              if (length(p)) paste0(" Parecidas a ", faltan[1], ": ", .pq_lista(p), "."))
  }
  variables
}

.pq_texto <- function(x, argumento, vacio = FALSE) {
  if (is.null(x) && vacio) return("")
  if (!is.character(x) || length(x) != 1L || is.na(x) || (!vacio && !nzchar(trimws(x)))) {
    .pq_error("`", argumento, "` debe ser un texto entre comillas.")
  }
  x
}

.pq_numero <- function(x, argumento, vacio = TRUE) {
  if (is.null(x) || (length(x) == 1L && is.na(x))) {
    if (vacio) return(NULL)
    .pq_error("Falta `", argumento, "`.")
  }
  if (!is.numeric(x) || length(x) != 1L) .pq_error("`", argumento, "` debe ser un número.")
  x
}

.pq_logico <- function(x, argumento) {
  if (!is.logical(x) || length(x) != 1L || is.na(x)) .pq_error("`", argumento, "` debe ser TRUE o FALSE.")
  x
}

.pq_opcion <- function(x, opciones, argumento) {
  if (length(x) != 1L) x <- x[1]
  if (!is.character(x) || !x %in% opciones) {
    .pq_error("`", argumento, "` admite ", paste0("\"", opciones, "\"", collapse = ", "), ".")
  }
  x
}

# El motivo es obligatorio: queda en el registro de decisiones.
.pq_motivo <- function(motivo) {
  if (missing(motivo) || is.null(motivo) || !is.character(motivo) || length(motivo) != 1L ||
      is.na(motivo) || !nzchar(trimws(motivo))) {
    .pq_error("Falta `motivo`: la justificación que queda en el registro, por ejemplo motivo = \"La ficha indica 21\".")
  }
  trimws(motivo)
}

# Ruta de salida. La extensión define el formato.
.pq_archivo <- function(archivo, extensiones) {
  if (missing(archivo) || is.null(archivo)) .pq_error("Falta `archivo`: la ruta del archivo de salida.")
  archivo <- path.expand(.pq_texto(archivo, "archivo"))
  ext <- tolower(tools::file_ext(archivo))
  if (!ext %in% extensiones) {
    .pq_error("`archivo` debe terminar en ", paste0(".", extensiones, collapse = ", "), ". Recibí \"", basename(archivo), "\".")
  }
  carpeta <- dirname(archivo)
  if (!dir.exists(carpeta)) .pq_error("La carpeta \"", carpeta, "\" no existe.")
  archivo
}

.pq_escrito <- function(estudio, archivo) {
  if (!file.exists(archivo)) .pq_error("No se pudo escribir \"", archivo, "\".")
  message("Archivo escrito: ", archivo)
  invisible(estudio)
}

# --- El formulario dentro del estudio -----------------------------------------
# Se guarda el .xlsx completo como bytes, así un estudio se puede guardar con
# saveRDS() y abrir en otra computadora. El motor lee archivos: se escribe una
# copia temporal por contenido y se reutiliza.

.pq_bytes <- function(ruta) readBin(ruta, "raw", n = file.info(ruta)$size)

.pq_ruta <- function(estudio) {
  clave <- digest::digest(estudio$formulario, algo = "xxhash64")
  ruta <- file.path(tempdir(), paste0("prosecnur-", clave, ".xlsx"))
  if (!file.exists(ruta)) writeBin(estudio$formulario, ruta)
  ruta
}

# Instrumento leído como lo lee Analítica o como lo lee Validación.
.pq_inst <- function(estudio, lectura = c("reporte", "limpieza")) {
  lectura <- match.arg(lectura)
  ruta <- .pq_ruta(estudio)
  clave <- paste(lectura, basename(ruta))
  if (is.null(.pq_cache[[clave]])) {
    .pq_cache[[clave]] <- .pq_motor(
      if (lectura == "reporte") reporte_instrumento(path = ruta) else leer_xlsform_limpieza(ruta, verbose = FALSE)
    )
  }
  .pq_cache[[clave]]
}

.pq_encuesta <- function(estudio) {
  s <- as.data.frame(.pq_inst(estudio)$survey)
  s <- s[!is.na(s$name) & nzchar(s$name) & s$name %in% names(estudio$datos), , drop = FALSE]
  s[!duplicated(s$name), , drop = FALSE]
}

.pq_tipo <- function(estudio, variables) {
  s <- .pq_encuesta(estudio)
  t <- as.character(s$type[match(variables, s$name)])
  t[is.na(t)] <- ""
  stats::setNames(t, variables)
}

.pq_lista_de <- function(estudio, variable) {
  s <- .pq_encuesta(estudio)
  l <- as.character(s$list_name[match(variable, s$name)])
  l[is.na(l)] <- ""
  l
}

.pq_etiqueta <- function(estudio, variables) {
  s <- .pq_encuesta(estudio)
  l <- as.character(s$label[match(variables, s$name)])
  cambios <- unlist(estudio$cfg$datos$variable_labels)
  if (length(cambios)) {
    m <- match(variables, names(cambios))
    l[!is.na(m)] <- cambios[m[!is.na(m)]]
  }
  ifelse(is.na(l) | !nzchar(l), variables, l)
}

# Opciones de una variable: código como nombre, etiqueta como valor.
.pq_opciones <- function(estudio, variable) {
  l <- .pq_lista_de(estudio, variable)
  if (!nzchar(l)) return(stats::setNames(character(), character()))
  ch <- as.data.frame(.pq_inst(estudio)$choices)
  ch <- ch[!is.na(ch$list_name) & ch$list_name == l & !is.na(ch$name), , drop = FALSE]
  o <- stats::setNames(as.character(ch$label), as.character(ch$name))
  cambios <- unlist(estudio$cfg$datos$value_labels[[variable]])
  if (length(cambios)) o[intersect(names(cambios), names(o))] <- cambios[intersect(names(cambios), names(o))]
  o
}

# Un código puede escribirse como código o con su etiqueta completa.
.pq_codigos <- function(estudio, variable, codigos, argumento = "codigos", libres = FALSE) {
  codigos <- trimws(as.character(unlist(codigos, use.names = FALSE)))
  codigos <- codigos[!is.na(codigos) & nzchar(codigos)]
  if (!length(codigos)) .pq_error("Falta `", argumento, "`: los códigos de las opciones.")
  o <- .pq_opciones(estudio, variable)
  if (!length(o)) return(codigos)
  por_etiqueta <- match(tolower(codigos), tolower(o))
  usar <- !codigos %in% names(o) & !is.na(por_etiqueta)
  codigos[usar] <- names(o)[por_etiqueta[usar]]
  malos <- setdiff(codigos, names(o))
  if (length(malos) && !libres) {
    .pq_error("\"", variable, "\" no tiene ", if (length(malos) == 1L) "la opción " else "las opciones ", .pq_lista(malos),
              ". Tiene ", .pq_lista(paste0(names(o), " (", o, ")"), 10L), ".")
  }
  unique(codigos)
}

# --- Construcción del estudio -------------------------------------------------

.pq_nuevo <- function(datos, formulario, nombre, filas = NULL, secciones = list(), avisos = list()) {
  estudio <- structure(list(
    nombre = nombre,
    datos = datos,
    filas = filas %||% seq_len(nrow(datos)),
    formulario = formulario,
    secciones = secciones,
    recibidos = nrow(datos),
    cfg = .analitica_default_config(),
    reglas = list(), omitidas = character(), revision = NULL,
    decisiones = list(),
    codificadas = character(), creadas = character(),
    indicadores = list(), origen = list(),
    avisos = avisos
  ), class = "estudio")
  estudio
}

# Una variable nueva entra a la base y al formulario con las funciones de la
# aplicación, junto a la variable de la que sale.
.pq_incorporar <- function(estudio, propias = list(), calculadas = list()) {
  meta <- list(variables_propias = propias, variables_calculadas = calculadas)
  datos <- .pq_motor(base_variables_materializar(estudio$datos, meta))
  ruta <- .pq_motor(base_variables_xls_path(.pq_ruta(estudio), meta))
  estudio$datos <- as.data.frame(datos, check.names = FALSE)
  estudio$formulario <- .pq_bytes(ruta)
  estudio
}

# De qué variables sale una que se creó, para avisar si aquellas se corrigen.
.pq_procede <- function(estudio, nombre, variables) {
  estudio$origen[[nombre]] <- intersect(variables, names(estudio$datos))
  estudio
}

.pq_desactualizadas <- function(estudio, variables) {
  salida <- character()
  repeat {
    nuevas <- names(Filter(function(o) any(o %in% c(variables, salida)), estudio$origen))
    if (!length(setdiff(nuevas, salida))) return(salida)
    salida <- union(salida, nuevas)
  }
}

.pq_nombre_libre <- function(estudio, nombre) {
  nombre <- .pq_texto(nombre, "variables")
  if (!grepl("^[A-Za-z_][A-Za-z0-9_]*$", nombre)) {
    .pq_error("\"", nombre, "\" no sirve como nombre de variable: empieza con una letra y usa letras, números y guion bajo, sin tildes ni espacios.")
  }
  if (nombre %in% names(estudio$datos)) .pq_error("La base ya tiene una variable \"", nombre, "\".")
  nombre
}

# Casos por número de fila del archivo recibido, o por el identificador de la
# columna `id` del caso cuando es texto.
.pq_filas <- function(estudio, casos) {
  if (is.numeric(casos)) {
    pos <- match(casos, estudio$filas)
    if (anyNA(pos)) .pq_error("No hay ", if (sum(is.na(pos)) == 1L) "un caso con la fila " else "casos con las filas ", .pq_lista(casos[is.na(pos)]), ".")
    return(pos)
  }
  if (is.character(casos)) {
    for (columna in .pq_columnas_id(estudio)) {
      pos <- match(casos, as.character(estudio$datos[[columna]]))
      if (!anyNA(pos)) return(pos)
    }
    .pq_error("No encontré ", .pq_lista(casos), " en las columnas que identifican al caso (", .pq_lista(.pq_columnas_id(estudio)), ").")
  }
  .pq_error("`casos` lleva números de fila, por ejemplo c(37, 90), o identificadores entre comillas.")
}

.pq_columnas_id <- function(estudio) {
  conocidas <- c("_uuid", "uuid", "_id", "id", "ID", "respondent_id", "codigo", "folio")
  columnas <- intersect(conocidas, names(estudio$datos))
  columnas[vapply(columnas, function(x) {
    v <- estudio$datos[[x]]
    !anyNA(v) && !anyDuplicated(v)
  }, NA)]
}

.pq_tabla <- function(...) {
  x <- data.frame(..., check.names = FALSE, stringsAsFactors = FALSE)
  row.names(x) <- NULL
  x
}

#' @export
print.estudio <- function(x, ...) {
  n <- nrow(x$datos)
  cat("Estudio \"", x$nombre, "\"\n", sep = "")
  cat("  Casos: ", format(n, big.mark = ","),
      if (n != x$recibidos) paste0(" de ", format(x$recibidos, big.mark = ","), " recibidos"), "\n", sep = "")
  cat("  Variables: ", ncol(x$datos), "\n", sep = "")
  for (s in names(x$secciones)) {
    cat("  Sección repetible: ", s, ", ", .pq_plural(nrow(x$secciones[[s]]), "registro", "registros"), ". Se lee con leer_estudio(seccion = \"", s, "\").\n", sep = "")
  }
  if (is.null(x$revision)) {
    cat("  Reglas: sin revisar. Usa revisar_reglas().\n")
  } else {
    h <- tabla_hallazgos(x)
    cat("  Reglas: ", nrow(x$revision$resumen), " revisadas, ", .pq_plural(nrow(h), "con casos", "con casos"), "\n", sep = "")
    if (nrow(h)) {
      p <- sum(h$pendientes > 0)
      cat("  Hallazgos: ", if (p) paste0(.pq_plural(p, "regla con casos por resolver", "reglas con casos por resolver"), ". Usa tabla_hallazgos().")
          else "todos resueltos", "\n", sep = "")
    }
  }
  if (length(x$decisiones)) cat("  Decisiones: ", length(x$decisiones), ". Usa tabla_decisiones().\n", sep = "")
  if (length(x$codificadas)) cat("  Variables codificadas: ", .pq_lista(x$codificadas), "\n", sep = "")
  if (length(x$creadas)) cat("  Variables creadas: ", .pq_lista(x$creadas), "\n", sep = "")
  if (length(x$indicadores)) cat("  Indicadores: ", .pq_lista(names(x$indicadores)), "\n", sep = "")
  if (!is.null(x$muestra)) cat("  Muestra: ", c(conglomerados = "por conglomerados", aleatoria = "aleatoria", no_probabilistica = "no probabilística")[[x$muestra$tipo]], "\n", sep = "")
  if (.pq_ponderado(x)) cat("  Ponderación: activa\n")
  invisible(x)
}

.pq_ponderado <- function(estudio) isTRUE(estudio$cfg$ponderacion$enabled)

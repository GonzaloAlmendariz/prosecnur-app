# =============================================================================
# Detector de PII: lo que no vive en un data.frame ni en un .xlsx
# =============================================================================
#
# `pulso_detectar_pii()` recorría solo los data.frame del estado y los .xlsx de
# `files/`. Dos lugares quedaban fuera, y en `acrconta` los dos traían correos
# reales con el gate en verde (comprobado el 9 dic 2026):
#
#   - Vectores de texto sueltos dentro de listas: los `values` de las variables
#     de Monitoreo y los `examples` de `source_metadata` copian valores de la
#     base (correos incluidos) sin pasar por un data.frame.
#   - Bases que no son Excel: un .sav, .dta o .csv en `files/` no se abría.
#
# En los textos sueltos solo se busca el correo. Un DNI o un celular sintético
# conserva la forma de 8 y 9 dígitos, y en listas aparecen identificadores de
# encuesta, de colector y marcas de tiempo con esa misma forma: marcarlos
# volvería el gate ruido. Las bases sí pasan por todos los patrones, igual que
# una hoja de Excel.

.PULSO_ANON_EXT_BASES <- c("sav", "zsav", "dta", "csv")

.pulso_anon_textos_sueltos <- function(x, ruta = "state", profundidad = 0L, acc = NULL) {
  # Se acumula en trozos y se une al final: concatenar en cada hoja era
  # cuadrático y un estado con geometrías grandes no terminaba.
  raiz <- is.null(acc)
  if (raiz) { acc <- new.env(parent = emptyenv()); acc$trozos <- list(); acc$n <- 0L }
  if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD || is.data.frame(x)) return(acc)
  if (is.character(x) || is.factor(x)) {
    v <- as.character(x)
    # Solo lo que puede llevar un correo: el resto no se guarda.
    v <- v[!is.na(v) & grepl("@", v, fixed = TRUE)]
    if (length(v)) {
      acc$n <- acc$n + 1L
      acc$trozos[[acc$n]] <- list(ruta = ruta, textos = v)
    }
  } else if (is.list(x) && length(x)) {
    nombres <- names(x)
    for (i in seq_along(x)) {
      etiqueta <- if (!is.null(nombres) && nzchar(nombres[[i]] %||% "")) nombres[[i]] else "[[]]"
      .pulso_anon_textos_sueltos(x[[i]], paste0(ruta, "/", etiqueta), profundidad + 1L, acc)
    }
  }
  if (raiz) {
    acc$textos <- unlist(lapply(acc$trozos, `[[`, "textos"), use.names = FALSE)
    acc$rutas <- unlist(lapply(acc$trozos, function(t) rep(t$ruta, length(t$textos))), use.names = FALSE)
  }
  acc
}

.pulso_anon_hallazgos_correos_sueltos <- function(datos, es_correo_permitido, max_ejemplos = 3L) {
  vacio <- data.frame(ruta = character(), columna = character(), tipo = character(),
                      n = integer(), ejemplo = character(), stringsAsFactors = FALSE)
  acc <- .pulso_anon_textos_sueltos(datos)
  if (!length(acc$textos)) return(vacio)
  patron <- "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}"
  hallados <- regmatches(acc$textos, gregexpr(patron, acc$textos, perl = TRUE))
  n_por_texto <- lengths(hallados)
  if (!any(n_por_texto > 0L)) return(vacio)
  correos <- unlist(hallados, use.names = FALSE)
  rutas <- rep(acc$rutas, n_por_texto)
  malos <- !es_correo_permitido(correos)
  if (!any(malos)) return(vacio)
  # Se agrupa por ruta sin los índices de lista, para que 30 variables con el
  # mismo problema den una fila y no treinta.
  grupo <- gsub("/\\[\\[\\]\\]", "", rutas[malos])
  partes <- split(correos[malos], grupo)
  do.call(rbind, lapply(names(partes), function(r) {
    data.frame(ruta = r, columna = "(texto suelto)", tipo = "correo",
               n = length(partes[[r]]),
               ejemplo = paste(utils::head(unique(partes[[r]]), max_ejemplos), collapse = " | "),
               stringsAsFactors = FALSE)
  }))
}

.pulso_anon_leer_base <- function(path) {
  ext <- tolower(tools::file_ext(path))
  tryCatch({
    if (ext %in% c("sav", "zsav")) return(as.data.frame(haven::zap_labels(haven::read_sav(path))))
    if (ext == "dta") return(as.data.frame(haven::zap_labels(haven::read_dta(path))))
    if (ext == "csv") return(utils::read.csv(path, colClasses = "character", check.names = FALSE,
                                             encoding = "UTF-8"))
    NULL
  }, error = function(e) {
    # Una base que no se puede leer no se da por limpia: se reporta como hallazgo.
    data.frame(base_ilegible = paste("no se pudo leer:", conditionMessage(e)),
               stringsAsFactors = FALSE)
  })
}

.pulso_anon_hallazgos_bases <- function(dir_files, registrar) {
  ilegibles <- data.frame(ruta = character(), columna = character(), tipo = character(),
                          n = integer(), ejemplo = character(), stringsAsFactors = FALSE)
  if (!dir.exists(dir_files)) return(ilegibles)
  for (p in list.files(dir_files, full.names = TRUE, recursive = TRUE)) {
    if (!tolower(tools::file_ext(p)) %in% .PULSO_ANON_EXT_BASES) next
    df <- .pulso_anon_leer_base(p)
    if (is.data.frame(df) && identical(names(df), "base_ilegible")) {
      ilegibles <- rbind(ilegibles, data.frame(ruta = basename(p), columna = "(archivo)",
                                               tipo = "base_ilegible", n = 1L,
                                               ejemplo = df$base_ilegible[[1]],
                                               stringsAsFactors = FALSE))
      next
    }
    if (is.data.frame(df)) registrar(df, basename(p))
  }
  ilegibles
}

# Catálogos de valores copiados de una columna personal. Monitoreo guarda, por
# variable, los primeros valores distintos (`values`) y unos ejemplos por fuente
# (`examples`). Si la data se anonimizó después de calcularlos, el catálogo
# conserva nombres, códigos y teléfonos reales aunque la tabla ya no los tenga:
# así estaba `acrconta` (9 dic 2026). La prueba es por pertenencia: todo valor
# de un catálogo de una variable personal tiene que existir en alguna tabla del
# estado, que es lo que el anonimizador sí recorre.
.PULSO_ANON_CLAVES_CATALOGO <- c("values", "examples")

.pulso_anon_valores_de_tablas <- function(datos) {
  acc <- new.env(parent = emptyenv())
  acc$trozos <- list()
  .pulso_anon_walk_dataframes(datos, function(df, ruta) {
    for (nm in names(df)) {
      col <- df[[nm]]
      if (is.character(col) || is.factor(col)) acc$trozos[[length(acc$trozos) + 1L]] <- unique(as.character(col))
    }
  }, ruta = "state")
  v <- unique(unlist(acc$trozos, use.names = FALSE))
  v[!is.na(v) & nzchar(v)]
}

.pulso_anon_hallazgos_catalogos <- function(datos, max_ejemplos = 3L) {
  vacio <- data.frame(ruta = character(), columna = character(), tipo = character(),
                      n = integer(), ejemplo = character(), stringsAsFactors = FALSE)
  conocidos <- NULL
  filas <- list()
  visitar <- function(x, ruta, profundidad) {
    if (profundidad > .PULSO_ANON_MAX_PROFUNDIDAD || is.data.frame(x) || !is.list(x)) return(invisible(NULL))
    nombre <- x[["name"]]
    if (is.character(nombre) && length(nombre) == 1L && !is.na(nombre) &&
        !is.na(.pulso_pii_clasificar_columna(nombre))) {
      for (clave in intersect(.PULSO_ANON_CLAVES_CATALOGO, names(x))) {
        v <- as.character(unlist(x[[clave]], use.names = FALSE))
        v <- v[!is.na(v) & nzchar(v)]
        if (!length(v)) next
        if (is.null(conocidos)) conocidos <<- .pulso_anon_valores_de_tablas(datos)
        ajenos <- setdiff(unique(v), conocidos)
        if (!length(ajenos)) next
        filas[[length(filas) + 1L]] <<- data.frame(
          ruta = gsub("/\\[\\[\\]\\]", "", ruta), columna = paste0(nombre, " (", clave, ")"),
          tipo = "catalogo_personal", n = length(ajenos),
          ejemplo = paste(utils::head(ajenos, max_ejemplos), collapse = " | "),
          stringsAsFactors = FALSE
        )
      }
    }
    nombres <- names(x)
    for (i in seq_along(x)) {
      etiqueta <- if (!is.null(nombres) && nzchar(nombres[[i]] %||% "")) nombres[[i]] else "[[]]"
      visitar(x[[i]], paste0(ruta, "/", etiqueta), profundidad + 1L)
    }
    invisible(NULL)
  }
  visitar(datos, "state", 0L)
  if (!length(filas)) return(vacio)
  out <- do.call(rbind, filas)
  # Una fila por ruta y variable, no una por cada entrada de la lista.
  stats::aggregate(n ~ ruta + columna + tipo, data = out, FUN = sum) |>
    merge(out[!duplicated(out[c("ruta", "columna")]), c("ruta", "columna", "ejemplo")],
          by = c("ruta", "columna"))
}

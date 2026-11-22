# Paquete de publicación del tablero (ADR 0151, sección 10; mínimo de casos, §7).
#
# `.tablero_paquete_armar(sid, destino)` escribe una carpeta que funciona sin
# servidor:
#
#   indice.json                    lista de archivos con su tamaño y el resumen
#   tablero.json                   el documento normalizado, con su schema, sin la nota
#                                  del expositor ni las preguntas excluidas
#   datos/<pagina>/todos.json      resultados sin filtro (todos los bloques con consulta)
#   datos/<pagina>/<var>=<cod>.json                     un filtro declarado
#   datos/<pagina>/<var1>=<cod1>+<var2>=<cod2>.json     dos filtros, si el documento lo permite
#                                                       (sin los cruces, que admiten un filtro)
#   recursos/<id>.<png|jpg>        cada imagen que cita el documento (logos; la imagen de un
#                                  paso es uno de ellos), copiada del archivo del proyecto
#                                  (dashboard_tablero_imagenes.R). Los polígonos llegan después
#   index.html, visor.js, ...      el visor compilado, solo si existe en el paquete instalado
#
# Los nombres salen de ids de página, nombres de variable y códigos; un carácter
# fuera de [A-Za-z0-9_-] se escribe como "~" más su código hexadecimal, así que
# el nombre es estable y no lleva texto libre. Cada archivo de datos declara
# además su página y su corte: el visor no tiene que leer el nombre.
#
# Los resultados son los de `.tablero_resolver_bloques` para ese estado, con el
# mínimo de casos ya aplicado: una celda suprimida viaja sin valor ni n.
#
# Al final, SIEMPRE y en este orden, corren dos comprobaciones sobre la carpeta
# escrita: la lista cerrada (`.tablero_paquete_verificar_lista`) y el detector
# de datos personales (`.tablero_paquete_detectar_pii`). Si cualquiera falla,
# la carpeta se borra y la función falla con su código. No hay opción para
# saltárselas.

TABLERO_PAQUETE_SCHEMA <- "paquete/v1"

# Tope de estados de filtro (sin filtro + uno + pares). Medido el 2026-11-20 en
# acnur_acg con una página de tres bloques (frecuencia, múltiple y cruce): cinco
# filtros cruzados dan 231 estados en 20 s, 0.086 s y 6.2 kB por estado y
# página, más unos 2 s de preparar la base. Con 1,000 estados una página son
# unos 90 s y 6 MB; más que eso ya no es un tablero que se revise a mano.
TABLERO_PAQUETE_MAX_ESTADOS <- 1000L

# --- Lista cerrada (ADR 0151 §10) ----------------------------------------------------

# Claves que pueden aparecer en un JSON del paquete.
TABLERO_PAQUETE_CLAVES <- c(
  # documento (tablero.json)
  "schema", "revision", "identidad", "titulo", "subtitulo", "tema", "cortes", "variables",
  "cruzar_dos", "minimo_casos", "suprimir", "insuficiente", "paginas", "id", "nombre", "icono",
  "bloques", "tipo", "posicion", "col", "fila", "ancho", "alto", "consulta", "medida", "cruce",
  "aspecto", "interaccion", "animacion",
  # documento ampliado (dashboard_tablero_modelo_capas.R)
  "logos", "alt", "paletas", "rotulos", "formas", "agrupaciones", "territorio", "nivel",
  "ambitos", "ubigeo", "filtro", "items", "comparar_total", "vistas", "recorridos", "estilo", "patron",
  "logo", "estudio", "fecha", "numero", "margen", "pasos", "maqueta", "foco", "foco_b", "item",
  "filtro_a", "filtro_b", "comparar", "titular", "apoyo", "nota", "puntos", "alinear", "enfasis",
  "anotaciones", "ancla", "ancla_fin", "lado", "dx", "dy", "construir", "transicion", "duracion", "tramo",
  "imagen", "imagen_alt", "division", "mapa_modo", "saltar_sin_cifra",
  # archivos de datos
  "pagina", "corte", "resultados", "bloque", "resultado", "variable", "codigo",
  # resultado de una consulta
  "ponderado", "escala", "orden_filas", "proporciones_suman_uno", "base", "avisos", "celdas",
  "etiqueta", "segmento_codigo", "segmento_etiqueta", "valor", "n", "denominador", "estado",
  "mensaje", "etiquetas", "casos", "codigos",
  # resultado con partes (dashboard_tablero_resolver_partes.R)
  "partes", "clave",
  # agrupaciones, promedio y comparación con el total (etapa E3)
  "grupos", "total", "valor_total", "diferencia", "base_tabla",
  # escalas confirmadas (dashboard_tablero_modelo_capas.R)
  "escalas", "confirmadas", "descartadas",
  # indice.json
  "generado", "visor", "resumen", "filtros", "estados", "completos", "base_insuficiente",
  "sin_publicar", "archivos", "ruta", "bytes", "peso_total_bytes", "carpetas", "recursos", "categorias",
  "archivo", "clase",
  # recursos del índice (dashboard_tablero_imagenes.R)
  "ext",
  # ficha técnica (dashboard_tablero_ficha.R)
  "ficha", "ponderacion", "modo", "columna", "n_efectivo", "deff", "campo", "inicio", "fin", "universo",
  "poblacion", "faltan",
  # modo de las cifras (dashboard_tablero_modo.R): documento y aviso de base pequeña
  "proteccion", "mostrar_casos", "umbral",
  # territorio de los mapas (dashboard_tablero_geo.R): resultado de un mapa y recursos/geo.json
  "cifra", "areas", "ubigeo", "base_pequena", "centro", "sin_area", "motivo", "procedencia", "fuente", "licencia",
  "vista", "estudio", "contorno", "anillos", "emparejadas", "geo"
)

# Contenedores libres del documento: sus claves las pone el analista (tema,
# aspecto, interacción, animación) en cualquier nivel. No se enumeran, pero
# tampoco pueden llevar un nombre de columna estructural.
.TABLERO_PAQUETE_CONTENEDORES_LIBRES <- c("tema", "aspecto", "interaccion", "animacion")

# Contenedores con claves del estudio: solo sus primeros niveles son libres
# (variables en rótulos, formas y agrupaciones; lista y código en paletas).
# Debajo vuelve a regir la lista cerrada.
.TABLERO_PAQUETE_CONTENEDORES_DE_CLAVES <- c(paletas = 2L, rotulos = 1L, formas = 1L, agrupaciones = 1L)

# Lo que el documento guarda y no viaja al paquete publicado: la nota del
# expositor de cada paso (material interno del analista; la nota de una
# anotación sí se ve en la lámina) y la lista de preguntas excluidas.
.tablero_paquete_documento_publico <- function(documento) {
  documento["excluidas"] <- NULL
  documento$recorridos <- lapply(documento$recorridos, function(r) {
    r$pasos <- lapply(r$pasos, function(p) { p["nota"] <- NULL; p })
    r
  })
  documento
}

# Nombres de columnas estructurales y de casos que nunca viajan como clave.
TABLERO_PAQUETE_CLAVES_PROHIBIDAS <- c(
  "_uuid", "uuid", "KEY", "key", "_id", "_index", "_parent_index", "_parent_table_name",
  "_submission_time", "_submitted_by", "_validation_status", "_status", "_notes", "_tags",
  "instanceID", "meta/instanceID", "deviceid", "subscriberid", "simserial", "phonenumber",
  "username", "start", "end", "today", "datos_base", "filas", "data", "respuestas"
)

# --- Datos personales ------------------------------------------------------------------

# Mismos patrones que `pulso_detectar_pii` (pulso_anonimizar_proyecto.R). Allí
# se aplican a un .pulso (descomprime `state.rds` y `files/`); aquí, a todos los
# valores de texto de los JSON del paquete. Una fecha compacta aaaammdd no es un
# documento (`.pulso_pii_solo_fechas_compactas`, el mismo criterio).
.TABLERO_PAQUETE_UUID <- "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
.TABLERO_PAQUETE_PII_PATRONES <- list(
  correo = "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
  celular_pe = "(?<![0-9])9[0-9]{8}(?![0-9])",
  dni_pe = "(?<![0-9])[0-9]{8}(?![0-9])"
)

# --- Primitivas ------------------------------------------------------------------------

.tablero_paquete_json <- function(x, path) {
  dir.create(dirname(path), recursive = TRUE, showWarnings = FALSE)
  txt <- jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", na = "null", digits = NA)
  writeLines(enc2utf8(as.character(txt)), path, useBytes = TRUE)
  invisible(path)
}

.tablero_paquete_leer <- function(path) {
  jsonlite::fromJSON(paste(readLines(path, warn = FALSE, encoding = "UTF-8"), collapse = "\n"),
                     simplifyVector = FALSE)
}

# Segmento de nombre de archivo estable: letras, dígitos, "_" y "-" tal cual;
# cualquier otro carácter como "~" y su código hexadecimal en UTF-8.
.tablero_paquete_segmento <- function(x) {
  bytes <- as.integer(charToRaw(enc2utf8(as.character(x))))
  partes <- vapply(bytes, function(b) {
    ch <- rawToChar(as.raw(b))
    if (b < 128L && grepl("^[A-Za-z0-9_-]$", ch)) ch else sprintf("~%02X", b)
  }, character(1))
  paste(partes, collapse = "")
}

.tablero_paquete_nombre_estado <- function(corte) {
  if (!length(corte)) return("todos.json")
  paste0(paste(vapply(corte, function(p) {
    paste0(.tablero_paquete_segmento(p$variable), "=", .tablero_paquete_segmento(p$codigo))
  }, character(1)), collapse = "+"), ".json")
}

.tablero_paquete_error <- function(status, code, mensaje, ...) {
  stop_api(status, code, mensaje, details = list(...))
}

# --- Estados de filtro -----------------------------------------------------------------

# Categorías de cada filtro declarado: las del instrumento y las observadas en
# la base (`.tablero_fuente_resumen`). Un filtro declarado que no sirve como
# corte es un error, no se salta.
.tablero_paquete_categorias <- function(fuente, documento) {
  resumen <- .tablero_fuente_resumen(fuente, documento$minimo_casos)
  por_var <- stats::setNames(resumen$variables, vapply(resumen$variables, `[[`, "", "variable"))
  declaradas <- as.character(unlist(documento$cortes$variables))
  out <- list()
  for (v in declaradas) {
    info <- por_var[[v]]
    if (is.null(info) || !isTRUE(info$sirve_como_corte)) {
      .tablero_paquete_error(400, "E_TABLERO_CORTE",
        sprintf("El filtro declarado '%s' no es una variable de respuesta única de la base analítica.", v),
        variable = v)
    }
    out[[v]] <- vapply(info$categorias, `[[`, "", "codigo")
  }
  out
}

#' Cada filtro declarado para el visor: el enunciado de su pregunta (el del
#' instrumento) y sus categorías, por código y con el rótulo
#' del instrumento (NA si el código no está en la lista de opciones: es un valor
#' de la base y no viaja). Sin número de casos. Son los mismos códigos que los
#' estados del paquete.
#' @keywords internal
.tablero_paquete_rotulos_filtros <- function(fuente, documento, categorias) {
  resumen <- .tablero_fuente_resumen(fuente, documento$minimo_casos)
  por_var <- stats::setNames(resumen$variables, vapply(resumen$variables, `[[`, "", "variable"))
  lapply(names(categorias), function(v) {
    rotulos <- stats::setNames(vapply(por_var[[v]]$opciones, `[[`, "", "etiqueta"),
                               vapply(por_var[[v]]$opciones, `[[`, "", "codigo"))
    list(variable = v, etiqueta = .tablero_enunciado(fuente, v),   # dashboard_tablero_plantillas.R
         categorias = lapply(categorias[[v]], function(cod) {
      list(codigo = cod, etiqueta = if (cod %in% names(rotulos)) unname(rotulos[[cod]]) else NA_character_)
    }))
  })
}

#' Estados de filtro del paquete: sin filtro, cada categoría de cada filtro y,
#' si el documento lo permite, cada par de categorías de dos filtros distintos.
#' @keywords internal
.tablero_paquete_estados <- function(categorias, cruzar_dos) {
  estados <- list(list())
  vars <- names(categorias)
  for (v in vars) for (cod in categorias[[v]]) estados[[length(estados) + 1L]] <- list(list(variable = v, codigo = cod))
  if (isTRUE(cruzar_dos) && length(vars) >= 2L) {
    pares <- utils::combn(vars, 2L, simplify = FALSE)
    for (par in pares) {
      for (c1 in categorias[[par[[1]]]]) for (c2 in categorias[[par[[2]]]]) {
        estados[[length(estados) + 1L]] <- list(list(variable = par[[1]], codigo = c1),
                                               list(variable = par[[2]], codigo = c2))
      }
    }
  }
  estados
}

#' Número de estados sin construirlos (para el tope).
#' @keywords internal
.tablero_paquete_contar_estados <- function(categorias, cruzar_dos) {
  k <- vapply(categorias, length, integer(1))
  total <- 1 + sum(k)
  if (isTRUE(cruzar_dos) && length(k) >= 2L) total <- total + sum(utils::combn(k, 2L, prod))
  as.integer(total)
}

# Ningún bloque ni página puede tabular o filtrar por una variable de texto
# abierto: sus "opciones" serían las respuestas escritas por las personas. Se
# miran las variables de la consulta, su segmento, sus ítems, su filtro fijo y el
# filtro fijo de la página.
.tablero_paquete_exigir_variables <- function(fuente, documento) {
  sv <- fuente$survey
  tipos <- stats::setNames(as.character(sv$type), as.character(sv$name))
  exigir <- function(vars, donde, ...) {
    for (v in vars) {
      t <- if (v %in% names(tipos)) tipos[[v]] else NA_character_
      if (is.na(t) || identical(.tablero_tipo_variable(fuente, v, t), "otra")) {
        .tablero_paquete_error(409, "E_TABLERO_PAQUETE_TEXTO",
          sprintf("%s usa '%s', que no es una pregunta de opciones ni numérica: no se publica.", donde, v),
          variable = v, ...)
      }
    }
  }
  for (p in documento$paginas) {
    if (!is.null(p$filtro)) exigir(p$filtro$variable, sprintf("El filtro de la página '%s'", p$id), pagina = p$id)
    for (b in p$bloques) {
      q <- b$consulta
      if (is.null(q)) next
      vars <- c(as.character(unlist(q$variables)), q$cruce,
                as.character(unlist(lapply(q$items, `[[`, "variables"))), q$filtro$variable)
      exigir(unique(vars), sprintf("El bloque '%s'", b$id), bloque = b$id)
    }
  }
  invisible(TRUE)
}

# Un cruce que se publica con algún filtro (del lector, si el documento declara
# filtros y el bloque responde, o fijo de su página o de su bloque) necesita que
# la base de Cruces tenga las mismas filas que la analítica
# (`.tablero_exigir_cruces_mismas_filas`). Si no, el paquete no se arma.
.tablero_paquete_exigir_cruces <- function(fuente, documento) {
  hay_filtros <- length(documento$cortes$variables %||% list()) > 0L
  for (p in documento$paginas) for (b in p$bloques) {
    q <- b$consulta
    if (is.null(q) || !identical(q$medida, "cruce") || is.null(q$cruce)) next
    fijos <- Filter(Negate(is.null), list(p$filtro, q$filtro))
    con_filtro <- length(fijos) > 0L || (hay_filtros && !isFALSE(q$cortes))
    if (!con_filtro) next
    fc <- .tablero_fuente_cruces(fuente, q$cruce)
    e <- tryCatch(.tablero_exigir_cruces_mismas_filas(fuente, fc, q$cruce, list(list(variable = "", codigo = ""))),
                  api_error = function(e) e)
    if (inherits(e, "api_error")) {
      .tablero_paquete_error(400, "E_TABLERO_CORTE",
        sprintf("El bloque '%s' no se publica. %s", b$id, e$message),
        bloque = b$id, pagina = p$id, segmento = q$cruce,
        casos_cruces = e$details$casos_cruces, casos_analitica = e$details$casos_analitica)
    }
  }
  invisible(TRUE)
}

# Bloques que se calculan en un estado: sin filtro, todos los que tienen
# consulta y la ficha técnica (dashboard_tablero_ficha.R); con filtro, los que
# responden a los filtros y no pasan el tope de dos variables entre el filtro fijo de la página, el del bloque, los del estado
# y el segmento de un cruce o de un promedio por segmento (`TABLERO_TOPE_VARIABLES`;
# el segmento cuenta aparte: un cruce admite un solo filtro, regla C3). Un filtro
# del estado sobre la variable de un filtro fijo no suma: rige el fijo. El visor sabe por el documento qué
# bloque no responde a qué estado.
.tablero_paquete_bloques_del_estado <- function(pagina, corte) {
  con <- Filter(function(b) !is.null(b$consulta), pagina$bloques)
  # La ficha técnica describe el estudio completo: va solo en el estado sin filtro.
  if (!length(corte)) return(Filter(function(b) !is.null(b$consulta) || .tablero_es_ficha(b), pagina$bloques))
  responden <- Filter(function(b) !isFALSE(b$consulta$cortes), con)
  Filter(function(b) {
    q <- b$consulta
    segmento <- if (q$medida %in% c("cruce", "promedio")) q$cruce else NULL
    filtros <- unique(c(pagina$filtro$variable, q$filtro$variable, vapply(corte, `[[`, "", "variable")))
    length(filtros) + length(segmento) <= TABLERO_TOPE_VARIABLES
  }, responden)
}

# --- Filas fuera del instrumento -----------------------------------------------------

# Una fila sin código es un valor que no está en la lista de opciones del
# instrumento: Frecuencias lo tabula con el valor tal cual como rótulo
# (`.frecuencias_preview_codigos` no le encuentra código). Puede ser texto
# escrito por una persona, así que en el paquete viaja sin rótulo, y el aviso
# `fila_sin_codigo` viaja sin la lista de esos valores. Las opciones de un
# "Otro" recodificado en Codificación sí tienen código y rótulo del
# instrumento adaptado: esas viajan.
# Un resultado con partes (dashboard_tablero_resolver_partes.R) se sanea parte
# por parte: cada una es un resultado completo con sus celdas y sus avisos. El
# total de comparación (`total`) es otro resultado y se sanea igual. Los grupos
# siempre tienen código (el id de la agrupación) y su rótulo es el del documento.
.tablero_paquete_sanear <- function(resultados) {
  lapply(resultados, .tablero_paquete_sanear_resultado)
}

.tablero_paquete_sanear_resultado <- function(r) {
  if (is.null(r)) return(r)
  r$celdas <- lapply(r$celdas, function(c) {
    if (is.na(c$codigo %||% NA_character_)) c$etiqueta <- NA_character_
    c
  })
  r$avisos <- lapply(r$avisos, function(a) {
    if (identical(a$codigo, "fila_sin_codigo")) a$etiquetas <- NULL
    a
  })
  if (!is.null(r$partes)) {
    r$partes <- lapply(r$partes, function(p) {
      p$resultado <- .tablero_paquete_sanear_resultado(p$resultado)
      p
    })
  }
  if (!is.null(r$total)) r$total <- .tablero_paquete_sanear_resultado(r$total)
  r
}

# --- Clasificación de un estado --------------------------------------------------------

# completo: al menos una celda publicable; base_insuficiente: ninguna publicable
# y alguna con base insuficiente; sin_publicar: todas suprimidas (o sin celdas).
# Las celdas de un resultado con partes están en sus partes; los grupos de las
# agrupaciones cuentan como celdas. El total de comparación no cuenta: es la
# cifra de otro estado (el que no tiene filtro).
.tablero_paquete_estados_celdas <- function(r) {
  c(vapply(r$celdas %||% list(), `[[`, "", "estado"),
    vapply(r$grupos %||% list(), `[[`, "", "estado"),
    unlist(lapply(r$partes %||% list(), function(p) .tablero_paquete_estados_celdas(p$resultado))))
}

.tablero_paquete_clase <- function(resultados) {
  estados <- unlist(lapply(resultados, .tablero_paquete_estados_celdas))
  if (any(estados == "publicable")) return("completo")
  if (any(estados == "base_insuficiente")) return("base_insuficiente")
  "sin_publicar"
}

# --- Verificación de la lista cerrada ---------------------------------------------------

# `libre`: dentro de un contenedor libre (todo nivel). `niveles`: cuántos
# niveles de claves del estudio quedan abiertos debajo de un contenedor de claves.
.tablero_paquete_claves_json <- function(x, ruta, libre = FALSE, niveles = 0L) {
  if (!is.list(x)) return(invisible(TRUE))
  nms <- names(x)
  if (!is.null(nms)) {
    for (k in nms) {
      abierta <- libre || niveles > 0L
      if (k %in% TABLERO_PAQUETE_CLAVES_PROHIBIDAS || (!abierta && !k %in% TABLERO_PAQUETE_CLAVES)) {
        .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
          sprintf("El paquete trae la clave '%s' en '%s', que no está en la lista de lo que puede viajar.", k, ruta),
          archivo = ruta, clave = k)
      }
      hijo_niveles <- if (niveles > 0L) niveles - 1L
                      else if (!libre && k %in% names(.TABLERO_PAQUETE_CONTENEDORES_DE_CLAVES))
                        .TABLERO_PAQUETE_CONTENEDORES_DE_CLAVES[[k]]
                      else 0L
      hijo_libre <- libre || (niveles == 0L && k %in% .TABLERO_PAQUETE_CONTENEDORES_LIBRES)
      .tablero_paquete_claves_json(x[[k]], ruta, hijo_libre, hijo_niveles)
    }
  } else {
    for (el in x) .tablero_paquete_claves_json(el, ruta, libre, niveles)
  }
  invisible(TRUE)
}

#' Comprueba que la carpeta solo tenga lo que el índice declara y que cada JSON
#' solo use claves de `TABLERO_PAQUETE_CLAVES`
#' @keywords internal
.tablero_paquete_verificar_lista <- function(destino) {
  indice_path <- file.path(destino, "indice.json")
  if (!file.exists(indice_path)) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA", "El paquete no tiene indice.json.",
                           archivo = "indice.json", clave = NA_character_)
  }
  indice <- .tablero_paquete_leer(indice_path)
  esperados <- c("indice.json", vapply(indice$archivos, function(a) as.character(a$ruta), character(1)))
  presentes <- list.files(destino, recursive = TRUE, all.files = TRUE, no.. = TRUE)
  extra <- setdiff(presentes, esperados)
  if (length(extra)) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("El paquete trae el archivo '%s', que no está en la lista de lo que puede viajar.", extra[[1]]),
      archivo = extra[[1]], clave = NA_character_)
  }
  faltan <- setdiff(esperados, presentes)
  if (length(faltan)) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("El índice declara '%s', que no está en la carpeta.", faltan[[1]]),
      archivo = faltan[[1]], clave = NA_character_)
  }
  carpetas <- list.dirs(destino, recursive = TRUE, full.names = FALSE)
  carpetas <- carpetas[nzchar(carpetas)]
  vacias_permitidas <- as.character(unlist(indice$carpetas))
  raiz_de_archivos <- unique(dirname(presentes))
  ajenas <- setdiff(carpetas, c(vacias_permitidas, raiz_de_archivos, "datos"))
  if (length(ajenas)) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("El paquete trae la carpeta '%s', que no está en la lista de lo que puede viajar.", ajenas[[1]]),
      archivo = ajenas[[1]], clave = NA_character_)
  }
  # Los archivos del visor son código compilado: se comprueban por nombre arriba,
  # no por claves.
  visor <- vapply(Filter(function(a) identical(a$clase, "visor"), indice$archivos), `[[`, "", "ruta")
  for (f in setdiff(presentes[grepl("\\.json$", presentes)], visor)) {
    .tablero_paquete_claves_json(.tablero_paquete_leer(file.path(destino, f)), f)
  }
  invisible(TRUE)
}

# --- Detector de datos personales -------------------------------------------------------

.tablero_paquete_textos <- function(x) {
  if (is.character(x)) return(x[!is.na(x)])
  if (is.list(x)) return(c(names(x), unlist(lapply(x, .tablero_paquete_textos), use.names = FALSE)))
  character(0)
}

#' Busca correos, celulares y documentos de identidad en todos los valores (y
#' claves) de texto de los JSON del paquete. Devuelve un data.frame de hallazgos.
#' @keywords internal
.tablero_paquete_detectar_pii <- function(destino) {
  hallazgos <- list()
  for (f in list.files(destino, pattern = "\\.json$", recursive = TRUE)) {
    v <- unique(.tablero_paquete_textos(.tablero_paquete_leer(file.path(destino, f))))
    # Un identificador que genera la app (el de una imagen, también dentro del nombre de
    # su archivo en recursos/) no es un dato personal aunque un tramo tenga 8 dígitos.
    v <- gsub(.TABLERO_PAQUETE_UUID, "", v, perl = TRUE)
    v <- v[nzchar(v)]
    if (!length(v)) next
    for (tipo in names(.TABLERO_PAQUETE_PII_PATRONES)) {
      hits <- grepl(.TABLERO_PAQUETE_PII_PATRONES[[tipo]], v, perl = TRUE)
      if (tipo == "dni_pe") hits <- hits & !.pulso_pii_solo_fechas_compactas(v)
      if (any(hits)) {
        hallazgos[[length(hallazgos) + 1L]] <- data.frame(archivo = f, tipo = tipo, n = sum(hits),
                                                          stringsAsFactors = FALSE)
      }
    }
  }
  if (!length(hallazgos)) return(data.frame(archivo = character(), tipo = character(), n = integer()))
  do.call(rbind, hallazgos)
}

.tablero_paquete_exigir_sin_pii <- function(destino) {
  h <- .tablero_paquete_detectar_pii(destino)
  if (nrow(h)) {
    # El detalle nombra archivo y tipo, nunca el valor encontrado.
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_PII",
      sprintf("El paquete no se entrega: '%s' trae un dato que parece personal (%s).", h$archivo[[1]], h$tipo[[1]]),
      hallazgos = lapply(seq_len(nrow(h)), function(i) list(archivo = h$archivo[[i]], tipo = h$tipo[[i]], n = h$n[[i]])))
  }
  invisible(TRUE)
}

# --- Visor -------------------------------------------------------------------------------

.tablero_paquete_visor_origen <- function() {
  dir <- system.file("visor", package = "prosecnurapp")
  if (!nzchar(dir) || !dir.exists(dir)) return(NULL)
  archivos <- list.files(dir, recursive = TRUE, all.files = FALSE)
  if (!length(archivos)) return(NULL)
  list(dir = dir, archivos = archivos)
}

# --- Imágenes ----------------------------------------------------------------------------

# Cada imagen que cita el documento, comprobada antes de escribir nada: un id que
# no es una imagen registrada del tablero, o cuyo archivo ya no está, falla con
# su causa (nunca se arma un paquete con un logo roto).
.tablero_paquete_imagenes_metas <- function(s, documento) {
  lapply(.tablero_imagenes_del_documento(documento), function(id) .tablero_imagen_meta(s, id, status = 409))
}

# Copia las imágenes a recursos/<id>.<ext> y devuelve su entrada del índice.
.tablero_paquete_imagenes <- function(metas, destino, registrar) {
  lapply(metas, function(meta) {
    archivo <- file.path("recursos", sprintf("%s.%s", .tablero_paquete_segmento(meta$file_id), meta$ext))
    if (!isTRUE(file.copy(meta$path, file.path(destino, archivo), overwrite = FALSE))) {
      .tablero_paquete_error(409, "E_TABLERO_IMAGEN_NO_EXISTE",
        sprintf("La imagen '%s' no se pudo copiar al paquete: vuelve a subirla.", meta$file_id),
        id = meta$file_id, archivo = archivo)
    }
    registrar(archivo, "recurso")
    list(id = meta$file_id, archivo = archivo, tipo = meta$tipo %||% NA_character_, ext = meta$ext,
         ancho = meta$ancho %||% NA_integer_, alto = meta$alto %||% NA_integer_)
  })
}

# --- Armado -------------------------------------------------------------------------------

#' Arma el paquete de publicación del tablero de la sesión en `destino`
#'
#' `destino` tiene que no existir o estar vacía. Si algo falla, la carpeta se
#' borra. Las comprobaciones de lista cerrada y de datos personales corren
#' siempre al final.
#' @return El índice escrito (lista).
#' @keywords internal
.tablero_paquete_armar <- function(sid, destino, progreso = NULL) {
  avanzar <- if (is.function(progreso)) progreso else function(...) invisible(NULL)
  documento <- .tablero_leer(session_get(sid))
  if (!length(documento$paginas)) {
    .tablero_paquete_error(409, "E_TABLERO_PAQUETE_VACIO", "El tablero no tiene páginas: no hay nada que publicar.")
  }
  if (dir.exists(destino) && length(list.files(destino, all.files = TRUE, no.. = TRUE))) {
    .tablero_paquete_error(409, "E_TABLERO_PAQUETE_DESTINO",
      "La carpeta de destino ya tiene archivos: el paquete se arma en una carpeta vacía.")
  }
  # Topes de partes de cada bloque (dashboard_tablero_resolver.R).
  .tablero_exigir_calculable_documento(documento)
  # Con lo que el documento declara: escalas confirmadas y segmentos de sus cruces.
  fuente <- .tablero_fuente_con_documento(.tablero_fuente(sid), documento)
  avanzar("base", percent = 10, message = "Base preparada")
  .tablero_paquete_exigir_variables(fuente, documento)
  # Un cruce que se publica con filtro exige que Cruces no quite filas de la base.
  .tablero_paquete_exigir_cruces(fuente, documento)
  # Cada código de cada agrupación existe en su pregunta, se use o no en un bloque.
  .tablero_agrupaciones_validar(fuente, documento$agrupaciones)   # dashboard_tablero_agrupaciones.R
  # Cada imagen citada es un archivo del proyecto que sigue ahí.
  imagenes <- .tablero_paquete_imagenes_metas(session_get(sid), documento)
  # Geometría de los mapas (dashboard_tablero_geo.R), comprobada antes de escribir nada.
  geo <- .tablero_geo_recurso(fuente, documento)
  categorias <- .tablero_paquete_categorias(fuente, documento)
  n_estados <- .tablero_paquete_contar_estados(categorias, documento$cortes$cruzar_dos)
  if (n_estados > TABLERO_PAQUETE_MAX_ESTADOS) {
    .tablero_paquete_error(409, "E_TABLERO_PAQUETE_TOPE",
      sprintf("El paquete tendría %d estados de filtro y el tope es %d. Quita la combinación de dos filtros o declara menos filtros.",
              n_estados, TABLERO_PAQUETE_MAX_ESTADOS),
      estados = n_estados, tope = TABLERO_PAQUETE_MAX_ESTADOS)
  }

  dir.create(destino, recursive = TRUE, showWarnings = FALSE)
  terminado <- FALSE
  # Cualquier fallo de aquí en adelante (incluidas las dos comprobaciones) borra la carpeta.
  on.exit(if (!terminado) unlink(destino, recursive = TRUE, force = TRUE), add = TRUE)

  archivos <- list()
  registrar <- function(ruta, clase) {
    archivos[[length(archivos) + 1L]] <<- list(ruta = ruta, clase = clase,
                                               bytes = as.integer(file.size(file.path(destino, ruta))))
  }
  .tablero_paquete_json(.tablero_paquete_documento_publico(documento), file.path(destino, "tablero.json"))
  registrar("tablero.json", "documento")

  estados <- .tablero_paquete_estados(categorias, documento$cortes$cruzar_dos)
  clases <- character(length(estados))
  por_estado <- vector("list", length(estados))
  total_archivos <- sum(vapply(documento$paginas, function(p) {
    sum(vapply(estados, function(corte) {
      !length(corte) || length(.tablero_paquete_bloques_del_estado(p, corte)) > 0L
    }, logical(1)))
  }, numeric(1)))
  hechos <- 0L
  for (p in documento$paginas) {
    for (i in seq_along(estados)) {
      corte <- estados[[i]]
      bloques <- .tablero_paquete_bloques_del_estado(p, corte)
      if (length(corte) && !length(bloques)) next
      res <- .tablero_paquete_sanear(
        .tablero_resolver_bloques(fuente, bloques, documento$cortes, corte, documento$minimo_casos, pagina = p,
                                  documento = documento))
      hechos <- hechos + 1L
      avanzar("estados", current = hechos, total = total_archivos,
              message = sprintf("Calculando estados: %d de %d", hechos, total_archivos))
      ruta <- file.path("datos", .tablero_paquete_segmento(p$id), .tablero_paquete_nombre_estado(corte))
      .tablero_paquete_json(list(
        pagina = p$id, corte = corte,
        resultados = lapply(names(res), function(id) list(bloque = id, resultado = res[[id]]))
      ), file.path(destino, ruta))
      registrar(ruta, "datos")
      por_estado[[i]] <- c(por_estado[[i]], res)
    }
  }
  clases <- vapply(por_estado, .tablero_paquete_clase, character(1))

  dir.create(file.path(destino, "recursos"), showWarnings = FALSE)
  recursos <- .tablero_paquete_imagenes(imagenes, destino, registrar)
  if (!is.null(geo)) {
    .tablero_paquete_json(geo, file.path(destino, "recursos", "geo.json"))
    registrar(file.path("recursos", "geo.json"), "recurso")
    recursos[[length(recursos) + 1L]] <- list(id = "geo", archivo = file.path("recursos", "geo.json"), tipo = "geo",
                                              ext = "json", ancho = NA_integer_, alto = NA_integer_)
  }
  visor <- .tablero_paquete_visor_origen()
  if (!is.null(visor)) {
    for (f in visor$archivos) {
      dir.create(dirname(file.path(destino, f)), recursive = TRUE, showWarnings = FALSE)
      file.copy(file.path(visor$dir, f), file.path(destino, f))
      registrar(f, "visor")
    }
  }

  indice <- list(
    schema = TABLERO_PAQUETE_SCHEMA,
    generado = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"),
    visor = !is.null(visor),
    resumen = list(
      paginas = length(documento$paginas),
      bloques = sum(vapply(documento$paginas, function(p) length(p$bloques), integer(1))),
      filtros = documento$cortes,
      categorias = .tablero_paquete_rotulos_filtros(fuente, documento, categorias),
      estados = length(estados),
      completos = sum(clases == "completo"),
      base_insuficiente = sum(clases == "base_insuficiente"),
      sin_publicar = sum(clases == "sin_publicar")
    ),
    carpetas = list("recursos"),
    recursos = recursos,
    archivos = archivos,
    # Sin contar indice.json, que no puede declarar su propio tamaño.
    peso_total_bytes = sum(vapply(archivos, `[[`, integer(1), "bytes"))
  )
  .tablero_paquete_json(indice, file.path(destino, "indice.json"))

  avanzar("lista", percent = 90, message = "Verificando la lista de lo que puede viajar")
  .tablero_paquete_verificar_lista(destino)
  avanzar("datos_personales", percent = 94, message = "Revisando datos personales")
  .tablero_paquete_exigir_sin_pii(destino)
  terminado <- TRUE
  indice
}

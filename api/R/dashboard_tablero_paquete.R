# Paquete de publicación del tablero (ADR 0151, sección 10; mínimo de casos, §7).
#
# `.tablero_paquete_armar(sid, destino)` escribe una carpeta que funciona sin
# servidor:
#
#   indice.json                    lista de archivos con su tamaño, el resumen y la lista de
#                                  opciones de cada pregunta del tablero (`.tablero_paquete_listas`)
#   tablero.json                   el documento normalizado, con su schema, sin la nota
#                                  del expositor ni las preguntas excluidas
#   datos/<pagina>/todos.json      bloques que el visor lee sin filtro (y la ficha técnica)
#   ficha.json                     la ficha técnica del estudio, si un recorrido tiene una
#                                  lámina de cierre o de metodología (dashboard_tablero_paquete_estudio.R)
#   datos/<pagina>/<var>=<cod>.json, <var1>=<cod1>+<var2>=<cod2>.json
#                                  un archivo por corte EFECTIVO que el visor pide
#                                  (`.tablero_paquete_plan`): los filtros fijos del bloque
#                                  y de la página más los del lector que el bloque acepta
#   datos/_comparar/<pagina>+<var>.json
#                                  "comparar por" del lector sin filtro (dashboard_tablero_paquete_comparar_pagina.R)
#   datos/_recorridos/<recorrido>/ gráficos propios de cada recorrido por estado, "comparar por"
#                                  y tarjeta de diferencias de cada escena (dashboard_tablero_paquete_escenas.R)
#   recursos/<id>.<png|jpg>        cada imagen que cita el documento (logos; la imagen de un
#                                  elemento de una escena es uno de ellos), copiada del archivo del proyecto
#                                  (dashboard_tablero_imagenes.R)
#   recursos/geo.json              los polígonos de las áreas, si hay mapas (dashboard_tablero_geo.R)
#   <cada JSON anterior>.js        la misma información para abrir el paquete desde el disco
#   recursos/<id>.<png|jpg>.js     cada imagen como data URI, para el mismo fin
#                                  (dashboard_tablero_paquete_recursos_js.R)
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
  "schema", "revision", "identidad", "titulo", "subtitulo", "elaborado_por", "por_encargo_de", "tema", "cortes", "variables",
  "cruzar_dos", "varias_opciones", "minimo_casos", "suprimir", "insuficiente", "paginas", "id", "nombre", "icono",
  "bloques", "tipo", "posicion", "col", "fila", "ancho", "alto", "consulta", "medida", "cruce",
  "aspecto", "interaccion", "animacion",
  # documento ampliado (dashboard_tablero_modelo_capas.R)
  "logos", "alt", "paletas", "rotulos", "formas", "agrupaciones", "territorio", "nivel",
  "ambitos", "ubigeo", "filtro", "items", "comparar_total", "vistas", "recorridos", "estilo", "paleta", "elaborado_por", "por_encargo_de", "patron",
  "logo", "estudio", "fecha", "numero", "margen", "pasos", "item", "comparar", "titular", "apoyo", "puntos",
  "alinear", "ancla", "ancla_fin", "lado", "dx", "dy", "tramo", "imagen", "division", "saltar_sin_cifra",
  # escenas de los recorridos (dashboard_tablero_escenas.R). La nota del expositor no viaja y
  # `nota` no está en la lista: si un cambio la dejara pasar, el paquete falla en lugar de publicarla.
  "graficos", "clase", "encuadre", "principal", "composicion", "antetitulo", "subtitulo", "lectura", "elementos", "vista", "forma",
  "texto", "autor", "lugar", "figura", "color", "caja", "x", "y", "resaltada", "movimiento", "llegada",
  "por_partes", "segundos",
  # forma y grupos guardados de un gráfico comparado, en cada entrada del encuadre
  # (dashboard_tablero_escenas_comparar.R)
  "comparar_forma", "comparar_grupos",
  # archivos de datos de los recorridos (dashboard_tablero_paquete_escenas.R)
  "recorrido", "escena",
  # comparaciones de una escena por vía y grupos enumerados (dashboard_tablero_paquete_comparar.R)
  "categorias_de_comparar", "via", "parte",
  # tarjeta de diferencias de una escena (documento y diferencias~<escena>.json; contrato E3, 21.3).
  # Sus líneas viajan como `lineas`; `p`, `p_ajustado` y `regla` no viajan.
  "diferencias", "otra", "etiqueta_otra", "por", "etiqueta_por", "omitidos", "estado_celda", "valor_otra",
  "resto", "veredicto", "direccion", "marca", "motivo_texto", "lineas",
  # archivos de datos
  "pagina", "corte", "resultados", "bloque", "resultado", "variable", "codigo",
  # resultado de una consulta
  "ponderado", "escala", "orden_filas", "proporciones_suman_uno", "base", "avisos", "celdas",
  "etiqueta", "segmento_codigo", "segmento_etiqueta", "valor", "n", "denominador", "estado",
  "mensaje", "etiquetas", "casos", "codigos",
  # resultado con partes y sus rótulos (dashboard_tablero_resolver_partes.R)
  "partes", "clave", "etiqueta_opcion",
  # agrupaciones, promedio y comparación con el total (etapa E3)
  "grupos", "total", "valor_total", "diferencia", "base_tabla",
  # escalas confirmadas (dashboard_tablero_modelo_capas.R)
  "escalas", "confirmadas", "descartadas",
  # indice.json
  "generado", "visor", "resumen", "entrega", "filtros", "estados", "completos", "base_insuficiente",
  "sin_publicar", "archivos", "ruta", "bytes", "peso_total_bytes", "carpetas", "recursos", "categorias",
  "archivo", "clase",
  # recursos del índice (dashboard_tablero_imagenes.R)
  "ext",
  # ficha técnica (dashboard_tablero_ficha.R)
  "ficha", "ponderacion", "modo", "columna", "n_efectivo", "deff", "campo", "inicio", "fin", "universo",
  "poblacion", "faltan",
  # ficha técnica única (estudio_ficha_tecnica.R): márgenes, confianza, muestra programada y deducidos
  "n_programado", "margen_diseno", "margen_logrado", "confianza", "componente", "deducidos",
  # modo de las cifras (dashboard_tablero_modo.R): documento y aviso de base pequeña
  "proteccion", "mostrar_casos", "umbral",
  # territorio de los mapas (dashboard_tablero_geo.R): resultado de un mapa y recursos/geo.json
  "cifra", "areas", "ubigeo", "base_pequena", "centro", "sin_area", "motivo", "procedencia", "fuente", "licencia",
  "vista", "estudio", "contorno", "anillos", "emparejadas", "geo",
  # provincia recortada de su departamento en un mapa por departamento (dashboard_tablero_geo_recorte.R)
  "parte_de",
  # orden de la lista y cuentas del territorio de un mapa; las opciones de cada área van en
  # `opciones` y, en recursos/geo.json, en `codigos` (dashboard_tablero_geo_areas.R)
  "orden", "cuentas", "opciones_en_mapa", "opciones_fuera", "areas_territorio", "areas_dibujadas",
  "areas_con_casos", "areas_con_cifra", "areas_base_pequena", "areas_excluidas", "umbral_base_pequena",
  # casos del territorio de un mapa: los de la base, los que caen en un área y los que quedan fuera con su
  # causa, cada uno `{motivo, casos, estado}` (dashboard_tablero_geo_casos.R)
  "casos_total", "casos_en_mapa", "casos_fuera", "casos_fuera_por_motivo",
  # zonas del territorio (dashboard_tablero_zonas.R): declaración, cifras de un mapa y contornos
  "zonas", "zona", "sin_zona",
  # áreas que nombra un aviso del mapa (`areas_sin_poligono`, `zonas_sin_poligono`): son códigos de área del INEI.
  # Sin esta clave, un mapa con un área sin contorno no se podía publicar.
  "ubigeos",
  # columna sin casos en modo aviso (dashboard_tablero_modo.R)
  "sin_casos",
  # lista de opciones de cada pregunta del tablero, en indice.json (`.tablero_paquete_listas`)
  "listas", "lista", "confirmada", "opciones", "no_sustantiva",
  # varias bases (dashboard_tablero_bases.R, dashboard_tablero_comparar_bases.R): la base viaja como código
  "bases", "predeterminada", "base_datos", "rotulo_base", "comparar_bases", "origen",
  # casos del estudio por base en indice.resumen (dashboard_tablero_paquete_estudio.R; la
  # ficha del estudio, ficha.json, usa las claves de la ficha técnica)
  "casos_por_base",
  # casos de cada estado del lector en indice.resumen (dashboard_tablero_paquete_casos.R)
  "casos_por_estado",
  # opciones a la vez de cada filtro (varias opciones, 2026-12-18)
  "opciones_a_la_vez",
  # avisos de dos bases: un cruce cuyos grupos no suman la base del total (dashboard_tablero_cruce_otra_base.R) y
  # una cifra con filtro cuya base no es la de Cruces (dashboard_tablero_base_de_cruces.R)
  "base_total", "base_grupos", "sin_respuesta", "base_analitica", "base_cruces",
  # casos de un cruce sin respuesta en la pregunta que lo parte, con `variable`, `casos`, `estado` y `motivo`
  # (dashboard_tablero_sin_respuesta.R)
  "sin_respuesta_en_cruce",
  # animación al comparar (dashboard_tablero_animacion.R). Va dentro de `tema`, que es un contenedor
  # libre; se nombra aquí porque sus valores son cerrados y tiene que viajar aunque `tema` deje de serlo.
  "animacion_comparar",
  # brecha entre grupos (dashboard_tablero_brecha.R): consulta y resultado
  "brecha", "calculo", "sentido", "filas", "porcentajes",
  # pregunta filtro con su subpregunta (dashboard_tablero_salto.R): consulta y resultado
  "salto", "subpregunta", "habilita", "habilitan", "fuera_del_salto", "texto_base",
  # panorama de públicos y fortalezas y alertas (dashboard_tablero_panorama.R, dashboard_tablero_fortalezas.R)
  "panorama", "indicador", "referencia", "mediana", "bajo", "preguntas", "extremos", "altas", "bajas", "intermedias",
  # panorama de varios públicos (dashboard_tablero_comparar_bases.R)
  "publicos",
  # total y línea por nivel (dashboard_tablero_lineas_nivel.R): consulta y resultado
  "lineas_nivel", "series", "niveles",
  # cobertura y participación (dashboard_tablero_cobertura.R): consulta y resultado
  "cobertura", "con_tasa", "con_meta", "padron", "padron_origen", "tasa", "meta", "meta_origen",
  # cortes del histograma en la consulta (dashboard_tablero_histograma.R)
  "tramos", "criterio",
  # pregunta de ordenamiento (dashboard_tablero_orden.R): lugares de cada opción y su puesto, promedio y mediana
  "lugares", "completo", "puesto", "promedio", "q1", "q3", "gana", "pares", "fila", "columna"
)

# Contenedores libres del documento: sus claves las pone el analista (tema,
# aspecto, interacción, animación) en cualquier nivel. No se enumeran, pero
# tampoco pueden llevar un nombre de columna estructural.
.TABLERO_PAQUETE_CONTENEDORES_LIBRES <- c("tema", "aspecto", "interaccion", "animacion")

# Contenedores con claves del estudio: solo sus primeros niveles son libres
# (base y variable en rótulos y agrupaciones; base, lista y código en paletas;
# base en escalas y territorio; variable en formas, en el origen de los
# filtros y en las opciones a la vez de cada filtro). Debajo vuelve a regir la lista cerrada. Las bases van como código
# (`b1`...; dashboard_tablero_paquete_bases.R).
.TABLERO_PAQUETE_CONTENEDORES_DE_CLAVES <- c(paletas = 3L, rotulos = 2L, formas = 1L, agrupaciones = 2L,
                                             escalas = 1L, territorio = 1L, origen = 1L,
                                             opciones_a_la_vez = 1L)

# Qué recorridos viajan (ninguno en el dashboard, uno en la entrega de un recorrido) lo decide
# `.tablero_documento_a_publicar` (dashboard_tablero_paquete_entrega.R), antes de calcular nada.

# Lo que el documento guarda y no viaja al paquete publicado: la nota del
# expositor de cada escena (material interno del analista; el texto de una
# anotación sí se ve), la lista de preguntas excluidas y la marca `publicar`
# de cada recorrido (todos los que viajan la tienen). Tampoco `cortes.comparar`: el visor
# descubre las preguntas de "Comparar por" por los archivos del índice.
.tablero_paquete_documento_publico <- function(documento) {
  documento["excluidas"] <- NULL
  if (is.list(documento$cortes)) documento$cortes["comparar"] <- NULL
  documento$recorridos <- lapply(documento$recorridos, function(r) {
    r["publicar"] <- NULL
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

# Claves que viajan solo debajo de su ruta de padres en el resultado (los últimos nombres que la contienen, sin contar
# los arreglos). "filas" son las de la brecha (dashboard_tablero_brecha.R, `brecha.filas`) y "claves", el orden de las
# preguntas de cada fila en una brecha de varias preguntas (`brecha.orden[].claves`, `.tablero_brecha_orden`). En
# cualquier otro lugar "filas" sigue prohibida y "claves" no está en la lista.
.TABLERO_PAQUETE_PERMITIDAS_BAJO <- list(filas = "brecha", claves = c("brecha", "orden"))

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
  # La misma precisión que las rutas del tablero (router_dashboard_tablero.R).
  txt <- jsonlite::toJSON(x, auto_unbox = TRUE, null = "null", na = "null", digits = TABLERO_JSON_DIGITOS)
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

# Nombre del archivo de un estado: "E2_sex=1+M5_district=ate.json". Un filtro con varias opciones las junta con comas,
# ordenadas por su forma escrita (orden de bytes, el mismo `sort()` del visor): "dep=07,15". Pares sueltos de una
# misma variable cuentan como un filtro con varias opciones.
.tablero_paquete_nombre_estado <- function(corte) {
  if (!length(corte)) return("todos.json")
  corte <- .tablero_corte_agrupar(corte)   # dashboard_tablero_resolver.R
  paste0(paste(vapply(corte, function(p) {
    cods <- vapply(.tablero_corte_codigos(p), .tablero_paquete_segmento, character(1))
    paste0(.tablero_paquete_segmento(p$variable), "=", paste(sort(unique(cods), method = "radix"), collapse = ","))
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

# Preguntas que usa el documento: las de cada consulta, su segmento, sus ítems y su
# filtro fijo, el filtro de cada página, los filtros declarados y la variable
# territorial. Sin territorio propio, la pregunta de lugar del estudio si la fuente la
# tiene (dashboard_tablero_geo_estudio.R): sus rótulos viajan igual que los del declarado.
.tablero_paquete_variables_usadas <- function(documento, fuente = NULL) {
  territorio <- documento$territorio
  if (is.null(territorio) && !is.null(fuente)) territorio <- .tablero_territorio_del_estudio(fuente)
  out <- c(as.character(unlist(documento$cortes$variables)), territorio$variable)
  # "Comparar por" y la tarjeta de diferencias de las escenas (dashboard_tablero_escenas.R).
  for (r in documento$recorridos %||% list()) for (e in r$pasos %||% list()) {
    d <- e$estado$diferencias
    out <- c(out, e$estado$comparar, d$variable, if (!identical(d$por, TABLERO_DIFERENCIAS_TOTAL)) d$por)
  }
  for (p in documento$paginas) {
    out <- c(out, p$filtro$variable)
    for (b in p$bloques) {
      q <- b$consulta
      if (is.null(q)) next
      out <- c(out, as.character(unlist(q$variables)), q$cruce,
               as.character(unlist(lapply(q$items, `[[`, "variables"))), q$filtro$variable, q$salto$subpregunta)
    }
  }
  unique(as.character(out))
}

#' Lista de opciones de cada pregunta que usa el tablero, para los colores por lista del visor
#'
#' La misma forma que arma la app (`listasDePreguntas` de paletas.ts), con las
#' opciones completas: por pregunta, el `list_name` de su lista, si se pinta como
#' escala (`.tablero_escala_pintada`), si el analista la confirmó y las opciones
#' de la lista en orden con código, rótulo del instrumento y la marca
#' `no_sustantiva` de `GET /fuente` (TRUE/FALSE en toda lista). Como en la app,
#' las opciones de una lista son las de su primera pregunta en el cuestionario que
#' tenga dos o más, y una lista de una sola opción no se lista (no hay nada que
#' distinguir por color). Sin número de casos. Orden: el del cuestionario.
#' @return Lista de `{variable, etiqueta, lista, escala, confirmada, opciones}`.
#' @keywords internal
.tablero_paquete_listas <- function(fuente, documento) {
  resumen <- .tablero_fuente_resumen(fuente, documento$minimo_casos)
  # Una pregunta excluida nunca viaja con su enunciado ni sus opciones, la use quien la use
  # (la escena que compara por ella ya detiene el armado con `comparar_no_aplica`).
  usadas <- setdiff(.tablero_paquete_variables_usadas(documento, fuente), .tablero_excluidas_de(documento))
  primera <- list()
  for (v in resumen$variables) {
    if (is.na(v$lista) || length(v$opciones) < 2L || !is.null(primera[[v$lista]])) next
    primera[[v$lista]] <- v
  }
  out <- list()
  for (v in resumen$variables) {
    if (!v$variable %in% usadas || is.na(v$lista) || is.null(primera[[v$lista]])) next
    origen <- primera[[v$lista]]
    out[[length(out) + 1L]] <- list(
      variable = v$variable,
      # Enunciado de la pregunta (el del instrumento, NA si no tiene): con él el visor nombra la
      # pregunta de "comparar por" aunque no sea un filtro declarado (`indice.resumen.categorias`
      # solo trae los declarados). Nunca el nombre de la columna (`.tablero_enunciado`).
      etiqueta = .tablero_enunciado(fuente, v$variable),
      lista = v$lista,
      escala = isTRUE(.tablero_escala_pintada(fuente, v$lista)),   # dashboard_tablero_resolver.R
      confirmada = .tablero_escala_confirmada(fuente, v$lista),
      opciones = lapply(origen$opciones, function(o) list(codigo = o$codigo, etiqueta = o$etiqueta,
                                                          no_sustantiva = o$no_sustantiva)))
  }
  out
}

#' Estados de filtro del paquete: sin filtro, cada categoría de cada filtro y,
#' si el documento lo permite, cada par de categorías de dos filtros distintos.
#' Con `topes` (`.tablero_paquete_opciones_a_la_vez`), además cada combinación de
#' 2 a `topes[[v]]` opciones de un filtro, sola y, si se cruzan dos, con cada
#' opción de otro filtro (`.tablero_paquete_estados_varias`).
#' @keywords internal
.tablero_paquete_estados <- function(categorias, cruzar_dos, topes = NULL) {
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
  c(estados, .tablero_paquete_estados_varias(categorias, cruzar_dos, topes))
}

#' Número de estados sin construirlos (para el tope).
#' @keywords internal
.tablero_paquete_contar_estados <- function(categorias, cruzar_dos, topes = NULL) {
  k <- vapply(categorias, length, integer(1))
  total <- 1 + sum(k)
  if (isTRUE(cruzar_dos) && length(k) >= 2L) total <- total + sum(utils::combn(k, 2L, prod))
  vars <- names(categorias)
  for (i in seq_along(vars)) total <- total + .tablero_paquete_estados_de_varias(k, i, topes[[vars[[i]]]] %||% 1L)
  as.integer(total)
}

# --- Varias opciones a la vez (hilo "Filtrar el Dashboard con varias opciones", 2026-12-18) ---------------------
#
# El visor no calcula: cada combinación de opciones que el lector puede elegir viaja en el paquete como un estado.
# Cada filtro admite hasta un número de opciones a la vez, repartido con la regla de `modelo/opcionesALaVez.ts` (el
# mismo número en la Vista previa y en el publicado):
#   - sin `cortes.varias_opciones` (lo enciende quien arma el tablero), una;
#   - con protección estricta, una (sumar opciones dejaría despejar por resta una cifra oculta);
#   - cada combinación de 2 o más opciones de un filtro es un estado, y un filtro con varias opciones se usa solo:
#     no se combina con otro filtro (once regiones de a dos con cada opción de otro filtro serían 55 por cada una);
#   - se sube el tope de todos los filtros a la par, de a uno y en el orden declarado, mientras los estados nuevos
#     quepan en TABLERO_PAQUETE_PRESUPUESTO_VARIAS y el total en el tope del paquete.

TABLERO_PAQUETE_PRESUPUESTO_VARIAS <- 300L

# Combinaciones de 2 a `m` opciones de `n`.
.tablero_paquete_combinaciones_hasta <- function(n, m) {
  j <- seq_len(min(m, n))
  j <- j[j >= 2L]
  if (!length(j)) return(0)
  sum(choose(n, j))
}

# Estados nuevos del filtro `i` con tope `m` (`k`: categorías de cada filtro, en orden): sus combinaciones, solas.
.tablero_paquete_estados_de_varias <- function(k, i, m) {
  .tablero_paquete_combinaciones_hasta(k[[i]], m)
}

#' Opciones a la vez de cada filtro del paquete
#'
#' @param categorias Categorías de cada filtro declarado, por variable, en el orden del documento.
#' @return Lista con nombre: variable -> entero (1 es una sola opción).
#' @keywords internal
.tablero_paquete_opciones_a_la_vez <- function(categorias, cruzar_dos, proteccion = "aviso", varias = TRUE) {
  vars <- names(categorias)
  k <- vapply(categorias, length, integer(1))
  topes <- rep(1L, length(vars))
  salida <- function() stats::setNames(as.list(topes), vars)
  if (!length(vars) || identical(proteccion, "estricta") || !isTRUE(varias)) return(salida())
  siempre <- .tablero_paquete_contar_estados(categorias, cruzar_dos)
  presupuesto <- max(0, min(TABLERO_PAQUETE_PRESUPUESTO_VARIAS, TABLERO_PAQUETE_MAX_ESTADOS - siempre))
  usado <- 0
  subio <- TRUE
  while (subio) {
    subio <- FALSE
    for (i in seq_along(vars)) {
      if (topes[[i]] >= k[[i]]) next
      extra <- .tablero_paquete_estados_de_varias(k, i, topes[[i]] + 1L) -
        .tablero_paquete_estados_de_varias(k, i, topes[[i]])
      if (usado + extra > presupuesto) next
      usado <- usado + extra
      topes[[i]] <- topes[[i]] + 1L
      subio <- TRUE
    }
  }
  salida()
}

# Estados con varias opciones de un filtro: sus combinaciones, solas (un filtro con varias opciones se usa solo).
.tablero_paquete_estados_varias <- function(categorias, cruzar_dos, topes) {
  if (is.null(topes)) return(list())
  vars <- names(categorias)
  out <- list()
  for (v in vars) {
    m <- min(topes[[v]] %||% 1L, length(categorias[[v]]))
    if (m < 2L) next
    combos <- unlist(lapply(2:m, function(j) utils::combn(categorias[[v]], j, simplify = FALSE)), recursive = FALSE)
    for (cc in combos) out[[length(out) + 1L]] <- list(.tablero_corte_par(v, as.character(cc)))   # dashboard_tablero_resolver.R
  }
  out
}

# Ningún bloque ni página puede tabular o filtrar por una variable de texto
# abierto: sus "opciones" serían las respuestas escritas por las personas. Se
# miran las variables de la consulta, su segmento, sus ítems, su filtro fijo y el
# filtro fijo de la página.
# Una columna que no está en el instrumento pero solo trae códigos numéricos (la clave
# de un repeat, como el código de cada persona responsable de la crianza) no es texto
# abierto: se puede usar en un filtro fijo y publicar.
.tablero_paquete_es_codigo <- function(fuente, v) {
  d <- fuente$data %||% fuente$datos
  if (is.null(d) || !(v %in% names(d))) return(FALSE)
  x <- as.character(d[[v]])
  x <- x[!is.na(x) & nzchar(trimws(x))]
  length(x) > 0L && all(grepl("^-?[0-9]+(\\.[0-9]+)?$", trimws(x)))
}

.tablero_paquete_exigir_variables <- function(fuente, documento) {
  sv <- fuente$survey
  tipos <- stats::setNames(as.character(sv$type), as.character(sv$name))
  exigir <- function(vars, donde, ...) {
    for (v in vars) {
      t <- if (v %in% names(tipos)) tipos[[v]] else NA_character_
      # Un texto abierto nunca pasa, aunque sus respuestas sean solo números (un teléfono).
      if ((is.na(t) || !grepl("^text", t)) && .tablero_paquete_es_codigo(fuente, v)) next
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
                as.character(unlist(lapply(q$items, `[[`, "variables"))), q$filtro$variable, q$salto$subpregunta)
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

# --- Qué archivo pide el visor ------------------------------------------------------
#
# El visor pide el resultado de cada bloque al archivo de su corte EFECTIVO
# (`frontend/src/features/dashboard/tablero/modelo/corteDeBloque.ts`,
# `corteDelBloque().aplica`, y `visor-tablero/origenPaquete.ts`, `rutaDeEstado`):
# los filtros fijos del bloque y de la página primero, luego los del lector que
# el bloque acepta, sin los que caen sobre una pregunta del propio bloque, con a
# lo más dos y uno solo si el bloque está partido por un segmento. El nombre del
# archivo ordena esos filtros por su lugar en `cortes.variables` (uno no
# declarado va al final, en su orden). Estas funciones son el mismo cálculo en R:
# el paquete escribe cada archivo con el nombre que el visor va a pedir. Las tres
# listas de tipos y las medidas con segmento se comparan con el frontend en
# test-dashboard-tablero-paquete.R.

# Tipos que no piden cifras (`SIN_DATOS` de corteDeBloque.ts).
.TABLERO_VISOR_SIN_DATOS <- c("texto", "imagen", "ficha_tecnica", "corte", "comparar")
# Tipos partidos por un segmento, `consulta.cruce` (`CON_SEGMENTO`).
.TABLERO_VISOR_CON_SEGMENTO <- c("cruce", "mapa_calor", "lineas", "dispersion")
# Tipos con la variable territorial como pregunta propia (`territorio: true` en catalogo.ts).
.TABLERO_VISOR_TERRITORIO <- c("mapa_cobertura", "mapa_resultado", "areas")
# Medidas que parten por `consulta.cruce` un bloque de otro tipo (`segmentoDe`).
.TABLERO_VISOR_MEDIDAS_CON_SEGMENTO <- c("cruce", "promedio")

#' Variable que parte el bloque en segmentos, o NULL (`segmentoDe` de corteDeBloque.ts)
#'
#' Un tipo partido por naturaleza (`CON_SEGMENTO`) usa su `cruce`; un tipo
#' territorial nunca (su segmento es la pregunta territorial, que ya es propia);
#' cualquier otro, si su medida es `cruce` o `promedio` y tiene `cruce`: es como
#' lo cuenta el resolver.
#' @keywords internal
.tablero_visor_segmento <- function(b) {
  q <- b$consulta
  if (b$tipo %in% .TABLERO_VISOR_CON_SEGMENTO) return(q$cruce)
  if (b$tipo %in% .TABLERO_VISOR_TERRITORIO) return(NULL)
  if (isTRUE(q$medida %in% .TABLERO_VISOR_MEDIDAS_CON_SEGMENTO)) q$cruce else NULL
}

.tablero_visor_propias <- function(b, territorio) {
  q <- b$consulta
  unique(c(as.character(unlist(q$variables)), q$salto$subpregunta, .tablero_visor_segmento(b),
           if (!is.null(territorio) && b$tipo %in% .TABLERO_VISOR_TERRITORIO) territorio$variable))
}

#' Filtros fijos que el visor aplica a un bloque: el del bloque y luego el de su
#' página, sin los que caen sobre una pregunta propia y sin repetir variable
#' @keywords internal
.tablero_visor_fijos <- function(b, pagina, territorio = NULL) {
  if (is.null(b$consulta) || b$tipo %in% .TABLERO_VISOR_SIN_DATOS) return(list())
  propias <- .tablero_visor_propias(b, territorio)
  out <- list()
  for (f in list(b$consulta$filtro, pagina$filtro)) {
    if (is.null(f) || f$variable %in% propias || f$variable %in% vapply(out, `[[`, "", "variable")) next
    out[[length(out) + 1L]] <- list(variable = f$variable, codigo = f$codigo)
  }
  out
}

#' Corte del bloque en el visor (`corteDelBloque` de corteDeBloque.ts)
#'
#' @param lector Filtros del lector (o de un paso), en el orden en que llegan.
#' @return `list(aplica, fijos, ignorados, propios)`. `ignorados` lleva `causa`
#'   (`no_responde`, `tope` o `sin_datos`).
#' @keywords internal
.tablero_visor_corte_del_bloque <- function(b, pagina, lector, territorio = NULL) {
  # Un filtro con varias opciones (pares sueltos de una variable o `codigos`) cuenta como uno para el tope.
  lector <- lapply(utils::head(.tablero_corte_agrupar(lector %||% list()), TABLERO_TOPE_VARIABLES),
                   function(f) .tablero_corte_par(f$variable, .tablero_corte_codigos(f)))
  if (is.null(b$consulta) || b$tipo %in% .TABLERO_VISOR_SIN_DATOS) {
    return(list(aplica = list(), fijos = list(), propios = list(),
                ignorados = lapply(lector, function(f) c(f, causa = "sin_datos"))))
  }
  fijos <- .tablero_visor_fijos(b, pagina, territorio)
  propias <- .tablero_visor_propias(b, territorio)
  responde <- !isFALSE(b$consulta$cortes)
  aplica <- fijos
  ignorados <- list()
  propios <- Filter(function(f) f$variable %in% propias, lector)
  for (f in lector) {
    if (f$variable %in% propias || f$variable %in% vapply(aplica, `[[`, "", "variable")) next
    if (!responde) ignorados[[length(ignorados) + 1L]] <- c(f, causa = "no_responde")
    else if (length(aplica) >= TABLERO_TOPE_VARIABLES) ignorados[[length(ignorados) + 1L]] <- c(f, causa = "tope")
    else aplica[[length(aplica) + 1L]] <- f
  }
  # Un bloque partido por un segmento admite un solo filtro.
  if (!is.null(.tablero_visor_segmento(b)) && length(aplica) >= 2L) {
    fuera <- aplica[-1]
    aplica <- aplica[1]
    for (f in fuera) {
      if (f$variable %in% vapply(fijos, `[[`, "", "variable")) next
      ignorados[[length(ignorados) + 1L]] <- c(f, causa = "tope")
    }
  }
  vars_aplica <- vapply(aplica, `[[`, "", "variable")
  list(aplica = aplica, fijos = Filter(function(f) f$variable %in% vars_aplica, fijos),
       ignorados = ignorados, propios = propios)
}

#' Filtros en el orden del nombre de archivo: por su lugar en `cortes.variables`;
#' uno no declarado al final, en su orden (`rutaDeEstado` de origenPaquete.ts)
#' @keywords internal
.tablero_visor_ordenar_corte <- function(corte, declaradas) {
  if (length(corte) < 2L) return(corte)
  idx <- match(vapply(corte, `[[`, "", "variable"), declaradas, nomatch = length(declaradas) + 1L)
  corte[order(idx, seq_along(corte))]
}

# El resolver de R cuenta el segmento por la medida (cruce o promedio con `cruce`),
# no por el tipo, y suma los fijos de página y de bloque. Si con ese conteo el
# bloque pasa de dos variables, no se calcula en ese archivo (`.tablero_corte_efectivo`
# fallaría). Un mapa o unas áreas aplican un solo filtro y no se miden así.
.tablero_paquete_cabe_en_r <- function(b, pagina, lector) {
  if (.tablero_geo_es_mapa(b)) return(TRUE)
  q <- b$consulta
  # La subpregunta de un salto lleva la respuesta que la habilita como fijo (dashboard_tablero_salto.R).
  fijos <- unique(c(pagina$filtro$variable, q$filtro$variable, if (!is.null(q$salto)) unlist(q$variables)))
  lect <- setdiff(vapply(lector, `[[`, "", "variable"), fijos)
  # Un bloque que compara bases cuenta la base como eje (decisión D3).
  seg <- if (length(q$comparar_bases %||% list())) "base_datos" else .tablero_segmento_de_consulta(q)   # dashboard_tablero_consulta_segmento.R
  length(unique(c(fijos, lect))) + length(seg) <= TABLERO_TOPE_VARIABLES
}

#' Plan del paquete: qué archivos de datos tiene cada página y qué bloques lleva cada uno
#'
#' Recorre cada estado del lector (sin filtro, uno y, si el documento lo permite,
#' dos) y cada bloque de cada página, y ubica el bloque en el archivo que el visor
#' le va a pedir (`.tablero_visor_corte_del_bloque`). Un archivo junta los bloques
#' que lo piden desde cualquier estado; un bloque se calcula una vez por archivo,
#' con la parte del lector de su corte efectivo (el resolver le vuelve a poner
#' sus fijos). La ficha técnica va en el archivo sin filtro. Cada página tiene
#' siempre su archivo sin filtro.
#'
#' @return `list(estados, paginas = [{pagina, archivos = [{nombre, corte, grupos = [{lector, bloques}]}]}],
#'   por_estado, omitidos)`. `por_estado[[i]]` dice, por página, qué archivo lee cada bloque en el estado `i`.
#'   `omitidos` lista los bloques que el visor pediría con más filtros de los que el
#'   resolver admite (`{pagina, bloque, corte}`): no viajan en ese archivo y se avisan.
#' @keywords internal
.tablero_paquete_plan <- function(documento, categorias, activa = NULL) {
  topes <- .tablero_paquete_opciones_a_la_vez(categorias, documento$cortes$cruzar_dos, documento$proteccion %||% "aviso",
                                              isTRUE(documento$cortes$varias_opciones))
  estados <- .tablero_paquete_estados(categorias, documento$cortes$cruzar_dos, topes)
  declaradas <- as.character(unlist(documento$cortes$variables))
  omitidos <- list()
  por_estado <- vector("list", length(estados))
  paginas <- lapply(documento$paginas, function(p) {
    archivos <- list()
    archivos[["todos.json"]] <- list(nombre = "todos.json", corte = list(), grupos = list(), ids = character(0))
    agregar <- function(nombre, corte, lector, id) {
      if (is.null(archivos[[nombre]])) archivos[[nombre]] <<- list(nombre = nombre, corte = corte, grupos = list(),
                                                                     ids = character(0))
      if (id %in% archivos[[nombre]]$ids) return(invisible())
      clave <- .tablero_paquete_nombre_estado(lector)
      g <- archivos[[nombre]]$grupos[[clave]] %||% list(lector = lector, bloques = character(0))
      g$bloques <- c(g$bloques, id)
      archivos[[nombre]]$grupos[[clave]] <<- g
      archivos[[nombre]]$ids <<- c(archivos[[nombre]]$ids, id)
    }
    for (i in seq_along(estados)) {
      corte <- estados[[i]]
      lee <- list()
      for (b in p$bloques) {
        if (is.null(b$consulta)) {
          if (!length(corte) && .tablero_es_ficha(b)) agregar("todos.json", list(), list(), b$id)
          next
        }
        # El territorio de la base del bloque (dashboard_tablero_paquete_bases.R).
        cb <- .tablero_visor_corte_del_bloque(b, p, corte, .tablero_territorio_del_bloque(documento, p, b, activa))
        aplica <- .tablero_visor_ordenar_corte(cb$aplica, declaradas)
        vars_fijos <- vapply(cb$fijos, `[[`, "", "variable")
        lector <- Filter(function(f) !f$variable %in% vars_fijos, aplica)
        nombre <- .tablero_paquete_nombre_estado(aplica)
        if (!.tablero_paquete_cabe_en_r(b, p, lector)) {
          ya <- any(vapply(omitidos, function(o) identical(o$bloque, b$id) && identical(o$nombre, nombre), logical(1)))
          if (!ya) omitidos[[length(omitidos) + 1L]] <<- list(pagina = p$id, bloque = b$id, corte = aplica, nombre = nombre)
          next
        }
        agregar(nombre, aplica, lector, b$id)
        lee[[b$id]] <- nombre
      }
      por_estado[[i]][[p$id]] <<- lee
    }
    list(pagina = p$id, archivos = unname(archivos))
  })
  list(estados = estados, paginas = paginas, por_estado = por_estado,
       omitidos = lapply(omitidos, function(o) { o$nombre <- NULL; o }))
}

#' Archivos de datos de un plan (rutas `datos/<pagina>/<estado>.json`)
#' @keywords internal
.tablero_paquete_plan_rutas <- function(plan) {
  unlist(lapply(plan$paginas, function(pg) {
    vapply(pg$archivos, function(a) file.path("datos", .tablero_paquete_segmento(pg$pagina), a$nombre), "")
  }))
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
# `padres`: los nombres que contienen a `x`, del más externo al más cercano (`.TABLERO_PAQUETE_PERMITIDAS_BAJO`).
# `bloque`: el id del bloque cuyo resultado se recorre (un elemento `{bloque, resultado}` de un archivo de datos), para
# que el error lo nombre (`nombrar`).
.tablero_paquete_claves_json <- function(x, ruta, libre = FALSE, niveles = 0L, padres = character(0),
                                         bloque = NA_character_, nombrar = NULL) {
  if (!is.list(x)) return(invisible(TRUE))
  nms <- names(x)
  if (!is.null(nms)) {
    if (is.na(bloque) && "resultado" %in% nms && is.character(x$bloque) && length(x$bloque) == 1L) bloque <- x$bloque
    for (k in nms) {
      abierta <- libre || niveles > 0L
      bajo <- .TABLERO_PAQUETE_PERMITIDAS_BAJO[[k]]
      bajo_su_padre <- !is.null(bajo) && length(padres) >= length(bajo) &&
        identical(utils::tail(padres, length(bajo)), bajo)
      prohibida <- k %in% TABLERO_PAQUETE_CLAVES_PROHIBIDAS && !bajo_su_padre
      if (prohibida || (!abierta && !bajo_su_padre && !k %in% TABLERO_PAQUETE_CLAVES)) {
        .tablero_paquete_error_clave(k, ruta, bloque, nombrar)
      }
      hijo_niveles <- if (niveles > 0L) niveles - 1L
                      else if (!libre && k %in% names(.TABLERO_PAQUETE_CONTENEDORES_DE_CLAVES))
                        .TABLERO_PAQUETE_CONTENEDORES_DE_CLAVES[[k]]
                      else 0L
      hijo_libre <- libre || (niveles == 0L && k %in% .TABLERO_PAQUETE_CONTENEDORES_LIBRES)
      .tablero_paquete_claves_json(x[[k]], ruta, hijo_libre, hijo_niveles, padres = c(padres, k), bloque = bloque,
                                   nombrar = nombrar)
    }
  } else {
    for (el in x) .tablero_paquete_claves_json(el, ruta, libre, niveles, padres = padres, bloque = bloque, nombrar = nombrar)
  }
  invisible(TRUE)
}

# Una clave que no cabe en la lista. Dentro del resultado de un bloque, el mensaje nombra el bloque y su página (lo
# que ve quien publica); la clave y el archivo van en los detalles. Fuera de un bloque, la clave y el archivo.
.tablero_paquete_error_clave <- function(k, ruta, bloque, nombrar) {
  nombre <- if (!is.na(bloque) && is.function(nombrar)) nombrar(bloque) else NA_character_
  mensaje <- if (!is.na(nombre)) sprintf("El bloque %s trae un dato que la publicación no admite.", nombre)
             else sprintf("El paquete trae la clave '%s' en '%s', que no está en la lista de lo que puede viajar.", k, ruta)
  .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA", mensaje, archivo = ruta, clave = k, bloque = bloque)
}

# Nombre de cada bloque del documento publicado: su título y su página o, sin título, su posición en la página
# ('"Diferencia por apoyo" de la página "Resumen"', '2 de la página "Resumen"').
.tablero_paquete_nombres_de_bloques <- function(documento) {
  out <- character(0)
  for (pg in documento$paginas %||% list()) {
    pagina <- trimws(as.character(pg$nombre %||% "")[1])
    de <- if (!is.na(pagina) && nzchar(pagina)) sprintf(" de la página \"%s\"", pagina) else ""
    bloques <- pg$bloques %||% list()
    for (i in seq_along(bloques)) {
      b <- bloques[[i]]
      titulo <- b$aspecto$titulo
      titulo <- if (is.character(titulo) && length(titulo) == 1L && nzchar(trimws(titulo))) trimws(titulo) else NA_character_
      out[[as.character(b$id)]] <- paste0(if (is.na(titulo)) as.character(i) else sprintf("\"%s\"", titulo), de)
    }
  }
  function(id) if (id %in% names(out)) out[[id]] else NA_character_
}

#' Comprueba que la carpeta solo tenga lo que el índice declara y que cada JSON
#' solo use claves de `TABLERO_PAQUETE_CLAVES`
#' @keywords internal
.tablero_paquete_verificar_lista <- function(destino) {
  indice_path <- file.path(destino, "indice.json")
  if (!file.exists(indice_path)) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA", "El archivo del tablero está incompleto. Vuelve a exportarlo desde Presentaciones.",
                           archivo = "indice.json", clave = NA_character_)
  }
  indice <- .tablero_paquete_leer(indice_path)
  esperados <- c("indice.json", "indice.js", vapply(indice$archivos, function(a) as.character(a$ruta), character(1)))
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
  ajenas <- setdiff(carpetas, c(vacias_permitidas, raiz_de_archivos, "datos", file.path("datos", TABLERO_PAGINA_RESERVADA)))
  if (length(ajenas)) {
    .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
      sprintf("El paquete trae la carpeta '%s', que no está en la lista de lo que puede viajar.", ajenas[[1]]),
      archivo = ajenas[[1]], clave = NA_character_)
  }
  # Los archivos del visor son código compilado: se comprueban por nombre arriba,
  # no por claves.
  visor <- vapply(Filter(function(a) identical(a$clase, "visor"), indice$archivos), `[[`, "", "ruta")
  .tablero_paquete_verificar_js(destino, presentes, visor)
  .tablero_paquete_verificar_casos_por_estado(indice)   # dashboard_tablero_paquete_casos.R
  documento <- if ("tablero.json" %in% presentes) .tablero_paquete_leer(file.path(destino, "tablero.json")) else list()
  nombrar <- .tablero_paquete_nombres_de_bloques(documento)
  for (f in setdiff(presentes[grepl("\\.json$", presentes)], visor)) {
    .tablero_paquete_claves_json(.tablero_paquete_leer(file.path(destino, f)), f, nombrar = nombrar)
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
    # Sin sus metadatos (ubicación, autor, textos), con los mismos píxeles (dashboard_tablero_imagenes_metadatos.R).
    .tablero_paquete_escribir_imagen(meta, destino, archivo)
    registrar(archivo, "recurso")
    # Su copia .js, para abrir el paquete desde el disco (dashboard_tablero_paquete_recursos_js.R).
    registrar(.tablero_paquete_escribir_js_recurso(destino, archivo), "js")
    list(id = meta$file_id, archivo = archivo, tipo = meta$tipo %||% NA_character_, ext = meta$ext,
         ancho = meta$ancho %||% NA_integer_, alto = meta$alto %||% NA_integer_)
  })
}

# --- Tope de estados ------------------------------------------------------------------

#' Falla con E_TABLERO_PAQUETE_TOPE si los estados del lector pasan el tope
#'
#' La causa va en `details`: cuántos estados serían, el tope, cuántas categorías
#' tiene cada filtro y si se cruzan dos.
#' @keywords internal
.tablero_paquete_exigir_tope <- function(categorias, cruzar_dos) {
  n_estados <- .tablero_paquete_contar_estados(categorias, cruzar_dos)
  if (n_estados > TABLERO_PAQUETE_MAX_ESTADOS) {
    .tablero_paquete_error(409, "E_TABLERO_PAQUETE_TOPE",
      sprintf("El paquete tendría %d estados de filtro y el tope es %d. Quita la combinación de dos filtros o declara menos filtros.",
              n_estados, TABLERO_PAQUETE_MAX_ESTADOS),
      estados = n_estados, tope = TABLERO_PAQUETE_MAX_ESTADOS, cruzar_dos = isTRUE(cruzar_dos),
      filtros = lapply(names(categorias), function(v) list(variable = v, categorias = length(categorias[[v]]))))
  }
  invisible(n_estados)
}

# --- Copias .js para abrir el paquete desde el disco --------------------------------------
#
# Un navegador no deja leer con `fetch` un archivo abierto desde el disco (`file://`).
# El visor entonces carga `<ruta>.js` con un `<script>` y lee el dato de
# `window.__TABLERO_DATOS["<ruta>.json"]` (`lectorPorScript` de origenPaquete.ts).
# Cada JSON que el visor lee tiene su .js con el MISMO contenido: la lista cerrada
# lo comprueba byte a byte, así que el detector de datos personales y la lista de
# claves, que leen el .json, valen también para el .js.

.tablero_paquete_ruta_js <- function(ruta) sub("\\.json$", ".js", ruta)

#' Texto del .js de un JSON del paquete
#' @keywords internal
.tablero_paquete_js_texto <- function(ruta, json) {
  json <- gsub("\u2028", "\\u2028", gsub("\u2029", "\\u2029", json, fixed = TRUE), fixed = TRUE)
  paste0("window.__TABLERO_DATOS=window.__TABLERO_DATOS||{};window.__TABLERO_DATOS[",
         as.character(jsonlite::toJSON(ruta, auto_unbox = TRUE)), "]=", json, ";\n")
}

.tablero_paquete_leer_texto <- function(path) {
  paste(readLines(path, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
}

.tablero_paquete_escribir_js <- function(destino, ruta) {
  txt <- .tablero_paquete_js_texto(ruta, .tablero_paquete_leer_texto(file.path(destino, ruta)))
  con <- file(file.path(destino, .tablero_paquete_ruta_js(ruta)), open = "wb")
  on.exit(close(con))
  writeBin(charToRaw(enc2utf8(txt)), con)
  invisible(TRUE)
}

#' Cada .js que no es del visor es la copia exacta de su JSON hermano
#' @keywords internal
.tablero_paquete_verificar_js <- function(destino, presentes, visor) {
  for (f in setdiff(presentes[grepl("\\.js$", presentes)], visor)) {
    # La copia de una imagen (dashboard_tablero_paquete_recursos_js.R).
    if (.tablero_paquete_es_js_recurso(f)) { .tablero_paquete_verificar_js_recurso(destino, presentes, f); next }
    hermano <- sub("\\.js$", ".json", f)
    if (!hermano %in% presentes) {
      .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
        sprintf("El paquete trae '%s' sin su JSON: solo puede viajar la copia de un archivo de datos.", f),
        archivo = f, clave = NA_character_)
    }
    esperado <- .tablero_paquete_js_texto(hermano, .tablero_paquete_leer_texto(file.path(destino, hermano)))
    real <- rawToChar(readBin(file.path(destino, f), "raw", n = file.size(file.path(destino, f))))
    Encoding(real) <- "UTF-8"
    if (!identical(real, enc2utf8(esperado))) {
      .tablero_paquete_error(422, "E_TABLERO_PAQUETE_LISTA",
        sprintf("'%s' no es la copia exacta de '%s'.", f, hermano), archivo = f, clave = NA_character_)
    }
  }
  invisible(TRUE)
}

# --- Armado -------------------------------------------------------------------------------

#' Arma el paquete de publicación del tablero de la sesión en `destino`
#'
#' `destino` tiene que no existir o estar vacía. Si algo falla, la carpeta se
#' borra. Las comprobaciones de lista cerrada y de datos personales corren
#' siempre al final.
#' @return El índice escrito (lista).
#' @keywords internal
.tablero_paquete_armar <- function(sid, destino, progreso = NULL, recorrido = NULL) {
  avanzar <- if (is.function(progreso)) progreso else function(...) invisible(NULL)
  documento <- .tablero_documento_a_publicar(.tablero_leer(session_get(sid)), recorrido)
  documento$identidad <- .tablero_identidad_con_encargo(documento$identidad, session_get(sid))   # dashboard_tablero_identidad.R
  if (!length(documento$paginas)) {
    .tablero_paquete_error(409, "E_TABLERO_PAQUETE_VACIO", "El tablero no tiene páginas: no hay nada que publicar.")
  }
  if (dir.exists(destino) && length(list.files(destino, all.files = TRUE, no.. = TRUE))) {
    .tablero_paquete_error(409, "E_TABLERO_PAQUETE_DESTINO",
      "La carpeta de destino ya tiene archivos: el paquete se arma en una carpeta vacía.")
  }
  # Topes de partes de cada bloque (dashboard_tablero_resolver.R).
  .tablero_exigir_calculable_documento(documento)
  # Varias bases (dashboard_tablero_paquete_bases.R): una fuente por base, cada una con
  # lo que el documento declara para ella. Un estudio de varias bases exige que el
  # tablero fije la suya (D8); cada base se comprueba con su fuente: preguntas de
  # texto, cruces con filtro sobre las mismas filas y códigos de sus agrupaciones.
  # Los gráficos propios de los recorridos se calculan y comprueban como bloques de una
  # página más (dashboard_tablero_escenas.R); `tablero.json` sale del documento sin ellos.
  ctx <- .tablero_ctx(sid, .tablero_documento_con_graficos(documento))
  .tablero_paquete_exigir_bases(ctx)
  avanzar("base", percent = 10, message = "Bases preparadas")
  codigos <- .tablero_paquete_codigos_base(ctx)
  # Cada imagen citada es un archivo del proyecto que sigue ahí.
  imagenes <- .tablero_paquete_imagenes_metas(session_get(sid), documento)
  # Geometría de los mapas (dashboard_tablero_geo.R), comprobada antes de escribir nada.
  geos <- .tablero_paquete_geo_bases(ctx, codigos)
  categorias <- .tablero_paquete_categorias_bases(ctx)
  .tablero_paquete_exigir_tope(categorias, documento$cortes$cruzar_dos)
  # Cada paso de cada recorrido apunta a categorías, códigos e imágenes que existen
  # (dashboard_tablero_recorridos.R): si no, el paquete no se arma.
  .tablero_recorridos_exigir(.tablero_ctx_fuente(ctx), documento, session_get(sid), categorias, ctx = ctx)
  plan <- .tablero_paquete_plan(documento, categorias, .tablero_ctx_activa(ctx))
  # Tarjetas de diferencias de las escenas, en memoria antes de crear la carpeta: una que el
  # motor no calcula detiene el armado sin dejar nada (dashboard_tablero_paquete_diferencias.R).
  tarjetas <- .tablero_paquete_diferencias_calcular(ctx, documento)
  # Lo mismo con "comparar por": cada parte de cada gráfico comparado, con `comparar_no_calcula`
  # si el motor no la calcula (dashboard_tablero_paquete_comparar.R).
  comparaciones <- .tablero_paquete_comparar_calcular(ctx, .tablero_paquete_comparar_plan(ctx, documento), codigos)
  # "Comparar por" del lector: cada página por cada pregunta que se ofrece, sin filtro
  # (dashboard_tablero_paquete_comparar_pagina.R).
  comparadas <- .tablero_paquete_comparar_pagina_calcular(ctx, documento, codigos)

  dir.create(destino, recursive = TRUE, showWarnings = FALSE)
  terminado <- FALSE
  # Cualquier fallo de aquí en adelante (incluidas las dos comprobaciones) borra la carpeta.
  on.exit(if (!terminado) unlink(destino, recursive = TRUE, force = TRUE), add = TRUE)

  archivos <- list()
  registrar <- function(ruta, clase) {
    archivos[[length(archivos) + 1L]] <<- list(ruta = ruta, clase = clase,
                                               bytes = as.integer(file.size(file.path(destino, ruta))))
  }
  # Cada JSON que lee el visor va también como .js, para abrir el paquete desde el disco.
  escribir <- function(x, ruta, clase) {
    .tablero_paquete_json(x, file.path(destino, ruta))
    registrar(ruta, clase)
    .tablero_paquete_escribir_js(destino, ruta)
    registrar(.tablero_paquete_ruta_js(ruta), "js")
  }
  rotulos_base <- vapply(names(codigos), function(b) .tablero_rotulo_base(ctx$s, documento, b)$rotulo, character(1))
  escribir(.tablero_paquete_documento_codificado(.tablero_paquete_documento_publico(documento), codigos, rotulos_base),
           "tablero.json", "documento")

  estados <- plan$estados
  total_archivos <- sum(vapply(plan$paginas, function(pg) length(pg$archivos), integer(1)))
  hechos <- 0L
  resultados_pagina <- list()
  for (k in seq_along(documento$paginas)) {
    p <- documento$paginas[[k]]
    orden <- vapply(p$bloques, `[[`, "", "id")
    resultados_pagina[[p$id]] <- list()
    for (a in plan$paginas[[k]]$archivos) {
      res <- list()
      for (g in a$grupos) {
        bloques <- Filter(function(b) b$id %in% g$bloques, p$bloques)
        # Cada bloque con su base (dashboard_tablero_paquete_bases.R).
        res <- c(res, .tablero_paquete_resolver_archivo(ctx, p, bloques, g$lector))
      }
      res <- .tablero_paquete_sanear(res[intersect(orden, names(res))])
      res <- lapply(res, .tablero_paquete_resultado_codificado, codigos = codigos)
      hechos <- hechos + 1L
      avanzar("estados", current = hechos, total = total_archivos,
              message = sprintf("Calculando estados: %d de %d", hechos, total_archivos))
      escribir(list(pagina = p$id, corte = a$corte,
                    resultados = lapply(names(res), function(id) list(bloque = id, resultado = res[[id]]))),
               file.path("datos", .tablero_paquete_segmento(p$id), a$nombre), "datos")
      resultados_pagina[[p$id]][[a$nombre]] <- res
    }
  }
  # Gráficos propios, "comparar por" y tarjetas de las escenas (dashboard_tablero_paquete_escenas.R).
  .tablero_paquete_escenas_escribir(ctx, documento, categorias, codigos, escribir, tarjetas, comparaciones)
  .tablero_paquete_comparar_pagina_escribir(comparadas, escribir)
  # Clase de cada estado del lector: los resultados que lee en cada página.
  clases <- vapply(seq_along(estados), function(i) {
    res <- list()
    for (pid in names(plan$por_estado[[i]])) {
      lee <- plan$por_estado[[i]][[pid]]
      for (id in names(lee)) res[[paste(pid, id)]] <- resultados_pagina[[pid]][[lee[[id]]]][[id]]
    }
    .tablero_paquete_clase(res)
  }, character(1))

  dir.create(file.path(destino, "recursos"), showWarnings = FALSE)
  recursos <- .tablero_paquete_imagenes(imagenes, destino, registrar)
  for (g in geos) {
    escribir(g$geo, g$archivo, "recurso")
    recursos[[length(recursos) + 1L]] <- list(id = g$id, archivo = g$archivo, tipo = "geo", ext = "json",
                                              ancho = NA_integer_, alto = NA_integer_, base_datos = g$base_datos)
  }
  # Ficha técnica del estudio para las láminas de cierre y metodología, y casos del
  # estudio por base (dashboard_tablero_paquete_estudio.R).
  ficha <- .tablero_paquete_ficha_estudio(ctx, codigos)
  if (!is.null(ficha)) escribir(list(resultado = ficha), TABLERO_PAQUETE_FICHA_ARCHIVO, "ficha")
  casos <- .tablero_paquete_casos_estudio(ctx, codigos)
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
      filtros = .tablero_paquete_documento_codificado(list(cortes = .tablero_paquete_documento_publico(documento)$cortes), codigos, rotulos_base)$cortes,
      categorias = .tablero_paquete_rotulos_filtros_bases(ctx, categorias, codigos),
      estados = length(estados),
      # Opciones a la vez de cada filtro: las combinaciones que viajan calculadas (varias opciones).
      opciones_a_la_vez = .tablero_paquete_opciones_a_la_vez(categorias, documento$cortes$cruzar_dos,
                                                             documento$proteccion %||% "aviso",
                                                             isTRUE(documento$cortes$varias_opciones)),
      casos = casos$casos,
      casos_por_base = casos$casos_por_base,
      # Casos de cada estado del lector (dashboard_tablero_paquete_casos.R).
      casos_por_estado = .tablero_paquete_casos_por_estado(ctx, estados, codigos),
      recorridos = length(documento$recorridos),
      completos = sum(clases == "completo"),
      base_insuficiente = sum(clases == "base_insuficiente"),
      sin_publicar = sum(clases == "sin_publicar")
    ),
    carpetas = list("recursos"),
    recursos = recursos,
    ficha = if (is.null(ficha)) NA_character_ else TABLERO_PAQUETE_FICHA_ARCHIVO,
    listas = .tablero_paquete_listas_bases(ctx, codigos),
    archivos = archivos,
    # Sin contar indice.json ni indice.js, que no pueden declarar su propio tamaño.
    peso_total_bytes = sum(vapply(archivos, `[[`, integer(1), "bytes"))
  )
  # Periodo de campo declarado del estudio; sin declarar no viaja (dashboard_tablero_paquete_campo.R).
  indice$resumen$campo <- .tablero_paquete_campo(session_get(sid, required = FALSE))
  # Un recorrido publicado aparte se abre sin el tablero alrededor (dashboard_tablero_paquete_entrega.R).
  indice$entrega <- .tablero_entrega_indice(recorrido)
  .tablero_paquete_json(indice, file.path(destino, "indice.json"))
  .tablero_paquete_escribir_js(destino, "indice.json")

  avanzar("lista", percent = 90, message = "Verificando la lista de lo que puede viajar")
  .tablero_paquete_verificar_lista(destino)
  # Ninguna base viaja con su nombre interno (dashboard_tablero_paquete_bases.R).
  .tablero_paquete_exigir_bases_codificadas(destino)
  avanzar("datos_personales", percent = 94, message = "Revisando datos personales")
  .tablero_paquete_exigir_sin_pii(destino)
  terminado <- TRUE
  indice
}

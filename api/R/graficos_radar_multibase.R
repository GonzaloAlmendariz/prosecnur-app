# Radar comparativo entre públicos (ADR 0064)
# ===========================================
#
# PROBLEMA. Los radares del motor cruzan por una variable DENTRO de una base:
# sus series son las categorías de esa variable. Aquí las series son los
# públicos, que son fuentes distintas, y ninguna combinación de argumentos
# existente lo expresa.
#
# DISEÑO. Un eje por tema, una serie por público, y un valor por celda: el
# porcentaje de respuestas que caen en los códigos declarados como indicador.
#
# El indicador se DECLARA y no se deduce. Cuál es el corte —«Sí», o la suma de
# «De acuerdo» y «Totalmente de acuerdo»— es una decisión metodológica del
# estudio; una regla como «los dos últimos» sería falsa justo en la escala del
# estudio medido, donde el quinto valor es «SIN INF».
#
# Este archivo es el motor puro del cálculo. No conoce la sesión ni el HTTP y no
# dibuja: devuelve el data frame tidy `(eje, grupo, valor, n)` que el graficador
# de radar ya sabe consumir (`var_eje`, `var_grupo`, `var_valor`).
#
# Vive aparte de `reporte_plan_ppt.R` a propósito: ese archivo esta en
# `policy.frozen_growth_files` y la regla de la casa es que la funcionalidad
# nueva estrena archivo y el grande la llama.

# Porcentaje de una variable que cae en un conjunto de códigos.
#
# El denominador son las respuestas VÁLIDAS de esa variable en esa base —no el
# total de filas—: un público con más no-respuesta saldría artificialmente bajo
# y la comparación entre públicos, que es para lo que existe el radar, dejaría
# de ser justa.
#
# Con `decimales`, un corte de dos o tres respuestas es la suma de sus cifras rotuladas (graficos_corte_rotulado.R).
.radar_mb_pct <- function(valores, codigos, pesos = NULL, decimales = NULL) {
  v <- as.character(valores)
  w <- if (is.null(pesos)) {
    rep(1, length(v))
  } else {
    suppressWarnings(as.numeric(pesos))
  }
  if (length(w) != length(v)) {
    stop("`pesos` debe tener la misma longitud que `valores`.", call. = FALSE)
  }
  w[!is.finite(w) | is.na(w)] <- 0
  if (any(w < 0)) {
    stop("`pesos` no puede contener valores negativos.", call. = FALSE)
  }

  validos <- !is.na(v) & nzchar(trimws(v))
  v <- trimws(v[validos])
  w <- w[validos]
  n <- sum(w)
  if (!is.finite(n) || n <= 0) return(list(valor = NA_real_, n = 0))
  partes <- vapply(unique(as.character(codigos)), function(cd) sum(w[v == cd]), numeric(1))
  list(valor = .pct_del_corte(partes, n, decimales), n = n)
}

# Adapta la declaracion publica del peso al contrato historico de `.peso_vec()`.
# El motor canonico sigue resolviendo `peso`; este consumidor solo le presenta
# bajo ese nombre la columna que `reporte_data()` registro en `attr(var_peso)`.
# Si el atributo falta, esta vacio o apunta fuera de la base, se conserva el
# mecanismo anterior (columna `peso`, o unos cuando tampoco existe).
.radar_mb_pesos <- function(data) {
  var_peso <- attr(data, "var_peso", exact = TRUE)
  if (!is.null(var_peso)) {
    var_peso <- trimws(as.character(var_peso)[1])
    if (!is.na(var_peso) && nzchar(var_peso) && var_peso %in% names(data)) {
      data_peso <- data.frame(peso = data[[var_peso]], check.names = FALSE)
      return(.peso_vec(data_peso))
    }
  }
  .peso_vec(data)
}

# Decimales del porcentaje. Se acota aqui y no en cada consumidor para que el
# vertice y la tabla no puedan discrepar: una celda que dice 98 con el numero
# guardado en 98.04 es una cifra que no cuadra con el resto del informe.
#
# El defecto es 0. En un informe de encuesta el porcentaje entero es la norma, y
# el decimal sugiere una precision que la muestra no tiene: con n = 51, un punto
# vale dos casos.
.radar_mb_decimales <- function(x) {
  d <- suppressWarnings(as.integer(x %||% 0L)[1])
  if (!is.finite(d)) d <- 0L
  max(0L, min(3L, d))
}

# Cuerpo de texto de la tabla al costado, en puntos. Es el defecto: lo pisa el
# preset (`tabla_body_size`) y, por encima, el propio elemento.
.RADAR_MB_TEXTO_PT <- 9

# Fraccion del ancho de tabla que ocupa la primera columna. Fuera de 0.2-0.8 no
# se acepta: por debajo el nombre del tema se parte en cinco lineas y por encima
# las cifras se apelmazan contra el borde derecho.
.radar_mb_fraccion <- function(x) {
  v <- suppressWarnings(as.numeric(x %||% NA)[1])
  if (!is.finite(v) || v <= 0) return(NA_real_)
  # Se acepta tanto 0.45 como 45: la UI pide un porcentaje y el motor una
  # fraccion, y confundirlas dejaba la columna en el 4500 % del ancho.
  if (v > 1) v <- v / 100
  max(0.2, min(0.8, v))
}

# Ancho de la tabla respecto al radar.
.radar_mb_proporcion <- function(x) {
  v <- suppressWarnings(as.numeric(x %||% NA)[1])
  if (!is.finite(v) || v <= 0) return(NA_real_)
  max(0.3, min(3, v))
}

# Largo maximo del nombre de un tema para que el radar siga siendo legible.
#
# Medido sobre el estudio: la diapositiva 10 declara siete temas de 91 a 200
# caracteres. Envueltos a 12 columnas dan hasta diecisiete lineas por vertice,
# que se tapan entre si y sepultan el poligono — la lamina salia como una lista
# de frases sin grafico. Un radar compara de un vistazo; si el eje necesita una
# oracion, lo que toca es barras.
.RADAR_MB_MAX_ETIQUETA <- 42L

# Recorta el nombre del eje para dibujarlo. El nombre completo NO se pierde: la
# tabla al costado lo lleva entero, que es donde se lee con calma.
#
# El resultado tiene que seguir siendo UNICO. Dos temas de una bateria comparten
# casi siempre el arranque —«Estoy satisfecho(a) con los programas de…»— y al
# recortar quedaban identicos: el eje del radar es un factor, y un nivel
# duplicado lo mata con «factor level is duplicated». La lamina salia «Sin
# datos». Por eso el corte se alarga hasta que los homonimos se separan.
.radar_mb_recortar_uno <- function(t, max_chars) {
  if (is.na(t) || nchar(t) <= max_chars) return(t)
  corte <- substr(t, 1L, max_chars)
  # Corta en el ultimo espacio antes del limite para no partir una palabra.
  esp <- regexpr("[[:space:]][^[:space:]]*$", corte)
  if (esp > 1L) corte <- substr(corte, 1L, esp - 1L)
  paste0(trimws(corte), "…")
}

.radar_mb_recortar_eje <- function(x, max_chars = .RADAR_MB_MAX_ETIQUETA) {
  x <- as.character(x)
  if (!length(x)) return(x)
  out <- vapply(x, .radar_mb_recortar_uno, character(1),
                max_chars = max_chars, USE.NAMES = FALSE)

  # Los homonimos se alargan a la vez —no uno solo— para que sigan leyendose
  # como el mismo bloque de texto y se distingan por donde de verdad difieren.
  limite <- max_chars
  tope <- max(nchar(x), na.rm = TRUE)
  while (anyDuplicated(out) && limite < tope) {
    limite <- limite + max_chars
    repetidos <- out %in% out[duplicated(out)]
    out[repetidos] <- vapply(x[repetidos], .radar_mb_recortar_uno, character(1),
                             max_chars = limite, USE.NAMES = FALSE)
  }
  # Si ni el texto entero los separa, son el mismo tema declarado dos veces:
  # se numeran para que el radar dibuje sus dos vertices en vez de morir.
  if (anyDuplicated(out)) {
    dup <- out %in% out[duplicated(out)]
    out[dup] <- paste0(out[dup], " (", ave_seq(out[dup]), ")")
  }
  out
}

# Fila de la tabla (nombres enteros) que corresponde a cada eje dibujado (nombres recortados). El recorte es una
# biyeccion sobre los niveles —`.radar_mb_recortar_eje()` garantiza rotulos unicos—, asi que el criterio se identifica
# por su posicion en los niveles enteros y no por el texto que muestra el dibujo. Un eje que ya llega entero casa igual.
.radar_mb_filas_tabla <- function(ejes_dibujo, ejes_tabla) {
  ejes_tabla <- as.character(ejes_tabla)
  filas <- match(as.character(ejes_dibujo), .radar_mb_recortar_eje(ejes_tabla))
  directo <- match(as.character(ejes_dibujo), ejes_tabla)
  ifelse(is.na(filas), directo, filas)
}

# Posicion de cada elemento dentro de su grupo de iguales: 1, 2, 3...
ave_seq <- function(x) ave(seq_along(x), x, FUN = seq_along)

# Piso declarado del eje, en puntos porcentuales. El recorte contra los datos
# vive en `.radar_mb_piso()`, que si los tiene a la vista.
.radar_mb_eje_min <- function(x) {
  v <- suppressWarnings(as.numeric(x %||% 0)[1])
  if (!is.finite(v) || v <= 0) return(0)
  min(v, 99)
}

# Renombres de columna declarados como «clave=Titulo», una por linea. Mismo
# formato que `titulos_grupo` de las multiapiladas: el analista no tiene por que
# aprender una sintaxis nueva por cambiar de graficador.
#
# Lo que no se nombra se queda como esta. Un mapa parcial es lo normal: casi
# siempre se retoca una sola columna.
.radar_mb_renombres <- function(x) {
  txt <- as.character(x %||% "")
  if (!length(txt) || !any(nzchar(trimws(txt)))) return(list())
  lineas <- unlist(strsplit(paste(txt, collapse = "\n"), "[\n;]"))
  out <- list()
  for (l in lineas) {
    if (!grepl("=", l, fixed = TRUE)) next
    clave <- trimws(sub("=.*$", "", l))
    valor <- trimws(sub("^[^=]*=", "", l))
    if (nzchar(clave)) out[[clave]] <- valor
  }
  out
}

# Códigos del indicador a partir de la forma declarada («3,4»).
.radar_mb_codigos <- function(corte) {
  x <- trimws(unlist(strsplit(as.character(corte %||% ""), "[,;|]")))
  x[nzchar(x)]
}

#' Datos del radar comparativo.
#'
#' @param ejes Lista NOMBRADA `titulo del eje -> character()` de referencias
#'   `base$variable`. Es la misma forma que `vars` en `modo = "var_cruce"`, para
#'   que el emparejado entre públicos se declare una sola vez.
#' @param corte Códigos que suman el indicador, como los declara la
#'   equivalencia: `"3,4"`.
#' @param sources `list(data_sources, inst_sources)` ya resueltas.
#'
#' @return `data.frame(eje, grupo, valor, n)` con una fila por (tema, público).
#'   `valor` en porcentaje 0–100. Los ejes salen en el orden declarado y los
#'   grupos en el orden en que aparecen: un radar cuyo poligono cambia de forma
#'   al reordenar las series seria ilegible entre laminas.
#' @param decimales Los que escribe el gráfico (graficos_corte_rotulado.R).
.radar_mb_datos <- function(ejes, corte, sources, filtros = list(), decimales = NULL) {
  codigos <- .radar_mb_codigos(corte)
  if (!length(codigos)) {
    stop_api(400, "E_RADAR_SIN_CORTE",
             "El radar necesita un indicador: al menos un código de la escala.")
  }
  if (!length(ejes)) {
    stop_api(400, "E_RADAR_SIN_EJES", "El radar necesita al menos un eje.")
  }

  filas <- list()
  for (titulo in names(ejes)) {
    refs <- as.character(unlist(ejes[[titulo]]))
    contextos <- vector("list", length(refs))
    firma_tema <- NULL
    firma_ref <- NULL

    for (i in seq_along(refs)) {
      ref <- refs[[i]]
      ctx <- .graficos_consolidado_ref_context(ref, sources)
      if (!isTRUE(ctx$exists)) {
        stop(
          "radar_publicos: el tema `", titulo, "` declara la ref `", ref,
          "`, pero no existe completa en data e instrumento.",
          call. = FALSE
        )
      }

      tipo <- if (is.data.frame(ctx$survey) && "type" %in% names(ctx$survey) &&
                  is.finite(ctx$row_idx)) {
        trimws(as.character(ctx$survey$type[[ctx$row_idx]]))
      } else {
        NA_character_
      }
      if (is.na(tipo) || !grepl("^select_one(?:\\s|$)", tipo, perl = TRUE)) {
        stop(
          "radar_publicos: el tema `", titulo, "`, ref `", ref,
          "`, debe resolver una variable select_one; el tipo es ",
          if (is.na(tipo) || !nzchar(tipo)) "desconocido" else paste0("`", tipo, "`"),
          ".",
          call. = FALSE
        )
      }

      diseno <- .graficos_sig_diseno_de_fuente(ctx$inst, ctx$resolved_variable)
      if (!identical(diseno, "independiente")) {
        stop(
          "radar_publicos: el tema `", titulo, "`, ref `", ref,
          "`, requiere una variable plana de diseño independiente; se detectó `",
          diseno, "` (repeat/cluster).",
          call. = FALSE
        )
      }

      firma <- .equiv_firma_escala(ctx$inst, ctx$resolved_variable)
      if (is.null(firma_tema)) {
        firma_tema <- firma
        firma_ref <- ref
      } else if (!identical(firma, firma_tema)) {
        stop(
          "radar_publicos: el tema `", titulo, "` mezcla firmas E1 distintas entre `",
          firma_ref, "` y `", ref, "` (código + etiqueta).",
          call. = FALSE
        )
      }

      opciones <- .equiv_escala_opciones(ctx$inst, ctx$resolved_variable)
      codigos_escala <- vapply(opciones, function(opcion) {
        as.character(opcion$codigo %||% "")[1]
      }, character(1))
      faltan_corte <- setdiff(codigos, codigos_escala)
      if (length(faltan_corte)) {
        stop(
          "radar_publicos: el tema `", titulo, "`, ref `", ref,
          "`, no contiene el corte `", paste(faltan_corte, collapse = ", "),
          "` en su escala.",
          call. = FALSE
        )
      }
      contextos[[i]] <- ctx
    }

    for (i in seq_along(refs)) {
      ref <- refs[[i]]
      ctx <- contextos[[i]]
      datos <- (sources$data_sources %||% list())[[ctx$source]]
      col <- ctx$resolved_variable
      datos <- .apply_named_filters_safe(
        datos,
        filters = filtros,
        arg_name = paste0("filtros de `", ref, "`"),
        mode = "strict"
      )
      pesos_ref <- .radar_mb_pesos(datos)
      medida <- .radar_mb_pct(datos[[col]], codigos, pesos = pesos_ref, decimales = decimales)
      # ADR 0134: los casos sin ponderar de cada celda, para la base `n (cobertura %)` del contraste.
      filas[[length(filas) + 1L]] <- data.frame(
        eje = titulo, grupo = ctx$source,
        valor = medida$valor, n = medida$n, n_casos = .dumbbell_casos(datos[[col]], pesos_ref),
        stringsAsFactors = FALSE
      )
    }
  }

  if (!length(filas)) {
    stop_api(400, "E_RADAR_SIN_DATOS",
             "Ninguna variable del radar existe en la base que la declara.")
  }

  out <- do.call(rbind, filas)
  out$eje <- factor(out$eje, levels = names(ejes))
  out$grupo <- factor(out$grupo, levels = unique(out$grupo))
  rownames(out) <- NULL
  out
}

# ¿La matriz de datos esta completa? Un radar con huecos deforma el poligono sin
# decir por que: la serie a la que le falta un vertice se cierra por otro lado y
# se lee como si ese tema puntuara cero.
#
# Se reporta en vez de rellenar con cero, que seria inventar un dato.
.radar_mb_huecos <- function(datos) {
  ejes <- levels(datos$eje)
  grupos <- levels(datos$grupo)
  faltan <- list()
  for (g in grupos) {
    presentes <- as.character(datos$eje[datos$grupo == g & !is.na(datos$valor)])
    ausentes <- setdiff(ejes, presentes)
    if (length(ausentes)) {
      faltan[[length(faltan) + 1L]] <- list(grupo = g, ejes = as.list(ausentes))
    }
  }
  faltan
}

# Etiqueta del indicador a partir de sus codigos y de la escala. Se deriva en vez
# de pedirse: las opciones elegidas ya dicen como se llama.
.radar_mb_etiqueta_corte <- function(corte, opciones) {
  codigos <- .radar_mb_codigos(corte)
  if (!length(codigos) || !length(opciones)) return("")
  etiquetas <- vapply(opciones, function(o) {
    if (as.character(o$codigo) %in% codigos) as.character(o$etiqueta) else NA_character_
  }, character(1))
  etiquetas <- etiquetas[!is.na(etiquetas)]
  if (!length(etiquetas)) return("")
  paste(etiquetas, collapse = " + ")
}

# -----------------------------------------------------------------------------
# Estilos
# -----------------------------------------------------------------------------
#
# Las multiapiladas tienen perfiles de estilo y el radar no tenia ninguno: salia
# siempre igual. Aqui viven los suyos, como conjuntos de argumentos con nombre
# que se mezclan sobre el defecto — no como variantes de codigo, para que anadir
# uno sea una entrada en esta lista y nada mas.
#
# El primero es el que sincroniza con la matriz de equivalencias: una linea por
# publico y sin relleno, para que dos series no se tapen.
#
# NINGUN estilo etiqueta los vertices. Con tres publicos y seis temas serian 18
# numeros dentro de una banda de ocho puntos —el perfil de egreso mide entre 90 %
# y 98 %— y se montarian unos sobre otros. El ancla numerica es la TABLA, que da
# la cifra exacta sin pelearse con la figura.
.RADAR_MB_ESTILOS <- list(
  comparativo = list(
    etiqueta = "Comparativo entre públicos",
    descripcion = "Una línea por público sobre la telaraña, con los radios que van del centro a cada tema. El estilo que sincroniza con la matriz de equivalencias.",
    args = list(
      rellenar_poligono = FALSE,
      mostrar_puntos = TRUE,
      # Los radios del centro a cada punta son la estructura que deja seguir un
      # tema desde el centro; sin ellos la telarana es solo anillos concentricos.
      mostrar_radios = TRUE,
      mostrar_tela = TRUE,
      # Ni numeros en los vertices ni etiquetas de nivel por defecto: son dos
      # capas de cifras sobre una figura que se lee por su forma, y la tabla al
      # costado ya da el dato exacto. Las dos se encienden desde la UI.
      mostrar_valores = FALSE,
      mostrar_niveles = FALSE,
      leyenda_posicion = "abajo",
      size_linea = 1.1,
      size_punto = 2.4
    )
  ),
  silueta = list(
    etiqueta = "Silueta",
    descripcion = "Polígonos rellenos y sin números. Para leer la forma del perfil, no sus valores.",
    args = list(
      rellenar_poligono = TRUE,
      alpha_relleno = 0.16,
      mostrar_puntos = FALSE,
      mostrar_valores = FALSE,
      mostrar_tela = TRUE,
      mostrar_radios = TRUE,
      mostrar_niveles = FALSE,
      leyenda_posicion = "abajo",
      size_linea = 0.9
    )
  ),
  auditoria = list(
    etiqueta = "Auditoría",
    descripcion = "Grilla y radios visibles, niveles etiquetados y leyenda al costado. Para revisar la lectura del eje, no para presentar.",
    args = list(
      rellenar_poligono = FALSE,
      mostrar_puntos = TRUE,
      mostrar_valores = FALSE,
      mostrar_tela = TRUE,
      mostrar_radios = TRUE,
      mostrar_niveles = TRUE,
      # Cinco anillos y no diez: con diez, las etiquetas de nivel se escriben una
      # sobre otra sobre el mismo rayo —«0%11%22%33%…»— y la grilla deja de
      # informar.
      cortes_grilla = 5L,
      leyenda_posicion = "derecha",
      size_linea = 0.8
    )
  ),
  limpio = list(
    etiqueta = "Limpio",
    descripcion = "Sólo las líneas y las etiquetas de los ejes. Para una lámina que ya explica sus cifras en la tabla.",
    args = list(
      rellenar_poligono = FALSE,
      mostrar_puntos = TRUE,
      mostrar_valores = FALSE,
      mostrar_tela = FALSE,
      mostrar_radios = FALSE,
      mostrar_niveles = FALSE,
      leyenda_posicion = "abajo",
      size_linea = 1
    )
  )
)

# Margenes comunes a todos los estilos.
#
# `radar_scale` por debajo de 1 y `wrap_ejes` corto no son gusto: con seis ejes
# de nombre largo —«Costos y presupuestos»— y los valores dibujados FUERA del
# anillo, el radar a escala 1 recortaba las etiquetas de los lados y los propios
# porcentajes. Medido en la diapositiva 29 del estudio.
.RADAR_MB_MARGENES <- list(
  wrap_ejes = 12L,
  # Aire entre la punta del poligono y el nombre del tema. Con 1.06 el texto
  # quedaba pegado al borde y «Costos y presupuestos» parecia parte de la
  # figura; el radar encoge un poco y el nombre respira.
  radar_scale = 0.92,
  eje_label_mult = 1.20,
  # Holgura para que los nombres largos entren enteros. Encoger el radar no
  # bastaba: las etiquetas se anclan al anillo, no al poligono, asi que seguian
  # cayendo fuera del panel y se cortaban a media palabra.
  #
  # Bajo de 1.42 a 1.18 al subir `eje_label_mult`: el aire lo da ahora el anillo
  # de etiquetas, y el margen extra solo dejaba media lamina en blanco entre el
  # radar y la tabla.
  margen_etiquetas = 1.18
)

# Margen de las etiquetas segun el rotulo LATERAL mas largo (Arte, P12).
#
# Con cuatro o cinco ejes el radar es un rombo o un pentagono y los ejes de los
# lados llevan su rotulo en horizontal, hacia afuera de la punta: «Representación»
# o «Creación» son los que invaden la tabla de al lado cuando el panel se calibra
# para etiquetas cortas. Se suma 0,02 por cada caracter de la linea mas larga por
# encima de 8, con tope en 1,5 (mas alla el radar seria un punto). De seis ejes en
# adelante el encuadre no cambia: ahi el aire lo da el anillo de etiquetas.
#
# Lo toma `.radar_mb_grafico()` SOLO cuando ni el estilo, ni el preset ni los
# overrides declaran `margen_etiquetas`: un valor explicito manda.
.radar_mb_margen_etiquetas <- function(ejes, wrap = .RADAR_MB_MARGENES$wrap_ejes) {
  base <- .RADAR_MB_MARGENES$margen_etiquetas
  ejes <- as.character(ejes)
  K <- length(ejes)
  if (K < 3L || K > 5L) return(base)
  ang <- pi / 2 + 2 * pi * (seq_len(K) - 1L) / K
  laterales <- ejes[abs(cos(ang)) > 0.25]
  if (!length(laterales)) return(base)
  ancho <- suppressWarnings(as.integer(wrap)[1]); if (!is.finite(ancho) || ancho < 1L) ancho <- 12L
  largo <- max(vapply(laterales, function(e) {
    lineas <- unlist(strsplit(paste(strwrap(e, width = ancho), collapse = "\n"), "\n", fixed = TRUE))
    max(nchar(lineas), 0L)
  }, numeric(1)))
  round(min(1.5, max(base, base + 0.02 * (largo - 8))), 3)
}

# El radar «box» compara preguntas de UNA base. Con `var` (residuo del modo «sm») o con `vars` de varias bases, quien
# configuro la lamina queria comparar publicos: el mensaje dice cual es el modo, en vez de abortar por un argumento.
.radar_box_validar_una_base <- function(var, vars) {
  # Solo `var` aborta: es el resto del modo «sm» (queda oculto al cambiar de modo). Las preguntas de varias bases en
  # `vars` NO abortan: `vars` como lista nombrada por tema con referencias `fuente$variable` es un uso soportado de
  # «box» (test «p_radar_tabla modo box acepta vars como lista multi-fuente»); abortar ahi fue una regresion.
  if (is.null(var)) return(invisible(NULL))
  .plan_spec_abort(
    "p_radar_tabla(modo='box'): el radar «box» compara preguntas de una base y no admite `var` ",
    "(queda del modo «sm» al cambiar de modo); para comparar públicos usa el modo «publicos».")
}

# Regla de criterios del radar (decision del usuario, 2026-10-22): un radar se lee bien con 5 a 8 ejes. Con menos es un
# rombo o un triangulo y las etiquetas chocan con la figura; con mas de 8 los ejes se amontonan. Por debajo del minimo el
# motor dibuja lineas y puntos (o barras) comparativos y lo dice. Por encima del maximo, en la forma automatica, dibuja
# barras comparativas con las mismas cifras y colores por publico y lo dice (decision G11, 2026-12-19: "con mas de 8 ejes,
# barras"); si el analista eligio la forma "radar", sigue siendo radar con el aviso. El plan guardado no cambia: es una
# decision de dibujo.
.RADAR_MIN_CRITERIOS <- 5L
.RADAR_MAX_CRITERIOS <- 8L

# Texto del aviso, o `NULL` si `n` esta en rango. Empieza en minuscula: `.aviso_en_lamina()` lo antepone a «Lámina N ·».
.radar_mb_aviso_ejes <- function(n, fallback = "puntos", forma = "auto") {
  n <- suppressWarnings(as.integer(n)[1])
  if (!is.finite(n) || n < 1L) return(NULL)
  forma <- .radar_mb_forma(forma) %||% "auto"
  # Forma elegida por el analista: el aviso dice lo que se dibuja y no lo que hacia la regla automatica.
  if (identical(forma, "radar") && n < 3L) {
    return(sprintf("elegiste dibujar un radar y necesita al menos 3 criterios; esta lámina tiene %d.", n))
  }
  if (identical(forma, "radar") && n < .RADAR_MIN_CRITERIOS) {
    return(sprintf(paste0("elegiste dibujar un radar y esta lámina tiene %d criterios (se lee bien con %d a %d); ",
                          "con tan pocos ejes la figura es un %s."), n, .RADAR_MIN_CRITERIOS, .RADAR_MAX_CRITERIOS,
                   if (n == 3L) "triángulo" else "rombo"))
  }
  if (forma %in% c("puntos", "barras") && n <= .RADAR_MAX_CRITERIOS) return(NULL)
  if (identical(forma, "auto") && n < .RADAR_MIN_CRITERIOS) {
    return(sprintf(paste0("el radar necesita al menos %d criterios para leerse bien; esta lámina tiene %d, ",
                          "así que se dibuja como %s."), .RADAR_MIN_CRITERIOS, n,
                  if (identical(fallback, "barras")) "barras comparativas" else "líneas y puntos comparativos"))
  }
  if (n > .RADAR_MAX_CRITERIOS && identical(forma, "auto")) {
    return(sprintf(paste0("un radar con más de %d criterios no se lee bien; esta lámina tiene %d, así que se dibuja como ",
                          "barras comparativas."), .RADAR_MAX_CRITERIOS, n))
  }
  if (n > .RADAR_MAX_CRITERIOS && forma %in% c("puntos", "barras")) {
    return(sprintf(paste0("el gráfico se lee bien con hasta %d criterios; esta lámina tiene %d y más de %d pueden ",
                          "no leerse bien."), .RADAR_MAX_CRITERIOS, n, .RADAR_MAX_CRITERIOS))
  }
  if (n > .RADAR_MAX_CRITERIOS) {
    return(sprintf(paste0("el radar se lee bien con hasta %d criterios; esta lámina tiene %d y más de %d pueden ",
                          "no leerse bien."), .RADAR_MAX_CRITERIOS, n, .RADAR_MAX_CRITERIOS))
  }
  NULL
}

# Avisos de la validacion del plan para un slot de radar (`/api/graficos/validar`). Cuenta los criterios declarados: los
# temas de `publicos` o las preguntas de `box`; el modo `sm` depende de las opciones de la pregunta y no se sabe aqui.
.radar_avisos_plan_slot <- function(slot, tag) {
  if (!identical(as.character(slot$graficador %||% "")[1], "p_radar")) return(character(0))
  a <- slot$args %||% list()
  modo <- as.character(a$modo %||% "sm")[1]
  if (!modo %in% c("publicos", "box") || is.null(a$vars)) return(character(0))
  txt <- .radar_mb_aviso_ejes(length(a$vars), a$fallback_pocos %||% "puntos", a$forma %||% "auto")
  if (is.null(txt)) return(character(0))
  paste0(tag, ": ", txt)
}

# Barras comparativas: lo que el radar entre publicos dibuja cuando tiene menos de 5 criterios. Una barra por publico y
# tema, con la cifra al extremo, en la paleta de actores del radar; el orden de temas y publicos es el del radar.
.radar_mb_barras <- function(datos, titulo = NULL, indicador = "", preset = list(), decimales = 0L) {
  if (!requireNamespace("ggplot2", quietly = TRUE)) {
    stop_api(500, "E_RADAR_SIN_GGPLOT2", "El paquete R 'ggplot2' no está instalado.")
  }
  d <- datos
  d$grupo <- factor(.radar_mb_capitalizar(as.character(d$grupo)), levels = .radar_mb_capitalizar(levels(d$grupo)))
  niveles <- .radar_mb_recortar_eje(levels(datos$eje))
  d$eje <- factor(niveles[as.integer(datos$eje)], levels = rev(niveles))
  pal <- .std_paleta("actores")
  colores <- stats::setNames(rep_len(pal, nlevels(d$grupo)), levels(d$grupo))
  navy <- .std_color("azul")
  fuente <- "Arial"
  dec <- suppressWarnings(as.integer(decimales)[1]); if (!is.finite(dec)) dec <- 0L
  d$etiqueta <- .pulso_fmt_pct_half_up(d$valor, max(0L, min(3L, dec)), escala = 1)   # mitad hacia arriba, como la tabla
  # G11: con más de 8 criterios (o muchos públicos) las barras agrupadas eran delgadas y la cifra bajaba a 7 pt. Con más
  # de 24 barras el gráfico se parte en un panel por público, lado a lado, con los temas en las mismas filas: cada
  # barra tiene el alto de una fila y la cifra queda a 10 pt (fase 2 del revamp de Gráficos).
  n_barras <- nlevels(d$eje) * nlevels(d$grupo)
  # La lámina las dibuja con piezas nativas, con el nombre entero de cada criterio (lamina_barras_series.R).
  con_espec <- function(g) {
    attr(g, "pulso_series_espec") <- .espec_barras_series_radar(transform(d, eje_entero = as.character(datos$eje)), levels(datos$eje), colores)
    g
  }
  if (n_barras > 24L && nlevels(d$grupo) > 1L) return(con_espec(.radar_mb_barras_paneles(d, colores, titulo, navy, fuente)))
  denso <- n_barras > 24L
  ancho <- if (denso) 0.9 else 0.8
  pt_cifra <- if (denso) max(7, min(11, 1.15 * 4.3 * 72 * ancho / n_barras)) else 11
  g <- ggplot2::ggplot(d, ggplot2::aes(x = .data$valor, y = .data$eje, fill = .data$grupo)) +
    ggplot2::geom_col(position = ggplot2::position_dodge2(reverse = TRUE, padding = if (denso) 0.08 else 0.15), width = ancho) +
    ggplot2::geom_text(ggplot2::aes(label = .data$etiqueta), position = ggplot2::position_dodge2(width = ancho, reverse = TRUE),
                       hjust = -0.15, size = pt_cifra / ggplot2::.pt, colour = navy, family = fuente) +
    ggplot2::scale_fill_manual(values = colores, breaks = levels(d$grupo)) +
    ggplot2::scale_x_continuous(limits = c(0, 112), breaks = seq(0, 100, 20), labels = function(x) paste0(x, "%"),
                                expand = ggplot2::expansion(mult = c(0, 0))) +
    ggplot2::labs(title = titulo, x = NULL, y = NULL, fill = NULL) +   # sin «% indicador»: lo dicen el eje y la tabla
    ggplot2::theme_minimal(base_size = 11, base_family = fuente) +
    ggplot2::theme(
      panel.grid.major.y = ggplot2::element_blank(), panel.grid.minor = ggplot2::element_blank(),
      panel.grid.major.x = ggplot2::element_line(colour = .std_color("filete"), linewidth = 0.3),
      axis.text.y = ggplot2::element_text(colour = navy, face = "bold", size = 11),
      axis.text.x = ggplot2::element_text(colour = .std_color("texto_suave"), size = 9),
      plot.subtitle = ggplot2::element_text(colour = navy, face = "bold", size = 12),
      legend.position = "bottom", legend.text = ggplot2::element_text(colour = navy, size = 11),
      plot.background = ggplot2::element_rect(fill = "transparent", colour = NA),
      panel.background = ggplot2::element_rect(fill = "transparent", colour = NA))
  con_espec(g)
}

# Barras del radar con muchos temas y públicos: un panel por público (en la paleta de actores, en el orden del radar),
# los temas en las mismas filas de todos los paneles y la cifra al extremo de la barra a 10 pt. Sin leyenda: el nombre
# del público encabeza su panel. Las cifras y el redondeo son los de `.radar_mb_barras`.
.radar_mb_barras_paneles <- function(d, colores, titulo, navy, fuente) {
  ggplot2::ggplot(d, ggplot2::aes(x = .data$valor, y = .data$eje, fill = .data$grupo)) +
    ggplot2::geom_col(width = 0.72, show.legend = FALSE) +
    ggplot2::geom_text(ggplot2::aes(label = .data$etiqueta), hjust = -0.12, size = 10 / ggplot2::.pt, colour = navy,
                       family = fuente) +
    ggplot2::facet_grid(cols = ggplot2::vars(.data$grupo)) +
    ggplot2::scale_fill_manual(values = colores, breaks = levels(d$grupo)) +
    ggplot2::scale_x_continuous(limits = c(0, 135), breaks = c(0, 50, 100), labels = function(x) paste0(x, "%"),
                                expand = ggplot2::expansion(mult = c(0, 0))) +
    ggplot2::labs(title = titulo, x = NULL, y = NULL, fill = NULL) +
    ggplot2::theme_minimal(base_size = 11, base_family = fuente) +
    ggplot2::theme(
      panel.grid.major.y = ggplot2::element_blank(), panel.grid.minor = ggplot2::element_blank(),
      panel.grid.major.x = ggplot2::element_line(colour = .std_color("filete"), linewidth = 0.3),
      panel.spacing.x = grid::unit(0.18, "in"), legend.position = "none",
      strip.text = ggplot2::element_text(colour = navy, face = "bold", size = 11),
      axis.text.y = ggplot2::element_text(colour = navy, face = "bold", size = 11),
      axis.text.x = ggplot2::element_text(colour = .std_color("texto_suave"), size = 9),
      plot.background = ggplot2::element_rect(fill = "transparent", colour = NA),
      panel.background = ggplot2::element_rect(fill = "transparent", colour = NA))
}

# Lineas y puntos comparativos: lo que el radar entre publicos dibuja por defecto con menos de 5 criterios. Es el dumbbell
# del recetario (`graficar_dumbbell`): una fila por tema, una linea que une el punto de cada publico, con la cifra al lado,
# en la paleta de actores del radar y con el eje de 0 a 100 %. Sin columna de diferencia: la brecha entre publicos no es
# lo que el radar contaba, y la tabla nativa ya da las cifras. Orden de temas y publicos: el del radar. El dumbbell
# compara exactamente dos publicos; con otro numero cae a barras, que si admiten cualquier cantidad.
.radar_mb_puntos <- function(datos, titulo = NULL, indicador = "", decimales = 0L, eje = NULL) {
  if (nlevels(datos$grupo) != 2L) return(.radar_mb_barras(datos, titulo = titulo, indicador = indicador, decimales = decimales))
  d <- data.frame(
    eje = factor(.radar_mb_eje_completo(levels(datos$eje))[as.integer(datos$eje)],   # R3: el criterio va completo; lo envuelve
                 levels = .radar_mb_eje_completo(levels(datos$eje))),                  # cada medio (graficos_rotulo_completo.R)
    grupo = factor(.radar_mb_capitalizar(as.character(datos$grupo)), levels = .radar_mb_capitalizar(levels(datos$grupo))),
    valor = datos$valor, n = if ("n" %in% names(datos)) datos$n else NA_real_, stringsAsFactors = FALSE)
  # Eje: por defecto acercado a los datos (el del dumbbell: multiplos de 5 con 3 puntos de margen, dentro de 0-100);
  # `eje` = list(tipo = "auto"|"0-100"|"personalizado", min, max). Un personalizado que deja fuera un dato se ensancha.
  tipo <- as.character(eje$tipo %||% "auto")[1]
  lim <- NULL
  if (identical(tipo, "0-100")) {
    lim <- c(0, 100)
  } else if (identical(tipo, "personalizado")) {
    v <- d$valor[is.finite(d$valor)]
    lim <- c(min(eje$min, floor(min(v))), max(eje$max, ceiling(max(v))))
    if (lim[1] < eje$min || lim[2] > eje$max) {
      .pulso_aviso(.aviso_en_lamina(sprintf("el eje pedido (%s a %s %%) dejaba fuera un dato; se ensanchó a %s–%s %%",
                                            eje$min, eje$max, lim[1], lim[2])))
    }
  }
  dibujar <- function(titulo_eje) graficar_dumbbell(d, orden = "declarado", titulo = titulo, titulo_eje = titulo_eje,
                    valores_decimales = decimales, mostrar_brecha = FALSE, limite_x = lim, size_punto = 4.6,
                    size_segmento = 1.8, leyenda_posicion = "abajo", var_n = NULL)
  # Sin rótulo sobre el eje (Gonzalo, 2026-10-28): «% De acuerdo + … · Eje desde 60 %» repetía lo que ya dicen las marcas
  # del eje y el encabezado de la tabla; era relleno.
  dibujar(NULL)
}

# Catalogo de estilos en la forma que consume el registro de graficadores. Se
# deriva de `.RADAR_MB_ESTILOS` en vez de copiarse en `graficos_metadata.R`: un
# estilo nuevo aparece en la UI solo, y uno retirado deja de ofrecerse sin dejar
# una opcion muerta en el selector.
.radar_mb_choices_ui <- function() {
  unname(lapply(names(.RADAR_MB_ESTILOS), function(clave) {
    est <- .RADAR_MB_ESTILOS[[clave]]
    list(value = clave,
         label = as.character(est$etiqueta %||% clave),
         hint  = as.character(est$descripcion %||% ""))
  }))
}

.radar_mb_estilo_args <- function(estilo = NULL) {
  clave <- tolower(trimws(as.character(estilo %||% "")[1]))
  if (!nzchar(clave) || is.null(.RADAR_MB_ESTILOS[[clave]])) clave <- "comparativo"
  utils::modifyList(.RADAR_MB_MARGENES, .RADAR_MB_ESTILOS[[clave]]$args)
}

# Piso del eje radial, en puntos porcentuales.
#
# El defecto es 0 y no el rango de los datos: con seis temas entre 90 % y 98 %,
# un eje autoajustado convierte ocho puntos de diferencia en la mitad del radio
# y exagera lo que el analista tendria que leer como «todos altos y parecidos».
# Pero cuando ESE es justamente el punto —ver la diferencia dentro de una banda
# estrecha— el piso se sube a proposito, y por eso se declara.
#
# Nunca por encima del valor mas bajo: el graficador recorta al centro lo que
# cae debajo del piso, y un 42 % dibujado en el centro se lee como cero. Si el
# piso pedido deja fuera un dato, se baja y se dice cual lo forzo.
.radar_mb_piso <- function(datos, eje_min) {
  piso <- suppressWarnings(as.numeric(eje_min %||% 0)[1])
  if (!is.finite(piso) || piso <= 0) return(0)
  piso <- min(piso, 99)
  v <- datos$valor[is.finite(datos$valor)]
  if (!length(v)) return(piso)
  minimo <- min(v)
  if (piso < minimo) return(piso)
  # Bajar EXACTAMENTE al minimo no basta: ese valor caeria en el centro del
  # radar, que es justo lo que se lee como cero. El piso se coloca un escalon
  # por debajo, redondeado a multiplos de cinco para que los anillos den cifras
  # legibles.
  nuevo <- max(0, floor((minimo - 5) / 5) * 5)
  culpable <- datos[is.finite(datos$valor) & datos$valor == minimo, , drop = FALSE][1, ]
  .pulso_aviso(.aviso_en_lamina(sprintf(
    "radar entre públicos: el eje ahora arranca en %s y no en %s — «%s» en %s vale %.1f%% y en %s quedaría en el centro.",
    format(nuevo), format(piso), as.character(culpable$eje), as.character(culpable$grupo),
    minimo, format(piso))))
  nuevo
}

#' Dibuja el radar comparativo.
.radar_mb_grafico <- function(datos, estilo = NULL, overrides = list(), titulo = NULL,
                              mostrar_valores = NULL, decimales = NULL, eje_min = NULL,
                              indicador = "", preset = list()) {
  if (!requireNamespace("ggplot2", quietly = TRUE)) {
    stop_api(500, "E_RADAR_SIN_GGPLOT2", "El paquete R 'ggplot2' no está instalado.")
  }
  # El nombre largo se recorta SOLO para dibujar. La tabla lo lleva entero.
  #
  # El recorte se calcula sobre los NIVELES y se aplica por posicion. Calcularlo
  # sobre la columna lo rompia: ahi cada eje aparece una vez por grupo, el
  # desambiguador leia esas repeticiones legitimas como homonimos y les colgaba
  # «(1) (2) (3)» — con lo que ningun valor casaba ya con su nivel y el radar se
  # quedaba sin una sola fila valida.
  niveles <- .radar_mb_recortar_eje(levels(datos$eje))
  datos$eje <- factor(niveles[as.integer(datos$eje)], levels = niveles)

  # La leyenda sale capitalizada: «Docentes», no «docentes». El nombre del grupo
  # es el nombre de la BASE tal como lo declara el estudio —sirve de clave— y en
  # la leyenda es un rotulo. Es el mismo defecto que P19 arreglo en la tabla, con
  # la misma funcion.
  #
  # Se capitaliza SOLO la copia que va al graficador y NO en el origen
  # (`.radar_mb_datos()`), porque de esos niveles cuelgan dos cosas mas: los
  # nombres de columna de la tabla —que `.radar_mb_tabla()` toma de
  # `levels(datos$grupo)`— y, sobre ellos, los overrides de `tabla_encabezados`,
  # que casan por clave con `match()`. Capitalizar arriba dejaria un
  # `docentes = "Docentes (n=51)"` declarado por el analista sin columna que
  # renombrar, en silencio.
  datos_graf <- datos
  lv <- levels(datos_graf$grupo)
  levels(datos_graf$grupo) <- .radar_mb_capitalizar(lv)

  args <- utils::modifyList(
    list(
      data = datos_graf,
      var_eje = "eje", var_grupo = "grupo", var_valor = "valor",
      escala_valor = "proporcion_100",
      # Sin límites fijos: el radar arranca en el múltiplo de 5 bajo el mínimo
      # (ADR 0092, F2.7d). Con c(0, 100) aquí el mazo seguía mostrando el eje
      # desde 0 (lo halló el verificador en la lámina de públicos).
      limites = NULL,
      titulo = titulo,
      # El indicador va aqui y no en el encabezado de la tabla: «De acuerdo +
      # Totalmente de Acuerdo» dentro de una celda se comia media tabla, y
      # ademas hace falta aunque la tabla este apagada — sin el, la telarana no
      # dice de que porcentaje habla.
      subtitulo = if (nzchar(trimws(as.character(indicador %||% "")))) {
        ind <- trimws(as.character(indicador))
        if (startsWith(ind, "%")) ind else paste0("% ", ind)   # "% Top Two Box" escrito por el analista no se duplica
      } else NULL
    ),
    .radar_mb_estilo_args(estilo)
  )
  # Margen derivado del rotulo lateral mas largo, salvo que el estilo lo declare: el defecto comun no es una decision.
  if (identical(args$margen_etiquetas, .RADAR_MB_MARGENES$margen_etiquetas)) {
    args$margen_etiquetas <- .radar_mb_margen_etiquetas(levels(datos$eje), args$wrap_ejes)
  }
  # Orden (O7c): base -> estilo -> preset del tipo -> lo que declara el elemento
  # -> sus overrides. El preset es el defecto del tipo, no un candado sobre el
  # grafico.
  if (length(preset)) args <- utils::modifyList(args, preset)

  # Lo que el analista declara pisa al estilo: el estilo es un punto de partida,
  # no un candado.
  if (!is.null(mostrar_valores)) {
    args$mostrar_valores <- isTRUE(mostrar_valores)
    # El umbral del graficador (3 %) existe para radares con muchos ejes de
    # valores chicos. Un indicador entre publicos no tiene ese problema y sus
    # ceros legitimos —un tema en el que nadie esta de acuerdo— merecen su
    # etiqueta, asi que aqui se apaga.
    # (Un umbral o una direccion que el preset declare siguen mandando, como
    # antes de O7c: son del tipo, no del grafico.)
    if (is.null(preset$valores_umbral_pct)) args$valores_umbral_pct <- 0
    # Hacia el centro: un indicador entre publicos vive en la banda alta, donde
    # el anillo exterior ya lo ocupa el nombre del tema. Escribir «98.0%» hacia
    # afuera lo tapaba.
    if (is.null(preset$valores_hacia_dentro)) args$valores_hacia_dentro <- TRUE
  }
  if (!is.null(decimales)) {
    dec <- suppressWarnings(as.integer(decimales)[1])
    if (is.finite(dec)) args$valores_decimales <- max(0L, min(3L, dec))
  }
  # Un piso declarado (incluido 0, «eje completo») manda sobre los `limites` del
  # preset; sin piso declarado rigen esos limites o, sin ellos, el automatico.
  if (!is.null(eje_min)) {
    args$limites <- NULL
    piso <- .radar_mb_piso(datos, eje_min)
    if (piso > 0) args$limites <- c(piso / 100, 1)
  }
  if (length(overrides)) args <- utils::modifyList(args, overrides)
  # El radar entre públicos calcula sus propios porcentajes (0 a 100): la escala no es configurable. El preset
  # `radar_tabla` trae `escala_valor = "proporcion_1"` para el radar de una base y, mezclado aquí, hacía que todo radar
  # entre públicos avisara «recibió valores de hasta 90 con la escala en proporción» (catálogo del recetario, 2026-10-14).
  args$escala_valor <- "proporcion_100"

  # Quedarse SOLO con lo que `graficar_radar()` acepta. El preset llega con el
  # estilo base ya heredado —`preservar_tamanos_texto`, `size_texto_barras`,
  # `size_titulo_slide`, `size_cuerpo_slide`—, que son de los graficadores de
  # barras y no de este; `do.call` con una sola clave ajena aborta la llamada
  # entera con «unused arguments».
  #
  # Y el fallo era invisible: el despachador reintenta sin `preset_args` cuando
  # el renderer falla, asi que la lamina salia igual, con los defectos del
  # graficador y sin ninguna de las catorce claves `tabla_*` que el proyecto
  # declara. Nadie veia un error; solo una tabla que no obedecia.
  # Una funcion con `...` acepta lo que sea, asi que no hay nada que filtrar. La
  # distincion importa: el filtro se aplica sobre la `graficar_radar` que este
  # visible en ese momento, y filtrar contra unos formals de `...` dejaria la
  # llamada sin argumentos.
  fml <- names(formals(graficar_radar))
  if (!"..." %in% fml) {
    desconocidas <- setdiff(names(args), fml)
    if (length(desconocidas)) args <- args[!names(args) %in% desconocidas]
  }
  do.call(graficar_radar, args)
}

# Tabla que acompana al radar: una fila por tema, una columna por publico, y el
# indicador en la esquina. Es lo que da las cifras exactas que la telarana solo
# insinua.
.radar_mb_tabla <- function(datos, etiqueta_corte = "", decimales = 0L) {
  dec <- suppressWarnings(as.integer(decimales)[1])
  if (!is.finite(dec)) dec <- 0L
  dec <- max(0L, min(3L, dec))
  ejes <- levels(datos$eje)
  grupos <- levels(datos$grupo)
  out <- data.frame(Tema = ejes, stringsAsFactors = FALSE)
  for (g in grupos) {
    col <- vapply(ejes, function(e) {
      v <- datos$valor[datos$eje == e & datos$grupo == g]
      if (!length(v) || is.na(v[1])) NA_real_ else round(v[1], dec)
    }, numeric(1))
    out[[g]] <- unname(col)
  }
  attr(out, "indicador") <- as.character(etiqueta_corte %||% "")
  # El formato viaja con la tabla: el redondeo y el texto tienen que decir lo
  # mismo, o la celda muestra 98 y el numero guardado es 98.04.
  attr(out, "decimales") <- dec
  out
}

# -----------------------------------------------------------------------------
# Elemento de plan y renderer
# -----------------------------------------------------------------------------

#' @title Radar comparativo entre públicos
#' @family reporte
#' @param vars Lista NOMBRADA `titulo del eje -> character()` de referencias
#'   `base$variable`. Misma forma que `vars` en `p_barras_multiapiladas(modo =
#'   "var_cruce")`, para que el emparejado se declare una sola vez.
#' @param corte Códigos de la escala que suman el indicador: `"3,4"`.
#' @param estilo Clave de estilo: `comparativo`, `silueta`, `auditoria`, `limpio`.
#' @param corte_etiqueta Nombre del indicador. Si falta, la tabla lo omite.
#' @param titulos_grupo Títulos de los temas, `clave -> título`. Cuando llega,
#'   reemplaza la clave de `vars` como etiqueta del vértice; lo que no se nombra
#'   conserva su clave.
#' @param mostrar_tabla Alias viejo de `tabla`: `TRUE` es `"auto"` y `FALSE` es `"no"`. Solo rige si `tabla` no se declara.
#' @param tabla Tabla de datos del gráfico (lo que reporta el indicador: criterios por públicos): `"auto"` (defecto; tabla
#'   junto al radar y ninguna con líneas y puntos o barras), `"si"` (en cualquiera de las tres formas) o `"no"`.
#' @param word_tabla Solo para el Word: `TRUE` pone una tabla nativa, centrada y encima de la figura. Por defecto no va y
#'   no hereda `tabla`.
#' @param mostrar_valores Si `TRUE`, escribe el porcentaje en cada vértice.
#' @param decimales Decimales del porcentaje, en el vértice y en la tabla.
#'   `0` da enteros.
#' @param eje_min Piso del eje radial en puntos porcentuales. `0` es el eje
#'   completo; `50` estira la mitad alta para ver diferencias dentro de una
#'   banda estrecha.
#'
#'   Los tres aceptan `NULL` —el defecto—, que significa «el gráfico no opina»
#'   (O7c): rige el preset del tipo (`mostrar_valores`, `valores_decimales`,
#'   `limites`) y, sin él, `FALSE`, 0 y 0. Ver `.radar_mb_resolver()`.
#' @param tabla_titulo Encabezado de la primera columna, que escribe el analista. Vacío
#'   queda vacío y se avisa.
#' @param tabla_encabezados Renombres de las columnas de público, `clave=Título`
#'   por línea. Lo que no se nombra se queda como está.
#' @param tabla_ancho_tema Ancho de la primera columna como fracción del ancho
#'   de la tabla (0.2–0.8). Vacío = lo que pida el contenido.
#' @param tabla_proporcion Ancho de la tabla respecto al radar. `1` es la mitad
#'   de la lámina para cada uno; el defecto da más espacio al radar.
#' @param titulo,overrides,base,filtros Como el resto de elementos del plan.
#' @export
p_radar_publicos <- function(
    vars,
    corte,
    estilo = "comparativo",
    corte_etiqueta = NULL,
    mostrar_tabla = TRUE,
    # ADR 0072: la tabla sale como tabla de PowerPoint, no dibujada.
    # `NULL` y no `FALSE`: el elemento tiene que poder NO opinar para que el
    # preset del proyecto decida. Con `FALSE` el `%||%` del render nunca caia
    # al preset —`FALSE` no es `NULL`— y `tabla_nativa` del proyecto no llegaba.
    tabla_nativa  = NULL,
    mostrar_valores = NULL,
    decimales = NULL,
    eje_min = NULL,
    tabla_titulo = NULL,
    tabla_encabezados = NULL,
    tabla_ancho_tema = NULL,
    tabla_proporcion = NULL,
    titulo = NULL,
    overrides = list(),
    base = list(),
    filtros = list(),
    titulos_grupo = NULL,
    fallback_pocos = NULL,
    eje_pocos = NULL,
    eje_pocos_min = NULL,
    eje_pocos_max = NULL,
    forma = NULL,
    tabla = NULL,
    word_tabla = NULL
) {
  vars <- .graf_aplicar_titulos_grupo(vars, titulos_grupo, "p_radar_publicos()")
  tabla <- .radar_mb_tabla_modo(tabla, mostrar_tabla)   # graficos_radar_tabla.R
  fallback_pocos <- .radar_mb_fallback(fallback_pocos)
  forma <- .radar_mb_forma(forma)
  eje_pocos_l <- .radar_mb_eje_pocos(eje_pocos, eje_pocos_min, eje_pocos_max)
  if (!is.list(vars) || !length(vars)) {
    .plan_spec_abort("p_radar_publicos(): `vars` debe ser una lista nombrada no vacía.")
  }
  if (is.null(names(vars)) || any(!nzchar(trimws(names(vars))))) {
    .plan_spec_abort("p_radar_publicos(): cada eje necesita nombre — es la etiqueta del vertice.")
  }
  if (!length(.radar_mb_codigos(corte))) {
    .plan_spec_abort("p_radar_publicos(): `corte` debe traer al menos un código de la escala.")
  }
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  if (!is.list(base)) .plan_spec_abort("`base` debe ser lista.")

  el <- list(
    .element_type  = "radar_publicos",
    # `var = NULL` explicito y no por omision: el motor del PPT lee `el$var` para
    # titular la lamina, y el `$` de R hace MATCH PARCIAL cuando no encuentra el
    # nombre exacto. Sin este campo, `el$var` devolvia `vars` —una lista nombrada
    # de vectores— que el resolvedor deparseaba a `c("docentes$p30_1", ...)` y
    # tumbaba el mazo entero con «La fuente c("docentes no existe en data».
    var            = NULL,
    vars           = lapply(vars, function(x) as.character(unlist(x))),
    corte          = .graf_corte_unido(corte),
    corte_etiqueta = as.character(corte_etiqueta %||% "")[1],
    estilo         = as.character(estilo %||% "comparativo")[1],
    mostrar_tabla  = !identical(tabla, "no"),   # derivado de `tabla`: lo que leen los consumidores viejos
    tabla          = tabla,
    word_tabla     = .radar_mb_word_tabla(word_tabla),
    tabla_nativa   = if (is.null(tabla_nativa)) NULL else isTRUE(tabla_nativa),
    mostrar_valores = if (is.null(mostrar_valores)) NULL else isTRUE(mostrar_valores),
    decimales      = if (is.null(decimales)) NULL else .radar_mb_decimales(decimales),
    eje_min        = if (is.null(eje_min)) NULL else .radar_mb_eje_min(eje_min),
    tabla_titulo   = as.character(tabla_titulo %||% "")[1],
    tabla_encabezados = .radar_mb_renombres(tabla_encabezados),
    tabla_ancho_tema  = .radar_mb_fraccion(tabla_ancho_tema),
    tabla_proporcion  = .radar_mb_proporcion(tabla_proporcion),
    title_slide    = titulo,
    fallback_pocos = fallback_pocos,
    forma          = forma,
    eje_pocos      = eje_pocos_l$tipo,
    eje_pocos_min  = eje_pocos_l$min,
    eje_pocos_max  = eje_pocos_l$max,
    overrides      = overrides,
    base           = base,
    filtros        = .ppt_norm_filters(filtros)
  )
  class(el) <- c("ppt_element", "list")
  el
}

# Que se dibuja con menos de 5 criterios: `puntos` (lineas y puntos comparativos, defecto) o `barras`. `NULL` o vacio =
# defecto; otro valor aborta en vez de caer en silencio al defecto.
.radar_mb_fallback <- function(x) {
  if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x[1])))) return(NULL)
  v <- tolower(trimws(as.character(x[1])))
  if (!v %in% c("puntos", "barras")) {
    .plan_spec_abort("`fallback_pocos` debe ser «puntos» o «barras»; llegó «", x[1], "».")
  }
  v
}

# Forma del grafico (peticion del usuario, 2026-10-23): `auto` (defecto; radar con 5 a 8 criterios, `fallback_pocos` con menos),
# `puntos` (lineas y puntos siempre), `radar` (radar aunque haya menos de 5; con menos de 3 no se puede dibujar) o `barras`.
# `NULL` o vacio = `auto` (se guarda `NULL`: el slot no opina); otro valor aborta en vez de caer en silencio.
.radar_mb_forma <- function(x) {
  if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x[1])))) return(NULL)
  v <- tolower(trimws(as.character(x[1])))
  if (!v %in% c("auto", "puntos", "radar", "barras")) {
    .plan_spec_abort("`forma` debe ser «auto», «puntos», «radar» o «barras»; llegó «", x[1], "».")
  }
  if (identical(v, "auto")) NULL else v
}

# Eje del grafico de lineas y puntos (menos de 5 criterios): `auto` (acercado a los datos, defecto), `0-100` o
# `personalizado` con minimo y maximo (0 a 99 y 1 a 100, minimo < maximo). Vacio = defecto; otra cosa aborta.
.radar_mb_eje_pocos <- function(tipo, min = NULL, max = NULL) {
  vacio <- function(x) is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x[1])))
  if (vacio(tipo)) return(list(tipo = NULL, min = NULL, max = NULL))
  t <- tolower(trimws(as.character(tipo[1])))
  if (!t %in% c("auto", "0-100", "personalizado")) {
    .plan_spec_abort("`eje_pocos` debe ser «auto», «0-100» o «personalizado»; llegó «", tipo[1], "».")
  }
  if (!identical(t, "personalizado")) return(list(tipo = t, min = NULL, max = NULL))
  lo <- if (vacio(min)) NA_real_ else suppressWarnings(as.numeric(min[1]))
  hi <- if (vacio(max)) NA_real_ else suppressWarnings(as.numeric(max[1]))
  if (!is.finite(lo) || !is.finite(hi)) {
    .plan_spec_abort("`eje_pocos` personalizado necesita `eje_pocos_min` y `eje_pocos_max` numéricos.")
  }
  if (lo < 0 || lo > 99 || hi < 1 || hi > 100 || lo >= hi) {
    .plan_spec_abort("`eje_pocos_min` y `eje_pocos_max` deben ir entre 0 y 100, con el mínimo menor que el máximo; llegó ",
                     lo, " y ", hi, ".")
  }
  list(tipo = t, min = lo, max = hi)
}

#' Lo que el radar entre públicos dibuja: el elemento, luego el preset, luego el defecto (O7c).
#'
#' `eje_min` se queda en `NULL` cuando ni el elemento lo declara ni hay defecto
#' que poner: si el preset trae `limites`, son esos los que rigen; si no, `NULL`
#' equivale a 0 (sin piso) en `.radar_mb_grafico()`.
#' @keywords internal
.radar_mb_resolver <- function(el, preset_args = list()) {
  preset_args <- preset_args %||% list()
  list(
    mostrar_valores = isTRUE(el$mostrar_valores %||% preset_args$mostrar_valores %||% FALSE),
    decimales = .radar_mb_decimales(el$decimales %||% preset_args$valores_decimales %||% 0L),
    eje_min = el$eje_min
  )
}

# El despacho del PPT resuelve por convencion de nombre —`.render_<etype>` con
# `inherits = TRUE`— asi que este renderer se encuentra sin tocar
# `reporte_plan_ppt.R`, que esta congelado a crecimiento.
#
# Las fuentes se toman con `dynGet()` de la pila de llamada. El despacho pasa
# solo `(el, preset_args)` y no hay forma de anadir un argumento sin hacer crecer
# el archivo congelado; `dynGet` existe justo para leer una variable del entorno
# de llamada sin acoplarse a la profundidad del frame. Si no aparecen, se dice:
# un radar comparativo sin las bases no tiene nada que comparar.
.render_radar_publicos <- function(el, preset_args = list()) {
  data_sources <- dynGet("data_sources", ifnotfound = NULL)
  inst_sources <- dynGet("instrument_sources", ifnotfound = NULL)
  if (!length(data_sources) || !length(inst_sources)) {
    stop("radar_publicos: el render no expone las fuentes del estudio.", call. = FALSE)
  }
  sources <- list(data_sources = data_sources, inst_sources = inst_sources)

  datos <- .radar_mb_datos(el$vars, el$corte, sources, filtros = el$filtros %||% list(),
                           decimales = .radar_mb_resolver(el, preset_args)$decimales)
  invalidas <- which(
    !is.finite(datos$valor) | !is.finite(datos$n) | datos$n <= 0
  )
  if (length(invalidas)) {
    celda <- datos[invalidas[[1]], , drop = FALSE]
    stop(
      "radar_publicos: la celda observada del tema `", as.character(celda$eje),
      "` y la fuente `", as.character(celda$grupo),
      "` quedó sin denominador válido; el radar no inventa ese vértice.",
      call. = FALSE
    )
  }
  # O7c: el preset va DEBAJO de lo que el elemento declara. Antes se mezclaba
  # con `el$overrides` y esa mezcla se aplicaba al final, asi que el preset
  # pisaba los decimales, las cifras y el piso del propio grafico.
  res <- .radar_mb_resolver(el, preset_args)
  # Regla de 5 a 8 criterios: se avisa siempre que este fuera de rango; por debajo del minimo el dibujo son lineas y puntos
  # (o barras) y, por encima del maximo en la forma automatica, barras comparativas (G11).
  n_ejes <- nlevels(datos$eje)
  fallback <- .radar_mb_fallback(el$fallback_pocos) %||% "puntos"
  forma <- .radar_mb_forma(el$forma) %||% "auto"
  aviso_ejes <- .radar_mb_aviso_ejes(n_ejes, fallback, forma)
  if (!is.null(aviso_ejes)) .pulso_aviso(.aviso_en_lamina(aviso_ejes))
  if (identical(forma, "radar") && n_ejes < 3L) {
    .plan_spec_abort("radar_publicos: la forma «radar» necesita al menos 3 criterios; esta lámina tiene ", n_ejes, ".")
  }
  dibuja <- if (forma %in% c("puntos", "barras")) forma else if (identical(forma, "radar")) "radar" else
    if (n_ejes < .RADAR_MIN_CRITERIOS) fallback else if (n_ejes > .RADAR_MAX_CRITERIOS) "barras" else "radar"
  # Con más de 5 públicos el radar automático pasa a mapa de calor (graficos_radar_calor.R).
  if (identical(dibuja, "radar") && .radar_mb_calor_procede(nlevels(datos$grupo), forma)) {
    dibuja <- "calor"
    .pulso_aviso(.aviso_en_lamina(.radar_mb_aviso_calor(nlevels(datos$grupo))))
  }
  g <- if (identical(dibuja, "calor")) {
    .calor_aplicar_mandos(.radar_mb_calor(datos, titulo = el$title_slide, indicador = el$corte_etiqueta, decimales = res$decimales),
                          el$overrides)
  } else if (identical(dibuja, "barras")) {
    .radar_mb_barras(datos, titulo = el$title_slide, indicador = el$corte_etiqueta, decimales = res$decimales)
  } else if (identical(dibuja, "puntos")) {
    .radar_mb_puntos(datos, titulo = el$title_slide, indicador = el$corte_etiqueta, decimales = res$decimales,
                      eje = list(tipo = el$eje_pocos, min = el$eje_pocos_min, max = el$eje_pocos_max))
  } else .radar_mb_grafico(datos, estilo = el$estilo,
                         # `tabla = "no"` apaga también la tabla del radar: el preset del proyecto trae
                         # `mostrar_tabla_derecha = TRUE` y la lámina nativa la dibujaba aunque se pidió sin ella.
                         overrides = utils::modifyList(as.list(el$overrides %||% list()),
                           if (!isTRUE(el[[".word_render"]]) && identical(.radar_mb_tabla_modo_el(el), "no"))
                             list(mostrar_tabla_derecha = FALSE) else list()),
                         titulo = el$title_slide,
                         mostrar_valores = res$mostrar_valores,
                         decimales = res$decimales,
                         eje_min = res$eje_min,
                         indicador = el$corte_etiqueta,
                         preset = as.list(preset_args %||% list()))
  if (identical(dibuja, "radar")) g <- .lam_radar_nat_ejes_enteros(g, levels(datos$eje))   # la lámina nativa rotula el criterio entero
  # La tabla de datos (graficos_radar_tabla.R): el Word no la pinta dentro de la imagen —si la pide, `word_tabla`, va como
  # tabla nativa de Word encima de la figura—; el PPT la lleva segun `tabla`.
  info_tabla <- function() { .radar_mb_avisar_sin_encabezado(el)
    .radar_mb_tabla_cifras(datos, res$decimales, el$corte_etiqueta, el$tabla_titulo %||% "", el$tabla_encabezados %||% list()) }
  if (isTRUE(el[[".word_render"]])) {
    return(if (!identical(dibuja, "calor") && .radar_mb_word_tabla_procede(el, dibuja)) .radar_mb_word_adjuntar(g, info_tabla()) else g)
  }
  modo_tabla <- .radar_mb_tabla_modo_el(el)
  if (identical(modo_tabla, "no") || identical(dibuja, "calor")) return(g)   # el calor ya lleva cada cifra
  if (!identical(dibuja, "radar")) {
    return(if (.radar_mb_tabla_procede(modo_tabla, dibuja)) .radar_mb_tabla_adjuntar(g, info_tabla(), dibuja) else g)
  }

  tabla <- .radar_mb_tabla(datos, el$corte_etiqueta, decimales = res$decimales)
  .radar_mb_avisar_sin_encabezado(el)
  .radar_mb_componer(g, tabla,
                     # Mismo orden que el resto: elemento, luego preset. Leyendolo
                     # solo del elemento, un `tabla_nativa` declarado en el
                     # preset del proyecto no llegaba nunca.
                     tabla_nativa = isTRUE(el$tabla_nativa %||%
                                             preset_args$tabla_nativa),
                     titulo_tema = el$tabla_titulo,
                     encabezados = el$tabla_encabezados,
                     ancho_tema = el$tabla_ancho_tema,
                     proporcion = el$tabla_proporcion,
                     # El elemento manda sobre el preset, y el preset sobre el
                     # defecto: el mismo orden que el resto del motor.
                     texto_pt = el$tabla_texto_pt %||%
                       preset_args$tabla_body_size %||%
                       preset_args$tabla_texto_pt %||% .RADAR_MB_TEXTO_PT)
}

# Envuelve el texto de la primera columna para que la tabla quepa en su mitad de
# la lamina. Sin esto, `tableGrob` —que dimensiona por contenido y no recorta—
# devolvia un grob mas ancho que la diapositiva.
.radar_mb_envolver <- function(x, ancho = 58L) {
  x <- as.character(x)
  if (!requireNamespace("stringr", quietly = TRUE)) return(x)
  stringr::str_wrap(x, width = ancho)
}

# Encabezados finales de la tabla.
#
# La primera columna lleva lo que escriba el analista en `tabla_titulo`; sin él
# queda vacía y se avisa (Gonzalo, 2026-10-28): «Tema» de fábrica era relleno.
#
# Las columnas de publico se renombran por clave, y la clave es el nombre de la
# base tal como llega del estudio: «docentes», no «Docentes». Lo que no se
# nombra se queda como esta.
#
# Y se capitalizan. La clave de base viaja en minuscula porque asi la nombra el
# estudio, pero un encabezado de tabla no es una clave: el entregable aprobado
# escribe «Docentes», «Estudiantes» y «Egresados» y el motor sacaba las tres en
# minuscula. Solo la inicial —el resto se deja intacto para no destrozar siglas
# como «I+D+i» ni un «PUCP» a media frase—, y solo cuando la palabra empieza en
# minuscula: un nombre ya capitalizado no se toca.
# Prueba con Acreditación (2026-12-20): la clave de la base lleva guiones bajos
# ("Estudiantes_de_pregrado") y el panorama, el radar, el dumbbell, la cobertura y
# el pie la escribían tal cual. El nombre del público va con espacios, como en la
# app (`nombrePublico`, multiapiladas/temasPublicos.ts).
.radar_mb_capitalizar <- function(x, declarado = TRUE) {
  if (isTRUE(declarado)) x <- .graficos_rotulo_base_declarado(x)   # el nombre que la base tiene en la app (graficos_rotulo_publico.R)
  x <- ifelse(is.na(x), x, trimws(gsub("_+", " ", x)))
  primera <- substr(x, 1, 1)
  hay <- !is.na(x) & nzchar(x) & primera != toupper(primera)
  x[hay] <- paste0(toupper(primera[hay]), substring(x[hay], 2))
  x
}


.radar_mb_nombres_tabla <- function(tabla, titulo_tema = "", encabezados = list()) {
  # La capitalizacion se aplica a los nombres crudos, ANTES de los overrides:
  # un `tabla_encabezados` declarado a mano es una decision explicita y sale
  # literal, aunque el autor lo escriba en minuscula.
  nombres <- .radar_mb_capitalizar(names(tabla))
  titulo_tema <- trimws(as.character(titulo_tema %||% "")[1])
  nombres[1] <- if (is.na(titulo_tema)) "" else titulo_tema   # sin «Tema» de fábrica: lo escribe el analista
  for (clave in names(encabezados %||% list())) {
    j <- match(clave, names(tabla))
    if (!is.na(j)) nombres[j] <- as.character(encabezados[[clave]])
  }
  nombres
}

# Compone el radar con su tabla. La tabla NO es adorno: con tres publicos sobre
# una banda de ocho puntos, la telarana dice la forma y la tabla dice la cifra.
# Etiquetar los vertices seria poner 18 numeros dentro de esa banda.
#
# `cowplot` y `gridExtra` ya son dependencias declaradas; no se anade ninguna.
#' Compone el radar con su tabla al costado
#'
#' `texto_pt` sale del preset y no de un literal. Estuvo escrito a mano —un 9
#' fijo en el `ttheme`— y era invisible desde fuera: subir `tabla_body_size` en
#' el proyecto no movia un punto, porque ese parametro gobierna la tabla del
#' radar clasico y esta es la del radar multibase, que es la que atiende el modo
#' `publicos`. Dos tablas distintas con nombres parecidos y una sola
#' configurable.
#'
#' @keywords internal
.radar_mb_componer <- function(grafico, tabla, titulo_tema = "", encabezados = list(),
                               ancho_tema = NA_real_, proporcion = NA_real_,
                               texto_pt = .RADAR_MB_TEXTO_PT,
                               tabla_nativa = FALSE) {
  # ADR 0093 (N6): la lámina 90 dibuja esta misma tabla al lado del radar, con el encabezado que ve el analista.
  espec <- attr(grafico, "pulso_espec")
  if (identical(espec$tipo, "radar")) {
    espec$con_tabla <- TRUE
    espec$encabezado <- .radar_mb_nombres_tabla(tabla, titulo_tema, encabezados)[1]
    # Las cifras son las de esta tabla: los decimales del analista y «—» donde no hay dato (verificador de N6).
    dec_t <- suppressWarnings(as.integer(attr(tabla, "decimales") %||% 0L)[1]); if (!is.finite(dec_t)) dec_t <- 0L
    # R12-1: la fila se busca por CRITERIO, no por su rótulo. `espec$ejes` trae el nombre recortado del dibujo
    # («Comunicación eficaz: oral, escrita y no…») y la tabla el entero: casarlos por texto dejaba la fila en «—».
    filas <- .radar_mb_filas_tabla(espec$ejes, as.character(tabla[[1]]))
    espec$ejes_tabla <- ifelse(is.na(filas), espec$ejes, as.character(tabla[[1]])[filas])   # la tabla lleva el entero
    for (k in seq_along(espec$grupos)) {
      g <- espec$grupos[k]
      # La tabla nombra sus columnas por la fuente cruda («docentes») y el radar, capitalizada («Docentes»). Sin
      # coincidencia no se adivina por posición: con columnas reordenadas daría las cifras de otra fuente.
      j <- match(tolower(g), tolower(names(tabla))); if (is.na(j) || j < 2L) next
      v <- tabla[[j]][filas]
      espec$cifras[, g] <- ifelse(is.na(v), "\u2014", .pulso_fmt_pct_half_up(espec$valores[, g], dec_t))
    }
    attr(grafico, "pulso_espec") <- espec
  }
  if (.solo_espec()) return(grafico)
  if (!requireNamespace("gridExtra", quietly = TRUE) ||
      !requireNamespace("cowplot", quietly = TRUE)) {
    return(grafico)
  }
  navy <- .std_color("azul")
  gris <- .std_color("fondo")

  dec <- suppressWarnings(as.integer(attr(tabla, "decimales") %||% 0L)[1])
  if (!is.finite(dec)) dec <- 0L
  patron <- paste0("%.", max(0L, min(3L, dec)), "f%%")
  fmt <- tabla
  # La primera columna se envuelve. `tableGrob` dimensiona por contenido y no
  # recorta: un tema de 200 caracteres producia una tabla mas ancha que la
  # lamina, que se salia por la derecha y encima tapaba el radar.
  fmt[[1]] <- .radar_mb_envolver(as.character(fmt[[1]]))
  for (j in seq_len(ncol(fmt))[-1]) {
    fmt[[j]] <- ifelse(is.na(fmt[[j]]), "—", sprintf(patron, fmt[[j]]))
  }
  names(fmt) <- .radar_mb_nombres_tabla(tabla, titulo_tema, encabezados)

  n <- nrow(fmt)
  k <- ncol(fmt)

  # `gridExtra` recicla los estilos CELDA A CELDA en orden de columna, no por
  # columna: un vector de largo `k` alineaba una fila si y otra no. Hay que dar
  # el valor de cada celda, repetido `n` veces por columna.
  #
  # El tema a la izquierda y las cifras a la derecha: una columna de porcentajes
  # justificada a la izquierda no deja comparar de un vistazo.
  hjust_cel <- rep(c(0, rep(1, k - 1)), each = n)
  x_cel     <- rep(c(0.04, rep(0.94, k - 1)), each = n)
  # El rayado es por FILA, asi que se repite el patron por columna en vez de
  # alternar celda a celda —que producia un tablero de ajedrez—.
  fill_cel  <- rep(rep_len(c("white", gris), n), times = k)

  base_pt <- suppressWarnings(as.numeric(texto_pt)[1])
  if (!is.finite(base_pt) || base_pt <= 0) base_pt <- .RADAR_MB_TEXTO_PT

  tema <- gridExtra::ttheme_minimal(
    base_size = base_pt,
    core = list(
      fg_params = list(col = navy, hjust = hjust_cel, x = x_cel),
      bg_params = list(fill = fill_cel, col = "white", lwd = 1.2)
    ),
    colhead = list(
      fg_params = list(col = "white", fontface = "bold",
                       hjust = c(0, rep(1, k - 1)),
                       x = c(0.04, rep(0.94, k - 1))),
      bg_params = list(fill = navy, col = "white", lwd = 1.2)
    )
  )

  grob <- gridExtra::tableGrob(fmt, rows = NULL, theme = tema)
  # `tableGrob` dimensiona por contenido, asi que un encabezado largo empuja la
  # primera columna hasta comerse la tabla. Con un ancho declarado se reparte a
  # mano: la primera columna toma su fraccion y el resto se divide en partes
  # iguales, que es lo que hace comparables las cifras.
  if (is.finite(ancho_tema) && k > 1L) {
    ancho_total <- sum(as.numeric(grid::convertWidth(grob$widths, "cm")))
    if (is.finite(ancho_total) && ancho_total > 0) {
      resto <- (1 - ancho_tema) / (k - 1)
      grob$widths <- grid::unit(c(ancho_tema, rep(resto, k - 1)) * ancho_total, "cm")
    }
  }
  rel <- if (is.finite(proporcion)) proporcion else 1

  # ADR 0072. Con `tabla_nativa`, la tabla no se dibuja: viaja como datos y el
  # renderer la emite con `flextable` en el hueco que aqui se le reserva. El
  # modo `publicos` componia su propia tabla con `tableGrob` y por eso no
  # entraba por el camino de `graficar_radar()`, aunque el puente ya existiera.
  if (isTRUE(tabla_nativa)) {
    frac_tabla <- rel / (1.35 + rel)
    # El canvas NO reserva hueco para la tabla. Lo hacia —un `NULL` de ancho
    # `rel` al lado del radar— y el sitio quedaba reservado DOS veces: el canvas
    # dejaba su parte derecha en blanco Y el renderer colocaba la tabla en el
    # mismo cajon via `geom_frac`. En la lamina se veia el radar encogido a la
    # izquierda, un cuadro vacio en medio y la tabla al final.
    #
    # `geom_frac` SE CONSERVA: es lo que le dice al renderer donde va la tabla,
    # y sin el cae al camino de «solo tabla» y el radar desaparece entero —
    # medido, en un intento anterior la lamina salio con la tabla y nada mas—.
    # Quien deja de solapar es el GRAFICO: el renderer recorta su slot a
    # `1 - frac_tabla` al ver esa misma geometria.
    canvas <- grafico
    return(.tabla_nativa_adjuntar(
      canvas, fmt,
      estilo = list(
        font_family = "Arial",
        body_size = texto_pt,
        header_size = texto_pt,
        # Aqui el radar SIEMPRE se ve —el modo `publicos` compone radar y
        # tabla—, asi que la geometria siempre corresponde.
        geom_frac = list(x = 1 - frac_tabla, y = 0, w = frac_tabla, h = 1)
      )
    ))
  }

  out <- cowplot::plot_grid(grafico, cowplot::ggdraw(grob),
                            ncol = 2, rel_widths = c(1.35, rel))
  attr(out, "pulso_espec") <- attr(grafico, "pulso_espec")
  out
}


# Grosor maximo de linea, en unidades de ggplot, cuando varias series comparten
# el radar. Medido sobre la lamina 53 del mazo, con tres publicos cuyos valores
# van de 91 a 98: a 1.2 las tres telaranas se funden en una banda y solo se ve
# la ultima dibujada; a 0.6 se distinguen las tres. El entregable aprobado
# dibuja lineas visiblemente mas finas y ahi si se ven sus tres series.
.RADAR_MB_LINEA_MAX_MULTISERIE <- 0.6


#' Acota el grosor de linea cuando las series se pisan
#'
#' Un radar de una serie puede permitirse la linea que quiera. Con varias, el
#' grosor compite con la distancia entre ellas: si dos publicos difieren en dos
#' puntos porcentuales y la linea ocupa mas que eso sobre el radio, la de arriba
#' tapa a la de abajo y la lamina promete tres series que no se ven.
#'
#' El criterio es la separacion MINIMA observada, no la media: basta un eje
#' donde dos series casi coincidan para que ahi se pisen, y ese es justo el
#' punto que el lector mira.
#'
#' No sube el grosor, solo lo baja. Un valor fino declarado por el analista es
#' una decision y se respeta.
#'
#' NO ESTA ENGANCHADO. Se probo en `.radar_mb_componer()`, justo despues de
#' `.radar_mb_estilo_args()`, y se descarto con medicion: el tope SI se aplica
#' —trazado, `size_linea` sale de 1.1 a 0.6 en las seis llamadas del mazo— y el
#' dibujo de las laminas 53 y 54 NO cambia ni una decima, ni con 0.6 ni con
#' 0.35. Luego el `size_linea` de esa llamada no es el que pinta esas laminas:
#' hay otro camino de dibujo, y encontrarlo es el siguiente paso de P29a.
#'
#' El helper se conserva porque el criterio es correcto y esta medido: con tres
#' series de 91 a 98 sobre un eje 0-100, a 1.2 se funden y a 0.6 se distinguen
#' —comprobado renderizando los tres grosores por separado—.
#'
#' @param size_linea Grosor declarado.
#' @param datos Datos del radar, con `grupo` y `valor`.
#' @param limites Rango del eje radial.
#' @return El grosor, acotado si procede.
#' @keywords internal
.radar_mb_linea_legible <- function(size_linea, datos, limites = c(0, 100)) {
  sz <- suppressWarnings(as.numeric(size_linea)[1])
  if (!is.finite(sz) || sz <= 0) return(size_linea)

  n_series <- length(unique(stats::na.omit(as.character(datos$grupo))))
  if (n_series < 2L) return(sz)

  rango <- suppressWarnings(diff(range(as.numeric(limites), na.rm = TRUE)))
  if (!is.finite(rango) || rango <= 0) return(sz)

  # Separacion minima entre series, eje por eje, como fraccion del radio.
  sep <- vapply(split(datos$valor, datos$eje), function(v) {
    v <- sort(suppressWarnings(as.numeric(v)))
    v <- v[is.finite(v)]
    if (length(v) < 2L) return(NA_real_)
    min(diff(v))
  }, numeric(1))
  sep <- sep[is.finite(sep)]
  if (!length(sep)) return(sz)

  sep_min <- min(sep) / rango
  # Dos series que coinciden EXACTAMENTE en un eje se pisan ahi hagas lo que
  # hagas; lo que se protege es que no se pisen en todo el recorrido.
  if (sep_min <= 0) sep_min <- min(sep[sep > 0], na.rm = TRUE) / rango
  if (!is.finite(sep_min) || sep_min <= 0) return(min(sz, .RADAR_MB_LINEA_MAX_MULTISERIE))

  # Por debajo del 5 % del radio de separacion, la linea gruesa funde las
  # series: es el caso medido —91 a 98 sobre 0-100, o sea 1 a 7 %—.
  if (sep_min >= 0.05) return(sz)
  min(sz, .RADAR_MB_LINEA_MAX_MULTISERIE)
}

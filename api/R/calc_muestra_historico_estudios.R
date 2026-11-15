# Histórico con varios estudios en Cálculo de muestra de aulas (ADR 0146).
#
# Un proyecto guardaba un solo estudio anterior en
# `calc_muestra_referencia_asistencia`. Ahora guarda una lista,
# `calc_muestra_estudios_anteriores` (schema v1), con uno de referencia y un modo
# que decide qué tasa usa el cálculo. Las claves viejas quedan como COPIA del
# estudio de referencia y solo las escribe este archivo
# (`calc_muestra_historico_aplicar`, D-4 a): sus quince consumidores, Monitoreo
# incluido, no cambian.
#
# UNA SOLA FUNCIÓN decide la tasa por facultad:
# `calc_muestra_historico_efectividad_por_facultad()`. La consumen el sello del
# marco (calc_muestra_aulas_efectividad_sello.R) y `GET /state`; ninguna otra
# superficie la recalcula.
#
# Cifras y bases (ADR 0146 punto 3, ADR 0060):
# - `tasa` (rendimiento) = Σ efectivas / Σ elegibles sobre las aulas aplicadas
#   de la facultad en ese estudio. Nivel: facultad por estudio.
# - `multiplicador` F = Σ efectivas / Σ R*(elegibles)·elegibles sobre las aulas
#   de los estudios que entran según el modo (razón de sumas, D-2 b), con k la
#   suma de aulas. Vale si k ≥ 12 y 0 < F ≤ 2; si no, F = 1 declarado.
# - R* es la curva por tamaño que el motor aplica: se sella primero desde los
#   mismos estudios y F se calcula contra ella (antes se calculaba contra la
#   embebida y la sellada era otra).
# - "Total del estudio" = Σ efectivas / Σ elegibles sobre todas sus aulas
#   aplicadas. Nivel: estudio. No es la media de las facultades.

.CM_HISTORICO_SCHEMA <- "calc_muestra_estudios_anteriores/v1"
.CM_HISTORICO_MODOS <- c("referencia", "promedio", "por_facultad")


# Campos del bloque `efectividad` que escribe el sello derivado. Al rehacerlo se
# quitan estos y se conserva lo demás (por ejemplo una `tasa_aplicacion`
# declarada a mano).
.CM_HISTORICO_CAMPOS_SELLO <- c(
  "fuente", "periodo", "tau_base", "por_facultad", "rendimiento_tramos",
  "rendimiento_fuente", "origen", "firma", "declaracion"
)

# Marca de una curva que salió de una derivación anterior (un sello previo al
# ADR 0146 cuya curva no es la que la referencia vigente produce ni la
# embebida). No es declarada: se rehace al reconstruir el marco.
.CM_HISTORICO_CURVA_DERIVADA_ANTERIOR <- "derivada_anterior"

# --- Estado ------------------------------------------------------------------

#' Estado vacío del histórico.
#' @keywords internal
calc_muestra_historico_estado_vacio <- function() {
  list(
    schema = .CM_HISTORICO_SCHEMA,
    estudios = list(),
    referencia_id = NULL,
    efectividad_modo = "referencia",
    eleccion_por_facultad = list(),
    equivalencias = list()
  )
}

# Año de un estudio. Sin año es NA (la carga vieja no lo pide). Con
# `estricto = TRUE` un valor presente e ilegible es un 400.
.cm_historico_anio <- function(x, estricto = FALSE) {
  if (is.null(x) || !length(x)) return(NA_integer_)
  v <- x[[1]]
  if (is.null(v) || (length(v) == 1L && is.na(v))) return(NA_integer_)
  txt <- trimws(as.character(v))
  if (!nzchar(txt)) return(NA_integer_)
  num <- suppressWarnings(as.numeric(txt))
  if (length(num) == 1L && is.finite(num) && num == floor(num) && num >= 1900 && num <= 2100) {
    return(as.integer(num))
  }
  if (estricto) {
    stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
             "El año del estudio anterior debe ser un número de cuatro cifras, por ejemplo 2025.",
             details = list(campo = "anio", valor = txt))
  }
  NA_integer_
}

.cm_historico_anio_de_periodo <- function(periodo) {
  txt <- .cm_aulas_scalar(periodo, "")
  hit <- regmatches(txt, regexpr("(19|20)[0-9]{2}", txt))
  if (length(hit)) as.integer(hit) else NA_integer_
}

# Hash del contenido del agregado sin su metadato `estudio`: el mismo libro
# cargado con otro nombre da el mismo hash (y no infla k).
.cm_historico_hash_agregado <- function(ref) {
  if (!is.list(ref)) return("")
  ref$estudio <- NULL
  .cm_aulas_hash(ref)
}

# Hash de las aulas del campo (`cadenas_reemplazo$filas`) solo. El agregado
# completo cambia con los filtros de corte, el diseño o las cuotas aunque el
# campo sea el mismo; dos estudios con las mismas cadenas inflarían k.
.cm_historico_hash_cadenas <- function(ref) {
  cad <- if (is.list(ref)) ref[["cadenas_reemplazo"]] else NULL
  filas <- if (is.list(cad)) cad[["filas"]] else NULL
  if (!is.list(filas) || !length(filas)) return("")
  .cm_aulas_hash(filas)
}

.cm_historico_normalizar_archivo <- function(a) {
  a <- if (is.list(a)) a else list()
  list(
    file_id = .cm_aulas_scalar(a$file_id, ""),
    file_name = .cm_aulas_scalar(a$file_name, ""),
    sheet_name = .cm_aulas_scalar(a$sheet_name, "")
  )
}

.cm_historico_normalizar_estudio <- function(e) {
  if (!is.list(e)) return(NULL)
  id <- .cm_aulas_scalar(e$id, "")
  if (!nzchar(id)) return(NULL)
  ra <- if (is.list(e$referencia_asistencia)) e$referencia_asistencia else NULL
  hash <- .cm_aulas_scalar(e$agregado_hash, "")
  if (!nzchar(hash)) hash <- .cm_historico_hash_agregado(ra)
  hash_cad <- .cm_aulas_scalar(e$cadenas_hash, "")
  if (!nzchar(hash_cad)) hash_cad <- .cm_historico_hash_cadenas(ra)
  list(
    id = id,
    nombre = .cm_aulas_scalar(e$nombre, ""),
    anio = .cm_historico_anio(list(e$anio)),
    archivo = .cm_historico_normalizar_archivo(e$archivo),
    filtros_corte = if (is.list(e$filtros_corte) && length(e$filtros_corte)) e$filtros_corte else NULL,
    referencia_asistencia = ra,
    referencia_criterios = if (is.list(e$referencia_criterios)) e$referencia_criterios else NULL,
    agregado_hash = hash,
    cadenas_hash = hash_cad,
    cargado_en = .cm_aulas_scalar(e$cargado_en, "")
  )
}

.cm_historico_normalizar_eleccion <- function(items) {
  if (!is.list(items)) return(list())
  out <- lapply(items, function(it) {
    if (!is.list(it)) return(NULL)
    clave <- .cm_criterios_fac_key(.cm_aulas_scalar(it$facultad_clave %||% it$facultad, ""))
    estudio_id <- .cm_aulas_scalar(it$estudio_id, "")
    if (!nzchar(clave) || !nzchar(estudio_id)) return(NULL)
    list(facultad_clave = clave, facultad = .cm_aulas_scalar(it$facultad, ""),
         estudio_id = estudio_id)
  })
  unname(Filter(Negate(is.null), out))
}

.cm_historico_normalizar_equivalencias <- function(items) {
  if (!is.list(items)) return(list())
  out <- lapply(items, function(it) {
    if (!is.list(it)) return(NULL)
    e <- list(estudio_id = .cm_aulas_scalar(it$estudio_id, ""),
              facultad_origen = .cm_aulas_scalar(it$facultad_origen, ""),
              facultad_marco = .cm_aulas_scalar(it$facultad_marco, ""))
    if (!nzchar(e$estudio_id) || !nzchar(e$facultad_origen) || !nzchar(e$facultad_marco)) return(NULL)
    e
  })
  unname(Filter(Negate(is.null), out))
}

#' Normaliza el estado del histórico. Idempotente.
#' @keywords internal
calc_muestra_historico_normalizar <- function(x) {
  if (!is.list(x)) return(calc_muestra_historico_estado_vacio())
  estudios <- unname(Filter(Negate(is.null), lapply(x$estudios %||% list(), .cm_historico_normalizar_estudio)))
  ids <- vapply(estudios, `[[`, "", "id")
  ref <- .cm_aulas_scalar(x$referencia_id, "")
  # Una lista con estudios siempre tiene referencia (D-3 a impide quitarla). Un
  # estado corrupto sin ella toma el primero en vez de dejar el cálculo sin tasa.
  if (!nzchar(ref) || !ref %in% ids) ref <- if (length(ids)) ids[[1]] else ""
  modo <- calc_enum(x$efectividad_modo, .CM_HISTORICO_MODOS, "referencia")
  eleccion <- if (identical(modo, "por_facultad")) {
    Filter(function(it) it$estudio_id %in% ids, .cm_historico_normalizar_eleccion(x$eleccion_por_facultad))
  } else list()
  equivalencias <- Filter(function(it) it$estudio_id %in% ids,
                          .cm_historico_normalizar_equivalencias(x$equivalencias))
  list(
    schema = .CM_HISTORICO_SCHEMA,
    estudios = estudios,
    referencia_id = if (nzchar(ref)) ref else NULL,
    efectividad_modo = modo,
    eleccion_por_facultad = unname(eleccion),
    equivalencias = unname(equivalencias)
  )
}

.cm_historico_indice <- function(estado, estudio_id) {
  id <- .cm_aulas_scalar(estudio_id, "")
  ids <- vapply(estado$estudios, `[[`, "", "id")
  idx <- which(ids == id)
  if (!length(idx) || !nzchar(id)) {
    stop_api(404, "E_CALC_MUESTRA_HISTORICO_NO_EXISTE",
             "El estudio anterior no existe en este proyecto.",
             details = list(estudio_id = id))
  }
  idx[[1]]
}

.cm_historico_estudio_ref <- function(estado) {
  if (is.null(estado$referencia_id)) return(NULL)
  for (e in estado$estudios) if (identical(e$id, estado$referencia_id)) return(e)
  NULL
}

#' Arma el registro de un estudio anterior.
#'
#' @param referencia_asistencia agregado v2 de `calc_muestra_asistencia_referencia`.
#' @param id identificador; sin él se toma `estudio$id` del agregado y, si
#'   tampoco hay, uno derivado del contenido (determinista).
#' @keywords internal
calc_muestra_historico_nuevo_estudio <- function(referencia_asistencia, nombre,
                                                 anio = NA_integer_,
                                                 archivo = list(),
                                                 filtros_corte = NULL,
                                                 referencia_criterios = NULL,
                                                 id = NULL, cargado_en = NULL) {
  hash <- .cm_historico_hash_agregado(referencia_asistencia)
  id <- .cm_aulas_scalar(id, "")
  if (!nzchar(id) && is.list(referencia_asistencia)) {
    id <- .cm_aulas_scalar((referencia_asistencia$estudio %||% list())$id, "")
  }
  if (!nzchar(id)) id <- paste0("estudio-", substr(gsub("[^0-9a-f]", "", hash), 1L, 12L))
  .cm_historico_normalizar_estudio(list(
    id = id, nombre = nombre, anio = anio, archivo = archivo,
    filtros_corte = filtros_corte,
    referencia_asistencia = referencia_asistencia,
    referencia_criterios = referencia_criterios,
    agregado_hash = hash,
    cargado_en = if (is.null(cargado_en)) .cm_aulas_now_iso() else cargado_en
  ))
}

.cm_historico_assert_no_duplicado <- function(estado, estudio, excepto = NULL) {
  for (otro in estado$estudios) {
    if (!is.null(excepto) && identical(otro$id, excepto)) next
    mismo_archivo <- nzchar(estudio$archivo$file_id) &&
      identical(otro$archivo$file_id, estudio$archivo$file_id) &&
      identical(otro$archivo$sheet_name, estudio$archivo$sheet_name)
    mismo_contenido <- (nzchar(estudio$agregado_hash) &&
      identical(otro$agregado_hash, estudio$agregado_hash)) ||
      (nzchar(estudio$cadenas_hash %||% "") &&
         identical(otro$cadenas_hash, estudio$cadenas_hash))
    if (mismo_archivo || mismo_contenido) {
      stop_api(409, "E_CALC_MUESTRA_HISTORICO_DUPLICADO",
               sprintf("Ese estudio ya está cargado como \"%s\".", otro$nombre %||% otro$id),
               details = list(estudio_id = otro$id,
                              motivo = if (mismo_archivo) "archivo" else "contenido"))
    }
  }
  invisible(TRUE)
}

#' Comprueba, antes de leer el libro, que su archivo y hoja no estén cargados.
#' @keywords internal
calc_muestra_historico_verificar_archivo <- function(estado, file_id, sheet_name = "") {
  estado <- calc_muestra_historico_normalizar(estado)
  falso <- list(archivo = .cm_historico_normalizar_archivo(list(file_id = file_id, sheet_name = sheet_name)),
                agregado_hash = "", cadenas_hash = "")
  .cm_historico_assert_no_duplicado(estado, falso)
}

.cm_historico_id_libre <- function(estado, id) {
  ids <- vapply(estado$estudios, `[[`, "", "id")
  if (!id %in% ids) return(id)
  i <- 2L
  while (paste0(id, "-", i) %in% ids) i <- i + 1L
  paste0(id, "-", i)
}

#' Alta de un estudio anterior. El primero queda de referencia.
#' @keywords internal
calc_muestra_historico_agregar <- function(estado, estudio) {
  estado <- calc_muestra_historico_normalizar(estado)
  estudio <- .cm_historico_normalizar_estudio(estudio)
  if (is.null(estudio) || !is.list(estudio$referencia_asistencia)) {
    stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
             "Falta la lectura del estudio anterior.")
  }
  .cm_historico_assert_no_duplicado(estado, estudio)
  estudio$id <- .cm_historico_id_libre(estado, estudio$id)
  estado$estudios <- c(estado$estudios, list(estudio))
  if (is.null(estado$referencia_id)) estado["referencia_id"] <- list(estudio$id)
  calc_muestra_historico_normalizar(estado)
}

#' Reemplaza al estudio de referencia, o lo agrega si no hay ninguno.
#'
#' Es lo que hace la ruta de compatibilidad `POST /asistencia/referencia`:
#' conserva el id del estudio reemplazado y, como antes, una lectura sin hoja
#' `cuotas` no borra la referencia de criterios que ya estaba.
#' @keywords internal
calc_muestra_historico_reemplazar_referencia <- function(estado, estudio) {
  estado <- calc_muestra_historico_normalizar(estado)
  if (is.null(estado$referencia_id)) return(calc_muestra_historico_agregar(estado, estudio))
  estudio <- .cm_historico_normalizar_estudio(estudio)
  if (is.null(estudio)) {
    stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT", "Falta la lectura del estudio anterior.")
  }
  idx <- .cm_historico_indice(estado, estado$referencia_id)
  viejo <- estado$estudios[[idx]]
  estudio$id <- viejo$id
  if (is.null(estudio$referencia_criterios)) {
    estudio["referencia_criterios"] <- list(viejo$referencia_criterios)
  }
  .cm_historico_assert_no_duplicado(estado, estudio, excepto = viejo$id)
  estado$estudios[[idx]] <- estudio
  calc_muestra_historico_normalizar(estado)
}

#' Baja de un estudio. La referencia no se quita mientras haya otros (D-3 a),
#' ni un estudio elegido para alguna facultad: nada cambia la tasa sin que
#' alguien lo elija.
#' @keywords internal
calc_muestra_historico_quitar <- function(estado, estudio_id) {
  estado <- calc_muestra_historico_normalizar(estado)
  idx <- .cm_historico_indice(estado, estudio_id)
  id <- estado$estudios[[idx]]$id
  if (identical(estado$referencia_id, id) && length(estado$estudios) > 1L) {
    stop_api(409, "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO",
             "Es el estudio de referencia. Marca otro estudio como referencia antes de quitarlo.",
             details = list(estudio_id = id, motivo = "referencia"))
  }
  elegido <- Filter(function(it) identical(it$estudio_id, id), estado$eleccion_por_facultad)
  if (length(elegido)) {
    stop_api(409, "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO",
             "El cálculo usa este estudio en algunas facultades. Cambia esa elección antes de quitarlo.",
             details = list(estudio_id = id, motivo = "elegido_por_facultad",
                            facultades = lapply(elegido, `[[`, "facultad_clave")))
  }
  estado$estudios <- estado$estudios[-idx]
  if (identical(estado$referencia_id, id)) estado["referencia_id"] <- list(NULL)
  calc_muestra_historico_normalizar(estado)
}

#' Marca el estudio de referencia.
#' @keywords internal
calc_muestra_historico_marcar_referencia <- function(estado, estudio_id) {
  estado <- calc_muestra_historico_normalizar(estado)
  idx <- .cm_historico_indice(estado, estudio_id)
  estado["referencia_id"] <- list(estado$estudios[[idx]]$id)
  calc_muestra_historico_normalizar(estado)
}

# Facultades que un estudio trae, ya pasadas por su tabla de equivalencias.
.cm_historico_claves_de_estudio <- function(estudio, equivalencias) {
  aulas <- .cm_historico_aulas_estudio(estudio, equivalencias)
  unique(c(aulas$clave, names(aulas$claves_sin_aulas)))
}

#' Fija el modo de la tasa y, con "por_facultad", la elección.
#'
#' Una facultad sin elección usa el estudio de referencia, y lo publica como
#' `eleccion = "por_defecto"`.
#' @keywords internal
calc_muestra_historico_fijar_efectividad <- function(estado, modo, eleccion_por_facultad = list()) {
  estado <- calc_muestra_historico_normalizar(estado)
  modo <- .cm_aulas_scalar(modo, "")
  if (!modo %in% .CM_HISTORICO_MODOS) {
    stop_api(400, "E_CALC_MUESTRA_HISTORICO_MODO",
             "La tasa del cálculo se toma del estudio de referencia, del promedio de los estudios o de un estudio por facultad.",
             details = list(modo = modo, permitidos = as.list(.CM_HISTORICO_MODOS)))
  }
  eleccion <- list()
  if (identical(modo, "por_facultad") && is.list(eleccion_por_facultad)) {
    crudos <- Filter(is.list, eleccion_por_facultad)
    eleccion <- .cm_historico_normalizar_eleccion(crudos)
    if (length(eleccion) != length(crudos)) {
      stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
               "Cada elección por facultad necesita la facultad y el estudio.")
    }
    claves <- vapply(eleccion, `[[`, "", "facultad_clave")
    if (anyDuplicated(claves)) {
      stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
               "Una facultad aparece dos veces en la elección.",
               details = list(facultades = as.list(unique(claves[duplicated(claves)]))))
    }
    for (it in eleccion) {
      idx <- .cm_historico_indice(estado, it$estudio_id)
      est <- estado$estudios[[idx]]
      ref <- .cm_historico_estudio_ref(estado)
      den_est <- .cm_historico_denominador(est$referencia_asistencia)
      den_ref <- if (is.null(ref)) den_est else .cm_historico_denominador(ref$referencia_asistencia)
      if (!identical(est$id, (ref %||% list())$id) &&
          (!identical(den_est, den_ref) || identical(den_est, "desconocido"))) {
        nombre_den <- function(d) switch(d, elegibles = "los elegibles",
                                         matriculados = "los matriculados",
                                         "un denominador que no declara")
        stop_api(400, "E_CALC_MUESTRA_HISTORICO_DENOMINADOR",
                 sprintf(paste0("El estudio \"%s\" calcula el rendimiento sobre %s y el estudio de referencia ",
                                "sobre %s: sus tasas no se comparan y no se puede usar para una facultad."),
                         est$nombre %||% est$id, nombre_den(den_est), nombre_den(den_ref)),
                 details = list(estudio_id = est$id, facultad_clave = it$facultad_clave,
                                denominador = den_est, denominador_referencia = den_ref))
      }
      if (!it$facultad_clave %in% .cm_historico_claves_de_estudio(est, estado$equivalencias)) {
        stop_api(400, "E_CALC_MUESTRA_HISTORICO_FACULTAD_AUSENTE",
                 sprintf("El estudio \"%s\" no tiene la facultad %s.",
                         est$nombre %||% est$id,
                         if (nzchar(it$facultad)) it$facultad else it$facultad_clave),
                 details = list(estudio_id = est$id, facultad_clave = it$facultad_clave))
      }
    }
  }
  estado$efectividad_modo <- modo
  estado$eleccion_por_facultad <- eleccion
  calc_muestra_historico_normalizar(estado)
}

#' Tabla de equivalencias de facultades por estudio (renombres, siglas y
#' fusiones entre años). Reemplaza la tabla entera.
#' @keywords internal
calc_muestra_historico_fijar_equivalencias <- function(estado, equivalencias = list()) {
  estado <- calc_muestra_historico_normalizar(estado)
  crudos <- if (is.list(equivalencias)) Filter(is.list, equivalencias) else list()
  limpias <- .cm_historico_normalizar_equivalencias(crudos)
  if (length(limpias) != length(crudos)) {
    stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
             "Cada equivalencia necesita el estudio, la facultad del estudio y la del marco.")
  }
  for (it in limpias) .cm_historico_indice(estado, it$estudio_id)
  estado$equivalencias <- limpias
  estado <- calc_muestra_historico_normalizar(estado)
  # Como quitar un estudio: una equivalencia que deja sin la facultad al estudio
  # elegido para ella cambiaría la tasa sin que nadie lo elija.
  huerfanas <- character(0)
  for (it in estado$eleccion_por_facultad) {
    est <- estado$estudios[[.cm_historico_indice(estado, it$estudio_id)]]
    if (!it$facultad_clave %in% .cm_historico_claves_de_estudio(est, estado$equivalencias)) {
      huerfanas <- c(huerfanas, it$facultad_clave)
    }
  }
  if (length(huerfanas)) {
    stop_api(409, "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO",
             "El cálculo usa este estudio en una facultad que la equivalencia dejaría sin aulas. Cambia esa elección antes.",
             details = list(motivo = "elegido_por_facultad", facultades = as.list(huerfanas)))
  }
  estado
}

#' Equivalencias de UN estudio (`POST /historico/equivalencias`): reemplaza las
#' de ese estudio y conserva las de los demás. Con marco vigente, cada
#' `facultad_marco` tiene que existir en él; sin marco no hay contra qué
#' comprobarla y se acepta.
#' @keywords internal
calc_muestra_historico_fijar_equivalencias_estudio <- function(estado, estudio_id, equivalencias = list(),
                                                               marco = NULL) {
  estado <- calc_muestra_historico_normalizar(estado)
  id <- estado$estudios[[.cm_historico_indice(estado, estudio_id)]]$id
  crudos <- if (is.list(equivalencias)) Filter(is.list, equivalencias) else list()
  if (is.list(equivalencias) && length(crudos) != length(equivalencias)) {
    stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
             "Cada equivalencia necesita la facultad del estudio y la del marco.")
  }
  propias <- lapply(crudos, function(it) c(it, list(estudio_id = id)))
  marco_fac <- .cm_historico_facultades_marco(marco)
  if (!is.null(marco_fac)) {
    for (it in propias) {
      destino <- .cm_aulas_scalar(it$facultad_marco, "")
      if (nzchar(destino) && !.cm_criterios_fac_key(destino) %in% names(marco_fac)) {
        stop_api(400, "E_CALC_MUESTRA_HISTORICO_INPUT",
                 sprintf("La facultad \"%s\" no está en el marco vigente.", destino),
                 details = list(campo = "facultad_marco", valor = destino,
                                facultades_marco = as.list(unname(marco_fac))))
      }
    }
  }
  otras <- Filter(function(it) !identical(it$estudio_id, id), estado$equivalencias)
  calc_muestra_historico_fijar_equivalencias(estado, c(otras, propias))
}

# --- Aulas de un estudio -------------------------------------------------------

.cm_historico_denominador <- function(ref) {
  cob <- if (is.list(ref)) ref$cobertura else NULL
  if (!is.list(cob)) return("desconocido")
  cols <- as.character(unlist(cob$columnas_glosario %||% list(), use.names = FALSE))
  if ("elegibles" %in% cols) "elegibles" else "matriculados"
}

# Mapa de equivalencias de UN estudio: clave de origen -> clave del marco, más
# la etiqueta del marco. Un origen que apunta a dos facultades del marco es una
# división: no se puede atribuir y queda sin mapear (con aviso).
.cm_historico_mapa_equivalencias <- function(equivalencias, estudio_id) {
  propias <- Filter(function(it) identical(it$estudio_id, estudio_id), equivalencias %||% list())
  if (!length(propias)) return(list(mapa = character(0), etiquetas = character(0), divisiones = character(0)))
  origen <- .cm_criterios_fac_key(vapply(propias, `[[`, "", "facultad_origen"))
  destino <- .cm_criterios_fac_key(vapply(propias, `[[`, "", "facultad_marco"))
  etiquetas <- stats::setNames(vapply(propias, `[[`, "", "facultad_marco"), destino)
  divisiones <- unique(origen[vapply(origen, function(o) length(unique(destino[origen == o])) > 1L, logical(1))])
  ok <- !origen %in% divisiones & !duplicated(origen)
  list(mapa = stats::setNames(destino[ok], origen[ok]),
       etiquetas = etiquetas[!duplicated(names(etiquetas))],
       divisiones = divisiones)
}

# A(s): las aulas aplicadas utilizables de un estudio, en el orden en que las
# trae el agregado (cadena por cadena, escalón por escalón). El orden importa:
# la suma secuencial reproduce exactamente la del sello anterior.
.cm_historico_aulas_estudio <- function(estudio, equivalencias = list()) {
  ref <- estudio$referencia_asistencia
  cadenas <- if (is.list(ref)) ref[["cadenas_reemplazo"]] else NULL
  filas <- if (is.list(cadenas)) cadenas[["filas"]] else NULL
  if (!is.list(filas)) filas <- list()
  eq <- .cm_historico_mapa_equivalencias(equivalencias, estudio$id)
  n <- 0L
  clave <- character(0); etiqueta <- character(0); origen_clave <- character(0)
  efectivas <- numeric(0); elegibles <- numeric(0)
  sin_numero <- 0L; sin_facultad <- 0L
  sin_fac_ef <- 0; sin_fac_el <- 0
  divididas <- list()
  claves_sin_aulas <- character(0)
  for (cadena in filas) {
    if (!is.list(cadena)) next
    numero <- suppressWarnings(as.numeric(cadena$cadena %||% NA_real_)[1])
    if (!length(numero) || !is.finite(numero)) {
      sin_numero <- sin_numero + 1L
      next
    }
    etq <- .cm_aulas_scalar(cadena$facultad, "")
    cl <- .cm_criterios_fac_key(etq)
    cl_origen <- cl
    # Un origen dividido no se puede atribuir: sus aulas no entran en ninguna
    # facultad (ni en la de su propio nombre), solo en el total del estudio.
    dividida <- nzchar(cl) && cl %in% eq$divisiones
    if (nzchar(cl) && cl %in% names(eq$mapa)) {
      destino <- eq$mapa[[cl]]
      etq <- eq$etiquetas[[destino]] %||% etq
      cl <- destino
    }
    if (nzchar(cl) && !dividida && !cl %in% c(clave, names(claves_sin_aulas))) {
      claves_sin_aulas[[cl]] <- etq
    }
    for (escalon in (cadena$escalones %||% list())) {
      if (!is.list(escalon) || !identical(escalon$estado, "aplicado")) next
      ef <- .cm_aulas_num(escalon$efectivas, NA_real_)
      el <- .cm_aulas_num(escalon$elegibles, NA_real_)
      if (!is.finite(ef) || !is.finite(el) || el <= 0) next
      if (dividida) {
        d <- divididas[[cl]] %||% list(k = 0L, efectivas = 0, elegibles = 0)
        divididas[[cl]] <- list(k = d$k + 1L, efectivas = d$efectivas + ef, elegibles = d$elegibles + el)
        next
      }
      if (!nzchar(cl)) {
        sin_facultad <- sin_facultad + 1L
        sin_fac_ef <- sin_fac_ef + ef
        sin_fac_el <- sin_fac_el + el
        next
      }
      n <- n + 1L
      clave[n] <- cl; etiqueta[n] <- etq; origen_clave[n] <- cl_origen
      efectivas[n] <- ef; elegibles[n] <- el
    }
  }
  claves_sin_aulas <- claves_sin_aulas[!names(claves_sin_aulas) %in% clave]
  list(
    id = estudio$id,
    filas = filas,
    clave = clave, etiqueta = etiqueta, origen_clave = origen_clave,
    efectivas = efectivas, elegibles = elegibles,
    claves_sin_aulas = claves_sin_aulas,
    sin_numero = sin_numero,
    sin_facultad = sin_facultad,
    sin_facultad_efectivas = sin_fac_ef,
    sin_facultad_elegibles = sin_fac_el,
    divisiones = eq$divisiones,
    divididas = divididas,
    denominador = .cm_historico_denominador(ref)
  )
}

# Facultades del marco vigente: clave -> etiqueta del marco (la primera que
# aparece). Acepta el marco guardado, su aula_frame o un vector de etiquetas.
.cm_historico_facultades_marco <- function(marco) {
  if (is.null(marco)) return(NULL)
  etiquetas <- if (is.character(marco)) {
    marco
  } else {
    af <- if (is.data.frame(marco)) marco else if (is.list(marco)) marco$aula_frame else NULL
    if (!is.data.frame(af) || !"faculty" %in% names(af)) return(NULL)
    fac <- as.character(af$faculty)
    if ("included" %in% names(af)) fac <- fac[af$included %in% TRUE]
    fac
  }
  etiquetas <- trimws(etiquetas[!is.na(etiquetas)])
  claves <- .cm_criterios_fac_key(etiquetas)
  ok <- nzchar(claves) & !duplicated(claves)
  stats::setNames(etiquetas[ok], claves[ok])
}

# Suma secuencial por clave de un estudio: efectivas, elegibles, esperadas
# según la curva y k. Secuencial y no `sum()`, que acumula en doble extendida y
# no reproduciría bit a bit el sello anterior.
.cm_historico_acumular <- function(aulas, tramos) {
  acc <- list()
  r <- .cm_efectividad_rendimiento(aulas$elegibles, tramos)
  for (i in seq_along(aulas$clave)) {
    cl <- aulas$clave[[i]]
    previo <- acc[[cl]] %||% list(efectivas = 0, elegibles = 0, esperadas = 0, k = 0L)
    previo$efectivas <- previo$efectivas + aulas$efectivas[[i]]
    previo$elegibles <- previo$elegibles + aulas$elegibles[[i]]
    previo$esperadas <- previo$esperadas + r[[i]] * aulas$elegibles[[i]]
    previo$k <- previo$k + 1L
    acc[[cl]] <- previo
  }
  acc
}

.cm_historico_combinar <- function(acc_por_estudio, ids, clave) {
  out <- list(efectivas = 0, elegibles = 0, esperadas = 0, k = 0L)
  for (id in ids) {
    d <- acc_por_estudio[[id]][[clave]]
    if (is.null(d)) next
    out$efectivas <- out$efectivas + d$efectivas
    out$elegibles <- out$elegibles + d$elegibles
    out$esperadas <- out$esperadas + d$esperadas
    out$k <- out$k + d$k
  }
  out
}

# F desde una suma combinada. Misma aritmética que el sello anterior
# (observado / esperado, cada uno sobre los elegibles) para que la migración de
# un estudio dé `identical()`.
.cm_historico_multiplicador <- function(d, k_minimo) {
  if (d$k <= 0L || d$elegibles <= 0) return(list(valor = NA_real_, motivo = "sin_aulas"))
  observado <- d$efectivas / d$elegibles
  esperado <- d$esperadas / d$elegibles
  if (!is.finite(observado) || !is.finite(esperado) || esperado <= 0) {
    return(list(valor = NA_real_, motivo = "fuera_de_rango"))
  }
  m <- observado / esperado
  if (d$k < k_minimo) return(list(valor = m, motivo = "k_insuficiente"))
  if (!is.finite(m) || m <= 0 || m > 2) return(list(valor = m, motivo = "fuera_de_rango"))
  list(valor = m, motivo = NA_character_)
}

.cm_historico_periodo_estudio <- function(e) {
  p <- .cm_aulas_scalar(((e$referencia_asistencia %||% list())$estudio %||% list())$periodo, "")
  if (nzchar(p)) return(p)
  if (!is.na(e$anio)) as.character(e$anio) else ""
}

# Forma canónica de la elección y de las equivalencias para la firma: solo lo
# que mueve una cifra (claves y estudios), ordenado. Reordenar, cambiar
# mayúsculas o el rótulo no cambia la firma ni pide reconstruir el marco.
.cm_historico_eleccion_canonica <- function(eleccion) {
  pares <- vapply(eleccion %||% list(), function(it) paste(it$facultad_clave, it$estudio_id, sep = "\t"), "")
  sort(unique(pares))
}

.cm_historico_equivalencias_canonicas <- function(equivalencias) {
  triples <- vapply(equivalencias %||% list(), function(it) paste(
    it$estudio_id, .cm_criterios_fac_key(it$facultad_origen), .cm_criterios_fac_key(it$facultad_marco),
    sep = "\t"), "")
  sort(unique(triples))
}

# Por qué falta la meta de una facultad. "sin_cuota_emparejada": el estudio sí
# trae cuotas que no emparejan con el marco (un nombre viejo sin equivalencia,
# por ejemplo); "sin_cuota": no hay ninguna que pudiera ser la suya.
.cm_historico_motivo_meta <- function(m, hay_sin_pareja = FALSE) {
  motivo <- if (is.null(m)) "sin_cuota" else m$motivo %||% NA_character_
  if (is.na(motivo)) return(NULL)
  if (identical(motivo, "sin_cuota") && isTRUE(hay_sin_pareja)) "sin_cuota_emparejada" else motivo
}

.cm_historico_num <- function(x) {
  v <- suppressWarnings(as.numeric(x %||% NA_real_)[1])
  if (length(v) == 1L && is.finite(v)) v else NA_real_
}

.cm_historico_filas_cuotas <- function(ref) {
  cuotas <- if (is.list(ref)) ref[["cuotas"]] else NULL
  filas <- if (is.list(cuotas)) cuotas[["filas"]] else NULL
  if (is.list(filas)) Filter(is.list, filas) else list()
}

# Una cifra de meta vale si es finita y positiva: 0 o negativa es sin dato.
.cm_historico_meta_valida <- function(x) {
  v <- .cm_historico_num(x)
  if (is.finite(v) && v > 0) v else NA_real_
}

# Filas de la hoja `cuotas` del estudio, una por facultad (por la misma clave
# que sus aulas, `.cm_criterios_fac_key`). Una facultad repetida cuenta una vez.
.cm_historico_cuotas_por_clave <- function(ref) {
  out <- list()
  for (f in .cm_historico_filas_cuotas(ref)) {
    cl <- .cm_criterios_fac_key(.cm_aulas_scalar(f$facultad, ""))
    if (!nzchar(cl) || !is.null(out[[cl]])) next
    k <- suppressWarnings(as.integer(f$aulas %||% NA_integer_)[1])
    out[[cl]] <- list(meta = .cm_historico_meta_valida(f$cuota_total),
                      logradas = .cm_historico_num(f$logradas),
                      k = if (length(k) == 1L) k else NA_integer_)
  }
  out
}

# Meta de cada facultad de un estudio, por la clave del marco (equivalencias
# incluidas), con su motivo cuando falta:
# - "sin_cuota": ningún origen de la facultad trae cuota (o es 0).
# - "dividida": el origen se divide entre dos facultades y no se atribuye.
# - "parcial": varios orígenes se juntan y alguno no trae cuota; la meta es la
#   de los que sí.
.cm_historico_metas_facultad <- function(estudio, equivalencias = list(), aulas = NULL) {
  eq <- .cm_historico_mapa_equivalencias(equivalencias, estudio$id)
  cuotas <- .cm_historico_cuotas_por_clave(estudio$referencia_asistencia)
  destinos_division <- unique(.cm_criterios_fac_key(vapply(
    Filter(function(it) identical(it$estudio_id, estudio$id) &&
             .cm_criterios_fac_key(it$facultad_origen) %in% eq$divisiones, equivalencias %||% list()),
    function(it) it$facultad_marco, "")))
  destino_de <- function(origen) if (origen %in% names(eq$mapa)) eq$mapa[[origen]] else origen
  origenes <- unique(c(names(cuotas), if (is.list(aulas)) aulas$origen_clave else character(0)))
  origenes <- origenes[nzchar(origenes) & !origenes %in% eq$divisiones]
  out <- list()
  for (cl in unique(vapply(origenes, destino_de, ""))) {
    mios <- origenes[vapply(origenes, destino_de, "") == cl]
    con <- Filter(function(o) is.list(cuotas[[o]]) && is.finite(cuotas[[o]]$meta), mios)
    if (!length(con)) {
      out[[cl]] <- list(meta = NA_real_, logradas = NA_real_, k = NA_integer_, motivo = "sin_cuota")
      next
    }
    filas <- lapply(con, function(o) cuotas[[o]])
    ks <- vapply(filas, function(f) f$k, 0L)
    out[[cl]] <- list(
      meta = sum(vapply(filas, `[[`, 0, "meta")),
      logradas = sum(vapply(filas, `[[`, 0, "logradas")),
      k = if (anyNA(ks)) NA_integer_ else as.integer(sum(ks)),
      motivo = if (length(con) < length(mios)) "parcial" else NA_character_
    )
  }
  for (cl in unique(c(eq$divisiones, destinos_division))) {
    out[[cl]] <- list(meta = NA_real_, logradas = NA_real_, k = NA_integer_, motivo = "dividida")
  }
  out
}

# Cifras de la lectura de un estudio (nivel estudio, D10). Ninguna se inventa:
# sin dato queda NA y su origen "sin_dato".
# - meta: `diseno$muestra`; si falta, la suma de `cuota_total` de la hoja
#   cuotas ("cuotas", o "cuotas_parcial" si alguna facultad no trae cuota). Una
#   meta 0 o negativa es sin dato.
# - logrado: con la meta del diseño, las encuestas efectivas del estudio
#   (`cadena$efectividad$numerador`, Σ válidas de las aulas aplicadas, ADR
#   0060; si falta, `encuentros$efectivas`). Con la meta de las cuotas, la suma
#   de `logradas` de esas mismas filas, para que meta y logrado tengan la misma
#   base.
# - diferencia_meta: logrado menos meta (negativa = déficit). No es la
#   sobremuestra planificada del diseño, que se publica aparte.
.cm_historico_lectura_estudio <- function(ref) {
  dis <- if (is.list(ref) && is.list(ref$diseno)) ref$diseno else list()
  meta <- .cm_historico_meta_valida(dis$muestra)
  meta_origen <- if (is.finite(meta)) "diseno" else "sin_dato"
  logrado <- NA_real_
  logrado_origen <- "sin_dato"
  if (!is.finite(meta)) {
    cuotas <- .cm_historico_cuotas_por_clave(ref)
    con <- Filter(function(f) is.finite(f$meta), cuotas)
    if (length(con)) {
      meta <- sum(vapply(con, `[[`, 0, "meta"))
      meta_origen <- if (length(con) < length(cuotas)) "cuotas_parcial" else "cuotas"
      logradas <- vapply(con, `[[`, 0, "logradas")
      if (all(is.finite(logradas))) {
        logrado <- sum(logradas)
        logrado_origen <- "cuotas"
      }
    }
  }
  if (identical(meta_origen, "diseno") || identical(meta_origen, "sin_dato")) {
    cad <- if (is.list(ref) && is.list(ref$cadena)) ref$cadena else list()
    efe <- if (is.list(cad$efectividad)) cad$efectividad else list()
    logrado <- .cm_historico_num(efe$numerador)
    logrado_origen <- if (is.finite(logrado)) "cadena_efectividad" else "sin_dato"
    if (!is.finite(logrado)) {
      enc <- if (is.list(ref) && is.list(ref$encuentros)) ref$encuentros else list()
      logrado <- .cm_historico_num(enc$efectivas)
      if (is.finite(logrado)) logrado_origen <- "encuentros"
    }
  }
  cob <- if (is.list(ref) && is.list(ref$cobertura)) ref$cobertura else list()
  aplicados <- .cm_historico_num(cob$aplicados)
  observados <- .cm_historico_num(cob$observados)
  sin_observar <- if (is.finite(aplicados) && is.finite(observados)) as.integer(aplicados - observados) else NA_integer_
  base_sin_observar <- "Aulas aplicadas sin conteo de asistentes, que no entran en el logrado"
  # Tres estados: TRUE (faltan aulas), FALSE (están todas) y NA (sin cobertura
  # no se sabe). Con el logrado de las cuotas no aplica: no sale de las aulas.
  if (identical(logrado_origen, "cuotas")) {
    sin_observar <- NA_integer_
    incompleta <- NA
    base_sin_observar <- "No aplica: el logrado sale de las cuotas por facultad, no de las aulas aplicadas"
  } else {
    incompleta <- if (is.na(sin_observar)) NA else sin_observar > 0L
  }
  list(
    meta = meta,
    meta_origen = meta_origen,
    logrado = logrado,
    logrado_origen = logrado_origen,
    diferencia_meta = if (is.finite(meta) && is.finite(logrado)) logrado - meta else NA_real_,
    cumplimiento = if (is.finite(meta) && is.finite(logrado)) logrado / meta else NA_real_,
    sobremuestra_planificada = .cm_historico_num(dis$sobremuestra),
    # Aulas aplicadas sin conteo de asistentes: no entran en el logrado de la
    # cadena, así que la lectura queda incompleta.
    aulas_sin_observar = sin_observar,
    lectura_incompleta = incompleta,
    lectura_bases = list(
      nivel = "estudio",
      meta = "Muestra que el estudio declara en su diseño; sin ella, la suma de sus cuotas por facultad",
      logrado = "Encuestas efectivas del estudio: suma de válidas en sus aulas aplicadas; con la meta de las cuotas, las logradas de esas mismas facultades",
      diferencia_meta = "Logrado menos meta; negativa es déficit",
      cumplimiento = "Logrado entre meta",
      sobremuestra_planificada = "Sobremuestra que el estudio planificó en su diseño",
      aulas_sin_observar = base_sin_observar
    )
  )
}

# --- La función única ---------------------------------------------------------

#' Tasa por facultad del histórico según el modo elegido (ADR 0146 punto 3).
#'
#' Única fuente de la tasa por facultad: la consumen el sello del marco y
#' `GET /state`. Ninguna otra superficie la recalcula.
#'
#' @param estado `calc_muestra_estudios_anteriores` (se normaliza).
#' @param marco marco vigente (lista con `aula_frame`), su `aula_frame` o un
#'   vector de etiquetas de facultad. Sin marco, el conjunto de facultades es la
#'   unión de las del histórico.
#' @param tramos curva R* declarada por el estudio. `NULL` la sella desde los
#'   estudios que entran y, si no alcanza, usa la calibración embebida.
#' @param k_minimo aulas aplicadas mínimas para usar F (12 por decisión).
#' @return lista con `facultades` (una por facultad del marco: `facultad`,
#'   `clave`, `por_estudio`, `promedio`, `usa`, `signos_opuestos`),
#'   `no_emparejadas`, `totales_por_estudio`, `curva`, `periodo`, `firma` y
#'   `advertencias`.
#' @keywords internal
calc_muestra_historico_efectividad_por_facultad <- function(estado, marco = NULL,
                                                            tramos = NULL,
                                                            k_minimo = .cm_sello_k_minimo) {
  estado <- calc_muestra_historico_normalizar(estado)
  k_minimo <- as.integer(k_minimo)
  avisos <- list()
  avisar <- function(...) avisos[[length(avisos) + 1L]] <<- list(...)
  modo <- estado$efectividad_modo
  ref_id <- estado$referencia_id
  estudios <- estado$estudios
  ids <- vapply(estudios, `[[`, "", "id")
  aulas <- stats::setNames(lapply(estudios, .cm_historico_aulas_estudio,
                                  equivalencias = estado$equivalencias), ids)
  denominador <- vapply(aulas, `[[`, "", "denominador")
  den_ref <- if (!is.null(ref_id)) denominador[[ref_id]] else NA_character_
  # Un denominador "desconocido" (agregado sin cobertura) no se junta con
  # nada, ni con otro desconocido: solo la referencia consigo misma.
  mismos <- if (is.null(ref_id)) {
    character(0)
  } else if (identical(den_ref, "desconocido")) {
    ref_id
  } else {
    ids[denominador == den_ref]
  }

  # Estudios que entran (S) por facultad, y su unión para sellar la curva.
  eleccion <- stats::setNames(
    vapply(estado$eleccion_por_facultad, `[[`, "", "estudio_id"),
    vapply(estado$eleccion_por_facultad, `[[`, "", "facultad_clave")
  )
  s_de <- function(clave) {
    if (is.null(ref_id)) return(character(0))
    switch(modo,
      referencia = ref_id,
      promedio = mismos,
      por_facultad = if (clave %in% names(eleccion)) eleccion[[clave]] else ref_id
    )
  }
  s_global <- if (is.null(ref_id)) character(0) else switch(modo,
    referencia = ref_id,
    promedio = mismos,
    por_facultad = intersect(ids, unique(c(ref_id, unname(eleccion))))
  )
  # La curva R* sale de los estudios que entran; en "por_facultad", solo del de
  # referencia (decisión de Gonzalo, 2026-11-14): elegir un estudio para una
  # facultad no mueve la curva ni el F de las demás.
  s_curva <- if (identical(modo, "por_facultad")) {
    intersect(ref_id %||% character(0), mismos)
  } else {
    intersect(s_global, mismos)
  }
  if (identical(modo, "promedio") && identical(den_ref, "desconocido") && length(ids) > 1L) {
    avisar(tipo = "denominador_desconocido", estudio_id = ref_id,
           mensaje = "El estudio de referencia no declara su denominador; el promedio usa solo ese estudio.")
  }
  if (identical(modo, "promedio")) {
    for (id in setdiff(ids, mismos)) {
      if (identical(denominador[[id]], "desconocido")) {
        avisar(tipo = "denominador_desconocido", estudio_id = id,
               denominador = denominador[[id]], denominador_referencia = den_ref,
               mensaje = "Este estudio no declara su denominador y no entra en el promedio.")
      } else if (identical(den_ref, "desconocido")) {
        avisar(tipo = "denominador_desconocido", estudio_id = id,
               denominador = denominador[[id]], denominador_referencia = den_ref,
               mensaje = "El estudio de referencia no declara su denominador: este estudio no entra en el promedio.")
      } else {
        avisar(tipo = "denominador_distinto", estudio_id = id,
               denominador = denominador[[id]], denominador_referencia = den_ref,
               mensaje = "Este estudio usa otro denominador que el de referencia y no entra en el promedio.")
      }
    }
  }

  # 1. La curva R*, antes que F.
  curva <- if (is.list(tramos) && length(tramos)) {
    list(origen = "declarada", tramos = tramos)
  } else {
    filas_s <- unlist(lapply(s_curva, function(id) {
      Filter(function(c) is.list(c) && length(c$cadena) && is.finite(suppressWarnings(as.numeric(c$cadena)[1])),
             aulas[[id]]$filas)
    }), recursive = FALSE)
    tr <- if (length(filas_s)) calc_muestra_aulas_sello_tramos(filas_s) else list()
    if (length(tr)) list(origen = "historico", tramos = tr) else
      list(origen = "calibracion_embebida", tramos = .CM_EFECTIVIDAD_TRAMOS_EMBEBIDOS)
  }

  # 2. Sumas por estudio y facultad contra esa curva.
  acc <- lapply(aulas, .cm_historico_acumular, tramos = curva$tramos)
  metas <- stats::setNames(lapply(seq_along(estudios), function(i) .cm_historico_metas_facultad(
    estudios[[i]], equivalencias = estado$equivalencias, aulas = aulas[[i]])), ids)

  # 3. Conjunto de facultades: el del marco; sin marco, la unión del histórico
  # (primero las del estudio de referencia, con su etiqueta).
  marco_fac <- .cm_historico_facultades_marco(marco)
  orden_ids <- c(ref_id, setdiff(ids, ref_id))
  etiquetas_hist <- character(0)
  for (id in orden_ids) {
    a <- aulas[[id]]
    nuevas <- !a$clave %in% names(etiquetas_hist) & !duplicated(a$clave)
    etiquetas_hist <- c(etiquetas_hist, stats::setNames(a$etiqueta[nuevas], a$clave[nuevas]))
    extra <- a$claves_sin_aulas[!names(a$claves_sin_aulas) %in% names(etiquetas_hist)]
    etiquetas_hist <- c(etiquetas_hist, extra)
  }
  claves_hist <- names(etiquetas_hist)
  claves_marco <- if (is.null(marco_fac)) claves_hist else names(marco_fac)
  # Cuotas de cada estudio que no emparejan con ninguna facultad del conjunto
  # publicado (después de equivalencias), o que vienen de un origen dividido.
  # Con ellas, la meta por facultad más estas cuotas suma la meta del estudio.
  sin_pareja <- stats::setNames(lapply(estudios, function(e) {
    eq <- .cm_historico_mapa_equivalencias(estado$equivalencias, e$id)
    cuotas <- .cm_historico_cuotas_por_clave(e$referencia_asistencia)
    filas_cuotas <- .cm_historico_filas_cuotas(e$referencia_asistencia)
    etiquetas <- stats::setNames(
      vapply(filas_cuotas, function(f) .cm_aulas_scalar(f$facultad, ""), ""),
      .cm_criterios_fac_key(vapply(filas_cuotas, function(f) .cm_aulas_scalar(f$facultad, ""), "")))
    out <- list()
    for (o in names(cuotas)) {
      c1 <- cuotas[[o]]
      if (!is.finite(c1$meta)) next
      dividida <- o %in% eq$divisiones
      destino <- if (o %in% names(eq$mapa)) eq$mapa[[o]] else o
      if (!dividida && destino %in% claves_marco) next
      out[[length(out) + 1L]] <- list(
        facultad_origen = unname(etiquetas[[o]]), meta = c1$meta, logradas = c1$logradas,
        motivo = if (dividida) "dividida" else "sin_pareja")
    }
    out
  }), ids)
  etiqueta_de <- function(cl) {
    if (!is.null(marco_fac) && cl %in% names(marco_fac)) marco_fac[[cl]] else etiquetas_hist[[cl]] %||% cl
  }

  facultad_de <- function(cl) {
    celdas <- lapply(ids, function(id) {
      d <- acc[[id]][[cl]] %||% list(efectivas = 0, elegibles = 0, esperadas = 0, k = 0L)
      mf <- .cm_historico_multiplicador(d, k_minimo)
      list(
        estudio_id = id,
        tasa = if (d$elegibles > 0) d$efectivas / d$elegibles else NA_real_,
        k = d$k,
        efectivas = d$efectivas,
        elegibles = d$elegibles,
        multiplicador = if (is.na(mf$motivo)) mf$valor else NA_real_,
        insuficiente = d$k < k_minimo,
        denominador = denominador[[id]],
        # Meta de la facultad en ese estudio (hoja `cuotas`, `cuota_total`) y
        # cuántas aulas la declaran ahí. NA si el estudio no la trae.
        meta = (metas[[id]][[cl]] %||% list(meta = NA_real_))$meta,
        meta_logradas = (metas[[id]][[cl]] %||% list(logradas = NA_real_))$logradas,
        meta_k = (metas[[id]][[cl]] %||% list(k = NA_integer_))$k,
        # NULL cuando la meta está; si no, por qué falta.
        meta_motivo = .cm_historico_motivo_meta(
          metas[[id]][[cl]],
          hay_sin_pareja = any(vapply(sin_pareja[[id]], function(x) identical(x$motivo, "sin_pareja"), logical(1))))
      )
    })
    # Solo estudios con el denominador de la referencia: comparar F medidos
    # sobre bases distintas no dice nada.
    comparables <- Filter(function(c) c$estudio_id %in% mismos, celdas)
    validos <- Filter(Negate(is.na), vapply(comparables, function(c) c$multiplicador, 0))
    prom <- .cm_historico_combinar(acc, mismos, cl)
    s <- s_de(cl)
    d <- .cm_historico_combinar(acc, s, cl)
    mf <- .cm_historico_multiplicador(d, k_minimo)
    motivo <- if (is.null(ref_id)) "sin_estudios" else if (d$k == 0L) "sin_aulas" else mf$motivo
    if (identical(modo, "por_facultad") && length(s) && !s[[1]] %in% mismos) {
      den_elegido <- denominador[[s[[1]]]]
      desconocido <- identical(den_ref, "desconocido") || identical(den_elegido, "desconocido")
      motivo <- if (desconocido) "denominador_desconocido" else "denominador_distinto"
      avisar(tipo = motivo, estudio_id = s[[1]], clave = cl,
             facultad = etiqueta_de(cl), denominador = den_elegido,
             denominador_referencia = den_ref,
             mensaje = if (identical(den_ref, "desconocido")) {
               "El estudio de referencia no declara su denominador: la facultad queda con ajuste 1."
             } else if (identical(den_elegido, "desconocido")) {
               "El estudio elegido no declara su denominador: la facultad queda con ajuste 1."
             } else {
               "El estudio elegido usa otro denominador que el de referencia: la facultad queda con ajuste 1."
             })
    }
    aplicado <- is.na(motivo)
    if (identical(motivo, "sin_aulas")) {
      avisar(tipo = "sin_aulas", clave = cl, facultad = etiqueta_de(cl), k = 0L,
             estudios = as.list(s),
             mensaje = "El estudio que usa el cálculo no tiene aulas aplicadas en esta facultad: el ajuste queda en 1.")
    } else if (identical(motivo, "sin_estudios")) {
      avisar(tipo = "sin_estudios", clave = cl, facultad = etiqueta_de(cl), k = 0L,
             mensaje = "No hay estudios anteriores cargados: el ajuste queda en 1.")
    } else if (identical(motivo, "k_insuficiente")) {
      avisar(tipo = "k_insuficiente", clave = cl, facultad = etiqueta_de(cl), k = d$k,
             mensaje = sprintf("Con %d aulas aplicadas el ajuste por facultad queda en 1 (hacen falta %d).",
                               d$k, k_minimo))
    } else if (identical(motivo, "fuera_de_rango")) {
      avisar(tipo = "multiplicador_fuera_de_rango", clave = cl, facultad = etiqueta_de(cl),
             k = d$k, valor = mf$valor,
             mensaje = "El ajuste calculado queda fuera del rango de 0 a 2 y se deja en 1: revisa las cifras del estudio.")
    }
    list(
      facultad = etiqueta_de(cl),
      clave = cl,
      por_estudio = celdas,
      promedio = list(
        tasa = if (prom$elegibles > 0) prom$efectivas / prom$elegibles else NA_real_,
        k = prom$k,
        estudios = as.list(mismos)
      ),
      usa = list(
        origen = modo,
        estudios = as.list(s),
        eleccion = if (identical(modo, "por_facultad")) {
          if (cl %in% names(eleccion)) "elegida" else "por_defecto"
        } else NA_character_,
        tasa = if (d$elegibles > 0) d$efectivas / d$elegibles else NA_real_,
        multiplicador = if (aplicado) mf$valor else 1,
        k = d$k,
        aplicado = aplicado,
        motivo = if (aplicado) NA_character_ else motivo
      ),
      signos_opuestos = length(validos) >= 2L && any(validos < 1) && any(validos > 1)
    )
  }

  facultades <- lapply(claves_marco, facultad_de)
  no_emparejadas <- lapply(setdiff(claves_hist, claves_marco), facultad_de)

  # 4. Avisos por estudio.
  for (id in ids) {
    a <- aulas[[id]]
    if (!length(a$clave) && !a$sin_facultad && !length(a$divididas)) {
      avisar(tipo = "estudio_sin_aulas_utilizables", estudio_id = id,
             mensaje = "El estudio no trae aulas aplicadas con cadena, efectivas y elegibles.")
    }
    if (a$sin_numero > 0L) {
      avisar(tipo = "cadenas_sin_numero", estudio_id = id, n = a$sin_numero,
             mensaje = "Hay cadenas sin número de cadena; sus aulas no entran en la tasa.")
    }
    if (a$sin_facultad > 0L) {
      avisar(tipo = "aulas_sin_facultad", estudio_id = id, k = a$sin_facultad,
             mensaje = "Hay aulas aplicadas sin facultad; entran en el total del estudio y no en ninguna facultad.")
    }
    # Una equivalencia se revalida contra el marco vigente: sin marco al
    # declararla, o con un marco reconstruido con otro rótulo, su destino puede
    # no existir y sus aulas quedarían fuera de toda facultad sin aviso.
    if (!is.null(marco_fac)) {
      for (it in Filter(function(x) identical(x$estudio_id, id), estado$equivalencias)) {
        destino <- .cm_criterios_fac_key(it$facultad_marco)
        if (destino %in% names(marco_fac)) next
        origen <- .cm_criterios_fac_key(it$facultad_origen)
        avisar(tipo = "equivalencia_sin_destino", estudio_id = id,
               facultad_origen = it$facultad_origen, facultad_marco = it$facultad_marco,
               k = as.integer(sum(a$origen_clave == origen & a$clave == destino)),
               mensaje = sprintf("La equivalencia de \"%s\" a \"%s\" apunta a una facultad que no está en el marco vigente: sus aulas no entran en ninguna facultad.",
                                 it$facultad_origen, it$facultad_marco))
      }
    }
    for (cl in a$divisiones) {
      avisar(tipo = "equivalencia_division", estudio_id = id, clave = cl,
             k = as.integer((a$divididas[[cl]] %||% list(k = 0L))$k),
             mensaje = "Una facultad del estudio apunta a dos facultades del marco y no se puede atribuir: sus aulas solo entran en el total del estudio.")
    }
    if (!is.null(marco_fac)) {
      k_por <- table(factor(a$clave, levels = unique(c(a$clave, names(marco_fac)))))
      for (cl in setdiff(names(marco_fac), a$clave)) {
        avisar(tipo = "facultad_sin_aulas_en_estudio", estudio_id = id, clave = cl,
               facultad = marco_fac[[cl]], k = 0L,
               mensaje = "Esta facultad del marco no tiene aulas aplicadas en el estudio.")
      }
      for (cl in setdiff(unique(a$clave), names(marco_fac))) {
        avisar(tipo = "facultad_no_emparejada", estudio_id = id, clave = cl,
               facultad = a$etiqueta[match(cl, a$clave)], k = as.integer(k_por[[cl]]),
               mensaje = "Esta facultad del estudio no empareja con ninguna del marco vigente.")
      }
    }
  }

  totales <- lapply(ids, function(id) {
    a <- aulas[[id]]
    div_ef <- Reduce(`+`, lapply(a$divididas, `[[`, "efectivas"), 0)
    div_el <- Reduce(`+`, lapply(a$divididas, `[[`, "elegibles"), 0)
    div_k <- Reduce(`+`, lapply(a$divididas, `[[`, "k"), 0L)
    ef <- Reduce(`+`, a$efectivas, 0) + a$sin_facultad_efectivas + div_ef
    el <- Reduce(`+`, a$elegibles, 0) + a$sin_facultad_elegibles + div_el
    list(estudio_id = id, efectivas = ef, elegibles = el,
         tasa = if (el > 0) ef / el else NA_real_,
         k = as.integer(length(a$clave) + a$sin_facultad + div_k),
         denominador = a$denominador)
  })

  periodo <- unique(Filter(nzchar, vapply(
    Filter(function(e) e$id %in% s_global, estudios), .cm_historico_periodo_estudio, ""
  )))

  # La firma: lo que determina el sello. Sin nombre, año ni periodo, que no
  # mueven ninguna cifra (corregir el periodo no pide reconstruir el marco).
  firma <- .cm_aulas_hash(list(
    estudios = lapply(Filter(function(e) e$id %in% s_global, estudios),
                      function(e) list(id = e$id, hash = e$agregado_hash)),
    referencia_id = ref_id %||% "",
    modo = modo,
    eleccion = .cm_historico_eleccion_canonica(estado$eleccion_por_facultad),
    equivalencias = .cm_historico_equivalencias_canonicas(
      Filter(function(it) it$estudio_id %in% s_global, estado$equivalencias)),
    # Solo bordes y tasas: la misma curva normalizada dos veces da la misma firma.
    curva = list(origen = curva$origen, tramos = lapply(curva$tramos, function(t) {
      c(hasta = suppressWarnings(as.numeric(t$hasta)[1]), tasa = suppressWarnings(as.numeric(t$tasa)[1]))
    })),
    k_minimo = k_minimo
  ))

  list(
    schema = "calc_muestra_historico_efectividad/v1",
    modo = modo,
    referencia_id = ref_id,
    k_minimo = k_minimo,
    estudios_en_uso = as.list(s_global),
    curva = curva,
    periodo = paste(periodo, collapse = ", "),
    firma = firma,
    facultades = facultades,
    no_emparejadas = no_emparejadas,
    totales_por_estudio = totales,
    metas_sin_pareja = sin_pareja,
    advertencias = avisos
  )
}

# --- Sello --------------------------------------------------------------------

# Entradas `por_facultad` del sello: las facultades con F aplicado, con la
# etiqueta del marco y su clave.
.cm_historico_sello_entradas <- function(res) {
  todas <- c(res$facultades, res$no_emparejadas)
  out <- lapply(todas, function(f) {
    if (!isTRUE(f$usa$aplicado)) return(NULL)
    list(facultad = f$facultad, clave = f$clave, tau = f$usa$multiplicador,
         k = f$usa$k, suficiencia = if (f$usa$k >= 30L) "solida" else "delgada",
         aplicar = TRUE)
  })
  unname(Filter(Negate(is.null), out))
}

.cm_historico_sello_coincide <- function(pf, entradas) {
  if (!length(pf) || length(pf) != length(entradas)) return(FALSE)
  clave_de <- function(e) {
    cl <- .cm_aulas_scalar(e$clave, "")
    if (nzchar(cl)) cl else .cm_criterios_fac_key(.cm_aulas_scalar(e$facultad, ""))
  }
  a <- stats::setNames(pf, vapply(pf, clave_de, ""))
  b <- stats::setNames(entradas, vapply(entradas, clave_de, ""))
  if (!setequal(names(a), names(b)) || anyDuplicated(names(a))) return(FALSE)
  all(vapply(names(a), function(cl) {
    ta <- suppressWarnings(as.numeric(a[[cl]]$tau)[1])
    tb <- suppressWarnings(as.numeric(b[[cl]]$tau)[1])
    ka <- suppressWarnings(as.integer(a[[cl]]$k)[1])
    kb <- suppressWarnings(as.integer(b[[cl]]$k)[1])
    isTRUE(abs(ta - tb) < 1e-9) && identical(ka, kb)
  }, logical(1)))
}

#' Clasifica el bloque `efectividad` de una config frente al histórico.
#'
#' - `historico_derivado` / `declarado`: lo dice su `origen`.
#' - Sin `origen` (sello anterior al ADR 0146) y con `por_facultad`: derivado si
#'   coincide con lo que la referencia vigente produce (con el sello anterior o
#'   con el nuevo); si no, `declarado`. Esa clase no lo vuelve intocable:
#'   `.cm_historico_tipo_declaracion` lo nombra `sello_anterior` (se rehace al
#'   reconstruir) o, sin ningún estudio cargado, `sin_historico` (se conserva).
#' - `tramos_declarados`: solo una curva por tamaño escrita a mano.
#' - `sin_sello`: nada que proteger.
#' @keywords internal
.cm_historico_clasificar_sello <- function(ef, estado) {
  if (!is.list(ef)) return("sin_sello")
  origen <- .cm_aulas_scalar(ef$origen, "")
  if (origen %in% c("historico_derivado", "declarado")) return(origen)
  # La tasa única que el estudio declara para todas las facultades
  # ("Usar la tasa del Diseño para todas") es una declaración: no se pisa.
  if (identical(.cm_aulas_scalar(ef$fuente, ""), "tau_global")) return("declarado")
  pf <- ef$por_facultad %||% list()
  if (!length(pf)) {
    tramos <- ef$rendimiento_tramos %||% list()
    embebidos <- .cm_aulas_scalar(ef$rendimiento_fuente, "") %in%
      c("calibracion_embebida", .CM_HISTORICO_CURVA_DERIVADA_ANTERIOR)
    return(if (length(tramos) && !embebidos) "tramos_declarados" else "sin_sello")
  }
  estado <- calc_muestra_historico_normalizar(estado)
  ref <- .cm_historico_estudio_ref(estado)
  if (is.null(ref)) return("declarado")
  solo_ref <- estado
  solo_ref$efectividad_modo <- "referencia"
  solo_ref$eleccion_por_facultad <- list()
  filas <- .cm_historico_aulas_estudio(ref, estado$equivalencias)$filas
  viejo <- unname(calc_muestra_aulas_sello_por_facultad(filas))
  nuevo <- .cm_historico_sello_entradas(calc_muestra_historico_efectividad_por_facultad(solo_ref))
  if (.cm_historico_sello_coincide(pf, viejo) || .cm_historico_sello_coincide(pf, nuevo)) {
    "historico_derivado"
  } else {
    "declarado"
  }
}

# Marca de la curva por tamaño escrita a mano. El sello la conserva al lado del
# multiplicador derivado: sin la marca, el segundo sellado la tomaba por
# derivada y la borraba.
.CM_HISTORICO_CURVA_DECLARADA <- "declarada"

# Un sello sin origen (anterior al ADR) puede traer una curva que no es la que
# la referencia vigente produce ni la embebida: salió de una derivación
# anterior. Se marca aparte de la declarada a mano y se rehace al reconstruir.
.cm_historico_curva_vieja_declarada <- function(ef, estado) {
  if (!is.list(ef) || nzchar(.cm_aulas_scalar(ef$origen, ""))) return(FALSE)
  # Solo al lado de un ajuste por facultad: una curva sola, sin sello, es la
  # que el estudio declaró a mano.
  if (!length(ef$por_facultad %||% list())) return(FALSE)
  tramos <- ef$rendimiento_tramos %||% list()
  fuente_t <- .cm_aulas_scalar(ef$rendimiento_fuente, "")
  if (!length(tramos) || fuente_t %in% c(.CM_HISTORICO_CURVA_DECLARADA, "calibracion_embebida",
                                         .CM_HISTORICO_CURVA_DERIVADA_ANTERIOR)) return(FALSE)
  par <- function(tr) lapply(tr, function(t) c(suppressWarnings(as.numeric(t$hasta)[1]),
                                              suppressWarnings(as.numeric(t$tasa)[1])))
  if (isTRUE(all.equal(par(tramos), par(.CM_EFECTIVIDAD_TRAMOS_EMBEBIDOS)))) return(FALSE)
  ref <- .cm_historico_estudio_ref(calc_muestra_historico_normalizar(estado))
  if (!is.null(ref)) {
    derivada <- calc_muestra_aulas_sello_tramos(.cm_historico_aulas_estudio(ref)$filas)
    if (length(derivada) && isTRUE(all.equal(par(tramos), par(derivada)))) return(FALSE)
  }
  TRUE
}

.cm_historico_marcar_curva_vieja <- function(ef, estado) {
  if (.cm_historico_curva_vieja_declarada(ef, estado)) ef$rendimiento_fuente <- .CM_HISTORICO_CURVA_DERIVADA_ANTERIOR
  ef
}

# La curva por tamaño que el estudio declaró a mano, si la hay: es la R* que
# el motor aplicará y contra la que se calcula F.
.cm_historico_tramos_declarados <- function(ef, estado) {
  if (!is.list(ef)) return(NULL)
  tramos <- ef$rendimiento_tramos %||% list()
  if (length(tramos) &&
      identical(.cm_aulas_scalar(ef$rendimiento_fuente, ""), .CM_HISTORICO_CURVA_DECLARADA)) {
    return(tramos)
  }
  if (identical(.cm_historico_clasificar_sello(ef, estado), "tramos_declarados")) tramos else NULL
}

# Quita lo derivado del bloque y conserva lo declarado (la curva marcada, una
# tasa de aplicación escrita a mano).
.cm_historico_quitar_sello <- function(ef) {
  if (!is.list(ef)) return(NULL)
  declarada <- identical(.cm_aulas_scalar(ef$rendimiento_fuente, ""), .CM_HISTORICO_CURVA_DECLARADA) &&
    length(ef$rendimiento_tramos %||% list())
  quitar <- .CM_HISTORICO_CAMPOS_SELLO
  if (declarada) quitar <- setdiff(quitar, c("fuente", "rendimiento_tramos", "rendimiento_fuente"))
  resto <- ef[setdiff(names(ef), quitar)]
  if (declarada) {
    resto$fuente <- "historico"
    resto["por_facultad"] <- list(NULL)
  }
  if (length(resto)) resto else NULL
}

# ¿El sello sin firma (anterior al ADR) dice lo mismo que la derivación vigente?
# Mismas facultades, mismo F y k, y la misma curva. Si es así, F no cambió y no
# hay nada que reconstruir.
.cm_historico_sello_equivale <- function(ef, res) {
  if (!is.list(ef) || !is.list(res)) return(FALSE)
  if (!.cm_historico_sello_coincide(ef$por_facultad %||% list(), .cm_historico_sello_entradas(res))) {
    return(FALSE)
  }
  tramos <- ef$rendimiento_tramos %||% list()
  fuente_t <- .cm_aulas_scalar(ef$rendimiento_fuente, "")
  if (identical(res$curva$origen, "calibracion_embebida")) {
    return(!length(tramos) || identical(fuente_t, "calibracion_embebida"))
  }
  par <- function(tr) lapply(tr, function(t) c(suppressWarnings(as.numeric(t$hasta)[1]),
                                              suppressWarnings(as.numeric(t$tasa)[1])))
  isTRUE(all.equal(par(tramos), par(res$curva$tramos)))
}

#' Sella (o rehace) la efectividad por facultad en la config del marco.
#'
#' Lo llama `calc_muestra_aulas_sellar_efectividad()`. Un sello derivado con la
#' misma firma no se toca; con otra firma se rehace; lo declarado a mano no se
#' toca nunca.
#' @keywords internal
.cm_historico_sellar <- function(config, estado, marco = NULL) {
  if (!is.list(config)) return(config)
  ya <- config$efectividad
  if (is.list(ya)) ya <- .cm_historico_marcar_curva_vieja(ya, estado)
  clase <- .cm_historico_clasificar_sello(ya, estado)
  if (identical(clase, "declarado")) {
    # Un sello anterior al ADR que no coincide con la referencia vigente no es
    # una declaración: se rehace como cualquier sello derivado.
    if (!identical(.cm_historico_tipo_declaracion(ya, clase, estado), "sello_anterior")) return(config)
    clase <- "historico_derivado"
    ya$firma <- ""
  }
  tramos_decl <- .cm_historico_tramos_declarados(ya, estado)
  res <- calc_muestra_historico_efectividad_por_facultad(estado, marco = marco, tramos = tramos_decl)
  if (identical(clase, "historico_derivado") &&
      identical(.cm_aulas_scalar(ya$firma, ""), res$firma)) {
    return(config)
  }
  entradas <- .cm_historico_sello_entradas(res)
  curva_hist <- identical(res$curva$origen, "historico")
  base <- if (is.list(ya)) ya else list()
  if (identical(clase, "historico_derivado")) base <- .cm_historico_quitar_sello(base) %||% list()
  if (!length(entradas) && !curva_hist) {
    if (identical(clase, "historico_derivado")) {
      config["efectividad"] <- list(if (length(base)) base else NULL)
    }
    return(config)
  }
  ef <- base
  ef$fuente <- "historico"
  ef$origen <- "historico_derivado"
  ef$firma <- res$firma
  ef$periodo <- res$periodo
  # `tau_base = 1`: lo guardado en cada entrada YA es el multiplicador.
  ef$tau_base <- 1
  ef["por_facultad"] <- list(if (length(entradas)) entradas else NULL)
  if (!is.null(tramos_decl)) {
    ef$rendimiento_tramos <- tramos_decl
    ef$rendimiento_fuente <- .CM_HISTORICO_CURVA_DECLARADA
  } else if (curva_hist) {
    ef$rendimiento_tramos <- res$curva$tramos
    ef["rendimiento_fuente"] <- list(NULL)
  }
  config$efectividad <- ef
  config
}

# Estado del sello del marco vigente frente al histórico, para que la pantalla
# pida reconstruir cuando corresponde (ADR 0066: lo sorteado no se redimensiona).
.cm_historico_estado_sello <- function(frame, estado, res) {
  base <- list(firma_vigente = res$firma)
  if (!is.list(frame) || !is.list(frame$config)) {
    return(c(list(estado = "sin_marco", origen_marco = NULL, declaracion = NULL, tasa_unica = NULL,
                  reconstruir_marco = FALSE, firma_marco = NULL), base))
  }
  ef <- frame$config$efectividad
  clase <- .cm_historico_clasificar_sello(ef, estado)
  firma_marco <- .cm_aulas_scalar((ef %||% list())$firma, "")
  sellaria <- length(.cm_historico_sello_entradas(res)) > 0L ||
    identical(res$curva$origen, "historico")
  decl <- .cm_historico_tipo_declaracion(ef, clase, estado)
  estado_sello <- switch(clase,
    declarado = if (identical(decl, "sello_anterior")) "desfasado" else "declarado",
    historico_derivado = if (identical(firma_marco, res$firma) ||
                             (!nzchar(firma_marco) && .cm_historico_sello_equivale(ef, res))) {
      "vigente"
    } else {
      "desfasado"
    },
    if (sellaria) "desfasado" else "vigente"
  )
  c(list(estado = estado_sello, origen_marco = clase,
         declaracion = decl,
         tasa_unica = if (identical(decl, "tasa_unica")) .cm_historico_tasa_unica(ef) else NULL,
         reconstruir_marco = identical(estado_sello, "desfasado"),
         firma_marco = if (nzchar(firma_marco)) firma_marco else NULL), base)
}

# Qué está declarado, para que la pantalla lo nombre bien: la tasa única del
# estudio, un ajuste por facultad escrito a mano o un sello anterior al ADR
# 0146 que no coincide con la referencia vigente. NULL si nada está declarado.
.cm_historico_tipo_declaracion <- function(ef, clase, estado = NULL) {
  if (!identical(clase, "declarado") || !is.list(ef)) return(NULL)
  if (identical(.cm_aulas_scalar(ef$fuente, ""), "tau_global")) return("tasa_unica")
  marca <- .cm_aulas_scalar(ef$declaracion, "")
  sin_ref <- is.null(.cm_historico_estudio_ref(calc_muestra_historico_normalizar(estado)))
  # `sin_historico` vale mientras no hay estudios: con el primero que se carga
  # pasa a `sello_anterior` (desfasado, se rehace al reconstruir).
  if (identical(marca, "sin_historico")) return(if (sin_ref) "sin_historico" else "sello_anterior")
  if (identical(marca, "sello_anterior")) return(marca)
  if (!nzchar(.cm_aulas_scalar(ef$origen, ""))) {
    # Sin ningún estudio cargado no hay contra qué comparar ni con qué
    # rehacerlo: se conserva declarado en vez de perder su F al reconstruir.
    return(if (sin_ref) "sin_historico" else "sello_anterior")
  }
  # Solo el ajuste por facultad escrito a mano; sin entradas no hay qué nombrar.
  if (length(ef$por_facultad %||% list())) "por_facultad" else NULL
}

.cm_historico_tasa_unica <- function(ef) {
  t <- suppressWarnings(as.numeric(ef$tau %||% NA_real_)[1])
  if (is.finite(t)) t else NULL
}

# --- Migración y lectura desde la sesión --------------------------------------

.cm_historico_binding_referencia <- function(s) {
  ws <- ((s$calc_muestra_estudio %||% list())$workspace %||% list())
  bindings <- ws$source_bindings %||% list()
  if (is.data.frame(bindings)) bindings <- split(bindings, seq_len(nrow(bindings)))
  for (b in bindings) {
    if (is.list(b) && identical(.cm_aulas_scalar(b$role, ""), "referencia_asistencia")) return(b)
  }
  NULL
}

# Estado de un solo estudio armado desde la referencia vieja (ADR 0146 punto 8).
.cm_historico_desde_referencia <- function(referencia, binding = NULL, criterios = NULL) {
  if (!is.list(referencia) || !length(referencia)) return(calc_muestra_historico_estado_vacio())
  meta <- referencia$estudio %||% list()
  b <- if (is.list(binding)) binding else list()
  nombre <- .cm_aulas_scalar(meta$label, "")
  if (!nzchar(nombre)) nombre <- .cm_aulas_scalar(b$file_name, "")
  estudio <- calc_muestra_historico_nuevo_estudio(
    referencia_asistencia = referencia,
    nombre = nombre,
    anio = .cm_historico_anio_de_periodo(meta$periodo),
    archivo = list(file_id = b$file_id, file_name = b$file_name, sheet_name = b$sheet_name),
    filtros_corte = b$filtros_corte,
    referencia_criterios = criterios,
    id = meta$id,
    cargado_en = ""
  )
  calc_muestra_historico_agregar(calc_muestra_historico_estado_vacio(), estudio)
}

#' El histórico de la sesión; si falta la clave nueva y existe la referencia
#' vieja, la lista migrada (en memoria, sin escribir).
#' @keywords internal
calc_muestra_historico_estado <- function(s) {
  if (!is.list(s)) return(calc_muestra_historico_estado_vacio())
  if (is.list(s$calc_muestra_estudios_anteriores)) {
    return(calc_muestra_historico_normalizar(s$calc_muestra_estudios_anteriores))
  }
  .cm_historico_desde_referencia(
    s$calc_muestra_referencia_asistencia,
    binding = .cm_historico_binding_referencia(s),
    criterios = s$calc_muestra_referencia_criterios
  )
}

#' Migración al abrir (ADR 0146 punto 8 y ADR 0122 §7): idempotente y sin
#' marcar `project_dirty`. Arma la lista desde la referencia vieja si hace falta
#' y clasifica el sello de la config que no declara su origen.
#' @param s estado de sesión (lista).
#' @keywords internal
calc_muestra_historico_migrar <- function(s) {
  if (!is.list(s)) return(s)
  tiene_vieja <- is.list(s$calc_muestra_referencia_asistencia) &&
    length(s$calc_muestra_referencia_asistencia)
  if (is.list(s$calc_muestra_estudios_anteriores) || tiene_vieja) {
    s$calc_muestra_estudios_anteriores <- calc_muestra_historico_estado(s)
  }
  cfg <- s$calc_muestra_aulas_config
  ef <- if (is.list(cfg)) cfg$efectividad else NULL
  estado <- s$calc_muestra_estudios_anteriores %||% calc_muestra_historico_estado_vacio()
  if (.cm_historico_sello_sin_origen(ef)) {
    cfg$efectividad <- .cm_historico_fechar_sello_viejo(ef, estado)
    s$calc_muestra_aulas_config <- cfg
  }
  # El sello del MARCO también: es el que publica la pantalla. Sin fecharlo
  # aquí, después de cambiar la referencia se clasificaría contra la nueva y
  # quedaría como declarado cuando lo que corresponde es reconstruir.
  frame <- s$calc_muestra_aulas_frame
  ef_marco <- if (is.list(frame) && is.list(frame$config)) frame$config$efectividad else NULL
  if (.cm_historico_sello_sin_origen(ef_marco)) {
    frame$config$efectividad <- .cm_historico_fechar_sello_viejo(ef_marco, estado)
    s$calc_muestra_aulas_frame <- frame
  }
  s
}

.cm_historico_sello_sin_origen <- function(ef) {
  is.list(ef) && !nzchar(.cm_aulas_scalar(ef$origen, "")) && length(ef$por_facultad %||% list()) > 0L
}

# Un sello anterior al ADR 0146 no trae origen ni firma. Se clasifica contra el
# histórico dado y, si es derivado y dice lo mismo que la derivación vigente
# (mismo F, k y curva), se le escribe esa firma: F no cambió y no hay nada que
# reconstruir.
.cm_historico_fechar_sello_viejo <- function(ef, estado) {
  ef <- .cm_historico_marcar_curva_vieja(ef, estado)
  clase <- .cm_historico_clasificar_sello(ef, estado)
  # Uno que no coincide con la referencia vigente queda `sello_anterior`: la
  # pantalla lo informa desfasado y se rehace al reconstruir el marco. Sin
  # ningún estudio cargado queda `sin_historico`: se conserva declarado, porque
  # no hay con qué rehacerlo y reconstruir perdería su F.
  if (identical(clase, "declarado") && !identical(.cm_aulas_scalar(ef$fuente, ""), "tau_global")) {
    ef$declaracion <- .cm_historico_tipo_declaracion(ef, clase, estado)
  }
  ef$origen <- clase
  if (identical(ef$origen, "historico_derivado")) {
    res <- calc_muestra_historico_efectividad_por_facultad(
      estado, tramos = .cm_historico_tramos_declarados(ef, estado))
    if (.cm_historico_sello_equivale(ef, res)) ef$firma <- res$firma
  }
  ef
}

# --- Escritura en la sesión y publicación -------------------------------------

#' Guarda el histórico y sus copias (D-4 a).
#'
#' Escribe la lista, la copia del estudio de referencia en las claves viejas,
#' las anclas históricas del marco cuando cambia la referencia, y limpia el
#' sello derivado de la config si su firma ya no corresponde.
#' @keywords internal
calc_muestra_historico_aplicar <- function(sid, estado) {
  s <- session_get(sid)
  estado <- calc_muestra_historico_normalizar(estado)
  ref <- .cm_historico_estudio_ref(estado)
  copia_asist <- if (is.null(ref)) NULL else ref$referencia_asistencia
  copia_crit <- if (is.null(ref)) NULL else ref$referencia_criterios
  session_set(sid, "calc_muestra_estudios_anteriores", estado)
  if (!identical(copia_asist, s$calc_muestra_referencia_asistencia)) {
    session_set(sid, "calc_muestra_referencia_asistencia", copia_asist)
  }
  if (!identical(copia_crit, s$calc_muestra_referencia_criterios)) {
    session_set(sid, "calc_muestra_referencia_criterios", copia_crit)
  }
  # El marco se reescribe solo si cambia la referencia (sus anclas históricas)
  # o si su sello todavía no declara origen, que se fecha contra el histórico
  # de antes del cambio.
  frame <- s$calc_muestra_aulas_frame
  if (is.list(frame)) {
    tocar <- FALSE
    ef_marco <- if (is.list(frame$config)) frame$config$efectividad else NULL
    if (.cm_historico_sello_sin_origen(ef_marco)) {
      frame$config$efectividad <- .cm_historico_fechar_sello_viejo(ef_marco, calc_muestra_historico_estado(s))
      tocar <- TRUE
    }
    if (!identical(copia_asist, s$calc_muestra_referencia_asistencia)) {
      frame <- .cm_criterios_frame_actualizar_anclas(frame, copia_asist)
      tocar <- TRUE
    }
    if (tocar) session_set(sid, "calc_muestra_aulas_frame", frame)
  }
  cfg <- s$calc_muestra_aulas_config
  ef <- if (is.list(cfg)) cfg$efectividad else NULL
  cambio <- FALSE
  # Un sello sin origen se clasifica contra el histórico de ANTES del cambio:
  # contra el nuevo, un sello derivado de la referencia anterior parecería
  # declarado y no se rehacería nunca.
  if (.cm_historico_sello_sin_origen(ef)) {
    ef <- .cm_historico_fechar_sello_viejo(ef, calc_muestra_historico_estado(s))
    cfg$efectividad <- ef
    cambio <- TRUE
  }
  # Solo se limpia si cambia la firma vigente: un cambio que no entra en el
  # cálculo (un estudio de comparación en modo referencia) no toca el sello.
  if (identical(.cm_historico_clasificar_sello(ef, estado), "historico_derivado")) {
    res <- calc_muestra_historico_efectividad_por_facultad(
      estado, marco = s$calc_muestra_aulas_frame,
      tramos = .cm_historico_tramos_declarados(ef, estado))
    if (!identical(.cm_aulas_scalar(ef$firma, ""), res$firma)) {
      cfg["efectividad"] <- list(.cm_historico_quitar_sello(ef))
      cambio <- TRUE
    }
  }
  if (cambio) session_set(sid, "calc_muestra_aulas_config", cfg)
  invisible(estado)
}

.cm_historico_resumen_estudio <- function(e, estado, totales, sin_pareja = list()) {
  t <- totales[[e$id]] %||% list()
  k <- as.integer(t$k %||% 0L)
  c(list(
    id = e$id,
    nombre = e$nombre,
    anio = e$anio,
    archivo = e$archivo,
    filtros_corte = e$filtros_corte,
    cargado_en = e$cargado_en,
    es_referencia = identical(e$id, estado$referencia_id),
    denominador = .cm_historico_denominador(e$referencia_asistencia),
    agregado_hash = e$agregado_hash,
    aulas_aplicadas = k,
    sin_aulas_utilizables = k == 0L,
    total_estudio = list(efectivas = t$efectivas %||% 0, elegibles = t$elegibles %||% 0,
                         tasa = t$tasa %||% NA_real_, k = k)
  ), .cm_historico_lectura_estudio(e$referencia_asistencia),
  # Cuotas sin facultad del marco: con ellas la meta por facultad cuadra con la
  # meta del estudio cuando esta sale de las cuotas.
  list(metas_sin_pareja = unname(sin_pareja[[e$id]] %||% list())))
}

#' Lo que se sirve del histórico (D-5 b): resumen de cada estudio, sin sus
#' agregados; el de referencia viaja completo en `referencia_asistencia`.
#' @keywords internal
calc_muestra_historico_publicar <- function(s) {
  estado <- calc_muestra_historico_estado(s)
  frame <- if (is.list(s)) s$calc_muestra_aulas_frame else NULL
  cfg_ef <- if (is.list(s) && is.list(s$calc_muestra_aulas_config)) s$calc_muestra_aulas_config$efectividad else NULL
  res <- calc_muestra_historico_efectividad_por_facultad(
    estado, marco = frame, tramos = .cm_historico_tramos_declarados(cfg_ef, estado)
  )
  totales <- stats::setNames(res$totales_por_estudio,
                             vapply(res$totales_por_estudio, `[[`, "", "estudio_id"))
  sello <- .cm_historico_estado_sello(frame, estado, res)
  list(
    schema = estado$schema,
    referencia_id = estado$referencia_id,
    efectividad_modo = estado$efectividad_modo,
    eleccion_por_facultad = estado$eleccion_por_facultad,
    equivalencias = estado$equivalencias,
    estudios = lapply(estado$estudios, .cm_historico_resumen_estudio,
                      estado = estado, totales = totales, sin_pareja = res$metas_sin_pareja),
    efectividad_por_facultad = .cm_historico_marcar_declarado(res, sello),
    sello = sello
  )
}

# Con la tasa declarada, ninguna facultad aplica lo que publica el histórico:
# se sigue mostrando lo que daría (multiplicador, k), con `aplicado = FALSE` y
# `declarado = TRUE`.
.cm_historico_marcar_declarado <- function(res, sello) {
  if (!identical(sello$estado, "declarado") || is.null(sello$declaracion)) return(res)
  marcar <- function(f) {
    f$usa$aplicado <- FALSE
    f$usa$declarado <- TRUE
    f$usa$motivo <- "declarado"
    f
  }
  res$facultades <- lapply(res$facultades, marcar)
  res$no_emparejadas <- lapply(res$no_emparejadas, marcar)
  res
}

#' Un estudio completo, con su agregado (`GET /historico/estudios/<id>`).
#' @keywords internal
calc_muestra_historico_detalle <- function(s, estudio_id) {
  estado <- calc_muestra_historico_estado(s)
  e <- estado$estudios[[.cm_historico_indice(estado, estudio_id)]]
  res <- calc_muestra_historico_efectividad_por_facultad(estado)
  totales <- stats::setNames(res$totales_por_estudio,
                             vapply(res$totales_por_estudio, `[[`, "", "estudio_id"))
  c(.cm_historico_resumen_estudio(e, estado, totales, res$metas_sin_pareja),
    list(referencia_asistencia = e$referencia_asistencia,
         referencia_criterios = e$referencia_criterios))
}

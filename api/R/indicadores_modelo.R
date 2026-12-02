# =============================================================================
# Modelo de indicadores: documento `indicadores/v1` (ADR 0153 §1, §2 y §10)
# =============================================================================
#
# Clave de sesión de primer nivel `indicadores`, persistible y fuera de
# `estudio` (que se reescribe entero en varios puntos de session_store.R):
#
#   list(schema = "indicadores/v1",
#        revision = <entero >= 0>,
#        bases = list(<base> = list(dimensiones = list(...),
#                                   indicadores = list(...))))
#
# Una entrada por base del estudio, por su nombre (la clave de `estudio$bases`).
# Escribir una base nunca toca a sus hermanas: el escritor recibe el documento
# entero y lo guarda tal cual, así que una base que el documento no trae no se
# crea ni se cae en la primera.
#
# Lo que este archivo fija (etapa F1.1):
#   - la lectura con valor por defecto (`.indicadores_leer`), que no escribe;
#   - la validación del documento (`.indicadores_normalizar`), 422
#     E_INDICADORES_INVALIDO;
#   - el único escritor (`.indicadores_guardar`), que exige la revisión vigente
#     (409 E_INDICADORES_REVISION), la sube en uno y marca el proyecto;
#   - el predicado del candado de versión (`.indicadores_exige_capacidad`,
#     pulso_version_minima.R).
#
# Lo que no fija todavía: la forma del valor por caso, del resumen y de la
# lectura de cada tipo (etapas F1.2 en adelante). Los campos de un indicador
# que este archivo no valida se conservan tal como llegan.

INDICADORES_SCHEMA <- "indicadores/v1"

# Los nueve tipos del ADR 0153 §2. Lista cerrada: un tipo fuera de ella falla.
INDICADORES_TIPOS <- c("porcentaje", "neto", "promedio", "puntaje", "suma",
                       "razon", "clasificacion", "compuesto", "formula")

# Cobertura mínima por caso (ADR 0153 §2, decisión 13 del checklist): tiene
# valor el caso que respondió al menos esta fracción de las preguntas o
# componentes. La mitad por defecto, configurable por indicador.
INDICADORES_COBERTURA_DEFECTO <- 0.5

.INDICADORES_CLAVES_DOCUMENTO <- c("schema", "revision", "bases")
.INDICADORES_CLAVES_BASE <- c("dimensiones", "indicadores", "alias", "analisis")
.INDICADORES_LISTAS_BASE <- c("dimensiones", "indicadores", "analisis")
.INDICADORES_ID_REGEX <- "^[A-Za-z0-9_-]{1,64}$"

.indicadores_invalido <- function(mensaje, ...) {
  stop_api(422, "E_INDICADORES_INVALIDO", mensaje, details = list(...))
}

.indicadores_objeto_vacio <- function() stats::setNames(list(), character(0))

.indicadores_es_objeto <- function(x) {
  is.list(x) && (length(x) == 0L || (!is.null(names(x)) && all(nzchar(names(x)))))
}

.indicadores_es_arreglo <- function(x) {
  is.null(x) || (is.list(x) && (length(x) == 0L || is.null(names(x))))
}

.indicadores_es_texto1 <- function(v) is.character(v) && length(v) == 1L && !is.na(v)

#' Documento vacío: revisión 0 y ninguna base.
#' @keywords internal
.indicadores_vacio <- function() {
  list(schema = INDICADORES_SCHEMA, revision = 0L, bases = .indicadores_objeto_vacio())
}

.indicadores_id <- function(x, campo, contexto) {
  if (!.indicadores_es_texto1(x) || !grepl(.INDICADORES_ID_REGEX, x)) {
    do.call(.indicadores_invalido, c(list(
      sprintf("'%s' debe ser un identificador de 1 a 64 letras, números, '_' o '-'.", campo),
      campo = campo), contexto))
  }
  x
}

.indicadores_ids_unicos <- function(ids, que, base) {
  dup <- unique(ids[duplicated(ids)])
  if (length(dup)) {
    .indicadores_invalido(
      sprintf("La base '%s' repite el identificador de %s '%s'.", base, que, dup[[1]]),
      base = base, id = dup[[1]])
  }
}

# Ciclos en un grafo `id -> ids citados`. Devuelve el primer id que llega a sí
# mismo (incluido el que se cita directamente) o NULL.
.indicadores_primer_ciclo <- function(grafo) {
  estado <- stats::setNames(integer(length(grafo)), names(grafo))  # 0 nuevo, 1 en curso, 2 cerrado
  visitar <- function(id) {
    estado[[id]] <<- 1L
    for (v in grafo[[id]]) {
      if (!v %in% names(estado)) next
      if (estado[[v]] == 1L) return(v)
      if (estado[[v]] == 0L) {
        r <- visitar(v)
        if (!is.null(r)) return(r)
      }
    }
    estado[[id]] <<- 2L
    NULL
  }
  for (id in names(grafo)) {
    if (estado[[id]] == 0L) {
      r <- visitar(id)
      if (!is.null(r)) return(r)
    }
  }
  NULL
}

#' Indicadores que cita la definición de un indicador
#'
#' Recorre la definición entera: todo campo `indicador` (un componente de un
#' índice, la condición de un porcentaje sobre otro indicador) y todo texto
#' `ind:<id>` (la referencia estable del ADR 0153 §5, también dentro de una
#' fórmula). No mira el `id` del propio indicador.
#' @keywords internal
.indicadores_referencias <- function(ind) {
  refs <- character(0)
  caminar <- function(x, nombre = "") {
    if (is.list(x)) {
      nms <- names(x) %||% rep("", length(x))
      for (i in seq_along(x)) caminar(x[[i]], nms[[i]])
    } else if (is.character(x)) {
      if (identical(nombre, "indicador")) refs <<- c(refs, x[!is.na(x)])
      m <- regmatches(x, gregexpr("ind:[A-Za-z0-9_-]+", x))
      refs <<- c(refs, sub("^ind:", "", unlist(m)))
    }
  }
  cuerpo <- ind[setdiff(names(ind), "id")]
  caminar(cuerpo)
  unique(refs)
}

INDICADORES_COBERTURA_MENSAJE <-
  "La cobertura mínima debe ser una fracción mayor que 0 y hasta 1 (0.5 es la mitad de las preguntas)."

#' Cobertura mínima declarada: el defecto si no viene, NA si no es una fracción
#' en (0, 1]. Una sola regla para el documento de indicadores y para la
#' calculada que materializa su valor por caso (indicadores_caso_validar.R).
#' @keywords internal
indicadores_cobertura_leer <- function(x) {
  if (is.null(x) || (is.list(x) && !length(x))) return(INDICADORES_COBERTURA_DEFECTO)
  v <- if (is.numeric(x) && length(x) == 1L) as.numeric(x) else NA_real_
  if (is.na(v) || v <= 0 || v > 1) NA_real_ else v
}

.indicadores_cobertura <- function(x, contexto) {
  v <- indicadores_cobertura_leer(x)
  if (is.na(v)) do.call(.indicadores_invalido, c(list(INDICADORES_COBERTURA_MENSAJE, campo = "cobertura"), contexto))
  v
}

.indicadores_norm_dimension <- function(d, base) {
  if (!.indicadores_es_objeto(d) || !length(d)) {
    .indicadores_invalido(sprintf("Cada dimensión de la base '%s' debe ser un objeto.", base), base = base)
  }
  d$id <- .indicadores_id(d$id, "dimensiones.id", list(base = base))
  if (is.list(d$padre) && !length(d$padre)) d$padre <- NULL
  if (!is.null(d$padre)) d$padre <- .indicadores_id(d$padre, "dimensiones.padre", list(base = base, dimension = d$id))
  if (is.list(d$sintesis) && !length(d$sintesis)) d$sintesis <- NULL
  if (!is.null(d$sintesis)) d$sintesis <- .indicadores_id(d$sintesis, "dimensiones.sintesis", list(base = base, dimension = d$id))
  d
}

.indicadores_norm_indicador <- function(ind, base) {
  if (!.indicadores_es_objeto(ind) || !length(ind)) {
    .indicadores_invalido(sprintf("Cada indicador de la base '%s' debe ser un objeto.", base), base = base)
  }
  ind$id <- .indicadores_id(ind$id, "indicadores.id", list(base = base))
  ctx <- list(base = base, indicador = ind$id)
  tipo <- ind$tipo
  if (!.indicadores_es_texto1(tipo) || !tipo %in% INDICADORES_TIPOS) {
    do.call(.indicadores_invalido, c(list(
      sprintf("El indicador '%s' tiene un tipo que no se conoce: '%s'. Los tipos son: %s.",
              ind$id, if (.indicadores_es_texto1(tipo)) tipo else "", paste(INDICADORES_TIPOS, collapse = ", ")),
      campo = "tipo"), ctx))
  }
  if (is.list(ind$dimension) && !length(ind$dimension)) ind$dimension <- NULL
  if (!is.null(ind$dimension)) ind$dimension <- .indicadores_id(ind$dimension, "indicadores.dimension", ctx)
  ind$cobertura <- .indicadores_cobertura(ind$cobertura, ctx)
  .indicadores_norm_campos(ind, ctx)   # indicadores_modelo_campos.R
}

.indicadores_norm_base <- function(contenido, base) {
  if (is.null(contenido)) contenido <- list()
  if (!.indicadores_es_objeto(contenido)) {
    .indicadores_invalido(sprintf("La base '%s' debe ser un objeto con dimensiones e indicadores.", base), base = base)
  }
  ajenas <- setdiff(names(contenido), .INDICADORES_CLAVES_BASE)
  if (length(ajenas)) {
    .indicadores_invalido(sprintf("La base '%s' trae un campo que no se conoce: '%s'.", base, ajenas[[1]]),
                          base = base, campo = ajenas[[1]])
  }
  for (k in .INDICADORES_LISTAS_BASE) {
    if (!.indicadores_es_arreglo(contenido[[k]])) {
      .indicadores_invalido(sprintf("'%s' de la base '%s' debe ser una lista.", k, base), base = base, campo = k)
    }
  }
  dims <- lapply(contenido$dimensiones %||% list(), .indicadores_norm_dimension, base = base)
  inds <- lapply(contenido$indicadores %||% list(), .indicadores_norm_indicador, base = base)
  ids_dim <- vapply(dims, `[[`, character(1), "id")
  ids_ind <- vapply(inds, `[[`, character(1), "id")
  .indicadores_ids_unicos(ids_dim, "dimensión", base)
  .indicadores_ids_unicos(ids_ind, "indicador", base)
  .indicadores_validar_citas_dimensiones(dims, ids_dim, ids_ind, base)
  .indicadores_validar_citas_indicadores(inds, ids_dim, ids_ind, base)
  list(dimensiones = dims, indicadores = inds, alias = .indicadores_norm_alias(contenido$alias, ids_ind, base),
       analisis = .indicadores_norm_analisis(contenido$analisis, base))
}

# Tabla de alias de la base (ADR 0153 §5): columna anterior (idx_*, sub_*,
# r100_* o la de un subcriterio) -> id del indicador migrado. Una columna que
# apunta a un indicador que la base no tiene falla.
.indicadores_norm_alias <- function(x, ids_ind, base) {
  if (is.null(x) || (is.list(x) && !length(x))) return(.indicadores_objeto_vacio())
  if (!.indicadores_es_objeto(x)) {
    .indicadores_invalido(sprintf("'alias' de la base '%s' debe ser un objeto columna: indicador.", base),
                          base = base, campo = "alias")
  }
  for (col in names(x)) {
    if (!nzchar(trimws(col))) .indicadores_invalido(sprintf("Un alias de la base '%s' no tiene columna.", base), base = base)
    id <- x[[col]]
    if (!.indicadores_es_texto1(id) || !id %in% ids_ind) {
      .indicadores_invalido(
        sprintf("El alias \"%s\" de la base '%s' apunta a un indicador que no existe.", col, base),
        base = base, alias = col)
    }
  }
  if (anyDuplicated(names(x))) {
    .indicadores_invalido(sprintf("La columna \"%s\" tiene dos alias en la base '%s'.",
                                  names(x)[duplicated(names(x))][[1]], base), base = base)
  }
  x
}

.indicadores_validar_citas_dimensiones <- function(dims, ids_dim, ids_ind, base) {
  for (d in dims) {
    if (!is.null(d$padre) && !d$padre %in% ids_dim) {
      .indicadores_invalido(
        sprintf("La dimensión '%s' cuelga de '%s', que no existe en la base '%s'.", d$id, d$padre, base),
        base = base, dimension = d$id, padre = d$padre)
    }
    if (!is.null(d$sintesis) && !d$sintesis %in% ids_ind) {
      .indicadores_invalido(
        sprintf("La dimensión '%s' resume con el indicador '%s', que no existe en la base '%s'.", d$id, d$sintesis, base),
        base = base, dimension = d$id, sintesis = d$sintesis)
    }
  }
  padres <- stats::setNames(lapply(dims, function(d) d$padre %||% character(0)), ids_dim)
  ciclo <- .indicadores_primer_ciclo(padres)
  if (!is.null(ciclo)) {
    .indicadores_invalido(
      sprintf("La dimensión '%s' queda dentro de sí misma en la base '%s'.", ciclo, base),
      base = base, dimension = ciclo)
  }
}

.indicadores_validar_citas_indicadores <- function(inds, ids_dim, ids_ind, base) {
  citas <- list()
  for (ind in inds) {
    if (!is.null(ind$dimension) && !ind$dimension %in% ids_dim) {
      .indicadores_invalido(
        sprintf("El indicador '%s' está en la dimensión '%s', que no existe en la base '%s'.", ind$id, ind$dimension, base),
        base = base, indicador = ind$id, dimension = ind$dimension)
    }
    refs <- .indicadores_referencias(ind)
    if (ind$id %in% refs) {
      .indicadores_invalido(sprintf("El indicador '%s' se cita a sí mismo.", ind$id),
                            base = base, indicador = ind$id)
    }
    faltan <- setdiff(refs, ids_ind)
    if (length(faltan)) {
      .indicadores_invalido(
        sprintf("El indicador '%s' cita '%s', que no existe en la base '%s'.", ind$id, faltan[[1]], base),
        base = base, indicador = ind$id, citado = faltan[[1]])
    }
    citas[[ind$id]] <- refs
  }
  ciclo <- .indicadores_primer_ciclo(citas)
  if (!is.null(ciclo)) {
    .indicadores_invalido(
      sprintf("El indicador '%s' depende de sí mismo a través de otros indicadores.", ciclo),
      base = base, indicador = ciclo)
  }
}

#' Forma canónica del documento de indicadores, validada
#'
#' `NULL` es el documento vacío en la revisión 0. Un documento sin `schema` se
#' lee como `indicadores/v1`; con otro schema falla. Idempotente. Cada regla
#' rota responde 422 E_INDICADORES_INVALIDO con su causa; nada se descarta en
#' silencio.
#' @keywords internal
.indicadores_normalizar <- function(x) {
  if (is.null(x)) return(.indicadores_vacio())
  if (!.indicadores_es_objeto(x)) .indicadores_invalido("El documento de indicadores debe ser un objeto.")
  schema <- x$schema %||% INDICADORES_SCHEMA
  if (!identical(schema, INDICADORES_SCHEMA)) {
    .indicadores_invalido(
      sprintf("Esta versión de la app lee indicadores '%s' y el documento es '%s'.",
              INDICADORES_SCHEMA, as.character(schema)[1]),
      schema = as.character(schema)[1])
  }
  ajenas <- setdiff(names(x), .INDICADORES_CLAVES_DOCUMENTO)
  if (length(ajenas)) {
    .indicadores_invalido(sprintf("El documento de indicadores trae un campo que no se conoce: '%s'.", ajenas[[1]]),
                          campo = ajenas[[1]])
  }
  revision <- x$revision %||% 0L
  rev <- if (is.numeric(revision) && length(revision) == 1L && !is.na(revision) &&
             revision >= 0 && revision == round(revision)) as.integer(revision) else NA_integer_
  if (is.na(rev)) .indicadores_invalido("La revisión debe ser un entero de 0 en adelante.", campo = "revision")
  bases <- x$bases %||% .indicadores_objeto_vacio()
  if (!.indicadores_es_objeto(bases)) {
    .indicadores_invalido("'bases' debe ser un objeto con una entrada por base del estudio.", campo = "bases")
  }
  for (b in names(bases)) {
    if (!nzchar(trimws(b)) || grepl("$", b, fixed = TRUE)) {
      .indicadores_invalido(sprintf("'%s' no es un nombre de base del estudio.", b), base = b)
    }
  }
  if (anyDuplicated(names(bases))) {
    b <- names(bases)[duplicated(names(bases))][[1]]
    .indicadores_invalido(sprintf("La base '%s' aparece dos veces.", b), base = b)
  }
  normal <- .indicadores_objeto_vacio()
  for (b in names(bases)) normal[[b]] <- .indicadores_norm_base(bases[[b]], b)
  list(schema = INDICADORES_SCHEMA, revision = rev, bases = normal)
}

#' Documento de indicadores de la sesión. No escribe ni marca el proyecto.
#' @keywords internal
.indicadores_leer <- function(s) {
  .indicadores_normalizar(s[["indicadores"]] %||% NULL)
}

#' Indicadores y dimensiones de una base. Una base sin entrada da listas vacías;
#' nunca cae en otra base.
#' @keywords internal
.indicadores_de_base <- function(s, base) {
  doc <- .indicadores_leer(s)
  doc$bases[[base]] %||% list(dimensiones = list(), indicadores = list(), alias = .indicadores_objeto_vacio(), analisis = list())
}

#' ¿El proyecto trae al menos un indicador en alguna base? Lo usa el candado de
#' versión (`.pulso_requiere_de`, ADR 0153 §1). Lectura ligera, sin validar:
#' guardar un proyecto no debe fallar porque el documento sea de otra forma.
#' @keywords internal
.indicadores_exige_capacidad <- function(s) {
  doc <- s[["indicadores"]]
  if (!is.list(doc) || !is.list(doc$bases)) return(FALSE)
  any(vapply(doc$bases, function(b) is.list(b) && length(b$indicadores) >= 1L, logical(1)))
}

#' Único escritor de la clave `indicadores`
#'
#' Exige la revisión vigente (409 E_INDICADORES_REVISION si no coincide), valida
#' el documento entero, sube la revisión en uno y marca el proyecto como
#' modificado (`session_set`). Devuelve el documento guardado.
#' @keywords internal
.indicadores_guardar <- function(sid, documento, expected_revision) {
  s <- session_get(sid)
  actual <- .indicadores_leer(s)
  esperado <- suppressWarnings(as.integer(expected_revision %||% NA))
  if (length(esperado) != 1L || is.na(esperado) || !identical(esperado, actual$revision)) {
    stop_api(409, "E_INDICADORES_REVISION",
             "Los indicadores cambiaron desde que los abriste. Vuelve a cargarlos antes de guardar.",
             details = list(expected_revision = if (length(esperado) == 1L) esperado else NA_integer_,
                            current_revision = actual$revision))
  }
  limpio <- .indicadores_normalizar(documento)
  limpio$revision <- actual$revision + 1L
  session_set(sid, "indicadores", limpio)
  limpio
}

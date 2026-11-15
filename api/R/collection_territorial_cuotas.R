# collection_territorial_cuotas.R — las unidades de un territorial por cuotas, leídas sólo con el lector
# canónico del envío (ADR 0147 §7; ADR 0125 §2).
#
# Material ya no lee `zonas[].cuotas` a mano: todo pasa por `hojas_ruta_cuotas_canonicas(envio)`, que lee la
# forma declarada (dimensiones del estudio, sedes, fichas) y convierte la heredada (sexo × rango de edad).
#
# Unidades de asignación (encuestador ↔ unidad):
#   - con fichas en el envío, cada ficha (`role = "ficha"`, `unit_id = "F001"`), con sus metas por celda, su
#     estrato, el área asignada y el tope por centro poblado;
#   - sin fichas, cada unidad de cuota: la zona o, si la cuota va en la sede, la sede (`role = "zona"`, porque
#     se asigna igual que una zona, con partes cuando la trabajan dos o más personas).
# Cada cuota de una unidad es `{celda: {<clave>: <codigo>}, rotulo, n}`; los rótulos salen del catálogo. En un
# envío heredado la cuota conserva además `sexo`, `rango_id` y `rango_edad` (los lee la pantalla de hoy),
# derivados de la celda por su código, no por su posición.

.MCAMP_TERRITORIAL_UNIT_TYPE_SEDE <- "territorial_sede"
.MCAMP_TERRITORIAL_UNIT_TYPE_FICHA <- "territorial_ficha"

# Catálogo indexado por clave.
.mtcq_dim_de <- function(dimensiones) {
  dims <- Filter(is.list, dimensiones %||% list())
  stats::setNames(dims, vapply(dims, function(d) as.character(d$clave %||% ""), ""))
}

# Rótulo de un nivel por su código; un código fuera del catálogo se muestra tal cual (y el lector ya avisó).
.mtcq_nivel_rotulo <- function(d, codigo) {
  if (is.null(d)) return(codigo)
  for (n in d$niveles %||% list()) if (identical(as.character(n$codigo), codigo)) return(as.character(n$etiqueta %||% codigo))
  codigo
}

# El segundo y los siguientes componentes van en minúscula inicial ("Mujer, cursa"), salvo una sigla.
.mtcq_minuscula_inicial <- function(x) {
  if (nchar(x) < 2L || grepl("^[[:upper:]]{2}", x)) return(x)
  paste0(tolower(substr(x, 1L, 1L)), substr(x, 2L, nchar(x)))
}

#' Rótulo de una celda canónica desde el catálogo: los niveles en el orden de la celda, separados por coma
#' ("Mujer, cursa"). Lo usan Material (ficha, hoja de conteo, Excel) y Monitoreo (tablero de cuotas).
#' @param celda lista nombrada `{<clave>: <codigo>}`.
#' @param dimensiones el catálogo del envío (`hojas_ruta_cuotas_canonicas(envio)$dimensiones`).
#' @keywords internal
collection_territorial_cuotas_rotulo <- function(celda, dimensiones) {
  if (!length(celda)) return("")
  dim_de <- .mtcq_dim_de(dimensiones)
  partes <- vapply(names(celda), function(k) .mtcq_nivel_rotulo(dim_de[[k]], as.character(celda[[k]] %||% "")), "")
  if (length(partes) > 1L) partes[-1] <- vapply(partes[-1], .mtcq_minuscula_inicial, "")
  paste(partes, collapse = ", ")
}

# El catálogo reducido a lo que la pantalla necesita, para las dimensiones de una unidad.
.mtcq_dimensiones_de <- function(claves, dimensiones) {
  dim_de <- .mtcq_dim_de(dimensiones)
  lapply(Filter(Negate(is.null), lapply(as.character(unlist(claves)), function(k) dim_de[[k]])), function(d) {
    list(clave = d$clave, etiqueta = d$etiqueta, tipo = d$tipo, niveles = d$niveles)
  })
}

# Una cuota canónica con su rótulo; en un envío heredado, también los campos de siempre.
.mtcq_cuota <- function(q, dimensiones, heredada) {
  out <- list(celda = q$celda, rotulo = collection_territorial_cuotas_rotulo(q$celda, dimensiones), n = q$n)
  if (heredada) {
    dim_de <- .mtcq_dim_de(dimensiones)
    sexo <- q$celda$sexo
    out$sexo <- if (is.null(sexo)) "Total" else .mtcq_nivel_rotulo(dim_de$sexo, sexo)
    out$rango_id <- as.character(q$celda$edad %||% "")
    out$rango_edad <- .mtcq_nivel_rotulo(dim_de$edad, out$rango_id)
  }
  out
}

# Una unidad de cuota (zona o sede) como unidad de la campaña.
.mtcq_unidad_cuota <- function(u, canon, caracter_de) {
  es_sede <- identical(u$tipo, "sede")
  ubigeo <- if (es_sede) NA_character_ else as.character(unlist(u$zonas)[1] %||% u$id)
  out <- list(
    unit_id = u$id,
    unit_type = if (es_sede) .MCAMP_TERRITORIAL_UNIT_TYPE_SEDE else .MCAMP_TERRITORIAL_UNIT_TYPE_ZONA,
    tipo_unidad = u$tipo,
    label = if (nzchar(u$nombre %||% "")) u$nombre else u$id,
    role = "zona",
    titular_id = NA_character_,
    distrito = if (es_sede) NA_character_ else (if (nzchar(u$nombre %||% "")) u$nombre else NA_character_),
    ubigeo = ubigeo,
    zona = u$id,
    manzana = NA_character_,
    rango_inicio = NA_integer_, rango_fin = NA_integer_, viviendas = NA_integer_,
    n = u$n,
    sede = u$sede %||% NA_character_,
    zonas = u$zonas,
    dimensiones = .mtcq_dimensiones_de(u$dimensiones, canon$dimensiones),
    cuotas = lapply(u$cuotas, .mtcq_cuota, dimensiones = canon$dimensiones, heredada = !isTRUE(canon$declarado))
  )
  # ADR 0126: qué dimensión es referencia, sólo si Hojas de ruta la declaró.
  caracter <- caracter_de[[u$id]]
  if (length(caracter)) out$caracter <- as.list(caracter)
  out
}

# Nombre de la zona o del área de una ficha (el área sale de los ámbitos de su sede).
.mtcq_nombre_destino <- function(f, canon) {
  dst <- as.character(f$zona_o_area %||% "")
  for (z in canon$zonas) if (identical(z$ubigeo, dst) || identical(z$id_zona, dst)) return(z$nombre)
  for (s in canon$sedes) for (a in s$ambitos %||% list()) if (identical(as.character(a$id %||% ""), dst)) {
    return(if (nzchar(a$nombre %||% "")) a$nombre else dst)
  }
  dst
}

# Centros poblados del área de una ficha, con su nombre.
.mtcq_area_asignada <- function(f, canon) {
  codigos <- as.character(unlist(f$area_asignada %||% list()))
  if (!length(codigos)) return(list())
  nombres <- list()
  for (s in canon$sedes) for (a in s$ambitos %||% list()) for (cp in a$centros_poblados %||% list()) nombres[[cp$codigo]] <- cp$nombre
  lapply(codigos, function(k) list(codigo = k, nombre = as.character(nombres[[k]] %||% k)))
}

#' Identificador de una ficha como unidad de la campaña ("F001").
#' @keywords internal
collection_territorial_ficha_id <- function(ump) sprintf("F%03d", as.integer(ump))

# Una ficha del envío como unidad de la campaña (ADR 0147 §6).
.mtcq_unidad_ficha <- function(f, canon) {
  ump <- .hojas_ruta_envio_int(f$ump)
  metas <- lapply(Filter(is.list, f$metas %||% list()), function(m) list(celda = lapply(m$celda, as.character), n = .hojas_ruta_envio_int(m$n)))
  estrato <- lapply(f$estrato %||% list(), as.character)
  desde <- .hojas_ruta_envio_int(f$rango_encuestas$desde)
  hasta <- .hojas_ruta_envio_int(f$rango_encuestas$hasta)
  claves <- unique(unlist(lapply(metas, function(m) names(m$celda))))
  list(
    unit_id = collection_territorial_ficha_id(ump),
    unit_type = .MCAMP_TERRITORIAL_UNIT_TYPE_FICHA,
    tipo_unidad = "ficha",
    label = sprintf("Ficha %d", ump),
    role = "ficha",
    titular_id = NA_character_,
    distrito = NA_character_, ubigeo = NA_character_,
    zona = as.character(f$zona_o_area %||% NA_character_),
    manzana = NA_character_,
    rango_inicio = desde, rango_fin = hasta, viviendas = NA_integer_,
    n = as.integer(sum(vapply(metas, function(m) m$n, 0L))),
    ump = ump,
    sede = if (nzchar(as.character(f$sede %||% ""))) as.character(f$sede) else NA_character_,
    zona_o_area = as.character(f$zona_o_area %||% ""),
    zona_o_area_nombre = .mtcq_nombre_destino(f, canon),
    estrato = estrato,
    estrato_rotulo = collection_territorial_cuotas_rotulo(estrato, canon$dimensiones),
    area_asignada = .mtcq_area_asignada(f, canon),
    tope_por_punto = if (is.null(f$tope_por_punto)) NA_integer_ else .hojas_ruta_envio_int(f$tope_por_punto),
    dimensiones = .mtcq_dimensiones_de(claves, canon$dimensiones),
    cuotas = lapply(metas, function(m) list(celda = m$celda, rotulo = collection_territorial_cuotas_rotulo(m$celda, canon$dimensiones), n = m$n))
  )
}

# Carácter declarado por unidad (zona o sede), por su identificador.
.mtcq_caracter_de <- function(canon) {
  out <- list()
  for (z in canon$zonas) if (length(z$caracter)) out[[z$id_zona]] <- z$caracter
  for (s in canon$sedes) if (length(s$caracter)) out[[s$id]] <- s$caracter
  out
}

#' Lectura canónica de un envío por cuotas para Material: el catálogo, las unidades de cuota (zonas o sedes)
#' y las unidades de asignación (fichas si existen; si no, las mismas unidades de cuota).
#' @param envio la foto normalizada (`.mcamp_territorial_envio`).
#' @return `NULL` si el envío no es por cuotas.
#' @keywords internal
collection_territorial_cuotas_lectura <- function(envio) {
  canon <- hojas_ruta_cuotas_canonicas(envio)
  if (is.null(canon)) return(NULL)
  caracter_de <- .mtcq_caracter_de(canon)
  cuota <- lapply(canon$unidades, .mtcq_unidad_cuota, canon = canon, caracter_de = caracter_de)
  fichas <- lapply(canon$fichas, .mtcq_unidad_ficha, canon = canon)
  list(
    canon = canon,
    unidades_cuota = cuota,
    fichas = fichas,
    asignables = if (length(fichas)) fichas else cuota
  )
}

#' Unidades de asignación de un envío por cuotas (lo que lee `.mta_unidades`).
#' @keywords internal
collection_territorial_cuotas_unidades <- function(envio) {
  lectura <- collection_territorial_cuotas_lectura(envio)
  if (is.null(lectura)) list() else lectura$asignables
}

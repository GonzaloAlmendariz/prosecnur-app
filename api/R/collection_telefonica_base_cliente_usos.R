# collection_telefonica_base_cliente_usos.R — el Excel del cliente primero: qué es cada una de sus columnas.
#
# Antes de este cambio el analista declaraba la llave, los teléfonos, los estratos y las cantidades, y recién después
# subía el Excel. El Excel ya trae todo eso: aquí se lee y se propone, columna por columna, para qué se usa (`uso`) y
# por qué (`motivo`). El analista confirma o corrige y lo elegido se aplica junto con la lectura: la configuración de
# la campaña y la base quedan guardadas a la vez, o no se guarda ninguna.
#
# La propuesta mira el nombre y los valores, nunca la posición. Una columna que la campaña ya pide conserva su uso;
# los estratos se proponen solo mientras la campaña no tenga ninguno. Una columna con datos personales que el
# operador no necesita (documento, correo, dirección) se propone sin uso: queda en la base y no va al libro.

.MTBC_USOS <- c("llave", "origen", "nombre", "telefono", "estrato", "ninguno")
.MTBC_ESTRATOS_PROPUESTOS <- 4L
.MTBC_ESTRATO_VALORES_MAX <- 30L
.MTBC_RX_TELEFONO <- "(telefono|telf|celular|movil|fono|fijo|whatsapp|^tel|^cel)"
.MTBC_RX_LLAVE <- "^(codigo|cod|id|llave|clave|nro|n?expediente)"
.MTBC_RX_PERSONAL <- "(dni|documento|pasaporte|carne|ruc|correo|mail|direccion|domicilio|nacimiento|estatuslegal|diagnostico|salud|cuenta|tarjeta)"
.MTBC_RX_NOMBRE_ENTERO <- "^(nombrecompleto|nombresyapellidos?|nombreyapellidos?|apellidosynombres?|nombresapellidos|apellidosnombres|razonsocial)"
.MTBC_RX_NOMBRE_PARTE <- "^(nombres?|primernombre|segundonombre|apellidos?|apellidopaterno|apellidomaterno|primerapellido|segundoapellido)$"

# La campaña todavía no dice cómo es su base: la llave es la de fábrica y no hay estratos.
.mtbc_sin_configurar <- function(cfg) identical(cfg$llave, "Código") && !length(.mbp_textos(cfg$estratos))

.mtbc_plural <- function(n, uno, varios) sprintf("%s %s", formatC(n, format = "d", big.mark = ","), if (n == 1L) uno else varios)

# Lo que se mira de una columna para proponer su uso.
.mtbc_perfil <- function(v) {
  con <- v[!is.na(v)]
  distintos <- unique(con)
  numeros <- .mtbc_telefonos_de_celda(con)
  tel <- .mtbc_telefono_limpio(vapply(numeros, `[[`, "", 1L))
  list(n = length(v), numeros = max(1L, lengths(numeros)), vacias = sum(is.na(v)), distintos = length(distintos), repetidas = sum(duplicated(con)),
       ejemplos = as.list(utils::head(distintos, 3L)),
       numerica = length(con) > 0L && all(grepl("^-?[0-9]+([.,][0-9]+)?$", con)),
       digitos = length(con) > 0L && mean(grepl("^[0-9]{6,15}$", tel)) >= 0.6,
       celular = length(con) > 0L && mean(grepl("^9[0-9]{8}$", tel)) >= 0.8,
       origen = length(con) > 0L && !anyNA(.mtbc_origen(con)))
}

# El uso propuesto de cada columna, con su motivo. Cada paso toma columnas que siguen sin uso.
.mtbc_proponer_usos <- function(df, cfg) {
  nombres <- names(df)
  clave <- .mbb_clave_col(nombres)
  perfil <- lapply(df, .mtbc_perfil)
  dato <- function(k, tipo) vapply(perfil, function(p) p[[k]], tipo)
  uso <- stats::setNames(rep(NA_character_, length(nombres)), nombres)
  motivo <- stats::setNames(rep("", length(nombres)), nombres)
  poner <- function(cols, que, por) {
    cols <- cols[!is.na(cols) & is.na(uso[cols])]
    if (length(cols)) { uso[cols] <<- que; motivo[cols] <<- por }
  }
  libres <- function(si) nombres[is.na(uso) & si]
  # La campaña no está configurada, o lo está para otra base: ni su código ni sus estratos vienen en este archivo.
  pedidas <- vapply(c(cfg$llave, .mbp_textos(cfg$estratos)), function(k) .mbb_columna_marco(nombres, k), "")
  nueva <- .mtbc_sin_configurar(cfg) || all(is.na(pedidas))
  ya <- "La campaña ya la usa"

  # 1. Lo que la campaña ya pide con ese nombre.
  poner(.mbb_columna_marco(nombres, cfg$llave), "llave", ya)
  for (e in .mbp_textos(cfg$estratos)) poner(.mbb_columna_marco(nombres, e), "estrato", ya)
  # 2. Muestra o respaldo: lo dicen los valores, no el nombre.
  poner(utils::head(libres(dato("origen", NA)), 1L), "origen", "Sus valores son muestra y respaldo")
  # 3. Teléfonos, hasta los que admite el libro.
  tel <- libres((grepl(.MTBC_RX_TELEFONO, clave) & (dato("digitos", NA) | dato("distintos", 0L) == 0L)) | dato("celular", NA))
  tel <- c(tel[grepl("^telefono[0-9]+$", .mbb_clave_col(tel))], tel[!grepl("^telefono[0-9]+$", .mbb_clave_col(tel))])
  for (k in utils::head(tel, .MBP_TELEFONOS_MAX)) {
    cuantos <- perfil[[k]]$numeros
    poner(k, "telefono", if (cuantos > 1L) sprintf("Hasta %d números por celda", cuantos) else "Números de teléfono")
  }
  poner(utils::tail(tel, -.MBP_TELEFONOS_MAX), "ninguno", sprintf("El libro admite %d teléfonos por caso", .MBP_TELEFONOS_MAX))
  # 4. El nombre: la columna que lo trae entero o, si viene partido, todas sus partes.
  entero <- libres(grepl(.MTBC_RX_NOMBRE_ENTERO, clave))
  partes <- libres(grepl(.MTBC_RX_NOMBRE_PARTE, clave))
  if (length(entero)) poner(entero[[1]], "nombre", "Nombre completo")
  else if (nueva || !("Nombre" %in% partes)) {
    poner(partes, "nombre", if (length(partes) > 1L) "Se unen en un solo nombre" else "Nombre de la persona")
  } else poner("Nombre", "nombre", ya)
  poner(libres(grepl(.MTBC_RX_NOMBRE_PARTE, clave) | grepl(.MTBC_RX_NOMBRE_ENTERO, clave)), "ninguno", "Ya hay una columna de nombre")
  # 5. La llave: sin vacíos ni repetidos; con nombre de código antes que cualquier otra, y nunca un dato personal.
  personal <- grepl(.MTBC_RX_PERSONAL, clave)
  parece <- grepl(.MTBC_RX_LLAVE, clave) & !personal
  if (!"llave" %in% uso) {
    unica <- dato("vacias", 0L) == 0L & dato("repetidas", 0L) == 0L
    candidatas <- c(libres(unica & parece), libres(unica & !personal & !dato("celular", NA)))
    if (length(candidatas)) poner(candidatas[[1]], "llave", "Sin vacíos ni repetidos")
  }
  for (k in libres(parece & dato("repetidas", 0L) > 0L & dato("distintos", 0L) > .MTBC_ESTRATO_VALORES_MAX)) {
    poner(k, "ninguno", sprintf("No identifica al caso: %s", .mtbc_plural(perfil[[k]]$repetidas, "valor repetido", "valores repetidos")))
  }
  # 6. Datos personales que el operador no necesita.
  poner(libres(personal), "ninguno", "Dato personal: no va al libro de los operadores")
  # 7. Estratos: pocas categorías y casi sin vacíos. Una cifra con muchos valores no es una categoría.
  fijas <- .mbb_clave_col(c(.MBP_COD_PULSO, "Tanda", "Nombre", .mbp_cola(cfg$observacion), .MBP_REEMPLAZO))
  poner(libres(clave %in% c(fijas, "origen")), "ninguno", "Se llama como una columna del libro")
  distintos <- dato("distintos", 0L)
  categoria <- distintos >= 2L & distintos <= .MTBC_ESTRATO_VALORES_MAX & distintos <= nrow(df) / 2 &
    dato("vacias", 0L) <= nrow(df) * 0.1 & !(dato("numerica", NA) & distintos > 12L)
  if (nueva) {
    cat <- libres(categoria)
    for (k in utils::head(cat, .MTBC_ESTRATOS_PROPUESTOS)) poner(k, "estrato", .mtbc_plural(perfil[[k]]$distintos, "categoría", "categorías"))
    for (k in utils::tail(cat, -.MTBC_ESTRATOS_PROPUESTOS)) {
      poner(k, "ninguno", sprintf("%s y ya hay %d estratos", .mtbc_plural(perfil[[k]]$distintos, "categoría", "categorías"), .MTBC_ESTRATOS_PROPUESTOS))
    }
  }
  # 8. Lo demás queda en la base, sin uso en el libro.
  for (k in libres(TRUE)) {
    d <- perfil[[k]]$distintos
    poner(k, "ninguno", if (d == 0L) "Vacía" else .mtbc_plural(d, "valor distinto", "valores distintos"))
  }
  lapply(nombres, function(k) list(columna = k, uso = uso[[k]], motivo = motivo[[k]], ejemplos = perfil[[k]]$ejemplos,
                                   distintos = perfil[[k]]$distintos, vacias = perfil[[k]]$vacias, numeros = perfil[[k]]$numeros))
}

# Los usos que manda la pantalla (columna del Excel -> uso), completos y en el orden del Excel.
.mtbc_usos_entrada <- function(usos, nombres) {
  pedidos <- vapply(as.list(usos), .mtf_txt, "")
  if (is.null(names(pedidos)) || any(!nzchar(names(pedidos)))) .mtbc_columnas_invalidas("El uso de las columnas no se pudo leer.")
  ajenas <- setdiff(names(pedidos), nombres)
  if (length(ajenas)) .mtbc_columnas_invalidas(sprintf("El Excel no tiene la columna \"%s\".", ajenas[[1]]), details = list(columnas = as.list(nombres)))
  raros <- setdiff(pedidos, .MTBC_USOS)
  if (length(raros)) .mtbc_columnas_invalidas(sprintf("El uso \"%s\" no existe.", raros[[1]]), details = list(usos = as.list(.MTBC_USOS)))
  out <- stats::setNames(rep("ninguno", length(nombres)), nombres)
  out[names(pedidos)] <- pedidos
  cuantas <- function(u) sum(out == u)
  if (cuantas("llave") != 1L) {
    .mtbc_columnas_invalidas(if (cuantas("llave")) "Solo una columna puede ser el código del caso." else "Falta elegir la columna con el código del caso.")
  }
  if (!cuantas("telefono")) .mtbc_columnas_invalidas("Falta elegir al menos una columna de teléfono.")
  if (cuantas("telefono") > .MBP_TELEFONOS_MAX) .mtbc_columnas_invalidas(sprintf("El libro admite hasta %d teléfonos por caso.", .MBP_TELEFONOS_MAX))
  if (cuantas("origen") > 1L) .mtbc_columnas_invalidas("Solo una columna puede decir si el caso es de muestra o de respaldo.")
  out
}

# Aplica los usos: deja las columnas con los nombres que lee el barrido y dice qué cambia en la configuración. El
# nombre partido se une en una columna "Nombre" y sus partes se conservan. Una columna sin ese uso que ya se llamaba
# así pasa a "<nombre> (Excel)", para que no se lea como lo que no es.
#
# Un Excel nuevo dice si hay respaldo; al corregir las columnas de una base ya leída (`nueva = FALSE`) se conserva lo
# que la campaña decidió.
.mtbc_aplicar_usos <- function(df, usos, cfg, nueva = TRUE) {
  usos <- .mtbc_usos_entrada(usos, names(df))
  de <- function(u) names(usos)[usos == u]
  # El código numerado solo se guarda si es el del caso.
  if (!identical(usos[.MTBC_CODIGO_NUMERADO][[1]], "llave")) {
    df <- df[setdiff(names(df), .MTBC_CODIGO_NUMERADO)]; usos <- usos[names(df)]
  }
  tel <- de("telefono"); origen <- de("origen"); nombre <- de("nombre")
  sep <- .mtbc_separar_telefonos(df, tel)
  df <- sep$df
  n_tel <- length(tel) + length(sep$extra)
  destino <- stats::setNames(names(df), names(df))
  destino[tel] <- paste("Teléfono", seq_along(tel))
  destino[origen] <- .MTBC_ORIGEN
  if (length(nombre) == 1L) destino[nombre] <- "Nombre"
  ocupados <- .mbb_clave_col(c(paste("Teléfono", seq_len(n_tel)), .MTBC_ORIGEN, "Nombre"))
  libre <- names(usos)[usos == "ninguno" | (usos == "nombre" & length(nombre) > 1L)]
  choca <- libre[.mbb_clave_col(libre) %in% ocupados | grepl("^telefono[0-9]+$", .mbb_clave_col(libre))]
  destino[choca] <- paste(choca, "(Excel)")
  if (length(nombre) > 1L) {
    partes <- lapply(nombre, function(k) ifelse(is.na(df[[k]]), "", df[[k]]))
    junto <- trimws(gsub(" +", " ", do.call(paste, partes)))
    junto[!nzchar(junto)] <- NA_character_
  }
  names(df) <- unname(destino)
  if (length(nombre) > 1L) df[["Nombre"]] <- junto
  otros <- paste("Teléfono", length(tel) + seq_along(sep$extra))[seq_along(sep$extra)]
  for (i in seq_along(otros)) df[[otros[[i]]]] <- sep$extra[[i]]
  respaldo <- length(origen) > 0L &&
    (isTRUE(cfg$reemplazo) || (nueva && any(.mtbc_origen(df[[.MTBC_ORIGEN]]) %in% "respaldo")))
  cambio <- list(llave = de("llave"), estratos = as.list(de("estrato")), telefonos = n_tel, reemplazo = respaldo,
                 sensibles = as.list(intersect(.mbp_textos(cfg$sensibles), de("estrato"))))
  pares <- list(if (length(nombre) > 1L) list(columna = "Nombre", del_excel = paste(nombre, collapse = " + ")))
  movidas <- setdiff(names(destino)[destino != names(destino)], choca)
  emparejadas <- c(Filter(Negate(is.null), pares), lapply(movidas, function(k) list(columna = destino[[k]], del_excel = k)),
                   Map(function(k, x) list(columna = k, del_excel = x), otros, sep$del_excel) |> unname())
  avisos <- c(
    if (length(otros)) sprintf("%s trae más de un número por celda: cada uno ocupa un teléfono.", paste0("\"", unique(sep$del_excel), "\"", collapse = ", ")),
    if (sep$fuera) sprintf("%s fuera del libro, que admite %d por caso.", .mtbc_plural(sep$fuera, "teléfono queda", "teléfonos quedan"), .MBP_TELEFONOS_MAX)
  )
  list(df = df, cambio = cambio, emparejadas = emparejadas, avisos = avisos)
}

# Las cantidades declaradas salieron de una base (o no hay ninguna): la base nueva las reemplaza. Lo que el analista
# declaró a mano se conserva y la pantalla muestra la diferencia.
.mtbc_cantidades_de_la_base <- function(cfg, rondas) {
  if ((cfg$muestra + cfg$backup) == 0L) return(TRUE)
  any(vapply(rondas, function(r) {
    identical(as.integer(r$base$muestra %||% -1L), cfg$muestra) && identical(as.integer(r$base$respaldo %||% -1L), cfg$backup)
  }, NA))
}

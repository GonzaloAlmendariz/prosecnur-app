# Distritos de un estudio territorial: siempre los del estudio.
#
# Los distritos y su meta salen de la muestra (Hojas de ruta). Sin muestra, salen del cruce que el estudio declara o
# de los que aparecen en sus respuestas. La lista de códigos conocidos solo traduce el código de una respuesta a su
# ubigeo: antes también se mostraba como si fueran los distritos de un estudio nuevo.

# Códigos de distrito que ya se usaron en formularios de Lima, con su ubigeo.
.monitoreo_territorial_codigos_conocidos <- function() {
  list(
    list(kobo_code = "smp", kobo_label = "San Martin de Porres", ubigeo = "150135", distrito = "SAN MARTIN DE PORRES"),
    list(kobo_code = "sjl", kobo_label = "San Juan de Lurigancho", ubigeo = "150132", distrito = "SAN JUAN DE LURIGANCHO"),
    list(kobo_code = "chorrillos", kobo_label = "Chorrillos", ubigeo = "150108", distrito = "CHORRILLOS"),
    list(kobo_code = "olivos", kobo_label = "Los Olivos", ubigeo = "150117", distrito = "LOS OLIVOS"),
    list(kobo_code = "ate", kobo_label = "Ate", ubigeo = "150103", distrito = "ATE"),
    list(kobo_code = "sjm", kobo_label = "San Juan de Miraflores", ubigeo = "150133", distrito = "SAN JUAN DE MIRAFLORES")
  )
}

# El cruce que el estudio declaró. Un proyecto anterior guardó la lista de códigos conocidos entera sin que nadie la
# eligiera: esa copia se lee como "sin declarar".
.monitoreo_territorial_distritos_declarados <- function(cw) {
  conocidos <- .monitoreo_territorial_codigos_conocidos()
  clave <- function(codigo, ubigeo) sort(paste(codigo, ubigeo))
  de_fabrica <- clave(vapply(conocidos, `[[`, "", "kobo_code"), vapply(conocidos, `[[`, "", "ubigeo"))
  if (!nrow(cw) || identical(clave(cw$kobo_code, cw$ubigeo), de_fabrica)) return(list())
  campos <- intersect(c("kobo_code", "kobo_label", "ubigeo", "distrito"), names(cw))
  unname(lapply(seq_len(nrow(cw)), function(i) as.list(cw[i, campos, drop = FALSE])))
}

# Distritos de un corte sin muestra, sin meta: los declarados o, sin declarar, los de las respuestas.
.monitoreo_territorial_distritos_sin_meta <- function(tcfg, response_ubigeo = character(0)) {
  cw <- .monitoreo_territorial_crosswalk_df(tcfg$district_crosswalk)
  if (!length(tcfg$district_crosswalk)) cw <- cw[cw$ubigeo %in% response_ubigeo, , drop = FALSE]
  data.frame(ubigeo = cw$ubigeo, distrito = cw$distrito, meta = rep(NA_integer_, nrow(cw)), stringsAsFactors = FALSE)
}

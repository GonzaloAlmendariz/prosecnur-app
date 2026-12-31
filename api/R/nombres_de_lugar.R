# Nombres de distritos y calles para mostrar. La cartografía del INEI los escribe sin tildes y, en una Mac, quitar las
# tildes para comparar deja el signo delante de la letra ("R'IMAC"). Aquí se recupera la forma que se muestra: la
# comparación sigue siendo por ubigeo o por nombre normalizado. Las palabras son las de `TILDES` en la interfaz
# (features/hojasRuta/mapa/nombres.ts).

.NOMBRES_DE_LUGAR_TILDES <- c(
  Agustin = "Agustín", Albarracin = "Albarracín", Ancon = "Ancón", Andres = "Andrés", Belen = "Belén",
  Caceres = "Cáceres", Calleria = "Callería", Carquin = "Carquín", Huancan = "Huancán", Huanuco = "Huánuco",
  Jaen = "Jaén", Jeronimo = "Jerónimo", Jesus = "Jesús", Jose = "José", Lurin = "Lurín", Maria = "María",
  Martin = "Martín", Monsefu = "Monsefú", Peru = "Perú", Rimac = "Rímac", Roman = "Román", Sabandia = "Sabandía",
  Sebastian = "Sebastián", Tuman = "Tumán", Tupac = "Túpac", Union = "Unión", Veintiseis = "Veintiséis",
  Victor = "Víctor"
)

# Sobre nombres en tipo título: "San Jeronimo" pasa a "San Jerónimo".
.nombre_de_lugar_con_tildes <- function(x) {
  patron <- paste0("(?<![\\p{L}])(", paste(names(.NOMBRES_DE_LUGAR_TILDES), collapse = "|"), ")(?![\\p{L}])")
  hay <- which(!is.na(x) & grepl(patron, x, perl = TRUE))
  if (!length(hay)) return(x)
  x[hay] <- vapply(x[hay], function(s) {
    m <- gregexpr(patron, s, perl = TRUE)
    regmatches(s, m) <- lapply(regmatches(s, m), function(p) unname(.NOMBRES_DE_LUGAR_TILDES[p]))
    s
  }, "", USE.NAMES = FALSE)
  x
}

# Quita el signo suelto que deja la conversión de macOS delante de una letra: "SAN JER'ONIMO" es "SAN JERONIMO".
.nombre_de_lugar_sin_signos <- function(x) gsub("(?<=\\p{L})['`^~\"](?=\\p{L})", "", as.character(x), perl = TRUE)

.nombre_de_lugar_clave <- function(x) {
  x <- toupper(.nombre_de_lugar_sin_signos(x))
  gsub("[^A-Z0-9]+", " ", chartr("ÁÉÍÓÚÜÑ", "AEIOUUN", x))
}

# El nombre de un distrito guardado en el estudio. Si el rótulo del formulario es el mismo nombre con sus tildes, se
# toma el rótulo; si no, el nombre sin el signo suelto. Un rótulo distinto ("Cercado") no reemplaza al nombre.
nombre_de_distrito_guardado <- function(distrito, rotulo = "") {
  distrito <- .nombre_de_lugar_sin_signos(distrito)
  rotulo <- rep_len(as.character(rotulo), length(distrito))
  mismo <- !is.na(rotulo) & grepl("[ÁÉÍÓÚÜÑáéíóúüñ]", rotulo) & .nombre_de_lugar_clave(rotulo) == .nombre_de_lugar_clave(distrito)
  ifelse(!mismo, distrito, ifelse(distrito == toupper(distrito), toupper(rotulo), rotulo))
}

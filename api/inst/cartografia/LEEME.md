# Cartografía de departamentos del Perú

`peru_departamentos.geojson` — los 25 departamentos del Perú (Lima Metropolitana fundida en el departamento de Lima;
el Callao aparte), para el mapa de distribución de encuestados (`p_mapa_distribucion(area = "peru")`,
`api/R/graficos_mapa_distribucion_plan.R`).

- **Fuente:** Natural Earth, *Admin 1 – States, Provinces*, escala 1:10m, versión 5.1.2
  (`ne_10m_admin_1_states_provinces.geojson`, repositorio `nvkelso/natural-earth-vector`, etiqueta `v5.1.2`).
  SHA-256 del archivo descargado: `22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5`.
- **Licencia:** dominio público. Natural Earth declara: «All versions of Natural Earth raster + vector map data found on
  this website are in the public domain» (https://www.naturalearthdata.com/about/terms-of-use/). Se puede redistribuir
  y modificar sin permiso; se agradece citar «Made with Natural Earth».
- **Transformación:** `build_peru_departamentos.R` (en esta carpeta). Filtra el Perú, funde «Lima» y «Lima Province»,
  asigna el UBIGEO de departamento del INEI (2 dígitos), simplifica a ~300 m (UTM 18S) y redondea a 4 decimales.
  Descargado y construido el 2026-11-02.
- **Límites:** cartografía de escala pequeña, útil para pintar una distribución por departamento; no es cartografía
  oficial ni sirve para medir. Natural Earth sigue la representación de facto de los límites.

# Países vecinos del Perú

`peru_vecinos.geojson` — Ecuador, Colombia, Brasil, Bolivia y Chile recortados a una caja alrededor del Perú
(lon −83.5 a −66, lat −20.5 a 2), como tierra de contexto del mapa de departamentos, con el nombre en español y el punto
de su rótulo.

- **Fuente:** Natural Earth, *Admin 0 – Countries*, escala 1:50m, versión 5.1.2 (`ne_50m_admin_0_countries.geojson`,
  repositorio `nvkelso/natural-earth-vector`, etiqueta `v5.1.2`). SHA-256 del archivo descargado:
  `3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb`.
- **Licencia:** dominio público (la misma declaración de Natural Earth citada arriba).
- **Transformación:** `build_peru_vecinos.R` (en esta carpeta): recorte a la caja, simplificación a ~1 km (UTM 18S) y
  4 decimales. Descargado y construido el 2026-11-02.

# Zona de Lima recortada para encajar

`lima_zona.geojson` — Lima Metropolitana, el Callao y Lima provincias recortados de la misma forma, para el mapa del
Perú (tres áreas separadas, como en la pregunta) y como tierra de contexto del mapa de Lima.

- **Fuentes:** los distritos de `../hojas_ruta/cartografia/lima_district_coverage.json` (IMP, PlanMet 2040) y el
  departamento de Lima de `peru_departamentos.geojson` (Natural Earth, dominio público).
- **Transformación:** `build_lima_zona.R` (en esta carpeta, sin descargas): Lima Metropolitana y el Callao son la unión de
  sus distritos; Lima provincias es el departamento menos esa unión, con sólo las piezas de más de 20 km² (la costa de
  Natural Earth y la del IMP no coinciden y la diferencia deja ~390 astillas; sólo una pieza es real). Simplificado a 60 m
  (UTM 18S), 5 decimales. Construido el 2026-11-02.

# Provincias del Perú

`peru_provincias.geojson`: las 196 provincias del Perú con su ubigeo de provincia (4 dígitos) y los nombres de provincia
y departamento del INEI, para el mapa del tablero (`api/R/dashboard_tablero_geo.R`).

- **Fuente:** `frontend/src/features/hojasRuta/limitesPeru.json`, que ya estaba en el repositorio (lo arma
  `api/inst/hojas_ruta/build_limites_peru.R`). Sus provincias son del Instituto Geográfico Nacional (IGN) vía OCHA
  ROLAC, licencia CC BY 3.0 IGO, con geoBoundaries. La licencia pide citar la fuente.
- **Transformación:** `build_peru_provincias.R` (en esta carpeta, sin descargas). Asigna el ubigeo del INEI
  (`api/inst/catalogos/ubigeo_peru.csv.gz`) por el nombre de la provincia dentro de su departamento, sin tildes ni
  mayúsculas, con una sola equivalencia declarada (la Provincia Constitucional del Callao es "CALLAO" en el INEI). Se
  detiene si una provincia no encuentra ubigeo único o si un ubigeo queda sin geometría o con dos. Simplifica a unos
  500 m (0.005 grados, Douglas-Peucker) y redondea a 4 decimales. Construido el 2026-11-22: 196 provincias, 426 kB.

# Distritos

El tablero no tiene un archivo propio de distritos: junta dos fuentes de `api/inst/hojas_ruta/`
(`api/R/dashboard_tablero_geo_distritos.R`), cada distrito una sola vez y con su origen:

- **Lima Metropolitana y el Callao:** el límite del IMP (PlanMet 2040, sin licencia anotada) de
  `contornos/<departamento>.json.gz`, el mismo que usa Hojas de ruta.
- **Los demás distritos:** el límite político del Instituto Geográfico Nacional (IGN) vía OCHA, COD-AB Perú nivel 3,
  licencia CC BY 3.0 IGO, de `contornos_distritos/<departamento>.json.gz` (lo arma
  `api/inst/hojas_ruta/build_contornos_distritos_peru.R`; 1,873 polígonos, simplificados a 100 m, 1.1 MB comprimidos y
  4.8 MB de JSON). La huella urbana INEI 2017 de `contornos/` ya no se usa: el IGN trae esos distritos.

La procedencia de un mapa nombra solo las fuentes de las áreas que dibuja. Dieciocho ubigeos del INEI, distritos creados
después de la cartografía del IGN (por ejemplo 030612, Ahuayro), no tienen contorno: el mapa los lista sin polígono y
avisa. Un polígono del IGN no es distrito del INEI (120699, Mazamari - Pangoa, área en litigio): se dibuja solo como
contexto.

Peso publicado: el paquete y el HTML único llevan en `recursos/geo.json` solo las áreas que tocan la vista del estudio,
simplificadas a la escala de esa vista. Un estudio con distritos de todo el país dibuja los 1,873 en unos 1.4 MB (medido
el 2026-12-08), bajo el umbral de aviso del HTML único (10 MB). La estimación previa del HTML único cuenta 100 kB por
base con mapa (`TABLERO_HTML_BYTES_GEO_POR_BASE`), así que en ese caso extremo queda por debajo del peso real.

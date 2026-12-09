# Checklist: abrir distritos fuera de las ciudades del atlas (Fase 1)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-03
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido del 2026-12-03: en Hojas de ruta, abrir cualquiera de los distritos del país para ubicar y listar sus centros
poblados, sin muestra. La muestra rural por centros poblados (Fase 2) queda fuera y exige ADR y la población por
centro poblado de las tablas del CPV 2017 (ítem 10, bloqueado).

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Capa de centros poblados CPV 2017 consultable por distrito | `api/R/hojas_ruta_centros_poblados.R`, `GET /api/hojas-ruta/centros-poblados` | Hecho (a816a6e99) |
| 2 | Capa "Centros poblados" en la vista de distrito: lista y puntos | `frontend/src/features/hojasRuta/mapa/territorio/centrosPoblados.ts`, `PanelCentrosPoblados.tsx` | Hecho (6e9ebb858) |
| 3 | Contornos de los 1,873 distritos del país por departamento | `api/inst/hojas_ruta/build_contornos_distritos_peru.R`, `contornos_distritos/<dep>.json.gz`, `GET /api/hojas-ruta/contornos-distritos` | Hecho (c18e40bd5) |
| 4 | Abrir un distrito sin ciudad desde el atlas | Buscador "Otros distritos del Perú" al pie de la lista del atlas (`BuscadorDistritosPeru.tsx`, índice `GET /api/hojas-ruta/distritos-peru`); `decidirAlcance` lo acepta sin ciudad | Hecho; visto con Olmos (140308) a 1440x1000 |
| 5 | Vista de un distrito sin ciudad: contorno IGN, distritos del departamento de fondo, capa "Centros poblados" | `useVistaDistrito.ts` (`sinCiudad`), `distritosSinCiudad.ts`, ficha `DistritoSinCiudadTarjeta`, miga Perú › departamento › distrito | Hecho; el clic en un centro poblado encuadra sin manzanas |
| 6 | Capas de manzanas, viviendas, NSE y zonas ocultas en esos distritos (C3) | `SelectorCapaDentro.tsx` (`sinManzanas`: solo "Centros poblados") | Hecho |
| 7 | Lista de centros poblados en Material de campo | Motor `api/R/collection_territorial_centros_poblados.R` (campo `centros_poblados` de las unidades y hoja "Centros poblados" del Excel de asignación); `CentrosPobladosDeCuota.tsx` en el detalle de la sede de Origen › Zonas y cuotas; selector `CentrosDelCenso.tsx` en Hojas de ruta › Ajustes › sede › área | Hecho (2026-12-09). Ver "Ítem 7" abajo |
| 8 | Mazamari (120604) y Pangoa (120606) en el buscador | `hojas_ruta_indice_con_contorno_comun()` en `hojas_ruta_contornos_distritos.R`; `avisoDeContorno()` en `BuscadorDistritosPeru.tsx` | Hecho (2026-12-09): cada uno abre con el contorno común 120699 del IGN y un aviso; 120699 lista los centros de los dos |
| 9 | Mapa de centros poblados al nivel del resto de Hojas de ruta | `centrosPoblados.ts`, `PanelCentrosPoblados.tsx` | Hecho (2026-12-09): nombres como nombre propio (con números romanos y paréntesis), rótulos aunque haya más de 70 puntos (los que caben sin pisarse, hasta 60), y el nombre pasa a la izquierda si se sale del mapa. Visto con Olmos y Mazamari a 1440x1000 |
| 10 | Fase 2: muestra rural por centros poblados | sin lugar todavía | Bloqueado: necesita un ADR (unidad de muestreo, marco y probabilidades) y la población de cada centro poblado de las tablas del CPV 2017, que no está cargada. La capa empaquetada solo trae código, nombre, área y coordenadas (comprobado en `build_cpv2017_centros_poblados.R` y en las propiedades de los `<ubigeo>.geojson.gz` el 2026-12-09) |

## Ítem 7: qué muestra la lista y para qué campaña

Decidido en el hilo el 2026-12-09, dentro del ADR 0147 (no cambia el concepto): la lista es de la campaña territorial
por cuotas y sale de las áreas de centros poblados que declara cada sede (lista cerrada con tope por centro). Un
distrito sin ciudad no se puede agregar al estudio (no tiene marco de manzanas), así que el puente entre el atlas y
Material es el área de la sede.

- Material de campo, Origen › Zonas y cuotas, detalle de la sede: un centro por fila con código, nombre, distrito,
  urbano o rural y latitud y longitud del Censo 2017 (6 decimales en el texto; el número de la API sale con 4), y el
  tope. Si todas las fichas del área llevan todos los centros, las fichas y sus encuestadores se dicen una vez sobre
  la tabla; si no, cada fila lleva sus columnas. Un código propio del estudio o que no figura en el censo se lista
  igual y dice por qué no tiene ubicación. Debajo, "Abrir <distrito> en Hojas de ruta".
- Excel de asignación: hoja "Centros poblados" con las mismas columnas más fichas y encuestador.
- Hojas de ruta, Ajustes, área de una sede: "Elegir del Censo 2017" carga los centros de un distrito (los de la sede a
  un clic, cualquier otro con el buscador nacional) y los agrega con su código IDCCPP. Se puede seguir escribiendo a mano.

Anotado para otro hilo (aviso del hilo de campañas territoriales, 2026-12-09): en Entrega › Plan la columna Estrato de
las fichas (`ZonasAsignadas.tsx`) sale vacía (con el signo de cifra ausente) en todas las filas. Ese archivo no se tocó aquí.

## Lo aprendido

- Hoy un distrito solo se abre si pertenece a una ciudad del atlas: `decidirAlcance` (`useVistaDistrito.ts`) quita
  `distrito=` cuando `ciudadDeUbigeo()` devuelve null, y `vista.contorno` se busca entre los contornos de la ciudad
  vista. Se comprobó leyendo el código el 2026-12-03.
- Los territorios del estudio (`estado.territories`) salen del marco de manzanas INEI 2017: 164 distritos y
  207,891 manzanas (`hojas_ruta_inei_frame()`, medido el 2026-12-03). El buscador de Territorio busca solo ahí.
- geoBoundaries no publica el nivel distrital de Perú (su API respondió "Boundary not found" el 2026-12-03). La
  fuente usada es OCHA COD-AB Perú nivel 3 (IGN, CC BY 3.0 IGO), la misma de las provincias.
- Excepción de contornos: el CPV 2017 trae 120604 y 120606 (Junín, Satipo) y la capa del IGN los junta en 120699.
  Sus centros poblados se listan; no tienen contorno propio. Lo fija el test de capas.
- El encuadre de un centro poblado a 600 m dejaba el mapa en blanco en el campo; se usa unos 3 km.
- El buscador queda al pie de la lista del atlas, después de las 26 ciudades: se alcanza (C4), pero hay que bajar.
- 120604 y 120606 (Satipo) están en el índice de centros poblados pero no en el de contornos: no aparecen en el
  buscador, que lee el índice de contornos.

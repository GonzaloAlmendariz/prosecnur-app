# Checklist: abrir distritos fuera de las ciudades del atlas (Fase 1)

Pedido del 2026-12-03: en Hojas de ruta, abrir cualquiera de los distritos del país para ubicar y listar sus centros
poblados, sin muestra. La muestra rural por centros poblados (Fase 2) queda fuera y exige ADR y la población por
centro poblado de las tablas del CPV 2017.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Capa de centros poblados CPV 2017 consultable por distrito | `api/R/hojas_ruta_centros_poblados.R`, `GET /api/hojas-ruta/centros-poblados` | Hecho (a816a6e99) |
| 2 | Capa "Centros poblados" en la vista de distrito: lista y puntos | `frontend/src/features/hojasRuta/mapa/territorio/centrosPoblados.ts`, `PanelCentrosPoblados.tsx` | Hecho (6e9ebb858) |
| 3 | Contornos de los 1,873 distritos del país por departamento | `api/inst/hojas_ruta/build_contornos_distritos_peru.R`, `contornos_distritos/<dep>.json.gz`, `GET /api/hojas-ruta/contornos-distritos` | Hecho |
| 4 | Abrir un distrito sin ciudad desde el buscador de Territorio | `territorio/useVistaDistrito.ts` (`decidirAlcance`), `TerritorioPaneles.tsx`, `HojasRutaMapaPage.tsx` | Pendiente |
| 5 | Vista de un distrito sin ciudad: contorno IGN, provincia de fondo, capa por defecto "Centros poblados" | `territorio/capaDentro.ts`, `useVistaDistrito.ts` | Pendiente |
| 6 | Capas de manzanas, viviendas, NSE y zonas ocultas o con su vacío en esos distritos (C3) | `SelectorCapaDentro.tsx`, `PanelDistritoCapa.tsx` | Pendiente |
| 7 | Lista de centros poblados en Material de campo | por definir | Pendiente, sin diseño |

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

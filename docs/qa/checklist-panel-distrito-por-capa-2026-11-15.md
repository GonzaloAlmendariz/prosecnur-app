# Checklist: panel del distrito por capa y calles de las ciudades

Pedido de Gonzalo del 2026-11-15 sobre Territorio de Hojas de ruta (vista de un distrito). Diseño aprobado con
comentarios: `docs/qa/sidebar-distrito-por-capa-2026-11-15/diseno.html` (artefacto
https://claude.ai/artifact/XL6wWpFWpGHyZJopQughQm).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Todas las ciudades del atlas deben tener mapa de calles; si faltan, descargarlas | `api/inst/hojas_ruta/build_osm_streets_ciudades.R`, `cartografia/calles_osm_ciudades/` (114 distritos, 61,864 vías, 4.3 MB), `api/R/hojas_ruta_calles_ciudades.R`, aviso en `capaDentro.ts` | hecho, falta verlo en la app |
| 2 | El panel lateral cambia según la capa (Calles, Manzanas, Viviendas, NSE) y usa todo el alto | `territorio/PanelDistritoCapa.tsx`, `ViasPrincipales.tsx`, `DistritoAtlasTarjeta.tsx`, `panelCapa.css` | hecho, visto a 1440x1000 y 1024x600 |
| 3 | El gráfico de hogares por NSE deja de repetirse en todas las capas: va en la capa NSE | `PanelDistritoCapa.tsx` (panel NSE) | hecho |
| 4 | Comentario en el artefacto: las zonas censales deben entenderse mejor | definición de "zona censal" en cada lista por zona, filas que resaltan y encuadran la zona, código "Zona 003" en el mapa | hecho |
| 5 | Al entrar a un distrito el mapa dibuja el límite de cada zona censal | `territorio/zonasDistrito.ts`; contorno cerrado de zonas derivadas en `api/R/hojas_ruta_zonas_cierre.R` | hecho, falta verlo en la app |
| 6 | Las zonas se marcan por sus bordes y se distinguen entre ellas (pedido del chat) | tono por zona sin repetir entre vecinas (`tonosDeZonas`), tinte en la capa Manzanas (`useTinteZona.ts`), muestra de color en el panel | hecho, falta verlo con los contornos cerrados |
| 7 | Cada bloque del panel nombra su base | paneles por capa | hecho; en Mariano Melgar (040109) el registro y el mapa cuadran, el NSE se rotula con sus dos bases |
| 8 | Hay demasiada información visual: el mapa no debe verse chillón | color de zona sólo en la capa Zonas; en las demás, borde fino neutro y sin rótulos (`zonasDistrito.ts`) | hecho, visto en Viviendas a 1440x1000 |
| 9 | Nueva capa Zonas, en el orden Calles, Zonas, Manzanas, Viviendas, NSE | `capaDentro.ts`, panel Zonas en `PanelDistritoCapa.tsx`; Manzanas pasa a tamaño de manzana | hecho, visto a 1440x1000 |
| 10 | El selector de capas se comprime: muestra la activa y se expande al pasar el mouse, sigue abierto mientras el mouse esté encima aunque se haga clic, y se cierra con una animación elegante con algo de rebote | `SelectorCapaDentro.tsx`, `vistaDistrito.css` | hecho; plegado mide 83 px, se despliega al pasar el mouse y sigue abierto tras el clic |
| 11 | Sin viviendas, las manzanas no se distinguen: les falta borde | `lienzo/LienzoMapa.tsx` (capa Viviendas, borde gris suave en las manzanas sin viviendas) | hecho, visto en Mariano Melgar |
| 12 | Mejorar también la vista de la sección Manzanas (ficha de una manzana); "sigue viéndose simplón" | `manzanas/FichaManzana.tsx` y `MiniMapaZona.tsx`: mapa propio de su zona, cifras frente a la mediana de la zona (viviendas, densidad, NSE, área), papel en la muestra y tira de viviendas de la zona en raíz cuadrada, cada barra abre esa manzana; selector plegable compartido `lienzo/SelectorPlegable.tsx` | hecho, visto en Bellavista 0540 y Callao 027B |
| 13 | El panel de Selección no se entiende: esa selección es antes del campo | `seleccion/ResumenSeleccion.tsx`: "Rutas seleccionadas", veredicto en una línea, cada ruta con viviendas frente a entrevistas y tabla por distrito; sale la tira logarítmica (`EvidenciaRevision.tsx` queda sin uso, a borrar con tu visto bueno) | hecho, visto con las 4 rutas de Lima y Callao |

## Lo aprendido antes de implementar

- Las calles de Lima y Callao salen de `api/inst/hojas_ruta/build_osm_streets_lima_callao.R`, que lee el extracto
  `~/.prosecnurapp/osm_cache/peru-latest.osm.pbf` (240 MB, mayo de 2026, ya en caché). Las demás ciudades son 114
  distritos en 25 ciudades (`frontend/src/features/hojasRuta/ciudadesIndice.json`).
- La geometría del distrito (`/api/hojas-ruta/geometria`) ya trae las zonas censales (`zonas`); en Miraflores (040110) son
  13. La vista de distrito no las dibujaba.
- Corrección (2026-11-15): las cifras de la primera versión del artefacto eran de Miraflores (040110), no de Mariano
  Melgar. Mariano Melgar es 040109, y su mapa cuadra con el registro: 1,021 manzanas y 13,249 viviendas en ambos (pedido
  a `/api/hojas-ruta/geometria?ubigeo=040109`). Lo que sí difiere es el NSE: el registro da hogares por NSE y el mapa,
  viviendas según el NSE asignado a la manzana. Por eso el panel NSE rotula las dos bases.
- En las ciudades fuera de Lima, las zonas llegaban con código vacío porque se derivan de manzanas y traen el código en
  `zona`, que `hojas_ruta_geometria.R` no leía. Lo arregla el agente de backend junto con las calles.

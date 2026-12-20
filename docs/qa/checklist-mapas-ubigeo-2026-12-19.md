# Checklist: mapas por ubigeo

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-12-19
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Frente E del revamp de Gráficos (decisión G9). Fuente: decisiones de mapas de Gonzalo del 19-12.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | La pregunta de lugar y su nivel se marcan en el editor de formularios, con código del INEI, para cualquier nivel | `xlsformEditor/lugares/` (ficha "Lugar" en `FichaPregunta`), columnas `pulso_lugar` en survey y `ubigeo`, `zona` en choices | Hecho |
| 2 | El código se completa por nombre y se confirma; nunca se casa por rótulo en silencio | `modeloLugar.ts` (sugerencias con desambiguación por provincia y "Cercado de X"), `territorio_estudio.R` | Hecho |
| 3 | Si el formulario no la marcó, se marca en Procesamiento (pregunta, nivel, códigos sugeridos por nombre) | Panel "Lugares del estudio" en Analítica (`analitica/lugares/`), `GET/PUT /api/territorio/estudio`, clave de sesión `territorio_estudio` | Hecho |
| 4 | Las zonas van como columna de la lista de lugares | columna `zona` en choices; `por_zonas` en el mapa de encuestados | Hecho |
| 5 | Gráficos ofrece "Mapa de encuestados por área" y "Mapa de un resultado por área", con nivel y recorte | `graficos_metadata.R`, `graficos_mapa_lugar.R`, `graficos_mapa_resultado_lugar.R`, `graficos_mapa_cartografia.R` | Hecho |
| 6 | Una sola cartografía (la del Dashboard) y emparejamiento por ubigeo también en Gráficos | `graficos_mapa_cartografia.R` reusa `.tablero_geo_catalogo_territorio` | Hecho |
| 7 | El recorte se ajusta al estudio (un solo departamento o provincia se acerca a ella) | `.mapa_recorte_resolver` | Hecho (comprobado con Arequipa: acerca a la provincia 0401) |
| 8 | Clases desde los datos del mapa, no 55/65/75 fijos | `.mapa_cortes_de_datos` | Hecho |
| 9 | Lo que no se ubica se dice al pie con sus casos; nunca "Sin encuestas" falso | fila "Fuera del mapa" y nota al pie; "Sin encuestados" solo (rótulo único en los dos mapas) para áreas del recorte sin casos | Hecho |
| 10 | El plan sugerido propone mapa para la pregunta de lugar, no barra apilada | `graficos_plan_mapa_lugar.R` (enganchado en `graficos_plan_coverage.R`) | Hecho |
| 11 | El Dashboard lee la marca del estudio cuando el tablero no declaró territorio | `dashboard_tablero_geo_estudio.R` | Hecho en el tablero. Recorridos (`documento$territorio`) y la lista de variables usadas del paquete aún leen solo lo declarado en el tablero: se comprobó leyendo esas dos rutas; queda para el frente G |
| 12 | La cobertura del operativo pasa solo a Monitoreo | `p_mapa_cobertura_territorial` `en_selector = FALSE` | Lo hace el frente A, dueño del catálogo (acuerdo con el coordinador). Los planes guardados con ese mapa siguen dibujando |
| 13 | Planes guardados sin nivel siguen funcionando | ruta heredada (`area` lima_callao/peru) intacta en ambos mapas | Hecho (tests heredados de `test-graficos-mapa-distribucion*.R` y `test-lamina-mapa-resultado.R` en verde) |

Notas:

- La exportación a Kobo conserva las columnas `ubigeo` y `zona` en choices y `pulso_lugar` en survey; Kobo ignora columnas que no conoce.
- `test-ola2-geometria-valida.R` falla igual en `main` en este entorno de la nube (sin relación con este cambio).
- Los códigos de opción "1", "2", "3" no se leen como departamentos: solo cuenta como código del INEI lo escrito en la columna `ubigeo` o un código de opción del largo completo del nivel.

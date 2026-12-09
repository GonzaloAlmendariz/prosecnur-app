# Checklist: profundización del Dashboard (2026-12-09)

Autoridad: Pedido de Gonzalo (2026-12-09); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-09

Continúa [checklist-dashboard-cierre-capacitacion-2026-12-08.md](checklist-dashboard-cierre-capacitacion-2026-12-08.md).
Pedido: mejorar las funciones existentes, sumar las que hagan falta para que el módulo sea más intuitivo y dinámico,
pulir lo visual y conectarlo con Procesamiento, recorriendo en la app cada flujo de la guía (capítulo 05 y Sesión 5).
Estudio de prueba: la práctica resuelta de la Sesión 5 (612 casos, cuatro páginas, un recorrido de 8 escenas).

## Tanda 1: lector, Datos y escenas

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| T1 | Con un filtro activo, la franja de filtros solo dice "1": qué se está mirando no se ve sin abrir el panel | `envoltura/FichasDeFiltros.tsx`, `envoltura/CabeceraDelTablero.tsx`, `VisorApp.tsx` | Hecho: una ficha por filtro bajo los casos ("Turno en que estudia: Noche"), se quita con un clic; con dos, "Quitar filtros". En la app y en el tablero publicado |
| T2 | El gráfico de la pregunta filtrada (Turno con el filtro Noche) quedaba igual que sin filtro, con "Base: 612 casos" al lado de "125 casos con el filtro" | `lector/publicado/Resaltado.ts`, `modelo/corteDeBloque.ts`, `bloques/BloqueMarco.tsx` | Hecho: marca la opción filtrada (la dona pasa a "20.4 % Noche") y el pie dice "Todas las opciones, con Noche marcada". Un resaltado del lector manda sobre la marca. Con test |
| T3 | Comparar con el total en un conteo decía "-487 casos frente al total" | `bloques/CifraSuelta.tsx` | Hecho: "20.4 % del total" |
| T4 | Comparar con el total en un promedio: "-3.80" y "Total del estudio: 13.90" junto a una cifra de un decimal | `bloques/CifraSuelta.tsx`, `modelo/formato.ts` | Hecho: los decimales de la cifra ("-3.8", "13.9"). Con test |
| T5 | Datos > Preguntas pintaba "SIN INF" como el punto más alto de cada escala | `datos/ListasDeEscala.tsx`, `datos/modeloDatos.ts` | Hecho: las opciones fuera de la escala van al final, en gris y separadas. Con test |
| T6 | Escena "El estudio en cifras": columnas de 70 px con el rótulo cortado ("¿Conoce la misión y los…") y media lámina vacía | `escenas/ajuste.ts` | Hecho: el rótulo de la cifra entra en la regla de rótulos que no se cortan mientras la letra pueda bajar; se lee entero en Armar y en Leer |

## Por revisar en las tandas siguientes

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| S1 | Conexión con Procesamiento: el inspector no lleva a la pregunta en Analítica, y la ficha de un indicador dice "1 bloque del tablero" sin enlace | `editor/inspector/VerEnFrecuencias.tsx`, `editor/inspector/GrupoDatos.tsx`; la ficha de indicador en la rama de Procesamiento | Hecho: "Ver en Frecuencias" bajo la pregunta del bloque abre Analítica > Frecuencias con esa pregunta elegida (comprobado con Turno en que estudia). La ficha de indicador y "Ir al Dashboard" desde Estado del estudio los hace el frente de Procesamiento en su rama, para no tocar sus archivos |
| S2 | "Comparar con el total" viene apagado en las cifras nuevas: con un filtro, la diferencia no se ve salvo que el analista lo pida | `modelo/compararDePartida.ts`, `modelo/operaciones.ts` (`bloqueNuevo`), `editor/inspector/GrupoDatos.tsx`, `editor/inspector/modeloInspector.ts` | Hecho (decisión de Gonzalo, 2026-12-09: encendido por defecto): una cifra y una fila de cifras nuevas nacen comparando; los demás tipos y los bloques ya armados no cambian. Con test |
| S3 | Mapa de resultado con pocas áreas publicables: dos clases, una de un solo valor ("27.0 %" y "27.1 % a 44.4 %") | `bloques/mapaClases.ts`, `bloques/MapaLeyenda.tsx` | Revisado: las clases siguen las reglas ya decididas (una clase por cada dos áreas, un área que se despega va sola, rangos que se tocan del 2026-12-08); no se cambian. Arreglado lo que sí sobraba: con más de tres áreas de base pequeña el pie repetía la cuenta que la leyenda ya dibuja junto a la trama ("Base reducida en 7 áreas" bajo "7 de 11 áreas con menos de 30 casos"). Ahora el pie solo nombra las áreas cuando son hasta tres. Con test |

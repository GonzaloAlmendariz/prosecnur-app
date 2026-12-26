# Dashboard: mejora de interfaz y robustez (2026-12-22)

Autoridad: Pedido de Gonzalo (2026-12-22); solo Gonzalo da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-22

Rutas relativas a `frontend/src/features/dashboard/tablero/`.

| N.º | Ítem | Dónde vive | Estado |
|---|---|---|---|
| 1 | Los tramos de las barras apiladas se pintaban sobre la barra de filtros fija | `bloques/bloques.css` | Hecho |
| 2 | La espera de cifras tiene la forma del gráfico que viene | `bloques/estados.tsx` | Hecho |
| 3 | Radar más grande, con su lista al costado cuando hay ancho | `bloques/Radar.tsx`, `bloques/bloques.css` | Hecho |
| 4 | Líneas con todas las cifras finales cuando caben | `bloques/Lineas.tsx` | Hecho |
| 5 | Dona y torta con porciones exactas y anillo cerrado | `bloques/Dona.tsx` | Hecho |
| 6 | Tabla sin fila Base repetida y cifras al ras del título | `bloques/Tabla.tsx`, `bloques/bloques.css` | Hecho |
| 7 | Acento marino en el tema claro de la casa | `lector/publicado/formatos.css` | Hecho |
| 8 | Casos con filtro en la línea de autoría, sin mover la página | `envoltura/CabeceraDelTablero.tsx` | Hecho |
| 9 | Botones del lienzo separados y lienzo centrado | `editor/BarraLienzo.tsx`, `editor/lienzo.css` | Hecho |
| 10 | Miniaturas de tipos y bloques con la paleta de la casa | `editor/maquetas/`, `editor/biblioteca/`, `editor/galeria/` | Hecho |
| 11 | Escalas y filtros de Datos con el color de su lista | `datos/useColorDeOpciones.ts` | Hecho |
| 12 | Al comparar, un bloque sin versión por grupos quedaba atenuado aunque las cifras ya habían llegado | `vista/CeldaQueCompara.tsx` | Hecho |
| 13 | Radar y escala sin cifra elegida se comparan por su Top Two Box | `bloques/comparado/bateria.ts` | Hecho |
| 14 | Filas comparadas con la parte que distingue a cada pregunta; el enunciado completo queda en el `title` | `bloques/comparado/` | Hecho |
| 15 | Rótulo del interruptor de casos fuera de su sección en el inspector | `editor/inspector/inspector.css` | Hecho |
| 16 | Filete a medias a la izquierda de la primera cifra con el dibujo a escala | `bloques/bloques.css` | Hecho |
| 17 | Cabecera del lector solo con el ícono de pantalla completa; Buscar con más de 8 páginas y Vistas si el tablero ya las tiene | `lector/AccionesEnLaApp.tsx`, `envoltura/` | Hecho |
| 18 | Top Two Box: suma exacta en radar y comparados, suma de enteros en la escala | `bloques/cifraDePartida.ts`, `bloques/topTwoBox.ts` | Bloqueado: requiere decisión. Comprobado en una misma página: 73 % en el radar y 72 % en la escala (33 % + 39 %) |

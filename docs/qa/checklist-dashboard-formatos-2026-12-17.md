# Checklist: formatos y paletas del tablero

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-12-17
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido del 2026-12-17: revisar a fondo el formato y la paleta actuales del tablero, sumar muchos más, algunos parecidos a los informes de acreditación pero dinámicos. La elección en el editor (selector con vista previa) la hace el hilo de interfaz del Dashboard sobre este catálogo.

| # | Ítem | Dónde vive | Estado |
|---|---|---|---|
| F1 | Revisión del formato actual: un solo formato (tarjetas blancas sobre gris), claro u oscuro, barras de un tono | Capturas del tablero publicado de la práctica de la Sesión 5 | Hecho |
| F2 | Catálogo de formatos y paletas guardado en el documento (`tema.formato`, `tema.paleta`; ausentes valen la casa) | `modelo/formatosDeTablero.ts`, `modelo/atributosDeFormato.ts` | Hecho |
| F3 | Informe institucional, el de los informes de acreditación: cabecera azul marino, secciones en mayúsculas en coral, tarjetas con filete, paleta Informe Pulso | `lector/publicado/formatos.css`, `app/tokens-tablero-formatos.css` | Hecho |
| F4 | Editorial, Ejecutivo, Paneles, Mínimo y Noche | Ídem | Hecho |
| F5 | Paletas nuevas con su valor en el tema oscuro; secuencial y acento salen del tono 1 (la familia vigente está en F10) | Ídem | Hecho |
| F6 | Contraste: 3 a 1 en el claro y 4 a 1 en el oscuro para cada tono de dato sobre cada tarjeta; 4.5 a 1 para las tintas | `modelo/formatosDeTablero.test.ts` | Hecho |
| F7 | Mismo formato en el lienzo, la Vista previa y el tablero publicado (también el fondo del documento) | `temaDelTablero.ts`, `visor-tablero/VisorApp.tsx` | Hecho |
| F8 | Tope del visor publicado: los formatos suman 2.1 kB | Enmienda del ADR 0151 en el PR 158 (410 kB, aprobado por Gonzalo) | Hecho en otro PR |
| F9 | Selector con vista previa en el editor | Hilo "Integrar el Dashboard en una mejor interfaz" | Fuera de este frente |
| F10 | Paletas más académicas y de Pulso (pedido del 2026-12-18): Informe Pulso, Azul institucional, Vino, Verde académico, Pizarra, Sepia y Grafito, con los mismos ids, nombres y colores de cabeza que las paletas de los recorridos; salen Océano, Tierra, Bosque, Ciruela, Vibrante y Andino | `modelo/formatosDeTablero.ts`, `modelo/atributosDeFormato.ts`, `app/tokens-tablero-formatos.css` | Hecho |
| F11 | Lugar para el logo (pedido del 2026-12-18): el logo del estudio va en la cabecera de todos los formatos (se sube en Apariencia, `identidad.logos`). Tras la revisión de Gonzalo: sin banda de color arriba (Informe, Ejecutivo y Noche cierran la cabecera con un filete grueso), el logo con sus colores sobre el fondo claro y en blanco en el tema oscuro, sin placa, igual que en los recorridos | `lector/publicado/formatos.css` | Hecho |
| F12 | Estructura del PPT estándar de Gráficos en el formato Informe: base al pie en negrita (`ppt.composicion.pie.base_negrita`); títulos en azul marino y coral solo en títulos de sección, como dice `ppt.reglas.coral` | `lector/publicado/formatos.css` | Hecho |
| F13 | Informe institucional comparado con los informes finales de Pulso (Contabilidad y Estudios Generales de Arte, 2026; referencia de Gonzalo del 2026-12-18, archivos fuera del repo): papel gris claro sin tarjetas, títulos de bloque en mayúsculas en coral con raya vertical azul marino, base al pie en negrita azul marino, título del estudio en azul marino con filete coral | `lector/publicado/formatos.css`, `app/tokens-tablero-formatos.css` | Hecho |
| F14 | Cabecera como la portada de los informes (Gonzalo, 2026-12-18): título, logo, "Elaborado por" y "Por encargo de"; los casos salen de la cabecera sin filtro (van en la ficha técnica y al pie de cada gráfico). `identidad.elaborado_por` (sin la clave, PULSO PUCP) e `identidad.por_encargo_de` (sin la clave, el cliente de la Ficha del estudio), con "" para ocultarlos; mismos nombres que en los recorridos. Los campos del editor los hace el hilo de interfaz | `envoltura/CabeceraDelTablero.tsx`, `modelo/normalizar.ts`, `api/R/dashboard_tablero_identidad.R` | Hecho |
| F15 | Hueco bajo un bloque más bajo que sus vecinos (Gonzalo, 2026-12-18, página Satisfacción de la práctica: el mapa mide 9 filas y la columna izquierda 12) | Decidido por Gonzalo: "Arreglarlo en Diseño" (el lector sigue respetando el alto guardado, enmienda 2026-11-26 del ADR 0151). `modelo/alargarHastaElVecino.ts` (`altoHastaElVecino`), sugerencia `hueco` en `modelo/buenasPracticasTablero.ts` (abre el inspector en Formato), botón "Alargar a N filas" en `editor/inspector/formato/PosicionYTamano.tsx`; el armado automático iguala el alto de cada fila (`.tablero_plantilla_empacar`, `api/R/dashboard_tablero_plantillas.R`). Verificado en la app con el proyecto de la práctica: la sugerencia lleva al mapa y el botón lo deja en 12 filas sin hueco | Hecho |

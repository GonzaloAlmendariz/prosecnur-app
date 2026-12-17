# Checklist: pulido de la interfaz del Dashboard (2026-12-17)

Autoridad: Pedido de Gonzalo (2026-12-17); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-17

Pedido: recorrer la interfaz del Dashboard pantalla por pantalla y dejarla pulcra (desbordes, alineación, jerarquía,
textos, estados), además de accesibilidad, estructura, dinamismo y animaciones.
Estudio de prueba: la práctica resuelta de la Sesión 5 (612 casos, cuatro páginas, un recorrido de 8 escenas).
Cómo se midió: capturas a 1440x1000, 1366x768 y 1024x600 de Datos (cinco pestañas), Diseño, Recorridos (Armar, Leer y
Presentar) y Publicación (Paquete y Publicados), más el tablero publicado; axe-core (WCAG 2 A y AA y buenas prácticas)
sobre las nueve vistas; recorrido con Tab para el foco visible; `ui-quick-check` con `--ir` en las nueve direcciones.

## Tanda 1

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 1 | La cuenta de "Preguntas sin sección" caía unos píxeles bajo la línea del nombre: el botón que pliega tomaba la línea de base de su flecha (un SVG). | `editor/biblioteca/biblioteca.css` | Hecho |
| 2 | Diseño saltaba de h1 a h4 (axe, heading-order): la biblioteca no tenía título propio y sus secciones eran h4. Ahora un h2 oculto "Biblioteca" y secciones h3. | `editor/biblioteca/Biblioteca.tsx`, `SeccionDePreguntas.tsx`, `BibliotecaBloques.tsx` | Hecho |
| 3 | Las cifras en tarjeta (Cifras y bases, Paquete) ponían la nota y la barra como `span` y `div` sueltos dentro de la lista de definiciones (axe, definition-list). Ahora son `dd` de su cifra. | `components/CifrasEnTarjeta.tsx`, `components/cifras-en-tarjeta.css` | Hecho |
| 4 | Inspector, "Esta página": dos filetes seguidos al cierre de la sección (el de la casilla y el de la sección siguiente). | `editor/inspector/inspector.css` | Hecho |
| 5 | "Filtro de la página" llevaba el ícono de documento; ahora el de filtro, como "Filtros del lector". | `editor/inspector/filtros/FiltroDeLaPagina.tsx` | Hecho |
| 6 | Paquete: "Incluir recorridos" era el único interruptor grande del módulo. | `publicacion/RecorridosAPublicar.tsx` | Hecho |
| 7 | Leer en la app: la lámina fija iba pegada al borde derecho del cuerpo y su sombra se cortaba en línea recta. | `recorridos/recorridos.css` | Hecho |
| 8 | Armar: el pie del escenario dejaba 6 px sin usar debajo de sus controles (`ui-quick-check`, capacity-drift en `tablero/armado-escenario`, en las tres medidas). | `recorridos/armado.css` | Hecho |
| 9 | Revisión antes de publicar: las causas de los destinos apagados salían como líneas sueltas bajo "Carpeta o zip"; ahora cada una nombra su destino. | `publicacion/DestinoDeEnlace.tsx`, `publicacion/publicacion.css` | Hecho |
| 10 | Fichas "Resalta, Filtra, No afecta" del lienzo: a 61 % su letra quedaba en unos 7 px. Ahora no bajan del 80 % de la interfaz y, en un bloque angosto, la elegida queda en su ícono para no tapar el título. | `tablero.css` | Hecho |
| 11 | Datos, Escalas: el filete de color de la escala se doblaba hacia abajo en los extremos y en "Sin información" por la esquina redonda. | `datos/datos.css` | Hecho |

Revisado sin cambio: foco visible con Tab en Diseño, Filtros, Recorridos y Paquete (las tarjetas pintan el foco en la
tarjeta); marca de escenas con zona de clic de 24 px; barra de Presentar (los huecos son la cuenta de respuestas y el
lugar compartido de "Volver al guion" y "Retomar", fijos a propósito); tablero publicado en sus cuatro páginas.

## Tanda 2

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 12 | Paquete de un tablero con una página vacía decía "Tablero sin páginas"; ahora "Tablero sin bloques" cuando ya hay páginas. | `publicacion/PestanaPaquete.tsx` | Hecho |
| 13 | "Escena grabada" solo se cerraba con Esc si el foco estaba dentro de la tarjeta; ahora también desde el botón "Grabar escena" que la abrió. | `recorridos/EscenaGrabada.tsx` | Hecho |
| 14 | Cifras y bases a 1024 px: en las tarjetas de base pequeña por pregunta la categoría se cortaba ("Prefiero no resp..."), mientras en las tarjetas por categoría partía en líneas. Ahora parte en líneas en las dos. | `datos/datos.css` | Hecho |
| 15 | Presentar, escena "Gráfico a todo el ancho" con una cifra destacada: la cifra quedaba pegada a la izquierda de un lugar de 966 px. Ahora va al centro, con su pregunta encima también al centro. | `vista/laminas.css`, `escenas/escenario.css` | Hecho |

Revisado sin cambio: Datos, Diseño, Recorridos y Publicación a 1024x600; sala de Presentar a 1024x600 en sus 8 escenas,
la rejilla y los atajos; guion angosto con dos renglones reservados para el titular (decisión previa, C2). El visor
publicado queda en 399.4 kB comprimido, bajo el tope de 400 kB.

## Tanda 3

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 16 | Agrupaciones: en "Extremos de las escalas" el interruptor iba a la derecha, mientras en "Opciones con pocos casos" y en Filtros va delante del texto. Ahora va delante y las opciones quedan bajo el texto. | `datos/PestanaAgrupaciones.tsx`, `datos/datos.css` | Hecho |
| 17 | Vista previa en tableta y teléfono: el marco ponía un bisel claro alrededor de un tablero sin margen, con el título al ras del fondo, y la tableta mostraba el tablero 48 px más ancho que el publicado. Ahora el marco mide 768 o 390 px y adentro va el margen del publicado (28 24 40 y 18 14 28). | `navegacion/marco.css` | Hecho |

Revisado sin cambio: movimiento reducido (cada hoja con animación tiene su regla `prefers-reduced-motion`; la del
inspector es un desvanecido ligado al desplazamiento); estados de carga de Paquete, Publicados y Recorridos con la API
demorada 6 s; inspector de los 19 bloques de la práctica (sin cortes ni desbordes); Buscar en el tablero; panel de
Filtros en teléfono.

## Tanda 4

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 18 | Las cifras que cuentan (Cifras, Hallazgo) daban su valor final con `aria-label` en un `span` sin rol, que los lectores de pantalla ignoran (axe, aria-prohibited-attr, en la Vista previa y el publicado). Ahora llevan `role="img"`. | `bloques/animacion/CifraQueCuenta.tsx` | Hecho |
| 19 | Tablero publicado sin zona principal: la página era un `main` con rol de panel de pestaña, así que el documento no tenía `main` y la cabecera, las pestañas y los filtros quedaban fuera de toda zona (axe, landmark-one-main, region, aria-allowed-role). Ahora el tablero entero es el `main` y la página es el panel. | `visor-tablero/VisorApp.tsx` | Hecho |
| 20 | Tablero publicado: bajo el h1 del tablero los títulos de los bloques eran h3 (axe, heading-order en tres de las cuatro páginas). Ahora la página lleva su nombre como h2 solo para lectores. | `visor-tablero/VisorApp.tsx` | Hecho |

Revisado sin cambio: el contraste de las cifras del mapa de calor sale por APCA y no por WCAG 2 (decisión de Gonzalo del
2026-11-27, `tintaDelCalor.ts`); axe lo marca con su regla WCAG 2 y queda así a propósito. Vista previa en escritorio y
teléfono y Leer sin hallazgos de axe. El visor sigue en 399.4 kB comprimido.

## Tanda 5

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 21 | Mapa, foco con teclado en el área más oscura (Arequipa, 49.2 %): el contorno oscuro de realce casi no se veía sobre el relleno del tramo más alto. Ahora lleva un halo de la superficie a cada lado y se distingue sobre cualquier tramo. | `bloques/bloques.css` | Hecho |
| 22 | Recorrido publicado en un teléfono (390 px): la barra de Presentar desplaza de lado y "Terminar la presentación" quedaba fuera de la vista, a 128 px de desplazamiento; en un teléfono no hay Esc para salir. Ahora queda fija al final de la barra, con un fundido delante. | `vista/sala.css` | Hecho |

Revisado sin cambio: orden de Tab del tablero publicado a 1440 y 390 px (Buscar, Pantalla completa, pestañas, recorrido,
Filtros, Foco y Presentar de cada bloque, áreas del mapa); todas las paradas con foco visible. El visor queda en
399.5 kB comprimido: lo próximo que se sume a la vista publicada tiene que compensar su peso.

## Tanda 6 y 7, revisado sin cambio

Leer en un teléfono (la lámina fija arriba y los pasos debajo); lienzo al elegir, mover y cambiar el tamaño de un
bloque, con su guía de columnas; Acomodar (sube cada bloque hasta su tamaño mínimo, por eso la página de la práctica
pasa de 18 a 23 filas; se rehízo en la tanda 8, ítem 23); Patrón de escena, menú de Presentar y menús Más y Ajustes
de la sala; Territorio con su vista previa al pasar sobre cada área; Revisión antes de publicar, Tipo de gráfico,
Atajos del lienzo y Escena grabada a 1024x600.

## Tanda 8

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 23 | Acomodar en la página Resumen de la práctica la alargaba de 18 a 23 filas: cada bloque bajaba a una fila nueva tras subir a su tamaño mínimo. Ahora, si los anchos ya están bien, prueba también dejar cada bloque en su columna y subirlo hasta el primer hueco libre, y se queda con el acomodo más bajo. El aviso dice cuántos bloques suben a su tamaño mínimo cuando la página crece. | `modelo/rejilla.ts` (`subir`), `editor/acomodar/modeloAcomodo.ts` | Hecho |
| 24 | Con el motor caído, Publicación > Paquete y Datos > Cifras y bases mostraban el código interno E_INTERNAL tras la causa, contra la regla del tablero de no pintar códigos `E_*`; Efecto en el estudio no tenía cómo reintentar. Ahora muestran la causa en llano y Efecto en el estudio lleva Reintentar al lado. | `publicacion/usePublicacionStore.ts`, `publicacion/PanelEfecto.tsx`, `datos/PestanaMinimo.tsx` | Hecho |
| 25 | Armado de Recorridos con el teclado: cada una de las 8 escenas del guion era una parada de Tab, aunque las flechas ya recorren el guion. Ahora el guion es una sola parada (la escena elegida) y las flechas pasan a las demás. | `recorridos/GuionDeEscenas.tsx` | Hecho |
| 26 | Pestañas de Datos y de Publicación: el cuerpo cambiaba de golpe y la pestaña nueva quedaba en el desplazamiento de la anterior (Preguntas a 600 px, luego Cifras y bases). Ahora el cuerpo entra con el fundido común de la app (`data-entra="aparece"`) y empieza arriba. | `datos/MarcoDePestanas.tsx` | Hecho |

Revisado sin cambio en la tanda 8: orden de Tab de Diseño (barra, páginas, biblioteca, lienzo); el interruptor de vista previa tiene nombre por `aria-labelledby`. La nota de las tarjetas de cifras en los otros módulos sigue en gris también en las tarjetas de aviso (su regla pesa más que la del tono). La tinta del mapa de calor sigue por APCA, decisión del 27-11.

## Tanda 9

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| 27 | Tablero publicado en un teléfono (390 px), radar de Formación con 6 ejes: el dibujo reservaba 160 px y la lista quedaba en 4 filas y media con desplazamiento propio. Ahora la lista muestra sus 6 filas y el dibujo baja hasta 130 px; con más ejes vuelve a desplazarse. | `bloques/bloques.css` | Hecho |

Revisado sin cambio en la tanda 9: Datos, Diseño, Recorridos y Publicación a 1024x600 (sin desbordes ni botones pegados del tablero; los pares juntos son grupos del kit: navegación, segmentados, botón partido de Presentar, zoom del lienzo); las cuatro páginas del tablero publicado a 390 y 768 px. Las barras apiladas que se veían sin llenar en una captura de página entera son un efecto de esa captura: en la vista desplazada se llenan bien. Derivado al kit: el botón de ícono quieto deshabilitado (Subir del primer filtro) usa text-faint #5f6a7b y casi no se distingue del habilitado #474f5b.

## Verificación

Tipos (`tsc --noEmit`), `make gate-front AREA=dashboard` (5399 pruebas), las suites de los demás módulos que usan las
cifras en tarjeta (3370 pruebas), gobierno de documentos y redacción, en verde. `ui-quick-check` a 1366x768 en
Agrupaciones, Cifras y bases, Diseño, Recorridos y Paquete sin hallazgos visuales ni de geometría. Las cifras en tarjeta
de Material de campo (`recopiladores-shell.css`, ajuste entre 900 y 1100 px) no alcanzan a la nota: su regla pesa menos
que la de la nota, y la barra de avance mide en píxeles.

El CI del PR fallaba en `pnpm audit --audit-level=high` por GHSA-p4f5-76q4-ffq7 (Vite, crítica, publicada después de la
última corrida verde de main). Vite sube a 6.4.6 en este PR; la auditoría local queda en verde.

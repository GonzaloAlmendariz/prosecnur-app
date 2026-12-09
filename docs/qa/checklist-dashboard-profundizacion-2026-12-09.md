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

## Tanda 3: auditoría estética del 2026-12-09 (pasada 1, D1 a D16)

La auditoría la hizo el frente de revisión estética de todos los módulos; su detalle y capturas quedan fuera del repo.

| Ítem | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| D1 | Cifras y bases: 21 tarjetas iguales de "SIN INF" y rejilla con huecos | `datos/basePequena.ts`, `datos/TarjetasDeBasePequena.tsx`, `datos/datos.css` | Hecho: una categoría que se repite en tres preguntas o más va en una sola tarjeta con una fila por pregunta (las seis primeras y "Ver las 21 preguntas"); las tarjetas van en columnas de lectura, sin huecos. Con test |
| D2 | Territorio sin mapa, filas de 1230 px y "Área: Arequipa" junto a Arequipa | `datos/PestanaTerritorio.tsx`, `datos/VistaDelTerritorio.tsx`, `datos/datos.css` | Hecho: la lista (hasta 640 px) y una vista previa del mapa lado a lado, con las áreas con código en color y la de la fila bajo el puntero marcada; la fila dice "Con área" y solo nombra el área cuando difiere de la opción. Tests actualizados. Bajo 1100 px la vista va debajo |
| D3 | Pestañas de página subrayadas, únicas del módulo | `lector/`, kit de pestañas | Pendiente: lo coordina el frente de identidad (pestañas a `ContextTabRail`) |
| D4 | La tira de respuestas de Datos y la de la biblioteca de Diseño usaban colores distintos | `datos/TiraDeRespuestas.tsx`, `datos/PestanaPreguntas.tsx` | Hecho: Datos pinta cada opción con el color que tendrá en sus gráficos, como la biblioteca. La tira de Filtros sigue en su rampa porque marca en naranja las categorías chicas |
| D9 | Fila "Preguntas sin sección, 30 de 30" en un estudio sin secciones | `datos/PestanaPreguntas.tsx` | Hecho: sin secciones, la tabla no lleva fila de sección. Test actualizado |
| D12 | Vacíos de texto suelto en Datos | `datos/PestanaFiltros.tsx`, `datos/PestanaAgrupaciones.tsx` | Hecho en Filtros declarados y Extremos de las escalas (vacío del kit con ícono, título y acción). Territorio queda en una línea: su test fija "el vacío es una línea, no un bloque alto" |
| D16 | "SIN INF" en mayúsculas | | No se cambia: es el rótulo de la lista del cuestionario; se renombra desde Rótulo si el analista quiere |
| D6 | El título de la barra se cortaba ("Percepción del servicio educativo 2…") con espacio libre al lado | `tablero.css` | Hecho: los márgenes negativos del título editable restaban unos píxeles al ancho de su columna; el tope del botón ahora los suma y el título entra entero a 1440. Bajo 1080 px de barra el tope de 11rem sigue, para que "Presentar" no se salga |
| D10 | Publicados sin cuenta: banda amarilla más "Ningún enlace público" para la misma causa | `publicacion/TablaDeEnlaces.tsx` | Hecho: sin cuenta y sin enlaces, un solo vacío con la causa y "Abrir Conexiones"; la banda queda solo cuando hay enlaces que no se pueden reemplazar ni retirar. Con test |
| D7 | Filtros declarados: cabecera apretada, nombre partido, barras de las dos columnas desalineadas y aviso de cinco líneas | `datos/PestanaFiltros.tsx`, `datos/AvisoDeChicas.tsx`, `datos/datos.css` | Hecho: el nombre va entero con su orden en la primera fila y la forma con "Ofrecer para comparar" debajo; los casos van en una columna fija, así las barras caen en la misma vertical; el aviso es una línea con "Ver cuáles" |
| D11 | Nuevo recorrido: "Recorrido en blanco" era una fila a todo el ancho debajo de las tarjetas | `recorridos/RecorridosListos.tsx`, `recorridos/recorridos.css` | Hecho: es una tarjeta más, del mismo tamaño, con una lámina vacía y el signo más donde las otras llevan su portada |
| D14 | Leyenda del mapa en dos líneas centradas | `bloques/bloques.css` | No se cambia: las leyendas del tablero van centradas, como en los demás gráficos; la segunda línea se centra igual |
| D15 | Tarjetas de Contenido en Paquete con media tarjeta vacía | `components/CifrasEnTarjeta` (kit) | Derivado al frente de identidad: el componente es del kit y el alto igual por fila es su regla |
| D8 | Agrupaciones: el nombre de la unión arriba de las opciones y "Crear la unión" suelto debajo | `datos/PestanaAgrupaciones.tsx`, `datos/datos.css` | Hecho: primero las opciones y después el nombre con "Crear la unión" en la misma fila. Los acentos que faltaban en "Une Apurimac, Junin" ya salen bien con la práctica actual (las opciones de la fuente traen "Apurímac"). El chip de SIN INF sin fondo se mantiene: marca la opción fuera de la escala, como en Preguntas |
| D13 | El inspector cortaba un ajuste en su borde inferior ("Combinar dos filtros") sin decir que seguía | `editor/inspector/inspector.css` | Hecho: degradado de 16 px al pie mientras quede contenido abajo; se apaga al llegar al fondo, ligado al scroll |

## Tanda 4: Publicación, Presentar y 1024

| Ítem | Qué | Dónde vive | Estado |
|---|---|---|---|
| P1 | En Destino, "Archivo HTML único" sin salida no mostraba estado, a diferencia de las otras filas | `publicacion/PestanaPaquete.tsx` (FilaDelHtml) | Hecho: chip neutro "No disponible" con la causa en el título |
| P2 | A 1024, las cuatro cifras de Contenido caían en dos filas de tarjetas altas | `publicacion/publicacion.css` | Hecho: entre 760 y 1100 px van en una fila (medido a 1024 y 1366) |
| P3 | A 1024, la tabla de Datos, Preguntas pedía barra horizontal (856 px de columnas en 813 px) y cortaba el Rótulo | `datos/PestanaPreguntas.tsx` | Hecho: columnas de 780 px; a 1024 `scrollWidth` = `clientWidth` = 813; a 1440 se reparten |
| P4 | Presentar: el bloque queda centrado en alto y deja aire entre título y gráfico | motor de escenas | Se mantiene: el centrado es del patrón de escena aprobado; cambiarlo afecta todas las láminas |
| P5 | Posición y tamaño dejaba bajar el alto de barras en columnas, cruce agrupado y barras que comparan bases por debajo del piso de su forma (hallazgo de revisión automática en el PR) | `editor/inspector/formato/modeloFormato.ts` (`posicionPedida` usa `altoMinimoDeForma`) | Hecho, con test: columnas 4 filas, agrupadas y comparar bases 5 |
| P6 | La vista previa de Territorio sumaba una caja propia a `datos.css` (contrato `cajasPropias`) | `datos/datos.css` | Hecho: fondo y radio, sin borde |

## Auditoría transversal del 2026-12-09 (hallazgos que caen en el Dashboard)

| Ítem | Qué | Dónde vive | Estado |
|---|---|---|---|
| T7 | A 1024 el título del tablero se cortaba con sitio libre en la barra | `navegacion/barra.css`, `tablero.css` | Hecho: sin tope fijo de ancho; a 1024, 1180, 1280 y 1366 el título entra entero en Diseño, Recorridos y Publicación, sin solapes ni desborde de la barra |
| T1/T4/T6 | Vacío de Datos, Filtros como texto suelto | `datos/PestanaFiltros.tsx` | La lista de filtros declarados ya usa EmptyState ("Ningún filtro declarado"). La línea "Sin filtros: el lector ve todo el estudio" es la vista previa de la barra del lector y reproduce cómo la ve el lector, por eso no lleva EmptyState |
| T12 | "SIN INF" en mayúsculas | lista del cuestionario | Igual que D16: es el rótulo de la opción en el instrumento; el analista lo cambia desde Rótulo. Renombrarlo solo en el Dashboard haría que la misma opción se llame distinto en Procesamiento y en Gráficos |

## Tanda 5: funciones nuevas

| Ítem | Qué | Dónde vive | Estado |
|---|---|---|---|
| N1 | "Datos del bloque": en la Vista previa, cada bloque con cifras baja una hoja CSV con lo que dibuja (pregunta, grupo, opción, medida, valor; casos y base solo si el motor los publica; total y diferencia con "Comparar con el total"; estado de las celdas ocultas, sin número). Permiso nuevo en el grupo Lector del inspector, encendido de partida | `lector/publicado/datosDelBloque.ts`, `lector/publicado/BotonDatos.tsx`, `lector/publicado/permisosDelLector.ts`, `bloques/BloqueMarco.tsx` (prop `datos`) | Hecho, con test (8 casos). Probado en la app: la barra de Sexo bajó `sexo.csv` con título, filtros, base y las tres opciones. No va en mapas por zonas (dibujan zonas, no áreas) ni en un bloque que no cabe |
| N2 | El tablero publicado no baja imagen ni datos de un bloque | `visor-tablero/VisorApp.tsx`, contrato `visorPublicadoAspecto.contract.test.ts` | Decidido por Gonzalo (09-12): "No, como hoy". El publicado no descarga imagen ni cifras; las descargas quedan en la Vista previa de la app y el contrato sigue igual |
| N3 | "Buscar en el tablero": en la cabecera del lector (Vista previa y tablero publicado), un buscador por título de bloque o de página; elegir un resultado abre su página, lleva la vista al bloque y lo marca 1.6 s. Aparece con más de una página o más de 8 bloques | `envoltura/BuscarEnElTablero.tsx`, `envoltura/AccionesDelTablero.tsx`, `lector/AccionesEnLaApp.tsx`, `visor-tablero/VisorApp.tsx`, `lector/publicado/lector.css` | Hecho, con test (4 casos). Probado en la app: "biblioteca" da "Servicio de biblioteca" (Satisfacción); al elegirlo abre esa página y marca el bloque. Usa el desplegable y el campo de Vistas, sin cajas nuevas |
| N4 | "N sin terminar" en Diseño: en la barra del lienzo, junto a Acomodar, cuántos bloques el lector vería con un estado por completar (los mismos que avisa Publicación). Cada clic abre la página del siguiente, lo elige, lo centra y late una vez. En Publicación, Paquete, el aviso de bloques sin terminar suma "Ver el primero en Diseño" | `editor/pendientes/` (`siguienteSinTerminar.ts`, `BotonSinTerminar.tsx`), `editor/Lienzo.tsx`, `editor/EditorDiseno.tsx`, `editor/BloqueEditable.tsx` (la llegada también late con el bloque ya montado), `modelo/bloquesSinTerminar.ts` (`paginaId`), `publicacion/PestanaPaquete.tsx`, `TableroModulo.tsx` | Hecho, con tests (3 del recorrido y 2 del botón). Probado en la app con un Barras y un Texto vacíos en Resumen y Satisfacción: el botón dice "2 sin terminar", el primer clic late el de Resumen y el segundo abre Satisfacción con el Texto elegido; desde Paquete abre Resumen con el Barras elegido. A 1280x720 y 1024x600 queda el ícono con la cifra. Los bloques de prueba se deshicieron |
| N5 | Buscar en el tablero con el teclado: Ctrl+K (Cmd+K en Mac) lo abre desde cualquier punto del lector; flecha abajo pasa del campo a los resultados y entre ellos, flecha arriba desde el primero vuelve al campo | `envoltura/BuscarEnElTablero.tsx` (sin `src/lib`: la superficie publicada no lo carga) | Hecho. Probado en la Vista previa: Ctrl+K pone el foco en el campo, "servicio" y flecha abajo enfocan "Servicio de biblioteca", flecha arriba vuelve al campo. El título del botón dice el atajo |
| N6 | "Atajos del lienzo": el teclado de Diseño (flechas, Mayús y flechas, Intro, T, Ctrl o Cmd D, Supr, Esc, Mayús y clic, marco, deshacer y rehacer) no se decía en ningún lado. Un botón con ícono de teclado al final de la barra del lienzo abre la lista por grupos, con la tecla de cada sistema | `editor/atajos-ayuda/` (`AtajosDelLienzo.tsx`, su hoja y su test), `editor/Lienzo.tsx` | Hecho, con test que cruza cada atajo nombrado contra `accionDeTecla` en Windows y macOS. Visto en la app a 1440 con la resuelta |
| N7 | Agrupaciones, Extremos de las escalas: el nombre del extremo de abajo quedaba pegado (2 px) a la línea "Suma ..." del de arriba y los dos pares se leían como una sola lista | `datos/PestanaAgrupaciones.tsx` (cada extremo en su `tablero-datos-extremo`), `datos/datos.css` | Hecho: 8 px entre pares y 2 px dentro de cada par. Visto en la captura A08 de la guía, recapturada |
| N8 | Vista previa en Teléfono: la cabecera del tablero se partía en columnas de una palabra, el riel de Filtros comía 72 px de ancho, la fila de 3 cifras caía a una columna y cortaba los números, y las 13 cifras del histograma de Edad se pisaban | `envoltura/envoltura.css` (consultas `tbenvcab` a 900 y 560 px), `vista/panelFiltros.css` (consulta `tbpagina` a 560 px: Filtros como fila arriba), `bloques/columnasDeLaFila.ts` (`columnasEnLaFila`, mínimo 100 px por cifra), `bloques/FilaCifras.tsx`, `bloques/bloques.css`, `bloques/Columnas.tsx` + `bloques/variantes.css` (fila densa: más de 8 columnas en celda angosta, el % solo en la primera) | Hecho: capturas de Teléfono (Resumen, Formación) y Tableta (Resumen, Satisfacción) leídas enteras; tests de bloques con casos nuevos de `columnasEnLaFila` |
| N9 | Datos > Preguntas, Escalas: a 1024 los rótulos largos de la escala ("Totalmente en desacuerdo") se cortaban con puntos suspensivos (hallazgo de la auditoría estética) | `datos/datos.css` (`.tablero-datos-escala-opciones > li`: hasta dos líneas; el `title` ya traía el texto entero) | Hecho: captura a 1024x768 de Preguntas y Agrupaciones, los cuatro rótulos de acuerdo se leen enteros en dos líneas; Agrupaciones no cortaba |
| N10 | Paneles del Dashboard con un solo armazón (auditoría estética, mejoras-finas B1, B3 y B5): Patrón de escena tenía una X suelta y su propia cabecera; Colores por lista y Tipo de gráfico llevaban recuadro de ícono en la cabecera | `recorridos/PatronDeLamina.tsx` + `recorridos.css` (CabeceraPanel del kit, X del kit, 360 px), `editor/colores/ColoresPorLista.tsx`, `editor/galeria/GaleriaFlotante.tsx` (sin `icon`) | Hecho: capturas de Patrón y Colores por lista leídas. Queda como está: Tipo de gráfico mide 432 px (prototipo aprobado 22-v18, angosto para dejar ver el lienzo; no se lleva a 480). El foco inicial en la X al abrir (B2) es del Dialog del kit: hilo de identidad |
| N11 | Barrido de textos cortados a 1024 en las 9 vistas del Dashboard (script que busca `text-overflow: ellipsis` con desborde): "Nivel curricular del est..." en Filtros del lector del inspector y "Prefiero no respon..." en las categorías de Datos > Filtros | `editor/inspector/inspector.css` (consulta `tbinspenl` a 300 px: el número de categorías baja bajo el nombre), `datos/datos.css` (categorías en columnas de 280 px como mínimo) | Hecho: capturas a 1024 de los dos lugares, nombres enteros; las otras 7 vistas sin cortes |

### Pasada fina de la auditoría estética (09-12, pasada 2)

Fuente: `mejoras-finas.md` de la auditoría estética, sección Dashboard y comunes A8, A12, A16 y A17. Medido a 1440x1000 con la práctica resuelta.

| N.° | Ítem | Dónde vive | Estado |
|---|---|---|---|
| F1 | Cifras y bases: las tarjetas de base pequeña de una fila medían 63, 170 y 188 px | `datos/TarjetasDeBasePequena.tsx`, `datos/datos.css` | Hecho: rejilla de alto parejo, todas muestran 5 filas y despliegan con "Ver las N categorías" o "Ver las N preguntas". Medido: 172, 172 y 172 px; los dos enlaces en y = 550 |
| F2 | El chip de la cabecera terminaba en 1371 y la tarjeta en 1356 (dos canales de barra apilados) | `datos/marco.css` | Hecho: la cabecera reserva el mismo canal que el cuerpo y el panel ya no suma uno propio. Medido: chip y tarjeta en 1371, línea de la cabecera hasta el borde del panel (1406) |
| F3 | A8: notas a 11.5/400 en Datos, Publicación e inspector; frases largas a 11.5 | `datos/datos.css`, `publicacion/publicacion.css`, `editor/inspector/inspector.css` | Hecho: cuentas, estados, marcas de filtro y líneas de apoyo a 11.5/500; nombre de categoría en base pequeña y la nota del efecto en el estudio a 13/400. Las notas de las tarjetas de cifras son del kit (hilo de identidad) |
| F4 | A16: zonas de clic menores de 24 px | `tablero.css` (título del tablero), `editor/guion/guion.css` (marca de escenas), `editor/biblioteca/guia.css` (Añadir mapa) | Hecho: título 20 a 24 px, marca de escenas 16 px visible con zona de 24 px, "Añadir mapa" 22 a 24 px, sin mover el renglón. Las tarjetas accionables ya pulsan en toda la tarjeta (falso positivo de la medida). El interruptor chico es del kit (A15) |
| F5 | A12: radios fuera de token en tarjetas | `editor/arrastre/arrastre.css`, `vista/vivo.css` | Hecho: celda fantasma con el radio del bloque y buscador en vivo con el de tarjeta. Los radios de 2 a 6 px que quedan son marcas, miniaturas y teclas, no tarjetas |
| F6 | A17: texto del acento sobre su tono suave a 4.23 (tipo de escena elegido en Recorridos) | `recorridos/armado.css` | Hecho: un paso más oscuro; pasa de 4.5 |
| F7 | A3: alto de cabecera de 44 px | Kit (`components/TabHeading`) | Del hilo de identidad: el alto y la sangría de la cabecera son del kit y se cambian ahí para todos los módulos |

# Checklist: flujos del editor de formularios más simples (2026-12-07)

Autoridad: Pedido de Gonzalo (2026-12-07); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-07

Pedido: las mejoras del editor no hicieron más sencillas las tareas de todos los días. Se recorrió cada tarea en la
app con la práctica de la Sesión 1 (encuesta de hogares), se contaron los pasos y se rediseñó cada flujo.

Corrección de Gonzalo (2026-12-07, 7:00): las restricciones y los cálculos tienen sus pestañas para ser las suites de
construcción, no la ficha. Los armadores que se habían puesto en la ficha (restricción, cálculo y filtro) se sacaron y
la simplificación se hizo dentro de las pestañas Restricciones y Cálculos. La ficha lleva a la pestaña, como antes.
Segunda indicación (7:02): más natural y entendible, y el arrastrar y soltar de los armadores no funcionaba (ítem 15).

Pasos contados como clics o campos escritos desde la pregunta ya elegida en su pestaña (ítems 1 a 5 y 11) o en
Estructura (los demás).

| # | Tarea | Antes | Después | Dónde vive | Estado |
|---|---|---|---|---|---|
| 1 | Rango de un número (edad de 18 a 99) | 6 pasos: el editor abría en piezas; arrastrar "está entre", "la respuesta", 2 valores y el mensaje a mano. La regla de rango estaba debajo de "Editar como texto" | 3 pasos: la regla guiada abre sola con Desde y Hasta, Aplicar; el mensaje se escribe solo | `pestanas/EditorRestriccion.tsx`, `pestanas/armador/ReglaGuiada.tsx`, `reglaGuiadaModelo.ts` | Hecho |
| 2 | Formato de texto (DNI, celular, correo) | "Editar como texto", "Un formato", elegir, Aplicar: 4 pasos | La galería de formatos abre sola: elegir y Aplicar, 2 pasos | `ReglaGuiada.tsx`, `inspector/logic/TextRuleSuite.tsx` (`galeriaAbierta`) | Hecho |
| 3 | Fecha hasta hoy o de los últimos N días | "Editar como texto", "Una fecha hasta hoy"; los últimos N días, escritos a mano | "Hasta hoy y no más de N días atrás" abre solo: Aplicar (1 paso) o los días y Aplicar (2) | `reglaGuiadaModelo.ts` | Hecho, solo para `date` (decisión b) |
| 4 | Cuántas opciones marcar en selección múltiple | Debajo de "Editar como texto" | Abre con "cuántas" y "opciones que van solas"; el mensaje cubre las dos | `ReglaGuiada.tsx` | Hecho |
| 5 | Filtrar opciones según otra respuesta (provincia según departamento) | Filtros de opciones: nuevo filtro, pregunta madre, columna; la asignación por código ya existía | Sin cambio en la pestaña; el armado en la ficha se sacó por la misma regla de las suites | `choiceFilters/` | Hecho: queda en Filtros de opciones |
| 6 | Departamento, provincia y distrito | select_one, Respuesta, "Banco de listas", elegir la entrada: no se encontraba | "+", buscar "distrito", 1 clic: crea las 3 preguntas con su filtro | `state/bloquesListos.ts`, `state/insertarBloque.ts`, `shell/familiasAlta.ts` | Hecho; también "Provincia y distrito de Lima" y "Región y país" |
| 7 | Listado de miembros del hogar | Unos 14 pasos: repetición, 3 preguntas, lista de sexo, conteo, fila "Se repite" escondida | Bloque "Listado de personas del hogar": nombre, sexo, edad (0 a 110) y total de personas | `bloquesListos.ts` | Hecho |
| 8 | Una sección por persona del listado | Segunda repetición, `count()` escrito a mano y el nombre de la vuelta | Bloque "Preguntas por cada persona del listado": usa el listado anterior, trae nombre y edad y abre con "Ahora le preguntaré por ${nombre}." | `bloquesListos.ts` | Hecho |
| 9 | Repetir solo para adultos | "Se repite", "Por cada fila de un listado", "Solo las que cumplen", elegir la edad y escribir 18; al aplicar, la ficha saltaba a otra fila y la Estructura decía "por cada opción marcada en por_personas_filas" | En la sección por persona, un clic en "Solo las que cumplen": propone edad 18 o más. La ficha sigue en la repetición y la Estructura dice "por cada fila de "Personas del hogar" que cumple una condición" | `canvas/ficha/FichaSeccion.tsx`, `canvas/ficha/resumenVueltas.ts` | Hecho |
| 10 | Condicionar a un cálculo | Ya era en la ficha, pero los valores se cortaban ("Muy", "Insat") y decía "pieza" | El valor va en su propia fila; textos "Deben cumplirse todas estas condiciones" y "Basta con que se cumpla una" | `canvas/ficha/ficha.css`, `inspector/logic/LogicGroupBlock.tsx` | Hecho |
| 11 | Crear un cálculo | "Nuevo cálculo" abría el armador por piezas; las tarjetas de qué calcular estaban debajo de "Editar como texto" | "Nuevo cálculo" abre con las tarjetas (Valor por condiciones, Conteo, Sorteo, Tiempo desde una fecha, entre otras): 1 paso menos y a la vista | `pestanas/PestanaCalculos.tsx` | Hecho |
| 12 | Abrir una sección | Clic plegaba; hacía falta doble clic para su ficha | Primer clic abre su ficha; en la sección activa el clic pliega | `outline/SeccionEstructura.tsx` | Hecho (decisión a) |
| 13 | Probar una pregunta | Pestaña Probar y recorrer desde el inicio | Botón "Probar esta pregunta" en la cabecera de la ficha; si su condición la oculta, Probar dice por qué no aparece | `canvas/ficha/CabeceraFicha.tsx`, `shell/FormSimulator.tsx` | Hecho |
| 15 | Arrastrar y soltar en los armadores por piezas | Una pieza puesta solo se tomaba de un asa que no se veía, y las piezas dentro de otra no tenían asa; "Exigir solo cuando" no recibía piezas; el aviso que aparecía arriba de la paleta al empezar a arrastrar corría las piezas bajo el puntero | La pieza se toma de cualquier parte que no sea un control; "Exigir solo cuando" recibe una condición; el aviso dice dónde soltar y llega después de que empieza el arrastre | `pestanas/piezas/ui/useArrastre.ts`, `Pila.tsx`, `ArmadorPiezas.tsx` | Hecho; falta prueba a mano en la app de escritorio |
| 16 | Control "Armado" en las dos pestañas | La regla guiada, las piezas y la expresión estaban apiladas: piezas por defecto y lo demás debajo de "Editar como texto" | Un control a la vista: Regla guiada (o Cálculo guiado), Con piezas, Expresión XLSForm. Abre en la forma que entiende la regla vigente | `EditorRestriccion.tsx`, `PestanaCalculos.tsx`, `piezas/EditorPiezas.tsx` (`formaExterna`) | Hecho |
| 17 | "Está entre" se leía partido | "18", la barra y "90" en otra línea, con la "y" oculta | "está entre 18 y 90" en una línea y la barra después | `piezas/ui/Pieza.tsx` | Hecho |
| 18 | Editor anterior de restricciones | `canvas/constructor/EditorValidacion.tsx` y `QueAcepta.tsx` | Quedan sin uso: los reemplaza el control "Armado" | | Bloqueado: borrar archivos pide confirmación (regla 3 del repo) |
| 19 | Bloques como forma principal (pedido de Gonzalo, 7 de diciembre, 8:38) | "Con piezas" en medio del control "Armado"; la regla y el cálculo guiados abrían por defecto; años, días, unir tres textos, promedio entre vueltas y sorteo del guiado se leían en bloques como cuentas sueltas | "Con bloques" va primero y es la forma con que abren; bloques nuevos: unir textos, el promedio entre vueltas, uno al azar entre varios valores; años y días se leen como su bloque. Test `armadorCalculo/guiadoEnBloques.test.ts`: cada tarjeta del guiado se abre con su bloque | `pestanas/EditorRestriccion.tsx`, `pestanas/PestanaCalculos.tsx`, `pestanas/piezas/` | Hecho |
| 14 | Riel de 12 pestañas solo con íconos | Sin rótulos | Sin cambio | | Bloqueado: cambia el layout del módulo entero (ADR 0042); va al revamp visual (Meta B) |

## Decisiones menores

a. La sección se abre con un clic. Antes un clic plegaba y la ficha pedía doble clic; se mantiene "plegar con el
título" (2026-11-06) solo en la sección que ya está abierta.
b. La regla de días no se ofrece para fecha y hora: `today()` corta a la medianoche y rechazaría la hora de hoy. Esa
regla se arma con piezas.
c. Al aplicar una regla guiada se reescribe el mensaje con el que la describe; quitar la regla quita su mensaje. El
campo queda a la vista para ajustarlo. Si la regla vigente no la entiende la guiada, se avisa que aplicar la reemplaza.
h. El filtro también salió de la ficha: Gonzalo nombró restricciones y cálculos, pero Filtros de opciones es la suite
del filtro y ya asigna por código.
i. Lo armado a medias en una forma (guiado o piezas) pasa como borrador a "Expresión XLSForm" del cálculo, para
seguirlo escribiendo; no se guarda hasta "Guardar fórmula".
d. Los bloques se insertan donde está la selección. Un bloque de repetición dentro de otra repetición queda anidado:
lo marca el aviso de repeticiones anidadas que ya existe.
e. La lista "sexo" se reusa si ya existe con los códigos 1 y 2, sin mirar las etiquetas, para que el listado use la
codificación del cuestionario; si no, se crea `sexo_N` con 1 Hombre y 2 Mujer.
f. La cascada espera el catálogo de lugares (la primera vez se descarga) y se escribe sobre el libro de ese momento,
no sobre el del clic, así no se pierde lo editado mientras tanto. Si en ese lapso cambió el número de filas, va al
final del formulario; si se cambió de formulario, no se escribe y se avisa. Lo prueba `state/insertarBloque.test.ts`.
g. "Probar esta pregunta" solo aparece en preguntas; no en secciones, notas, cálculos ni metadatos.

## Verificación

- `pnpm -C frontend exec tsc --noEmit`: sin errores.
- `make gate-front AREA=xlsformEditor`: 3214 pasan, 1 omitido.
- Tests nuevos: `bloquesListos.test.ts`, `reglaGuiadaModelo.test.ts` (incluye fecha y hora), `EditorRestriccion.test.tsx`,
  `ArmadorPiezas.arrastre.test.tsx` (pieza anidada tomada de su cuerpo, "Exigir solo cuando", DOM quieto en dragstart).
- Arrastre real con el mouse en Chromium: paleta a "Agregar requisito", a "Exigir solo cuando" y a un hueco; pieza
  anidada a la paleta; pieza a otro hueco; en Cálculos, quitar la fórmula arrastrándola a la paleta.
- Capturas antes y después de las pestañas con la práctica resuelta de la Sesión 1 a 1440x900.
- Pendiente fuera del código: probar en Kobo real la cascada del bloque y el listado con la sección por persona.

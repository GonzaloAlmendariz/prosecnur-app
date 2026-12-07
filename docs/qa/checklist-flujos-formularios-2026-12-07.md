# Checklist: flujos del editor de formularios más simples (2026-12-07)

Autoridad: Pedido de Gonzalo (2026-12-07); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-07

Pedido: las mejoras del editor no hicieron más sencillas las tareas de todos los días. Se recorrió cada tarea en la
app con la práctica de la Sesión 1 (encuesta de hogares), se contaron los pasos y se rediseñó cada flujo para que se
haga desde la ficha de la pregunta, sin saltar de pestaña.

Pasos contados como clics o campos escritos desde la pregunta ya elegida en Estructura.

| # | Tarea | Antes | Después | Dónde vive | Estado |
|---|---|---|---|---|---|
| 1 | Rango de un número (edad de 18 a 99) | 9 pasos y 2 cambios de pestaña: "Crear en Restricciones", arrastrar "está entre" a un hueco, 2 valores, mensaje escrito a mano, volver al Constructor | 4 pasos en la ficha: abrir Restricción, 2 valores, Aplicar; el mensaje se propone solo | `canvas/ficha/RestriccionFicha.tsx`, `modeloRestriccionFicha.ts` | Hecho |
| 2 | Formato de texto (DNI, celular, correo) | Pestaña Restricciones; las recetas estaban debajo de "Editar como texto" | La galería de formatos se abre en la ficha; 2 clics | `RestriccionFicha.tsx`, `inspector/logic/TextRuleSuite.tsx` (`galeriaAbierta`) | Hecho |
| 3 | Fecha hasta hoy o de los últimos N días | Escribir `. <= today()` a mano en Restricciones | "Hasta hoy y no más de N días atrás" en la ficha | `modeloRestriccionFicha.ts` | Hecho, solo para `date` (ver decisión b) |
| 4 | Cuántas opciones marcar en selección múltiple | Pestaña Restricciones | En la ficha, con "opciones que van solas" | `RestriccionFicha.tsx` | Hecho |
| 5 | Filtrar opciones según otra respuesta (provincia según departamento) | "Crear en Filtros de opciones", nuevo filtro, pregunta madre, columna y una matriz opción por opción | Elegir la pregunta madre en la ficha: 2 clics cuando los códigos permiten asignar solos; dice cuántas opciones quedaron sin asignar | `canvas/ficha/FiltroFicha.tsx`, `modeloFiltroFicha.ts` | Hecho |
| 6 | Departamento, provincia y distrito | select_one, Respuesta, "Banco de listas", elegir la entrada: no se encontraba | "+", buscar "distrito", 1 clic: crea las 3 preguntas con su filtro | `state/bloquesListos.ts`, `state/insertarBloque.ts`, `shell/familiasAlta.ts` | Hecho; también "Provincia y distrito de Lima" y "Región y país" |
| 7 | Listado de miembros del hogar | Unos 14 pasos: repetición, 3 preguntas, lista de sexo, conteo, fila "Se repite" escondida | Bloque "Listado de personas del hogar": nombre, sexo, edad (0 a 110) y total de personas | `bloquesListos.ts` | Hecho |
| 8 | Una sección por persona del listado | Segunda repetición, `count()` escrito a mano y el nombre de la vuelta | Bloque "Preguntas por cada persona del listado": usa el listado anterior, trae nombre y edad y abre con "Ahora le preguntaré por ${nombre}." | `bloquesListos.ts` | Hecho |
| 9 | Repetir solo para adultos | "Se repite", "Por cada fila de un listado", "Solo las que cumplen", elegir la edad y escribir 18; al aplicar, la ficha saltaba a otra fila y la Estructura decía "por cada opción marcada en por_personas_filas" | En la sección por persona, un clic en "Solo las que cumplen": propone edad 18 o más. La ficha sigue en la repetición y la Estructura dice "por cada fila de "Personas del hogar" que cumple una condición" | `canvas/ficha/FichaSeccion.tsx`, `canvas/ficha/resumenVueltas.ts` | Hecho |
| 10 | Condicionar a un cálculo | Ya era en la ficha, pero los valores se cortaban ("Muy", "Insat") y decía "pieza" | El valor va en su propia fila; textos "Deben cumplirse todas estas condiciones" y "Basta con que se cumpla una" | `canvas/ficha/ficha.css`, `inspector/logic/LogicGroupBlock.tsx` | Hecho |
| 11 | Crear un cálculo | "Crear en Cálculos" (salto de pestaña) | El armador por intención se abre en la ficha del cálculo vacío o con "Cambiar la fórmula" | `canvas/ficha/FichaCalculo.tsx` | Hecho |
| 12 | Abrir una sección | Clic plegaba; hacía falta doble clic para su ficha | Primer clic abre su ficha; en la sección activa el clic pliega | `outline/SeccionEstructura.tsx` | Hecho (decisión a) |
| 13 | Probar una pregunta | Pestaña Probar y recorrer desde el inicio | Botón "Probar esta pregunta" en la cabecera de la ficha; si su condición la oculta, Probar dice por qué no aparece | `canvas/ficha/CabeceraFicha.tsx`, `shell/FormSimulator.tsx` | Hecho |
| 14 | Riel de 12 pestañas solo con íconos | Sin rótulos | Sin cambio | | Bloqueado: cambia el layout del módulo entero (ADR 0042); va al revamp visual (Meta B) |

## Decisiones menores

a. La sección se abre con un clic. Antes un clic plegaba y la ficha pedía doble clic; se mantiene "plegar con el
título" (2026-11-06) solo en la sección que ya está abierta.
b. La regla de días no se ofrece para fecha y hora: `today()` corta a la medianoche y rechazaría la hora de hoy. Esa
regla sigue en Restricciones.
c. Al cambiar la regla desde la ficha se reescribe el mensaje con el que la describe; quitar la regla quita su
mensaje. El campo queda a la vista para ajustarlo.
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
- `make gate-front AREA=xlsformEditor`: 3203 pasan, 1 omitido.
- Tests nuevos: `bloquesListos.test.ts`, `modeloRestriccionFicha.test.ts` (incluye fecha y hora), `modeloFiltroFicha.test.ts`.
- Recorrido en la app con la práctica de la Sesión 1 a 1440x900 y 1024x600: restricción, filtro, cálculo, sección,
  bloques y aviso de Probar.
- Pendiente fuera del código: probar en Kobo real la cascada del bloque y el listado con la sección por persona.

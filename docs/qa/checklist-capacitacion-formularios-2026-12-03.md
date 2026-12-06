# Checklist: preparación de la capacitación del Editor de formularios (2026-12-03)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-03
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Encargo del orquestador por pedido de Gonzalo: la sesión 1 es el viernes 4 de diciembre. Se recorre en la app real el flujo que se va a enseñar (guion `docs/capacitacion/manual-pulso/sesion-1-formularios/estructura.md` y manual `01-formularios.md`, sin versionar), a 1440x1000 y 1280x720. Prioridad: bloqueante para mañana, molesto o detalle.

Recorrido hecho: el ejercicio del guion con un formulario nuevo de satisfacción (consentimiento, datos generales con edad, satisfacción con escala de 5, pregunta abierta, cálculo de grupo de edad), de "Empezar de cero" hasta exportar el XLSForm para Kobo. Se leyó el XLSX exportado celda por celda.

| # | Paso del guion | Hallazgo | Prioridad | Estado |
|---|---|---|---|---|
| B1 | 1, crear el formulario | A 1280x720 un formulario vacío no tenía ningún botón para agregar: la cabecera de la Estructura (con su "+") se esconde por la altura y, sin piezas, tampoco hay barra. Solo quedaba Cmd/Ctrl+N | bloqueante | arreglado: el vacío lleva "Añadir pieza" (`outline/SurveyOutline.tsx`, `XlsformEditorPage.tsx`); visto en pantalla a 1280x720 |
| B2 | 2, tres secciones | "Sección" desde "Añadir pieza" con una pregunta de una sección elegida creaba la sección nueva dentro de esa sección | bloqueante | arreglado: va después del cierre de la sección actual (`parsing/buildIndex.ts`, `indiceParaSeccionNueva`; test `parsing/seccionNueva.test.ts`); visto a 1280x720 y 1440x1000 |
| B3 | 9, XLSForm para Kobo | Cada enunciado escrito en la ficha salía al XLSForm con un salto de línea al final ("¿Cuántos años tiene?\n"), por el bloque que deja el editor de texto | bloqueante | arreglado: el serializador recorta el salto final (`inspector/MarkdownField.tsx`; test `inspector/MarkdownField.serializar.test.ts`, rojo sin el arreglo) |
| B4 | Práctica de la guía, Impreso | Una pregunta `range` salía sin número, sin `[variable]` y con una caja vacía: el motor del impreso no conocía el tipo | bloqueante | arreglado: se numera y en papel va la fila de valores de start a end, en PDF y Word (`api/R/reporte_formulario_rango.R`; test `test-xlsform-formulario-rango.R`, rojo sin el arreglo); PDF de la práctica regenerado y revisado (pregunta 36, página 5) |
| M10 | Práctica de la guía, avisos | Un formulario con repetición mostraba "Hay un bloque repeat importado... usa la vista Hojas", que ya no es cierto | molesto | arreglado: aviso retirado (`parsing/diagnostics.ts`; test en `parsing/diagnostics.test.ts`, rojo con el aviso) |
| B5 | Actividad de la guía, Restricciones | La pieza "Dígitos" solo aceptaba del 0 al 9: el número de afiliación (3 mayúsculas y 4 dígitos del 1 al 9) obligaba a pasar por "Avanzado" | bloqueante | arreglado: selector "del 0 al 9 / del 1 al 9"; escribe `regex(., '^[A-Z]{3}[1-9]{4}$')`, se reabre como piezas, se lee "3 letras mayúsculas y 4 dígitos del 1 al 9" y un cero se rechaza con su causa (`pestanas/armador/`, `reglas/motor/regex.ts`); visto a 1280x720 |
| M11 | Restricciones, armador | Las tarjetas de formato tenían forma de píldora, cada nombre arrancaba a otra altura y "Teléfono internacional" se cortaba | molesto | arreglado: radio de tarjeta, texto a la izquierda y el nombre parte línea (`pestanas/armador/armador.css`); visto a 1280x720 |
| M12 | Restricciones, mensaje | Las sugerencias de mensaje ("Ingresa solo números...") salen como botones de ancho completo con el texto centrado | molesto | abierto |
| M1 | 8, Resumen | La tarjeta "Con condición" decía 0 y "todas aparecen siempre" con dos secciones condicionadas a "acepta = Sí"; contaba solo la condición propia de la pregunta | molesto | arreglado: cuenta también la heredada de la sección, que el modelo ya calculaba (`shell/FormSummaryView.tsx`); se ve "4, 80 % son condicionales" |
| M2 | 1, título y versión | Al escribir el título en Ajustes, el selector de arriba sigue diciendo "Nuevo formulario". Es la decisión E11 (el nombre de la biblioteca no se pisa con el título), pero en un formulario recién creado deja el nombre provisional | molesto | decidido (06.12, por encargo de Gonzalo): mientras el formulario conserve el nombre provisional "Nuevo formulario", el título escrito en Ajustes pasa también al nombre del selector y de la tarjeta; si ya tiene un nombre propio, E11 se mantiene y no se pisa. Falta construir |
| M3 | 4, Mapa | A 1280x720 "Ajustar a la vista" deja el mapa al 37 %: el círculo de conexión mide unos 3 px y el arrastre mueve el lienzo o la tarjeta en vez de conectar. Al 67 % (dos clics en la lupa "+") funciona bien | molesto | abierto; en clase, acercar antes de arrastrar |
| M4 | 4, Mapa | Ctrl + rueda desplaza el lienzo en vez de acercar | molesto | abierto (ya lo había señalado Gonzalo) |
| M5 | Listas de opciones | Enter en una opción no agrega la siguiente; hay que pulsar "Agregar opción" cada vez | molesto | abierto |
| M6 | 6, Cálculos | El cálculo nuevo nace como `calculo_14` y "Nuevo cálculo"; en la pestaña Cálculos no se puede cambiar el código ni la etiqueta, hay que ir con "Editar en Constructor" | molesto | abierto |
| M7 | 6, Cálculos | El selector de pregunta del armador numera inicio y fin (1 start, 7 end), mientras la ficha numera solo preguntas ("Pregunta 5" es la 6 del selector) | molesto | abierto |
| M8 | Espacio de formularios | La tarjeta de la Encuesta de medios dice "92 campos, 6 secciones, 68 avisos" y el editor "24 preguntas, 1 sección, Sin avisos" | molesto | arreglado en preguntas y secciones: la tarjeta (y su respaldo del servidor) cuentan como la barra; en la práctica, "47 preguntas, 11 secciones" en las dos (`shell/formCardMetrics.ts`, `api/R/xlsform_forms.R`). Los avisos de la tarjeta siguen sin revisar |
| M9 | 9, Impreso | A 1280 px "Así queda" y su botón "Previsualizar" bajan debajo del detalle; hay que desplazarse para encontrarlos | molesto | abierto; en clase, avisar que está abajo |
| D1 | 4, Mapa | La regla de sección dice "La heredan sus 1 preguntas" | detalle | arreglado: "La hereda su pregunta" con una (`canvas-graph/ListaLogica.tsx`) |
| D2 | 4, Mapa | Tras crear la conexión con el valor elegido, el aviso dice "Refínala en el inspector si quieres precisar el valor", que ya se precisó | detalle | abierto |
| D3 | 4, Mapa | En la lista: "Otra sección no tiene lógica propia." en lugar del nombre (Consentimiento) | detalle | abierto |
| D4 | 4, Mapa | A 720 px de alto la opción "No" y el resumen de la condición quedan bajo el pliegue del panel; se alcanzan desplazando | detalle | abierto |
| D5 | 6, Cálculos | "Probar con respuestas" trae la edad en 3, valor que la restricción rechaza | detalle | abierto |
| D6 | 6, Cálculos | El armador tiene "Aplicar" y debajo otra caja con "Guardar fórmula"; basta "Aplicar", pero los dos botones confunden | detalle | abierto |
| D7 | 8, Resumen | Con 5 preguntas las 3 secciones salen "Pesada": el umbral es 15 % del total y un test lo fija así (dos secciones al 50 % son pesadas) | detalle | decidido (06.12, por encargo de Gonzalo): una sección es pesada si reúne al menos el 15 % de las preguntas y además 1.5 veces lo que le tocaría en un reparto parejo (1 / número de secciones). Con 3 secciones de 5 preguntas ninguna es pesada; el test de las dos secciones al 50 % se cambia. Falta construir (`resumen/modeloResumen.ts`) |
| D8 | 9, Impreso | El visor del PDF muestra un identificador largo como nombre del archivo | detalle | abierto |
| D9 | 2, crear preguntas | Las preguntas nuevas traen texto real ("Nueva pregunta de selección") y no un marcador; hay que borrarlo | detalle | abierto |
| D10 | 2, crear preguntas | Códigos automáticos `seccion_3`, `pregunta_8`; el cálculo queda después de `end` | detalle | abierto |
| D11 | Ajustes | "Calidad de campo" (Ubicación al abrir, Registro de la entrevista) se superpone con "Campos de auditoría" del menú | detalle | abierto |
| D12 | Exportar | El aviso tras exportar habla de "revisión publicada, público asignado y confirmación metodológica", que un formulario nuevo no tiene | detalle | abierto |

Funciona como dice el guion (visto a 1280x720): crear de cero, Constructor y ficha, Listas de opciones, conexión del Mapa con "es igual a" Sí y la vista Lista, "Edad 18 a 65" con su mensaje y "Probar valores" (17 pide corregir), "Valor por condiciones" con prueba en 30 ("30 o más"), Probar con secciones que se abren con Sí y mensaje de la restricción con 17, Resumen con sus seis tarjetas y pendientes, previa del Impreso en dos columnas (1 página, 5 preguntas) y Exportar con destinos "Kobo / ODK" y "Prosecnur".

No recorrido en esta pasada: importar un XLSForm con comilla torcida (el selector de archivos no se maneja desde el navegador de prueba), exportar el Word (descarga) y las demostraciones sobre la Encuesta de medios (ranking, unificar escalas, pegar un rango, Filtros, Experimentos).

## Diferencias entre el manual y la app

| # | Dónde | El manual dice | La app hace |
|---|---|---|---|
| 1 | Manual, paso 1 del ejercicio | "En Ajustes del formulario, escribir el título y la versión" | El título se guarda en el XLSForm, pero el nombre del selector y de la tarjeta sigue "Nuevo formulario"; se cambia con "Renombrar" en la tarjeta |
| 2 | Manual, espacio de formularios | La tarjeta muestra "número de campos y secciones" | Muestra además avisos ("68 avisos (no impide publicar)") que el editor no muestra para el mismo formulario |
| 3 | Manual, importar | "Importar XLSForm" | La tarjeta dice "Importar como nuevo"; el menú sí dice "Importar XLSForm" |
| 4 | Guion, Cálculos | "Armar grupo_edad" | El armador no pone el código; se cambia en el Constructor |
| 5 | Guion, Impreso | "Previsualizar" junto a la previa | A 1280 px la previa y el botón están debajo del detalle |

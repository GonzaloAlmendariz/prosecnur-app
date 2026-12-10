# Prosecnur 0.11.4 (correo por Mailchimp, uso del formulario y muestra rural)

## Inicio

- En Ajustes, "Tamaño de la interfaz" agranda o achica toda la app entre 90 % y 125 %, y la medida queda guardada en la computadora.
- Monitoreo, Formularios y el Dashboard toman el nombre y el tipo de estudio declarados en la Ficha del estudio.

## Formularios

- Cada formulario declara su uso: encuesta del estudio, control de campo o registro de datos. "Uso y Kobo" lo publica desde la barra del editor, y Exportar saca el libro de códigos en Excel y en Word.
- El impreso del cuestionario muestra las escalas de acuerdo en una fila por pregunta.

## Material de campo

- Correo, Entrega, "Envío por Mailchimp" guía la campaña paso a paso, de la conexión y la audiencia a un borrador por envío. Los envíos se revisan y se mandan desde Mailchimp.
- La campaña telefónica tiene guion de llamada y una ficha impresa por operador. La territorial y la de aulas muestran la página real de cada impreso.
- El correo al encuestado se revisa también en modo oscuro y sin imágenes, y se lee bien en Outlook y con lector de pantalla.
- La lista de centros poblados de una sede se elige desde el Censo 2017.

## Monitoreo

- Conectar fuentes usa los formularios del editor y las campañas de Material de campo, incluido el formulario de control del supervisor.
- En el territorial, Avance, Faltante mide la muestra rural por centro poblado.

## Procesamiento

- Carga lee con sus tildes los CSV que Excel guarda en español, y un archivo o un proyecto dañado dice qué tiene en vez de mostrar un error de la app.

## Dashboard

- Recorridos se arma con una tarjeta por escena y se presenta desde el inicio o desde cualquier escena, con vista del expositor.

## Hojas de ruta y Cálculo de muestra

- La muestra rural se elige en dos etapas: centros poblados según su población del Censo 2017 y un número fijo de encuestas en cada uno.
- El margen total con distritos o estratos de distinto tamaño es el estratificado.

## También incluye 0.11.3

La 0.11.3 no se publicó por separado. Sus cambios vienen en esta versión:

- Formularios: las restricciones y los cálculos se arman con bloques que se arrastran a su lugar; el "+" de la Estructura trae bloques listos (ubigeo, región y país, listado de personas del hogar); una sección puede repetirse por cada opción de una lista.
- Material de campo: el correo tiene contactos que siempre reciben el envío y un grupo de control elegido al azar.
- Monitoreo: la duración de cada encuesta de Kobo se mide con su registro de tiempos, por encuestador y por sección.
- Gráficos: láminas de indicadores en barras, tabla y cuadrantes; portada, separador y pie se eligen en Identidad.
- Instalación en macOS: el primer arranque funciona aunque la Mac tenga otra versión de R o no tenga XQuartz.

## Instalación

Los instalables salen sin firma de distribución: SmartScreen advierte en Windows. En macOS la app lleva firma ad-hoc, Gatekeeper dice que no pudo verificarla y se abre desde Ajustes del Sistema, Privacidad y seguridad, "Abrir de todos modos". Windows conserva su actualizador automático; macOS se actualiza descargando el DMG.

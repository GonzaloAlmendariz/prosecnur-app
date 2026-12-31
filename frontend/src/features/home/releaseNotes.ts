// Novedades de Prosecnur: lo que ve la persona usuaria en Ajustes, Novedades.
//
// Cada versión se escribe para quien usa la app, no para quien la programa:
// qué puede hacer ahora y qué dejó de fallar, nombrando las pantallas como las
// ve. Nada de archivos, funciones, PR, ADR, motores ni nombres internos. El
// detalle técnico de cada corte vive en docs/versiones-app.md y en las notas de
// GitHub. El contrato `releaseNotes.contract.test.ts` vigila el formato y las
// palabras vetadas; el skill /notas-parche explica cómo redactar una versión.
//
// La versión más reciente va PRIMERO (scripts/release-contract.mjs la lee).

/** Dónde ocurre el cambio, con el nombre que la persona ve en la app. */
export type AreaDeNota =
  | "Formularios"
  | "Material de campo"
  | "Monitoreo"
  | "Procesamiento"
  | "Gráficos"
  | "Dashboard"
  | "Hojas de ruta"
  | "Cálculo de muestra"
  | "Inicio"
  | "Instalación";

/** Orden fijo de las áreas dentro de una versión: el del recorrido de un estudio. */
export const ORDEN_DE_AREAS: readonly AreaDeNota[] = [
  "Inicio",
  "Formularios",
  "Material de campo",
  "Monitoreo",
  "Procesamiento",
  "Gráficos",
  "Dashboard",
  "Hojas de ruta",
  "Cálculo de muestra",
  "Instalación",
];

export type CambioDeVersion = {
  area: AreaDeNota;
  /** Una idea, en presente y con el nombre de la pantalla. Como mucho dos oraciones. */
  texto: string;
  /** `arreglo` cuando lo que cambia es que algo dejó de fallar. */
  tipo?: "arreglo";
};

export type ReleaseNote = {
  version: string;
  /** AAAA-MM-DD */
  date: string;
  /** Una oración con lo más importante de la versión. */
  cambios: CambioDeVersion[];
};

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: "0.11.7",
    date: "2026-12-28",
    cambios: [
      { area: "Inicio", texto: "En Windows, los proyectos se preparan también cuando la carpeta del usuario, Documentos u OneDrive lleva tilde. Si la preparación falla, la tarjeta muestra la causa y el botón Entrar abre el proyecto.", tipo: "arreglo" },
      { area: "Inicio", texto: "El proyecto se copia cada 5 minutos y se recupera después de un cierre inesperado. Si el archivo cambió en otro equipo, el guardado avisa antes de escribir encima." },
      { area: "Formularios", texto: "Varias preguntas se pegan desde Word y se revisan antes de agregarlas. Un cuestionario se actualiza con su versión nueva y se puede volver a la anterior." },
      { area: "Material de campo", texto: "La portada reúne pendientes, campañas y calendario del estudio. El guion, los correos y otros textos se importan desde otro proyecto, sin casos ni destinatarios." },
      { area: "Material de campo", texto: "La campaña telefónica se configura con el Excel del cliente, la de correo propone el plan de envíos y la territorial genera un PDF por encuestador." },
      { area: "Monitoreo", texto: "Las respuestas rechazadas, corregidas o eliminadas en Kobo se registran al actualizar, y el avance por cuotas usa la misma cifra en pantalla y en el PDF.", tipo: "arreglo" },
      { area: "Procesamiento", texto: "Categorías une opciones de respuesta y junta las de pocos casos en \"Otras respuestas\". Cruces lista las diferencias entre grupos." },
      { area: "Gráficos", texto: "Un gráfico se edita con la lámina grande y un panel de Variables y Ajustes. En PowerPoint, los gráficos quedan editables y el archivo abre sin pedir reparación." },
      { area: "Dashboard", texto: "El Top Two Box da la misma cifra en todos los gráficos, y el tablero publicado se imprime con todas las filas y con los mapas en su forma.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.11.6",
    date: "2026-12-18",
    cambios: [
      { area: "Inicio", texto: "Los botones y controles de toda la app son planos, un control deshabilitado ya no se confunde con uno activo y el foco toma el tono del módulo." },
      { area: "Procesamiento", texto: "Frecuencias y Cruces ordenan por defecto como Gráficos: las nominales de mayor a menor, las escalas y las de Sí o No en el orden del formulario, y Otros y No sabe al final." },
      { area: "Procesamiento", texto: "En Gráficos, \"Filtrar respuestas\" filtra con varias respuestas a la vez, y el informe sugerido trae portada con el cliente, índice y el perfil en barras." },
      { area: "Dashboard", texto: "Recorridos es una sección propia del Dashboard, y cada recorrido se publica aparte, en carpeta comprimida o en un solo archivo HTML." },
      { area: "Dashboard", texto: "El tablero se elige entre siete formatos y nueve paletas con vista previa en el lienzo, y los recorridos entre ocho estilos y ocho paletas." },
      { area: "Dashboard", texto: "Los filtros del tablero admiten varias opciones a la vez, por ejemplo dos o tres regiones." },
      { area: "Dashboard", texto: "El tablero y los recorridos dan recomendaciones de presentación, como agregar una portada o escribir los valores, y varias se aplican con un clic." },
      { area: "Dashboard", texto: "En Presentar, el menú de herramientas de un gráfico es una lista con título que dice qué está puesto." },
    ],
  },
  {
    version: "0.11.5",
    date: "2026-12-16",
    cambios: [
      { area: "Inicio", texto: "En Ajustes, Proyecto, el diseño del estudio se protege con una clave. Con el diseño bloqueado, el equipo trabaja en Material de campo, Monitoreo y Procesamiento sin cambiarlo por accidente." },
      { area: "Inicio", texto: "Las tarjetas de Procesamiento y de Monitoreo dicen lo mismo que sus módulos al reabrir un proyecto: Procesamiento ya no pide Validación con la base cerrada.", tipo: "arreglo" },
      { area: "Material de campo", texto: "Las campañas de correo, telefónica, aulas y territorial se recorren en las mismas cinco etapas: Preparación, Revisión, Salida a campo, Seguimiento y Cierre." },
      { area: "Material de campo", texto: "Plan del estudio reúne las campañas de cada público, con sus envíos apilados por ronda y lo que rindió cada uno: recibieron, abrieron, hicieron clic y respondieron." },
      { area: "Material de campo", texto: "Cada envío de correo tiene un solo estado y dice a cuántas personas llega hoy. Las rondas armadas directamente en Mailchimp se concilian con el plan." },
      { area: "Monitoreo", texto: "Insumos pide solo las bases que el estudio usa, y Conectar fuente guía la primera encuesta de Kobo sin salir del panel, también en aulas." },
      { area: "Monitoreo", texto: "En el territorial, Control, Equipo muestra los resultados de las visitas por código, con el 99 aparte, y un GPS impreciso ya no deja el punto como lejano." },
      { area: "Monitoreo", texto: "La supervisión telefónica se arma por cortes dentro de la campaña, y el multiactor la hace por público con sus rondas." },
      { area: "Procesamiento", texto: "En Codificación, una pregunta abierta elige \"Única\" o \"Múltiple\", y el \"Otro\" de una cerrada se codifica directamente a las opciones de su pregunta." },
    ],
  },
  {
    version: "0.11.4",
    date: "2026-12-10",
    cambios: [
      { area: "Inicio", texto: "En Ajustes, \"Tamaño de la interfaz\" agranda o achica toda la app entre 90 % y 125 %, y la medida queda guardada en la computadora." },
      { area: "Formularios", texto: "Cada formulario declara su uso: encuesta del estudio, control de campo o registro de datos. \"Uso y Kobo\" lo publica desde la barra del editor, y Exportar saca el libro de códigos en Excel y en Word." },
      { area: "Material de campo", texto: "Correo, Entrega, \"Envío por Mailchimp\" guía la campaña paso a paso, de la conexión y la audiencia a un borrador por envío. Los envíos se revisan y se mandan desde Mailchimp." },
      { area: "Material de campo", texto: "La campaña telefónica tiene guion de llamada y una ficha impresa por operador. La territorial y la de aulas muestran la página real de cada impreso." },
      { area: "Material de campo", texto: "El correo al encuestado se revisa también en modo oscuro y sin imágenes, y se lee bien en Outlook y con lector de pantalla." },
      { area: "Monitoreo", texto: "Conectar fuentes usa los formularios del editor y las campañas de Material de campo, incluido el formulario de control del supervisor. En el territorial, Avance, Faltante mide la muestra rural por centro poblado." },
      { area: "Procesamiento", texto: "Carga lee con sus tildes los CSV que Excel guarda en español, y un archivo o un proyecto dañado dice qué tiene en vez de mostrar un error de la app.", tipo: "arreglo" },
      { area: "Dashboard", texto: "Recorridos se arma con una tarjeta por escena y se presenta desde el inicio o desde cualquier escena, con vista del expositor." },
      { area: "Hojas de ruta", texto: "La muestra rural se elige en dos etapas: centros poblados según su población del Censo 2017 y un número fijo de encuestas en cada uno. El margen total con distritos de distinto tamaño es el estratificado." },
    ],
  },
  {
    version: "0.11.3",
    date: "2026-12-07",
    cambios: [
      { area: "Formularios", texto: "Las restricciones y los cálculos se arman con bloques que se arrastran a su lugar. La regla guiada y la expresión escrita siguen disponibles." },
      { area: "Formularios", texto: "El botón \"+\" de la Estructura trae bloques listos: departamento, provincia y distrito, región y país, y el listado de personas del hogar con una sección por persona." },
      { area: "Formularios", texto: "Una sección que se repite puede dar una vuelta por cada opción de una lista, o solo por las personas del listado que cumplen una condición." },
      { area: "Formularios", texto: "\"Probar esta pregunta\" abre Probar en esa pregunta. Probar recorre también secciones repetidas dentro de otras." },
      { area: "Material de campo", texto: "En el correo puedes fijar contactos que siempre reciben el envío y separar un grupo de control elegido al azar." },
      { area: "Monitoreo", texto: "La duración de cada encuesta de Kobo se mide con su registro de tiempos, por encuestador y por sección." },
      { area: "Gráficos", texto: "Los indicadores tienen láminas de barras, tabla y cuadrantes. La portada, el separador y el pie se eligen en Identidad y se guardan con el formato." },
      { area: "Procesamiento", texto: "Un indicador al 0 % o al 100 % ya no publica margen de error, y el pie de la lámina explica por qué." },
      { area: "Instalación", texto: "En macOS, el primer arranque funciona aunque la Mac tenga otra versión de R o no tenga XQuartz.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.11.2",
    date: "2026-12-04",
    cambios: [
      { area: "Formularios", texto: "Cada pieza del armador entra vacía y la completas paso a paso: la respuesta, el operador y el número. La regla se escribe recién cuando está completa." },
      { area: "Formularios", texto: "Un cálculo que usas dentro de una restricción se marca como cálculo. Desde ahí se abre y se vuelve a la restricción con lo armado intacto." },
      { area: "Formularios", texto: "Las piezas de opciones se leen como frases, por ejemplo \"Ninguno no se marca junto con otras\" o \"se marcan como máximo 3 opciones\"." },
    ],
  },
  {
    version: "0.11.1",
    date: "2026-12-03",
    cambios: [
      { area: "Formularios", texto: "Restricciones y cálculos se arman con piezas en un lienzo y se leen como una frase. Antes de guardar puedes probarlos con una respuesta." },
      { area: "Formularios", texto: "El banco de listas trae Sí o no, escalas de acuerdo y de satisfacción, países y los departamentos, provincias y distritos del Perú con su ubigeo." },
      { area: "Formularios", texto: "Cuántas veces se repite una sección se define desde su ficha, sin escribir funciones, y una lista de opciones puede filtrarse según otra respuesta." },
      { area: "Hojas de ruta", texto: "El mapa trae los contornos de todos los distritos del país, los centros poblados del censo 2017 y las áreas verdes de Lima y Callao." },
      { area: "Procesamiento", texto: "Validación, frecuencias y cruces leen las preguntas de una sección repetida desde su encuesta, y los indicadores muestran la consistencia de las escalas." },
      { area: "Material de campo", texto: "El correo suma calendario de envíos, lista de prueba, aprobación del cliente y reglas sobre quién recibe cada envío." },
    ],
  },
  {
    version: "0.11.0",
    date: "2026-12-03",
    cambios: [
      { area: "Dashboard", texto: "Se rehízo de cero: junta varias bases, dibuja mapas hasta distrito y se arma en recorridos por escenas. Se comparte como carpeta, zip o un solo archivo que se abre sin internet." },
      { area: "Procesamiento", texto: "Una sección repetida, como los servicios recibidos, se codifica, se tabula y se grafica desde su encuesta. Si excluyes a una persona, también salen sus servicios." },
      { area: "Procesamiento", texto: "La pestaña Indicadores reúne índices y dimensiones con su valor por caso y un resumen ponderado, y guarda los análisis en el proyecto." },
      { area: "Formularios", texto: "Los experimentos de tratamiento y control y las preguntas de máxima diferencia se arman en el editor y salen también en papel." },
      { area: "Material de campo", texto: "La campaña telefónica reparte los casos por cuota y por rondas, y crea en Drive la hoja de llamadas que Monitoreo lee." },
      { area: "Monitoreo", texto: "Acreditación mide el avance por segmento en pantalla, en PDF y en Excel. El telefónico marca las entrevistas más cortas de lo esperado." },
      { area: "Inicio", texto: "Puedes tener varios proyectos abiertos a la vez y pasar de uno a otro desde la pantalla de inicio." },
    ],
  },
  {
    version: "0.10.0",
    date: "2026-11-13",
    cambios: [
      { area: "Procesamiento", texto: "Carga, Validación, Codificación, Analítica y Gráficos comparten la misma cabecera, y cada fase dice en qué estado está cada base y por qué." },
      { area: "Procesamiento", texto: "Validación sugiere reglas al mirar la base: respuestas iguales en toda una batería, fechas que no cuadran, teléfonos repetidos y lugares que no existen en el catálogo del INEI." },
      { area: "Procesamiento", texto: "Un caso puede quedar marcado para revisar con la ficha física, y al cerrar se descarga la lista para quien digita." },
      { area: "Gráficos", texto: "Plantillas arma el informe completo con estilo ACNUR: portada, índice y separadores." },
      { area: "Hojas de ruta", texto: "Con varias ciudades, cada distrito aparece bajo su ciudad con su subtotal." },
      { area: "Procesamiento", texto: "Las decisiones de limpieza se conservan al codificar, y una regla a medio escribir ya no se pierde al abrir el proyecto.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.9.6",
    date: "2026-10-27",
    cambios: [
      { area: "Monitoreo", texto: "En el telefónico, la vista de casos sin barrer dice qué operador tiene casos sin ningún intento y desde hace cuántos días. \"Copiar para el equipo\" arma el mensaje." },
      { area: "Monitoreo", texto: "La hoja de llamadas se lee igual con la muestra y la reserva en columnas separadas o juntas, y ningún caso se pierde por un origen mal escrito." },
      { area: "Material de campo", texto: "Cada campaña de correo declara cómo se llama la variable de su enlace personal, y la app avisa si la encuesta no la recibe." },
      { area: "Gráficos", texto: "El Word numera cada figura y alinea las barras de un capítulo en la misma columna. El PowerPoint lleva las notas del orador." },
      { area: "Gráficos", texto: "Abrir un gráfico que depende de una pregunta Sí o No ya no congela la app.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.9.5",
    date: "2026-10-25",
    cambios: [
      { area: "Monitoreo", texto: "Telefónico, Acreditación y Territorial se actualizan con un solo botón \"Actualizar\", que muestra el paso en curso y al final dice qué trajo." },
      { area: "Inicio", texto: "Al abrir un proyecto ves cuánto tiempo lleva, cuánto falta según la última vez y en qué paso va." },
      { area: "Material de campo", texto: "El correo tiene secciones de destacado, pasos, fecha límite, beneficios, preguntas frecuentes y contacto. Las secciones propias se guardan en el estudio y se llevan a otro proyecto." },
      { area: "Procesamiento", texto: "En Codificación, el panel de palabras une sinónimos, excluye términos y fija frases, y sugiere temas y subtemas para cada comentario." },
      { area: "Gráficos", texto: "Un comentario abierto sale como nube de palabras, como lámina de temas o como lámina de citas que apruebas una por una." },
    ],
  },
  {
    version: "0.9.4",
    date: "2026-10-23",
    cambios: [
      { area: "Monitoreo", texto: "El telefónico se recorre en Insumos, Modelo, Control y Avance, y abre en lo que falta para cada cuota." },
      { area: "Monitoreo", texto: "Discrepancias compara Kobo con la hoja de llamadas en los dos sentidos, y cada caso se decide como \"Cuenta\" o \"No cuenta\"." },
      { area: "Material de campo", texto: "El trabajo se organiza en campañas de aulas o de correo. El correo se compone por bloques y no se exporta mientras queden textos por completar." },
      { area: "Material de campo", texto: "Contactos guarda la lista de cada campaña, genera el enlace personal a la encuesta y registra quién respondió. Con Mailchimp conectado, los envíos quedan como borradores." },
      { area: "Formularios", texto: "Las listas de opciones y sus filtros tienen pestaña propia, con la vista de lo que verá la persona encuestada." },
      { area: "Procesamiento", texto: "Las tablas cruzadas grandes y los comparativos tardan una fracción de lo que tardaban, de minutos a segundos." },
    ],
  },
  {
    version: "0.9.3",
    date: "2026-10-16",
    cambios: [
      { area: "Procesamiento", texto: "En Carga, cada base admite columnas que vienen fuera del formulario, variables calculadas y columnas de otro archivo unidas por identificador." },
      { area: "Procesamiento", texto: "\"Qué casos cuentan\" define con qué personas trabaja cada base, y tablas, libro de códigos y gráficos usan ese mismo total." },
      { area: "Procesamiento", texto: "Una base cargada desde archivo recibe la versión nueva de sus respuestas sin perder su formulario ni los códigos confirmados." },
      { area: "Formularios", texto: "El editor tiene las pestañas Restricciones y Cálculos: cada regla se prueba con valores de ejemplo y se lee en español." },
      { area: "Gráficos", texto: "La pestaña Word se organiza en portada, documento, capítulos, gráficos y cierre, y \"Previsualizar\" abre el Word real." },
      { area: "Procesamiento", texto: "La base en SPSS se exporta y se vuelve a abrir con sus fechas y etiquetas.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.9.1",
    date: "2026-10-14",
    cambios: [
      { area: "Formularios", texto: "Una encuesta de SurveyMonkey se trae con los títulos reales de sus páginas, y el resumen dice qué no pudo entrar al formulario." },
      { area: "Formularios", texto: "Listas de opciones unifica las escalas repetidas y sugiere el nombre que ya usan los otros formularios del proyecto." },
      { area: "Procesamiento", texto: "Antes de crear una base ves cuántas preguntas calzan con el formulario y qué respuestas usan opciones que el formulario no tiene." },
      { area: "Procesamiento", texto: "\"Agrupar categorías\" crea una variable nueva juntando códigos, rangos o textos de \"Otro\", sin tocar la original." },
      { area: "Gráficos", texto: "Hay láminas de pregunta filtro con subpregunta, diferencias significativas entre públicos, cuadrantes, brecha entre grupos y nube de palabras." },
    ],
  },
  {
    version: "0.9.0",
    date: "2026-10-12",
    cambios: [
      { area: "Monitoreo", texto: "En aulas, la agenda se mide día a día con reemplazos y refuerzos, y el resumen dice qué parte va agendada en cada facultad." },
      { area: "Monitoreo", texto: "La hoja de los aplicadores se crea desde la app con una pestaña por semana, y \"Traer respuestas\" quita de los días siguientes las aulas ya aplicadas." },
      { area: "Material de campo", texto: "La ficha con QR sale en PDF con el croquis del campus y el pabellón del curso resaltado al reverso." },
      { area: "Gráficos", texto: "Todas las láminas del PowerPoint se pueden editar dentro de PowerPoint, y el Word sale como documento completo con portada, índices y capítulos." },
      { area: "Gráficos", texto: "Identidad reúne logos, letra, íconos y los colores de las respuestas, y cada lámina se edita sobre una maqueta que muestra cada cambio." },
      { area: "Procesamiento", texto: "Una misma persona que respondió por dos vías, como QR en aula y correo, queda en una sola base." },
    ],
  },
  {
    version: "0.8.0",
    date: "2026-08-24",
    cambios: [
      { area: "Inicio", texto: "Tu proyecto guarda solo lo que decidiste. Al actualizar la app, los proyectos toman el estilo nuevo y conservan lo que elegiste." },
      { area: "Cálculo de muestra", texto: "Cada facultad se dimensiona con su propio rendimiento, y puedes comparar la selección nueva con lo que el estudio anterior aplicó." },
      { area: "Cálculo de muestra", texto: "Los cálculos largos avisan cuánto van a tardar y siguen corriendo si te vas a otra pantalla." },
      { area: "Monitoreo", texto: "En aulas, el avance se mide contra la cuota del diseño, y la agenda dice cuándo llegas a la meta." },
      { area: "Gráficos", texto: "El Top 2 Box se arma marcando las categorías que suman. Hay cinco tipos de gráfico nuevos." },
      { area: "Procesamiento", texto: "La base depurada llega al informe final y los casos que excluiste ya no reaparecen.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.7.1",
    date: "2026-08-05",
    cambios: [
      { area: "Cálculo de muestra", texto: "Histórico se recorre en seis vistas: el embudo, por facultad, por criterio, semana a semana, titulares y reemplazos, y cómo se dimensionó." },
      { area: "Cálculo de muestra", texto: "Selección muestra el perfil de la muestra: cuántas aulas y personas elegibles tiene cada facultad." },
      { area: "Procesamiento", texto: "Equivalencias declara qué pregunta de un público es la misma que la de otro, para compararlos sin errores." },
      { area: "Gráficos", texto: "El radar compara públicos con una línea por base, y la lámina usa todo el alto disponible." },
      { area: "Gráficos", texto: "El Word queda a la par del PowerPoint: título, gráfico y base viajan juntos sin partirse de página." },
      { area: "Procesamiento", texto: "Las etiquetas que editas pertenecen a su base y ya no cambian preguntas de otra base con el mismo nombre.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.7.0",
    date: "2026-08-04",
    cambios: [
      { area: "Gráficos", texto: "El índice del informe se arma por secciones, cada una con su título, sus subtemas y un ícono." },
      { area: "Gráficos", texto: "El selector de paletas dice en qué bases vive cada lista y aplica una paleta a todas las listas iguales de una vez." },
      { area: "Gráficos", texto: "La base de cada lámina va en la esquina inferior izquierda, y la exportación termina aunque haya láminas a medio armar." },
      { area: "Formularios", texto: "Duplicar o guardar un proyecto conserva los formularios del editor y el plan de gráficos.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.6.3",
    date: "2026-08-03",
    cambios: [
      { area: "Cálculo de muestra", texto: "Cada criterio muestra sobre qué datos decide y cuántos cursos-horario quedan antes y después de aplicarlo." },
      { area: "Cálculo de muestra", texto: "\"Descartar\" devuelve cualquier criterio a su valor confirmado, y el nivel del curso se elige con un rango de dos manijas." },
      { area: "Procesamiento", texto: "Un estudio con varias bases las conserva organizadas al reabrirlo y siempre deja lugar para subir la siguiente.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.6.2",
    date: "2026-08-01",
    cambios: [
      { area: "Monitoreo", texto: "Las metas de cuota se escriben completas y se confirman al final, en vez de recalcular con cada tecla." },
      { area: "Monitoreo", texto: "El equipo se cuenta por personas: quien cubre dos componentes ya no aparece dos veces.", tipo: "arreglo" },
      { area: "Monitoreo", texto: "\"Avance\" vuelve a leer las hojas de Google, y una hoja con varios actores en una columna se reparte bien entre ellos.", tipo: "arreglo" },
      { area: "Procesamiento", texto: "Con una cuenta de Kobo en servidor propio, el catálogo de formularios consulta el servidor correcto.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.6.1",
    date: "2026-08-01",
    cambios: [
      { area: "Monitoreo", texto: "Fuentes muestra el botón para conectar aunque el estudio todavía no tenga datos.", tipo: "arreglo" },
      { area: "Formularios", texto: "Un nombre de formulario largo ya no se sale de su caja.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.6.0",
    date: "2026-07-31",
    cambios: [
      { area: "Inicio", texto: "Cada pantalla, panel y pestaña tiene su propio enlace, así que compartirlo lleva exactamente a donde estabas. Al abrir un proyecto llegas a su inicio." },
      { area: "Material de campo", texto: "Módulo nuevo para preparar la salida a campo: plan de recolección, accesos, materiales, entrega y ficha de encuestador con QR." },
      { area: "Monitoreo", texto: "En el territorial declaras qué columna de tu base corresponde a cada variable, con su porcentaje de datos y un ejemplo." },
      { area: "Cálculo de muestra", texto: "El marco separa el total de elegibles del promedio por curso-horario y nombra cada cifra por lo que es." },
      { area: "Inicio", texto: "La app abre más rápido." },
    ],
  },
  {
    version: "0.5.19",
    date: "2026-07-24",
    cambios: [
      { area: "Procesamiento", texto: "En Codificación, una respuesta de opción múltiple puede ir a varias categorías a la vez." },
      { area: "Procesamiento", texto: "Las recodificaciones se resaltan por tipo en el libro de códigos, el instrumento y la base exportada." },
      { area: "Gráficos", texto: "El PowerPoint de un estudio con secciones repetidas vuelve a generarse completo, con cada servicio por separado.", tipo: "arreglo" },
      { area: "Procesamiento", texto: "El libro de códigos se genera aunque alguna variable no tenga etiqueta, y aplicar la codificación ya no borra los grupos.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.5.18",
    date: "2026-07-22",
    cambios: [
      { area: "Procesamiento", texto: "Volver a limpiar una base ya codificada conserva sus grupos; solo queda marcada para aplicarse otra vez con un clic.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.5.17",
    date: "2026-07-22",
    cambios: [
      { area: "Procesamiento", texto: "Cada base usa su versión codificada si ya la aplicaste, sin esperar a que todas las bases del estudio estén codificadas." },
      { area: "Gráficos", texto: "El informe de estudios con secciones repetidas vuelve a generarse con las respuestas recodificadas.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.5.16",
    date: "2026-07-22",
    cambios: [
      { area: "Formularios", texto: "Los formularios guardados en el proyecto se abren desde otra computadora o una instalación nueva." },
      { area: "Formularios", texto: "Al publicar, el editor muestra la primera observación que lo impide y cuántas quedan." },
    ],
  },
  {
    version: "0.5.15",
    date: "2026-07-22",
    cambios: [
      { area: "Gráficos", texto: "Cada servicio de una sección repetida se grafica en su propia sección del informe, con su propia base." },
      { area: "Gráficos", texto: "La app avisa si hay recodificaciones sin aplicar antes de que el informe muestre categorías equivocadas." },
      { area: "Procesamiento", texto: "Carga admite el ingreso de varios actores para acreditación y la importación de archivos de SPSS con revisión previa." },
    ],
  },
  {
    version: "0.5.14",
    date: "2026-07-21",
    cambios: [
      { area: "Formularios", texto: "Publicas revisiones del cuestionario que quedan fijas, y el resto de la app sabe con qué versión se trabajó." },
      { area: "Procesamiento", texto: "Los registros efectivos de Monitoreo pasan a Procesamiento por lote, con una aprobación antes de analizar." },
      { area: "Gráficos", texto: "El informe consolidado reúne varias bases en un documento, con una leyenda para cada actor." },
    ],
  },
  {
    version: "0.5.13",
    date: "2026-07-20",
    cambios: [
      { area: "Procesamiento", texto: "En Codificación asignas un mismo texto a varias categorías en una sola revisión." },
      { area: "Gráficos", texto: "La portada ACNUR lleva el título que elijas y la ficha técnica incluye el detalle territorial." },
      { area: "Inicio", texto: "Las pestañas se recorren con las flechas del teclado." },
    ],
  },
  {
    version: "0.5.12",
    date: "2026-07-17",
    cambios: [
      { area: "Inicio", texto: "Logo e ícono nuevos y un mismo estilo visual en todos los módulos, cada uno con su color." },
      { area: "Cálculo de muestra", texto: "El diseño del marco se organiza por facultad, y cada facultad decide sus propios criterios." },
      { area: "Formularios", texto: "La vista de filtros de opciones dibuja las relaciones entre listas." },
      { area: "Gráficos", texto: "Ficha técnica territorial ACNUR y un Excel que reúne la base principal con sus secciones repetidas." },
    ],
  },
  {
    version: "0.5.11",
    date: "2026-07-15",
    cambios: [
      { area: "Procesamiento", texto: "En Carga marcas qué registros son del estudio y dejas fuera las pruebas y el piloto." },
      { area: "Procesamiento", texto: "Validación genera un reporte metodológico con qué revisa cada regla, sobre quiénes y con qué resultado." },
      { area: "Monitoreo", texto: "PDF de avance telefónico para el cliente." },
      { area: "Formularios", texto: "El cuestionario se exporta a Word con la misma composición que el PDF." },
    ],
  },
  {
    version: "0.5.10",
    date: "2026-07-15",
    cambios: [
      { area: "Inicio", texto: "Cada tarjeta de módulo muestra en qué punto vas y qué sigue." },
      { area: "Cálculo de muestra", texto: "Las categorías se muestran tal como vienen en tu base, y Variables separa las columnas del estudiante de las del curso-horario." },
    ],
  },
  {
    version: "0.5.9",
    date: "2026-07-14",
    cambios: [
      { area: "Cálculo de muestra", texto: "Cálculo se ordena en diseño, parámetros por facultad y cobertura, y puedes trabajar dos escenarios a la vez." },
      { area: "Cálculo de muestra", texto: "Los cálculos largos se pueden cancelar." },
      { area: "Formularios", texto: "Mapa de lógica nuevo: conexiones en arco, minimapa y relaciones que se borran desde el mapa." },
    ],
  },
  {
    version: "0.5.8",
    date: "2026-07-13",
    cambios: [
      { area: "Procesamiento", texto: "Un Excel con varias hojas se carga como bases relacionadas, y cada sección repetida hereda el peso de la base principal." },
      { area: "Instalación", texto: "En Windows, la app ya no reinstala sus componentes en cada arranque.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.5.7",
    date: "2026-07-13",
    cambios: [
      { area: "Instalación", texto: "En Windows eliges la carpeta de instalación y se conserva al actualizar." },
      { area: "Instalación", texto: "Si una instalación anterior quedó incompleta, la app la repara sola.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.5.6",
    date: "2026-07-13",
    cambios: [
      { area: "Procesamiento", texto: "Carga, Validación y Analítica muestran cómo se relaciona la base principal con sus secciones repetidas." },
      { area: "Formularios", texto: "El mapa de lógica es más legible y las listas largas tienen buscador." },
    ],
  },
  {
    version: "0.5.5",
    date: "2026-07-10",
    cambios: [
      { area: "Inicio", texto: "Cada proyecto abre en un panel que resume el avance de cada módulo." },
      { area: "Procesamiento", texto: "Analítica pondera con pesos de diseño o por ajuste a totales, con una vista previa del efecto antes de aplicar." },
      { area: "Procesamiento", texto: "El libro de códigos sale en PDF en el orden del formulario, y el orden de las categorías se respeta en tablas y gráficos." },
      { area: "Procesamiento", texto: "Los formularios con secciones repetidas funcionan de la carga al informe." },
    ],
  },
  {
    version: "0.5.4",
    date: "2026-07-09",
    cambios: [
      { area: "Cálculo de muestra", texto: "Muestra de aulas explica cada fórmula y cada decisión del diseño paso a paso, y arma un paquete para sustentarlo." },
      { area: "Monitoreo", texto: "Los PDF de avance, el libro de códigos y el formulario en papel usan el estilo Pulso." },
      { area: "Procesamiento", texto: "Validación avisa cuando una regla apunta a datos que no existen en la base." },
    ],
  },
  {
    version: "0.5.3",
    date: "2026-07-07",
    cambios: [
      { area: "Formularios", texto: "Saltos, filtros de opciones, validaciones y cálculos se arman con asistentes, sin escribir la expresión." },
      { area: "Monitoreo", texto: "Vista nueva en el territorial para conciliar cada unidad de muestreo con su historial de ajustes." },
    ],
  },
  {
    version: "0.5.2",
    date: "2026-07-03",
    cambios: [
      { area: "Gráficos", texto: "La biblioteca de modelos de lámina parte de la plantilla real del estudio, y la vista previa funciona en la app instalada." },
      { area: "Gráficos", texto: "Antes de exportar ves qué láminas están incompletas." },
    ],
  },
  {
    version: "0.5.1",
    date: "2026-07-02",
    cambios: [
      { area: "Procesamiento", texto: "Un estudio de acreditación procesa varios actores, cada uno con su base de Kobo." },
      { area: "Monitoreo", texto: "Acreditación y encuestas telefónicas tienen su propia vista de seguimiento." },
      { area: "Gráficos", texto: "La app dice qué variables siguen sin graficar." },
    ],
  },
  {
    version: "0.5.0",
    date: "2026-06-30",
    cambios: [
      { area: "Inicio", texto: "Los proyectos abren más rápido y la pantalla de carga muestra el avance real." },
    ],
  },
  {
    version: "0.4.0",
    date: "2026-06-22",
    cambios: [
      { area: "Procesamiento", texto: "Carga trae los datos desde las plataformas y lee más variantes de archivos de SPSS y zip." },
      { area: "Procesamiento", texto: "Codificación importa categorías desde Excel, y la ficha técnica se exporta." },
    ],
  },
  {
    version: "3.4.2",
    date: "2026-06-18",
    cambios: [
      { area: "Monitoreo", texto: "El territorial reúne en un solo recorrido el avance, las incidencias y las decisiones de campo." },
      { area: "Inicio", texto: "Las pantallas principales se adaptan mejor a ventanas pequeñas." },
    ],
  },
  {
    version: "3.4.1",
    date: "2026-06-17",
    cambios: [
      { area: "Monitoreo", texto: "La revisión territorial distingue la asignación declarada de la conciliada, y acreditación muestra el avance por persona." },
    ],
  },
  {
    version: "3.4.0",
    date: "2026-06-17",
    cambios: [
      { area: "Monitoreo", texto: "Los reportes de avance se publican como páginas que el cliente consulta sin poder editar." },
      { area: "Procesamiento", texto: "Las respuestas de SurveyMonkey se cargan desde archivos, sin conexión." },
      { area: "Procesamiento", texto: "Las categorías de Codificación se exportan e importan entre proyectos." },
    ],
  },
  {
    version: "3.3.4",
    date: "2026-06-11",
    cambios: [
      { area: "Monitoreo", texto: "El territorial clasifica los registros en válidos, no válidos y por revisar." },
    ],
  },
  {
    version: "3.3.3",
    date: "2026-06-11",
    cambios: [
      { area: "Procesamiento", texto: "Carga trae las respuestas nuevas de SurveyMonkey sin reemplazar lo que ya trabajaste, y la codificación se vuelve a aplicar sola." },
      { area: "Monitoreo", texto: "Monitoreo publica sus salidas en Google Sheets sin tocar la hoja de campo." },
    ],
  },
  {
    version: "3.3.2",
    date: "2026-06-09",
    cambios: [
      { area: "Procesamiento", texto: "Codificación conserva las recodificaciones al volver al proyecto, y las opciones \"Otro\" se presentan limpias en las tablas." },
      { area: "Gráficos", texto: "Paletas y categorías siguen el orden del cuestionario." },
    ],
  },
  {
    version: "3.3.1",
    date: "2026-06-05",
    cambios: [
      { area: "Gráficos", texto: "El título de cada gráfico se mantiene igual en la vista previa, el PowerPoint y el Word, y los íconos se eligen al armar la lámina." },
    ],
  },
  {
    version: "0.3.3",
    date: "2026-06-05",
    cambios: [
      { area: "Gráficos", texto: "Los títulos automáticos son más útiles y los que escribiste se conservan." },
      { area: "Gráficos", texto: "Decides si las categorías en cero aparecen en las barras agrupadas." },
    ],
  },
  {
    version: "0.3.2",
    date: "2026-06-04",
    cambios: [
      { area: "Hojas de ruta", texto: "El PDF ya no corta la tabla de recorrido ni la monta sobre el pie de página.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.3.1",
    date: "2026-06-04",
    cambios: [
      { area: "Procesamiento", texto: "La lógica del formulario de una base se aplica a sus bases hermanas, y SurveyMonkey importa varias campañas a la vez." },
      { area: "Hojas de ruta", texto: "Piloto y campo real se preparan por separado." },
    ],
  },
  {
    version: "0.3.0",
    date: "2026-06-02",
    cambios: [
      { area: "Inicio", texto: "Ajustes reúne las conexiones con SurveyMonkey, Kobo y Google Sheets. Las claves quedan en tu equipo, nunca dentro del proyecto." },
      { area: "Inicio", texto: "El inicio presenta los módulos en tarjetas y dice en qué estado está el proyecto." },
    ],
  },
  {
    version: "0.2.9",
    date: "2026-05-27",
    cambios: [
      { area: "Procesamiento", texto: "Validación guía paso a paso la definición de transformaciones de limpieza." },
      { area: "Formularios", texto: "El editor conserva tus cambios y el punto donde estabas al reabrir el proyecto." },
    ],
  },
  {
    version: "0.2.8",
    date: "2026-05-25",
    cambios: [
      { area: "Gráficos", texto: "Un editor visual ajusta el contenido dentro de la lámina y propone paletas." },
    ],
  },
  {
    version: "0.2.7",
    date: "2026-05-22",
    cambios: [
      { area: "Cálculo de muestra", texto: "Módulo nuevo para diseñar la muestra, comparar escenarios y generar el reporte metodológico." },
    ],
  },
  {
    version: "0.2.6",
    date: "2026-05-15",
    cambios: [
      { area: "Instalación", texto: "Después de actualizar, la app abre la versión nueva sin mostrar pantallas de la anterior.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.2.5",
    date: "2026-05-15",
    cambios: [
      { area: "Hojas de ruta", texto: "Incorpora el marco del censo 2017 con cartografía y nivel socioeconómico." },
      { area: "Monitoreo", texto: "Tablero de campo con datos de Kobo y SurveyMonkey." },
      { area: "Procesamiento", texto: "Carga revisa que la base corresponda al formulario antes de incorporarla." },
    ],
  },
  {
    version: "0.2.4",
    date: "2026-05-10",
    cambios: [
      { area: "Formularios", texto: "Un lienzo propio para editar preguntas, secciones y listas de opciones, con ayudas guiadas." },
      { area: "Hojas de ruta", texto: "Más calles en el mapa de Lima y Callao." },
    ],
  },
  {
    version: "0.2.3",
    date: "2026-05-06",
    cambios: [
      { area: "Instalación", texto: "En Windows, instalar, actualizar o desinstalar ya no se detiene porque la app esté abierta.", tipo: "arreglo" },
    ],
  },
  {
    version: "0.2.2",
    date: "2026-05-06",
    cambios: [
      { area: "Instalación", texto: "Ante un error inesperado, la app muestra un mensaje que puedes copiar para pedir ayuda." },
    ],
  },
  {
    version: "0.2.1",
    date: "2026-05-06",
    cambios: [
      { area: "Instalación", texto: "Prosecnur se instala en Windows y macOS con todo lo que necesita, y se actualiza desde la propia app." },
      { area: "Instalación", texto: "Los archivos .pulso se abren con doble clic." },
    ],
  },
];

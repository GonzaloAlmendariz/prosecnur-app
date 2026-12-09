# Checklist: Material de campo en profundidad

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-09
Autoridad: pedido de Gonzalo del 2026-12-09: mejorar las funciones existentes, sumar las nuevas que hagan falta para
que el módulo sea más intuitivo, dinámico, elegante y profesional, unificar la identidad con los demás módulos y
validar cada flujo de la guía (capítulo 02 del libro y Sesión 2) recorriéndolo en la app real.

Recorrido: 37 capturas a 1440x900 de las cinco formas de campaña (correo, telefónica, territorial por cuotas,
territorial por manzanas y aulas), una por pestaña, con los proyectos de la práctica de la Sesión 2. Antecedente:
`checklist-revamp-material-campo-2026-12-08.md` (L1 a S10, cerrado).

## Tanda 1

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| F1 | Las fechas se escribían de seis maneras en el mismo módulo: "ju 10.12" (calendario), "do 6.12, 16:53" (aprobación), "06-12" (cortes), "10/12" (envíos), "29/10/2026" (muestra enviada), "11/11/2026 15:30" (seguimiento) | una docena de helpers locales | ☑ un solo formato de la app en `lib/formatoFecha.ts`: "10 dic", "jue 10 dic", "dom 6 dic, 16:53", "6 al 8 dic", "15 nov 2026"; los helpers de Material delegan en él. El hilo de identidad lo adopta en el resto de la app |
| F2 | Las secciones con una sola pestaña (telefónica Material, territorial Origen y Revisión, aulas) se pintaban sin el marco blanco ni el rail: otros márgenes y el título pegado al borde | `telefonica/CampanaTelefonicaShell.tsx`, `territorial/CampanaTerritorialShell.tsx`, `RecopiladoresShell.tsx` | ☑ el rail va siempre, como en el correo; el contenido queda en el mismo x en todas las secciones (captura de telefónica Material, cuotas Origen y Revisión) |
| F3 | En el Traspaso a Monitoreo, "Dónde lo lee" era texto: había que abrir Monitoreo y buscar la pestaña | `campanas/TraspasoAMonitoreo.tsx`, `campanas/destinoEnMonitoreo.ts` | ☑ cada lugar es un enlace a su pestaña de Monitoreo, buscado por su rótulo en el catálogo de Monitoreo; si el lugar no existe, queda como texto. Contrato `destinoEnMonitoreo.test.ts` |
| F4 | El correo decía que Monitoreo lo lee en "Avance › Correo", y el botón "Abrir Monitoreo" iba ahí: esa pestaña no existe (Correo está en Control) | `campanas/filasDelTraspaso.ts` | ☑ "Control › Correo" en las filas, el pie y el botón; el contrato pone en rojo un rótulo que no exista en Monitoreo |
| F5 | Base del supervisor sin formulario: "El proyecto no tiene un formulario cargado" sin camino para cargarlo | `supervision/SeccionesSupervision.tsx` | ☑ enlace "Abrir Formularios" |
| F6 | Calendario de envíos con días de dos letras ("lu", "ma") y cortes con "do 06-12" | `correos/modeloCalendarioDeEnvios.ts`, `telefonica/modeloCortes.ts` | ☑ "lun", "mar", "mié" en los dos calendarios |
| X1 | Monitoreo de acreditación esconde Control › Correo cuando el estudio no declara públicos con canal correo, aunque Material tenga una campaña de correo con contactos; el enlace desde Material cae en "Por resolver" sin decir por qué | Monitoreo (`catalogos/monitoreo.ts`, pestaña condicional) | ☑ arreglado en la rama de Monitoreo (commit b24381fb): la pestaña existe con audiencia de Mailchimp o con una campaña de correo no archivada |

## Tanda 2

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| P1 | Fichas del lote: ocho miniaturas en una fila (prototipo aprobado) y medio marco vacío debajo; la ficha elegida solo se notaba por el borde | `aulas/FichasDelLote.tsx`, `aulas/FichaElegida.tsx`, `aulas/modeloFichasDelLote.ts` | ☑ la fila de ocho se mantiene; debajo, la ficha elegida a 150 dpi con rol, curso, facultad, docente y la titular a la que reemplaza; anterior y siguiente recorren la lista filtrada y cambian de página. "Imagen de esta ficha" pasa al detalle |
| P2 | Operadores: "Carga 2" y "Carga 1" no dicen qué significan (proporción de casos dentro de la cuota) | `telefonica/OperadoresTelefonicos.tsx`, `telefonica/cargaDelOperador.ts` | ☑ "Carga doble", "Carga normal", "Media carga" con el significado en el título; barra con la parte del total ("18 % de los casos") |
| P3 | Aprobación del cliente: los hitos son una lista sin orden; el tipo del formulario siempre arrancaba en "HTML enviado" | `correos/AprobacionDelCliente.tsx`, `correos/pasosDeLaAprobacion.ts` | ☑ tres pasos (HTML al cliente, Correo de prueba, Aprobado) con fecha y estado; una observación posterior deja pendiente la aprobación; el formulario preselecciona el siguiente hito |
| P4 | Manzanas: Hoja de ruteo en blanco mientras lee Hojas de ruta | `territorial/HojasDeCampo.tsx` | ☑ no se reproduce: el blanco de la captura anterior fue una recarga del servidor de desarrollo a mitad de la lectura. Captura de `territorial_manzanas_practica` con la hoja completa |
| I1 | Aulas › Material › Tipos sin cabecera de pestaña (hilo de identidad) | `RecopiladoresShell.tsx` | ☑ cabecera como en el correo; el editor queda sin cabecera porque es lienzo, igual que el editor del correo |
| I2 | Aulas › Origen decía "sorteo del 16/8/2026"; la regla de redacción pide "selección aleatoria" (hilo de identidad) | `origen.ts`, `PlanSection.tsx`, `resembrado.ts`, `campanas/modeloRegistro.ts`, `correos/ReglasDeDestinatarios.tsx` | ☑ "selección aleatoria del 16 ago 2026" en Origen, el plan, el aviso de desfase y Rehacer el plan; el reparto de horarios del correo dice "asignado al azar". "Sorteo" queda solo en la Biblioteca de bloques, donde es el sorteo de un premio |
| I4 | "Volver a sortear" en Telefónica › Entrega › Asignación y "Sortear" en el grupo de control del correo (hilo de identidad) | `telefonica/RepartoPorCuota.tsx`, `correos/ReglaGrupoDeControl.tsx` y avisos territoriales | ☑ "Nueva asignación aleatoria"; grupo de control: "Elegir al azar", "Elegir de nuevo", "Falta elegir el grupo"; avisos territoriales y de aulas con "selección aleatoria" |
| I3 | Fichas del lote: miniaturas con el indicador de carga cuando la vista ya declara `data-audit-ready` (hilo de identidad) | `aulas/FichasDelLote.tsx` | ☑ es el contrato declarado en el archivo: la vista está lista con los marcos; cada miniatura lleva su `data-estado` y la rejilla `aria-busy`. Una captura de guía espera `aria-busy=false` |

## Barra de campaña y cifras (auditoría M1, M2 y M4)

Decisión de Gonzalo del 09-12: "Barra mínima y cifras una vez".

| N.° | Indicación | Dónde vive | Estado |
|---|---|---|---|
| B1 | La barra queda con Campañas, el nombre con su menú, las secciones centradas y Actualizar | `campanas/BarraDeCampana.tsx` (sin `origen` ni `estado`) | ☑ captura 1440 telefónica, aulas y territorial |
| B2 | "Marcar como cerrada" pasa al menú de la campaña, como primera opción con el nombre de la sección ("Marcar Origen como cerrada", "Reabrir Origen") | `campanas/MenuDeCampana.tsx`, `ControlDeCierre.tsx` (queda el tipo y `rotuloDeCierre`), test `MenuDeCampana.test.tsx` | ☑ captura del menú abierto |
| B3 | El chip de origen y el de lo que se entrega a Monitoreo van en la cabecera de la primera pestaña de cada sección, con el mismo material de chip | `CabeceraDeMaterial.tsx` (`origen`, `entrega`, `primera`), `styles/cabeceraDeMaterial.css`, los cuatro shells; test `CabeceraDeMaterial.test.tsx` | ☑ telefónica, aulas y territorial; supervisión solo con tests (las prácticas no traen campaña de supervisión) |
| B4 | La fila de cifras una vez: telefónica solo en Casos y Libro de barrido; aulas solo en Canales | `telefonica/CampanaTelefonicaShell.tsx`, `AccessSection.tsx` | ☑ captura de Casos, Status y Vinculación |
| B5 | Una tarjeta de cifra solo lleva número: fuera "Libro de barrido" (telefónica), "Canal" y "Estado" (aulas); el estado ya va como chip | `CampanaTelefonicaShell.tsx`, `AccesosTablero.tsx` | ☑ |
| B6 | A 1024 la barra cabe en una fila | `BarraDeCampana` mide igual que antes | ☑ captura territorial 1024x768 |
| B7 | Supervisión ahora lleva la cabecera de pestaña como las demás | `supervision/CampanaSupervisionShell.tsx` | ☑ tests |
| B8 | De paso: Zonas y cuotas abría con el panel bajado 160 px y la cabecera escondida | `territorial/CuotaPorUnidad.tsx` (compara con la zona anterior) | ☑ captura 1024 |
| B9 | De paso: el menú de la campaña alineaba sus opciones al centro y usaba "…" en "Renombrar", "Aplicar a las hermanas" y "Borrar" | `campanas.css`, `accionesDeCampana.ts`, `correos/ConfirmarBorrarCampana.tsx` | ☑ |

## Auditoría estética, P1 restantes

| N.° | Indicación | Dónde vive | Estado |
|---|---|---|---|
| M12 | Cronograma del correo con la cabecera de Supervisión › Cortes: sin barras grises en la esquina, el mes en el rótulo de la semana, "Hoy" marcado, rótulos a 13 px; la fecha del calendario académico con tinte de aviso y en la leyenda (antes se confundía con el fin de semana) | `correos/CronogramaDeEnvios.tsx`, `correos/cronograma.css` | ☑ captura 1440 de la práctica resuelta |
| M13 | Seguimiento sin conexión: el aviso de conexiones va una vez, bajo la cabecera, en las cuatro pestañas; sin Mailchimp no se pintan las cifras (todas decían "Sin leer"); Flujo de respuesta, que sin Mailchimp no tiene nada que mostrar, queda con un solo vacío centrado y "Abrir Conexiones". Prueba de horarios y Correo personal conservan los pasos que se pueden preparar sin conexión | `seguimiento/piezas.tsx` (`forma="vacio"`), `CabeceraDeSeguimiento.tsx`, `FlujoDeRespuesta.tsx`, test en `SeguimientoVista.test.tsx` | ☑ capturas de las cuatro pestañas |
| T9 | Pedido del hilo transversal: `?modo=supervision` sin `campana` abría la portada aunque el estudio tuviera su supervisión. Ahora abre la única (como correo, aulas, telefónica y territorial); con cero o varias, la lista. Además la supervisión lleva el rail y el marco de panel de las demás campañas | `campanas/redirecciones.ts`, `supervision/CampanaSupervisionShell.tsx`, test en `supervision.test.tsx` | ☑ capturas en demo_telefonico |
| I20 | Acuerdo con el hilo de identidad (ítem 20): el aviso "Bloque quitado" con "Deshacer" del editor del correo pasa al toast del kit; se borran `AvisoDeshacer.tsx` y sus reglas `rec-guia-toast` | `correos/CorreosEditor.tsx` (`toast.info` con acción, 6 s), `correos/correosGuia.css` | ☑ probado en la app: quitar un párrafo, "Deshacer" lo devuelve (9 a 8 a 9 bloques) |
| M3 | Cabecera de pestaña sin la frase de catálogo (criterio del kit del hilo de identidad, T1: "sin frase cuando el título ya dice qué es"), también en Seguimiento. La primera tarjeta que repetía el título de la pestaña lo pierde (queda como nombre accesible de la región): Status del barrido, Operadores, Libro de barrido, Traspaso a Monitoreo, Cortes de supervisión, Plantillas del equipo, Lista de prueba, Aprobación del cliente, Calendario de envíos, Códigos de resultado y Fichas del lote. En Seguimiento la tarjeta repetida no era la primera: se renombra ("Lectura de respuestas", "Destinatarios del correo personal") | `CabeceraDeMaterial.tsx` (sin `DETALLE_DE_PESTANA`), `seguimiento/`, once tarjetas | ☑ capturas de Operadores y Cortes; las acciones de la tarjeta quedan arriba a la derecha de la tarjeta, no en la cabecera de la pestaña (subirlas exige mover estado de cada vista: queda para otra tanda) |
| T7 | A 1024 la barra del correo pasaba a dos filas: la cabecera desbordaba 3 px por la zona de toque del menú "···". La cabecera ahora cede ancho antes de partir la barra (subtítulo y luego nombre con elipsis) | `campanas/barraDeCampana.css` | ☑ una fila a 1024x768 en correo, telefónica, territorial y aulas |
| M9 (parcial) | "Corte: martes 8 de diciembre, 9:13 p. m." pasa al formato único ("mar 8 dic, 21:13") | `seguimiento/modeloSeguimiento.ts` (`corteLegible`) en Flujo, Horarios y Correo personal | ☑; quedan los campos de fecha y hora nativos (M9, P2) |

## Auditoría estética, P2

| N.° | Indicación | Dónde vive | Estado |
|---|---|---|---|
| M27 | Plantillas del equipo (aulas): la tarjeta lateral "Traspaso a Monitoreo" repetía la pestaña siguiente y dejaba la lista en media columna. Queda un solo panel a todo el ancho; del lateral sobrevive solo el aviso de entrega desactualizada | `PlantillasDelEquipo.tsx`, `styles/plantillas-equipo.css` | ☑ tests de recopiladores |
| M18 | Operadores (telefónica): las tarjetas llenan la fila (cuatro por fila a 1440, antes quedaba un hueco a la derecha) y todas muestran sus cuotas, también con una sola | `telefonica/origen.css`, `telefonica/OperadoresTelefonicos.tsx` | ☑ captura 1440 de la práctica resuelta |
| M21 | Revisión › Hojas de conteo (territorial): con el reparto parejo, cuatro barras iguales se cambian por una línea ("4 unidades, 25 fichas cada una"); las barras quedan para repartos desiguales | `territorial/PaquetesDeCuotas.tsx` | ☑ captura 1440 |
| M23 | Entrega › Encuestador por zona: "Faltan por asignar" iba empujado al pie de la tarjeta (unos 90 px de hueco). Ahora va pegado a la rejilla y el equipo, que se desplaza dentro, tiene un mínimo de tres personas en vez de cinco: las dos tarjetas cierran a la altura del reparto | `territorial/tableroEntrega.css` | ☑ captura 1440, sin hueco |
| M3b | Secuela de M3: sin título, la tarjeta del Traspaso dejaba "Abrir Monitoreo" solo en una fila. La frase y el botón comparten la primera fila, alineados al borde de la tabla | `campanas/traspasoAMonitoreo.css` | ☑ medido: botón y tabla terminan en el mismo x, frase y botón en el mismo centro |
| M5 | Tarjetas de cifra: Contactos (rayita de acento y hueco entre cifra y nota) y Audiencia (cajas planas a 14 px) pasan a `CifrasEnTarjeta` del kit, el mismo dibujo que Seguimiento. En Audiencia se quita la caja "Audiencia elegida", que repetía el selector; si hay una guardada sin conexión, lo dice una línea | `correos/contactos/ResumenContactos.tsx`, `correos/AudienciaDeMailchimp.tsx`; reglas viejas borradas de `contactos.css` y `seguimiento.css` | ☑ capturas 1440 |
| M16 | Contactos: "100.0 %" con espacio (`formatoPorcentaje`); un solo botón de variables (el vacío remite a "Variables de control"); "Enlace personal" con borde gris como las demás; sin respuestas leídas no se pinta la columna Respondió (era una columna de rayas) | `correos/contactos/modeloContactos.ts`, `TableroDePerfil.tsx`, `ListaDeContactos.tsx`, `contactos.css`, tests | ☑ captura 1440 y tests |
| M14 | Reglas: una fila por regla con el mismo orden (nombre y descripción a la izquierda; estado e interruptor a la derecha; lo editable debajo, solo con la regla activa). "Fuera del envío" pasa de tabla de tres filas en cero a tres chips con su cuenta (aviso si es mayor que cero). Notas y avisos a tamaño de texto (eran de 11 a 12 px). "Siempre reciben" lleva su cuenta como estado | `correos/ReglasDeDestinatarios.tsx`, `ReglaSiempreReciben.tsx`, `reglasDeDestinatarios.css` | ☑ captura 1440 |
| M15 | Lista de prueba y Aprobación con el mismo reparto (mitad y mitad), así la vista previa sale a la misma escala; el pie de la vista previa cabe a 900 px de alto; "Quitar" en gris y rojo al pasar el cursor; columnas de la lista de prueba ajustadas para que "Quitar" no se corte | `correos/listaDePrueba.css`, `aprobacionDelCliente.css`, `previaDelCorreoGuardado.css`, `ListaDePrueba.tsx`, `AprobacionDelCliente.tsx` | ☑ capturas 1440 de las dos pestañas |
| M9 | Fechas: "6.12.2026 a las 10:17" de la semilla del grupo de control pasa al formato único ("dom 6 dic, 10:17"). Los campos de fecha y hora nativos (Aprobación, Envíos, Calendario académico, Cortes, Seguimiento) toman el idioma del sistema: no hay selector de fecha en el kit, y el arreglo de raíz es fijar el idioma es-PE en Electron, que es transversal | `correos/ReglaGrupoDeControl.tsx`; campos nativos derivados al hilo de identidad | ☑ texto; ⛔ campos nativos, bloqueado: cambio de escritorio fuera del módulo, propuesto al hilo de identidad (se comprobó: `components/` de main no tiene selector de fecha y `desktop/main.cjs` no fija `lang`). Respuesta del hilo: `components/CampoFecha.tsx` llega con el PR 40 y cubre los `type="date"` de Aprobación, Calendario académico, Envíos, Seguimiento y Cortes; se adopta cuando el PR 40 entre a main. Los `datetime-local` y `time` siguen pendientes del idioma de Electron |
| M17 | Calendario de envíos: al menos cinco semanas (lo que ocupa un mes; con dos semanas de envíos quedaba media pantalla vacía), hoy con el número en una pastilla del tono del módulo en vez del marco de 2 px, el mes solo en el día 1 y en la primera celda; el detalle del día se abre al elegir un día o un envío (la lista de la derecha ya dice fecha y estado) | `correos/modeloCalendarioDeEnvios.ts` (`SEMANAS_MINIMAS`), `CalendarioDeEnvios.tsx`, `calendarioDeEnvios.css`, test | ☑ captura 1440 y test |
| M19 | Libro de barrido: las cinco opciones sueltas pasan a tres grupos rotulados en una fila ("Orden y filtro", "Columnas", "Desplegables"); la frase del libro y "Generar y subir a Drive" comparten la primera fila (secuela de M3, como el Traspaso) | `telefonica/HojaBarrido.tsx`, `telefonica/libro.css`, `campanas/traspasoAMonitoreo.css` | ☑ captura 1440; medido: los tres grupos en una fila y el botón termina en el borde de la tabla |
| M22 | Códigos de resultado: un fijo ya no lleva un interruptor apagado (parecía roto) sino "Siempre", con la nota de por qué. El rótulo de los fijos sigue editable porque el motor lo permite (`editable` del formato) | `territorial/TablaDeCodigos.tsx`, `revisionTerritorial.css`, test | ☑ tests |
| M8b | "Sorteo" que quedaba en avisos visibles: grupo de control ("cambiaron después de elegir el grupo"), errores del backend del grupo de control y de la prueba de horarios ("ya se eligió", "ya se asignaron al azar", "elígelo de nuevo") y la nota de exportación ("personas elegidas al azar"). "Sorteo" en la biblioteca de bloques del correo se queda: ahí es el sorteo de un premio, no la selección | `correos/ReglaGrupoDeControl.tsx`, `api/R/collection_mail_reglas.R`, `collection_mail_prueba_horario.R`, `collection_mail_export.R` | ☑ testthat: mail-reglas (66), mail-reglas-router (6), mail-export (85), mail-seguimiento (105), errors-registry, sin fallos |
| M24 | Columna de código en Códigos de resultado: se mantiene el código completo, porque es el valor que recibe la plataforma; acortarlo lo haría distinto del que se carga | sin cambio | ☑ decidido, sin cambio |

## Pasada fina medida (mejoras-finas.md, sección Material de campo)

| N.° | Indicación | Dónde vive | Estado |
|---|---|---|---|
| F1 (M6) | El correo terminaba en x 1383 y las demás campañas en 1398: el contenedor de las pestañas del correo reservaba un segundo canal de barra. Ahora la pestaña de adentro es la única dueña del scroll | `styles/recopiladores-shell.css` (`.rec-correo-pestanas`) | ☑ medido: cabecera y tarjeta terminan en 1398 en Reglas |
| F2 | La primera tarjeta quedaba a 12 px de la cabecera en correo y aulas y a 28 px en telefónica y territorial. Ahora a 16 px en todas | `styles/recopiladores-shell.css` (`.rec-cabecera-pestana`) | ☑ medido en correo, telefónica y aulas: 16 px |
| F3 | Contactos: cabecera de tabla como la del kit (antes 13/600, las demás 11/600); títulos de tarjeta como `.pulso-panel-title`; "Todas las columnas" con el interruptor pequeño del resto | `correos/contactos/contactos.css`, `ListaDeContactos.tsx` | ☑ tests |
| F4 | Asignación a operadores: Carga y Reparto, lado a lado, cierran a la misma altura (terminaban en 780 y 802) | `telefonica/asignacion.css` | ☑ medido: las dos en 791 |
| B17 | Direcciones de panel del correo que "no abrían nada": se comprobó que `correo-envios`, `correo-identidad`, `correo-destinatarios` y `correo-revision` abren su pestaña del inspector (también sin `seccion`, la redirección lleva al editor) y `nueva-campana` abre su diálogo en la lista. La auditoría las abrió fuera de una campaña de correo | sin cambio | ☑ comprobado con la dirección en la práctica resuelta |
| B14 | Campañas hermanas sin botón de cierre: lleva el de los demás diálogos del módulo | `correos/AplicarAHermanas.tsx` | ☑ captura |
| B18 | Popover de variables de Contactos: interruptor del kit, "Cancelar" como botón secundario, "Guardando" sin puntos suspensivos | `correos/contactos/SelectorDeVariables.tsx` | ☑ captura |
| F5 | Los diálogos del módulo (montados fuera de la página) tenían los interruptores en el azul de la app: llevan el verde del módulo, como en la página | `styles/recopiladores-shell.css` | ☑ medido en Campañas hermanas |
| B13 | Borrar campaña: lo que se pierde en una caja neutra (era recuadro ámbar con franja lateral); el paso final con el botón rojo relleno del kit (`confirm`), el primero sigue con contorno; botón de cierre como los demás diálogos; "Borrando" sin puntos suspensivos. La confirmación común del kit para toda la app queda en el hilo transversal | `correos/ConfirmarBorrarCampana.tsx`, `correos/correosCampanas.css` | ☑ captura del primer paso y tests |
| M28 | Paquetes de cuotas: se quitó la línea que explicaba que el paquete por distrito no aplica (repetía lo que ya dice la tabla) | `territorial/PaquetesDeCuotas.tsx` | ☑ test y captura de Revisión |
| M29 | Rótulos editables de los códigos fijos: cubierto por M22 ("Siempre" en lugar del interruptor apagado); el rótulo sigue editable a propósito, porque es el texto que ve el encuestador | sin cambio | ☑ decidido |
| M31 | Lista del equipo en Encuestador por zona: sombra al pie cuando hay más nombres debajo, en vez de cortar sin aviso. Los colores de cada persona ya salen de tokens (acento y tonos de módulo), no se tocan | `territorial/tableroEntrega.css` | ☑ captura |
| F6 | Tarjetas de operador con el radio de tarjeta del kit (tenían 12 px) | `telefonica/origen.css` | ☑ tests |

## Guía (capítulo 02 y Sesión 2)

| # | Qué cambia en la guía | Láminas o páginas | Estado |
|---|---|---|---|
| G1 | Telefónica y territorial con el rail en todas las secciones: cambia el marco de cada captura | Sesión 2: 99, 101, 104, 106, 109, 112, 115, 118 a 130; capítulo 02: secciones de telefónica y territorial | ☐ se recaptura al cerrar la tanda 3, para no rehacer dos veces |
| G2 | Fechas con el formato único ("jue 10 dic", "dom 6 dic, 16:53") | 68, 71, 78 y sus figuras del capítulo | ☐ igual |
| G3 | Aprobación por pasos, Traspaso con enlaces, ficha elegida en grande | 78, 91, 138 y sus figuras | ☐ igual |
| G4 | "Selección aleatoria" y "Elegir al azar" en vez de "sorteo" | 24 (captura y texto de specs7.py), 135; textos_libro_3.py | ☐ igual |
| G6 | Cronograma del correo y Seguimiento sin conexión | Sesión 2: láminas del cronograma y del seguimiento; capítulo 02, figuras del correo | ☐ igual |
| G5 | Barra mínima: toda lámina y figura con la barra de una campaña aulas, territorial o telefónica, y las que mencionan "Marcar como cerrada" | Sesión 2 y capítulo 02 enteros | ☐ igual |

Leyenda: ☐ pendiente, ◐ en curso, ☑ hecho y verificado con captura, ⛔ bloqueado por decisión.

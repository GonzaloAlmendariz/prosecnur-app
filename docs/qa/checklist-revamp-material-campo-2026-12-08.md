# Checklist: revamp visual de Material de campo

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-08
Autoridad: pedido de Gonzalo del 2026-12-08: "un profundo revamp visual [...] sobre todo me preocupa Material de
campo, que aún se ve sumamente feo, vacío y poco imaginativo en la app cuando lo comparas con el editor de PPT,
Monitoreo o el editor de formularios".

Auditoría: 50 capturas reales a 1440x900 de las cinco formas de campaña (telefónica, correo, territorial por cuotas,
territorial por manzanas y aulas), una por pestaña, con proyectos de práctica de la Sesión 2 y el proyecto de
auditoría. Referencias de calidad: Monitoreo telefónico (barra con modo y corte, cabecera de pestaña con ícono) y el
editor de formularios.

Lectura general: aulas, territorial por cuotas y territorial por manzanas están densas y se ven bien. Lo que se ve
pobre es la entrada al módulo (la lista de campañas), la telefónica, el correo hasta Entrega y los estados de carga.
El problema común es la composición: una tarjeta chica a la izquierda de un marco ancho y el resto en blanco.

| # | Hallazgo | Dónde vive | Gravedad | Estado |
|---|---|---|---|---|
| L1 | La lista de campañas, que es la portada del módulo, muestra una tarjeta de 440 px a la izquierda y el resto de la página vacío; con una sola campaña es lo primero que se ve y lo más pobre | `campanas/ListaDeCampanas.tsx`, `TarjetaDeCampana.tsx`, `listaDeCampanas.css` | **feo** | ☑ tarjeta con cifras (envíos y bloques, titulares y reemplazos) y barra de avance; a lo ancho pasa a tres columnas (captura 1440, 1366 y 1024) |
| L2 | La tarjeta de la campaña territorial pinta Origen, Material, Revisión y Entrega en gris aunque la muestra está recibida y 98 de 100 titulares tienen encuestador (C5: el avance no dice la verdad) | `TarjetaDeCampana.tsx`, `resumenDelInicio.ts` | **engaña** | ☑ la barra de etapas solo marca las secciones cerradas a mano (`secciones_cerradas`), no el avance; el avance real va ahora en las cifras: "98 de 100 titulares con encuestador" |
| L3 | Mientras carga la lista solo se ve "Leyendo las campañas" en una página vacía | `ListaDeCampanas.tsx` | menor | ☑ silueta de la lista (`SiluetaDeCampanas`) con título y dos tarjetas en la misma rejilla |
| B1 | El correo arma su barra distinto de las otras cuatro formas: en Origen, Material, Revisión y Entrega las secciones van solas en la barra y la miga de la campaña baja al contenido; en Seguimiento la miga sí va en la barra | `campanas/CampanaCorreoShell.tsx` (comentario: pedido de Gonzalo del 2026-10-20) | **incoherente** | ☑ Gonzalo eligió "Unificar la barra" (08-12): el correo usa `BarraDeCampana` como las demás |
| B2 | Pestañas que solo dicen "Sin vista propia": Origen > Cruce con otros estudios y Entrega > Audiencia de Mailchimp (esta manda a Seguimiento) | `CampanaCorreoShell.tsx` (`SIN_VISTA`), `correos/navegacionCorreo.ts` | **vacío** | ☑ Gonzalo eligió "Audiencia a Entrega, quitar Cruce" (08-12): Entrega > Audiencia elige la audiencia del estudio; Seguimiento la muestra y enlaza ahí |
| B3 | Las pestañas no dicen en qué sección y pestaña está uno: Monitoreo y Seguimiento abren con "Sección / Pestaña" e ícono, el resto de Material no | pestañas de `telefonica/`, `correos/`, `territorial/`, `aulas` | incoherente | ☑ `CabeceraDeMaterial` (sobre `TabHeading`) en todas las pestañas salvo editor y catálogo, que traen la suya; la mesa ya no se monta bajo la cabecera |
| B4 | Los estados de carga dejan el marco en blanco: Manzanas > Origen ("Hojas de ruta leyendo") y Aulas > Origen ("Sin plan de recolección") | `territorial/`, `OrigenSection.tsx` | menor | ☑ las dos ya pintan "Leyendo" en el cuerpo; lo falso era el estado de la barra de aulas, que decía "sin plan de recolección" mientras leía: ahora dice "leyendo" |
| T1 | Telefónica repite la franja de 4 cifras (Casos de muestra, Respaldo, Teléfonos por caso, Libro de barrido) en todas las pestañas de Origen | `telefonica/CampanaTelefonicaShell.tsx`, `SeccionesTelefonicas.tsx` | sobra | ☑ solo en Origen y Material |
| T2 | Origen > Operadores: cuatro chips y un campo de alta sobre una pantalla vacía | `telefonica/OperadoresTelefonicos.tsx` | **vacío** | ☑ tarjeta por operador con casos, carga y cuotas del reparto real (`apiMaterialTelefonicaReparto`) |
| T3 | Libro de barrido: la línea "Sin Sheets" se ve cruda y las filas esqueleto confunden | `telefonica/LibroDeBarrido.tsx` | menor | ☑ bloque propio "Sin Google Sheets, en Excel" con su rótulo y separador; las filas grises de la vista previa las explica la leyenda ("Base del cliente"), sin cambio |
| T4 | Supervisión > Cortes: un corte en una línea de tiempo y el resto vacío | `telefonica/CortesDeSupervision.tsx`, `CronogramaDeCortes.tsx` | **vacío** | ☑ revisado en captura: con el detalle del corte debajo la pestaña llena el marco a 1440x900; no hizo falta cambio |
| C1 | Origen > Contactos: hueco grande bajo las cifras, al lado del panel de enlace | `correos/contactos/ContactosVista.tsx` | feo | ☑ resumen, perfil y lista a la izquierda, enlace a la derecha |
| C2 | Origen > Reglas: lista larga de formularios sin agrupar | `correos/ReglasDeDestinatarios.tsx` | menor | ☑ desde 1200 px las reglas van de a dos bajo "Fuera del envío" y la tarjeta cabe en la pantalla; además el rótulo "Porcentaje" quedaba pisado por su selector |
| C3 | Revisión > Lista de prueba y Aprobación: tarjetas chicas arriba y el resto del marco vacío | `correos/ListaDePrueba.tsx`, `AprobacionDelCliente.tsx` | **vacío** | ☑ las dos pestañas muestran el correo a la derecha, en computadora o celular |
| C4 | Entrega > Calendario: el calendario ocupa media pantalla, el día elegido sale vacío y las fechas mezclan "7.12" con "8" | `correos/CalendarioDeEnvios.tsx` | feo | ☑ fechas "7 dic", detalle del día y lista de envíos de la campaña en la columna derecha |
| C5 | Seguimiento: "Falta conectar Mailchimp. Falta conectar SurveyMonkey. Se arregla en Configuración › Conexiones." en texto rojo suelto, repetido en cada pestaña y sin botón | `seguimiento/piezas.tsx`, `modeloSeguimiento.ts` | feo | ☑ aviso con botón "Abrir Conexiones" |
| R1 | Cuotas > Revisión: las miniaturas de las hojas de conteo salen cortadas e ilegibles | `territorial/` (revisión por cuotas) | menor | ☑ miniaturas de 260 px como mínimo (antes 180): cuatro por fila a 1440 y se leen las celdas |
| R2 | Cuotas y Manzanas > Material > Códigos: la tabla queda arriba y el marco vacío debajo | `territorial/` (códigos de resultado) | menor | ☑ revisado en captura: con los 10 códigos la tabla llena el marco a 1440x900; el hueco solo queda en 1710x1107 y no hay qué poner ahí, sin cambio |

## Segunda pasada (08-12, 14:11)

Pedido de Gonzalo: más orden, mejores márgenes y mejor estética; el editor HTML del correo es el estándar que los
demás editores de Material deben alcanzar, y él mismo puede seguir mejorando.

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| S1 | La ficha de aulas listaba los bloques sin ícono, con filas de 52 px, un punto con leyenda y un selector "Añadir bloque…"; el correo usa ícono por tipo, rótulo y resumen, y un "+" en la cabecera | `editor/OutlineDeCara.tsx`, `editor/iconosDeBloque.ts`, `editor/editor.css` | ☑ misma gramática que el correo: ícono de 22 px, resumen o "Lo llena cada unidad"/"Texto fijo", alerta roja cuando el bloque tiene problema, "+" con menú de los tipos que se pueden sembrar; sin leyenda (la fila lo dice). Captura 1440, 1366 y 1024, y el menú abierto |
| S2 | El rótulo de la cara decía "Frente · Ficha de campo" | `editor/EditorDeMaterial.tsx` | ☑ "Ficha de campo, frente" |
| S3 | 41 separadores "·" pintables en 29 archivos del módulo (barra del correo, envíos, revisión, exportar, secciones guardadas) | `correos/*`, `editor/modeloEditor.ts`, `aulas/plantilla.ts`, `supervision/` | ☑ coma, dos puntos o paréntesis según el caso ("Invitación (10/12)", "Para Mailchimp: Recordatorio 1"); la barra usa una línea fina. El contrato `puntoMedio.contract.test.ts` queda en cero |
| S4 | En la lista del correo los bloques fijos (asunto, cabecera, pie) y los movibles tenían sangrías distintas | `correos/correosCapa.css` | ☑ todas las filas dejan el hueco de la manija: los íconos quedan en una columna |
| S5 | Plantillas reales, plegado, apretaba el nombre de la plantilla al lado del rótulo y lo cortaba | `correos/correosColumna.css` | ☑ el nombre va en su propia línea |
| S6 | Los paneles de impresión del territorial repetían el nombre de la pestaña ("Ficha por UMP", "Hoja de zona"…) con ícono | `territorial/FichaPorUmp.tsx`, `CatalogoTerritorial.tsx`, `HojasDeCampo.tsx`, `HojaDeConteoPorZona.tsx` | ☑ todos se titulan "Impresión de la ficha" o "Impresión de la hoja" |
| S7 | Ficha por UMP: tres baldosas partían su rótulo en tres líneas y el PDF de prueba quedaba empujado al fondo y cortado a 900 px | `territorial/ficha.css` | ☑ las cifras van como lista (cifra y qué cuenta) y la prueba sigue a las acciones, separada por una línea |
| S8 | Ruteo y consolidados pedían las columnas antes de elegir la UMP; la ficha, al revés | `territorial/HojasDeCampo.tsx` | ☑ el mismo orden en todas: UMP, opciones de la hoja, generar |
| S9 | Accesos > Canales: "Así se ve el enlace de un aula" y "Qué se puede hacer" | `aulas/EnlaceDeAula.tsx`, `AccessSection.tsx` | ☑ "Vista previa del enlace de un aula" y "Capacidad del canal" |
| S10 | El editor de correo guarda solo, como el editor de PPT, y Ctrl+S o Cmd+S lo deja guardado de forma definitiva (pedido de Gonzalo, 08-12 15:30) | `correos/useCorreos.ts`, `BarraDelCorreo.tsx`, `CorreosEditor.tsx` | ☑ guardado automático a los 2 s del último cambio (la espera de `useGraficosAutosave`); la barra dice "Sin guardar", "Guardando…" o "Guardado" y solo ofrece "Guardar" si el automático falló; guardar el proyecto vacía antes el correo pendiente (`registerPendingFlush`); en el navegador Ctrl+S guarda el correo. Probado en la app: un PUT a los 1.99 s, ninguno sin cambios; `autoguardadoCorreo.test.tsx` |

Leyenda: ☐ pendiente, ◐ en curso, ☑ hecho y verificado con captura, ⛔ bloqueado por decisión.

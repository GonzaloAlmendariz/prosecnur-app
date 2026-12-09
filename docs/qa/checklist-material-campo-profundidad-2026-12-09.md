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

## Guía (capítulo 02 y Sesión 2)

| # | Qué cambia en la guía | Láminas o páginas | Estado |
|---|---|---|---|
| G1 | Telefónica y territorial con el rail en todas las secciones: cambia el marco de cada captura | Sesión 2: 99, 101, 104, 106, 109, 112, 115, 118 a 130; capítulo 02: secciones de telefónica y territorial | ☐ se recaptura al cerrar la tanda 3, para no rehacer dos veces |
| G2 | Fechas con el formato único ("jue 10 dic", "dom 6 dic, 16:53") | 68, 71, 78 y sus figuras del capítulo | ☐ igual |
| G3 | Aprobación por pasos, Traspaso con enlaces, ficha elegida en grande | 78, 91, 138 y sus figuras | ☐ igual |
| G4 | "Selección aleatoria" y "Elegir al azar" en vez de "sorteo" | 24 (captura y texto de specs7.py), 135; textos_libro_3.py | ☐ igual |

Leyenda: ☐ pendiente, ◐ en curso, ☑ hecho y verificado con captura, ⛔ bloqueado por decisión.

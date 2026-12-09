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
| X1 | Monitoreo de acreditación esconde Control › Correo cuando el estudio no declara públicos con canal correo, aunque Material tenga una campaña de correo con contactos; el enlace desde Material cae en "Por resolver" sin decir por qué | Monitoreo (`catalogos/monitoreo.ts`, pestaña condicional) | derivado al hilo de Monitoreo (09-12) |

## Por revisar en la tanda 2

| # | Hallazgo | Dónde vive | Estado |
|---|---|---|---|
| P1 | Fichas del lote: ocho miniaturas en una fila (prototipo aprobado) y medio marco vacío debajo a 1440x900 | `aulas/FichasDelLote.tsx`, `piezasDeAulas.css` | ☐ |
| P2 | Operadores: "Carga 2" y "Carga 1" no dicen qué significan (proporción de casos dentro de la cuota) | `telefonica/OperadoresTelefonicos.tsx` | ☐ |
| P3 | Aprobación del cliente: los hitos son una lista; el panel izquierdo queda vacío bajo dos tarjetas | `correos/AprobacionDelCliente.tsx` | ☐ |
| P4 | Manzanas: Hoja de ruteo en blanco mientras lee Hojas de ruta | `territorial/HojasDeCampo.tsx` | ☐ revisar sin recarga de por medio |

Leyenda: ☐ pendiente, ◐ en curso, ☑ hecho y verificado con captura, ⛔ bloqueado por decisión.

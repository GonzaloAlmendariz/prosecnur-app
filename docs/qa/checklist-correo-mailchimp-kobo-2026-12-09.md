# Checklist: envío por Mailchimp con encuesta en Kobo, sin salir de la app

Autoridad: Pedido de Gonzalo (2026-12-09); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-09

Pedido: que un analista arme una campaña de correo de Mailchimp con enlace personal a Kobo,
para una audiencia nueva que no está en Mailchimp, sin scripts ni ayuda técnica. Decisión del 2026-12-09: la app no
envía ni programa (ADR 0110 §2); crea los borradores y muestra si quedaron programados o enviados.

| # | Tropiezo del recorrido | Dónde vive el arreglo | Estado |
|---|---|---|---|
| 1 | La clave de Mailchimp solo se pegaba en Configuración | Paso 1, `ruta/PasoConexion.tsx` (prueba la clave antes de guardarla) | hecho |
| 2 | Conectar Kobo también obligaba a ir a Configuración | `ruta/ConectarKobo.tsx`, dentro del paso 5 y de `contactos/EnlaceDeEncuesta.tsx` | hecho |
| 3 | No se podía crear una audiencia: había que hacerlo en Mailchimp | Paso 2, `POST /mail-sync/audiences` (`collection_mail_mailchimp_ruta.R`); el tope del plan dice que se use una existente con etiqueta | hecho |
| 4 | El campo oculto `t` de Kobo era conocimiento técnico | Paso 5: revisa el formulario y, si falta, da la fila exacta del XLSForm | hecho |
| 5 | Permitir respuestas sin sesión exigía entrar a Kobo | Paso 5, botón que llama `POST /mail-contacts/kobo-anonimo` | hecho |
| 6 | Los pasos estaban repartidos en cinco secciones | Pestaña Entrega › Envío por Mailchimp (`ruta/EnvioPorMailchimp.tsx`), 8 o 9 pasos con su estado | hecho |
| 7 | La app no recordaba cargas ni borradores | `mail_seguimiento$ruta` en el .pulso (`.mruta_registrar_carga`, `.mruta_registrar_borrador`) | hecho |
| 8 | El remitente vivía solo en el navegador | `mail_seguimiento$remitente` en el .pulso (`PUT /mail-sync/remitente`) | hecho |
| 9 | Nueva campaña decía "la audiencia va aparte, en CSV" | `correos/dialectos.ts` | hecho |
| 10 | "Etiquetas sin columna en la audiencia: ENLACE" no decía qué hacer | `.mruta_detalle_bloqueo`: dice el campo y que se asigna en Personas, con botón | hecho |
| 11 | Personas pide columna para el enlace que la app genera | Hilo de plantillas (PR 45), avisado | derivado |
| 12 | No se veía si el borrador quedó programado o enviado | Paso 8 lee `GET /campaigns/{id}` de Mailchimp | hecho |
| 13 | No se revisaba si el correo de respuesta es de un dominio verificado | Paso 3 lee `GET /verified-domains` | hecho |
| 14 | Lista cambiada después de subir: nadie lo notaba | Huella de la lista y los enlaces; paso 7 avisa y pide subir de nuevo | hecho |

Entrega › Audiencia de Mailchimp se reemplaza por el paso 2 (borrados `AudienciaDeMailchimp.tsx` y su test; la
dirección vieja `pestana=audiencia` abre la pestaña nueva). El paso abierto no va en `foco`: en la campaña de correo
el foco es el bloque del editor y `useCampanaDelFoco` lo reescribe.

## Falta probar con la cuenta real (no hay Mailchimp ni Kobo en la nube)

- Crear una audiencia nueva con el pie completo; qué responde Mailchimp con el plan gratuito lleno (texto del tope).
- `GET /verified-domains` con un dominio verificado y otro sin verificar.
- Estado del borrador tras pulsar Schedule y tras Send (save, schedule, sent).
- Permitir respuestas sin sesión en un formulario de Kobo propio y en uno compartido (403 esperado).
- Carga de 100+ contactos con etiqueta de público y grupo de control; volver a subir tras cambiar la lista.

## Verificación

- R: `test-mail-mailchimp-ruta.R` (11 tests, sin red), más los de mailchimp, kobo, errors-registry y namespace.
- Front: `ruta/modeloRuta.test.ts` (15), navegación y manifiesto; typecheck.
- Capturas 1440 y 1024 de la pestaña con la práctica, en la carpeta del proyecto (fuera del repo).

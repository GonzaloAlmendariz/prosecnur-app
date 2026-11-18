# ADR 0150: "Quién respondió" también se lee desde Kobo

Estado: Aceptado

Implementacion: Implementado (2026-11-18, backend y frontend)

Fecha: 2026-11-18

Fecha de decision: 2026-11-18 (Gonzalo pidió el diseño: "si se podría hacer de la misma forma en kobo con actualización
de tag y todo"; y lo aprobó: "Aprobado, empieza")

Extiende: [ADR 0110](0110-material-de-campo-se-conecta-y-escribe-correos-para-mailchimp.md) (correos para Mailchimp) y
[ADR 0112](0112-los-contactos-de-una-campana-de-correo-viajan-en-el-pulso.md) (token del enlace personal y quién
respondió).

## Contexto

Una campaña de correo funciona hoy así:

1. Mailchimp envía. Cada persona recibe su enlace al recopilador web de SurveyMonkey con `?t=<token>`
   (`collection_mail_enlace.R`).
2. SurveyMonkey guarda `t` como variable personalizada de la respuesta.
3. "Actualizar quién respondió" lee las respuestas de SurveyMonkey, cruza el token con el correo, pone la etiqueta
   "Respondió" en la audiencia de Mailchimp y, si se pide, archiva (`collection_mail_mailchimp.R`,
   `collection_mail_seguimiento.R`).
4. El recordatorio sale al segmento sin esa etiqueta (`collection_mail_mailchimp_borrador.R`).

SurveyMonkey interviene solo en el paso 3. La audiencia, las etiquetas, los borradores, el archivado y la lectura de
envíos en Monitoreo son de Mailchimp. Si la encuesta está en Kobo, hoy la app avisa que no se sabrá quién respondió y el
recordatorio se manda a todos.

Kobo no envía correos, así que el otro camino, el del correo enviado desde SurveyMonkey
(`collection_mail_export_sm.R`, `contactos_surveymonkey.csv`), no tiene equivalente y queda fuera de este ADR.

## Decisión

### 1. La campaña declara la plataforma de su encuesta

El enlace de la campaña (`store$enlace`) gana `plataforma`: `surveymonkey` o `kobo`. Se deduce del enlace pegado
(`surveymonkey.<tld>/r/` o un servidor Enketo: `ee.kobotoolbox.org`, `ee-eu.kobotoolbox.org` o el servidor Kobo
configurado en Conexiones) y se puede corregir a mano, porque un servidor Kobo propio tiene cualquier dominio. Un
enlace guardado sin `plataforma` es de SurveyMonkey, así que los `.pulso` existentes no cambian.

### 2. El enlace personal en Kobo precarga un campo del formulario

Enketo llena un campo del formulario desde la URL con `d[/<raíz>/<campo>]=<valor>`. El enlace personal de Kobo es:

```
https://ee-eu.kobotoolbox.org/x/<id>?d%5B%2F<uid>%2Ft%5D=<token>
```

- El formulario necesita un campo `t` de tipo `hidden` (o el nombre que declare la campaña, como hoy con la variable de
  SurveyMonkey). El campo viaja en cada envío y aparece en la base.
- `<raíz>` es el nodo raíz de la instancia del XForm, que en Kobo es el uid del formulario (comprobado). La app lo lee
  del XForm (`/api/v2/assets/<uid>.xml`) al elegir la encuesta y lo guarda en `store$enlace$raiz`, para no depender de
  esa convención.
- La app escribe los corchetes y la barra ya codificados (`%5B`, `%2F`, `%5D`). Enketo los acepta igual (comprobado) y
  así el enlace no depende de cómo los trate Mailchimp.
- El formulario tiene que aceptar envíos sin iniciar sesión. Un formulario nuevo de Kobo pide usuario y contraseña, y
  quien abre el correo no los tiene.
- El token es el mismo de hoy: 10 caracteres `[A-Za-z0-9]`, de la persona y no del enlace. Cambiar de plataforma
  conserva los tokens y solo reescribe la columna `enlace_encuesta`.
- Se recomienda el enlace "en línea, una vez por persona" (`/single/`) o el enlace en línea (`/x/`). El enlace sin
  conexión guarda borradores en el navegador y retrasa el envío.

### 3. Una lectura de respuestas por plataforma, con salida común

`.mc_sync_run` deja de leer SurveyMonkey directamente y pide a un lector las respuestas de la encuesta como una tabla
común:

| columna | SurveyMonkey | Kobo |
|---|---|---|
| `token` | valor de la variable personalizada (`.mc_response_token`) | valor del campo `t` del envío |
| `estado` | `completed` o `partial` | siempre completa: Kobo guarda solo envíos terminados |
| `fecha` | `date_modified` | `end` del formulario si existe; si no, `_submission_time` (UTC) |

El cruce con la campaña, los conteos, la etiqueta "Respondió", el archivado, la marca en los contactos y la hora de la
completa para la prueba de horarios siguen iguales, porque trabajan sobre esa tabla.

El lector de Kobo vive en un archivo nuevo (`collection_mail_respuestas_kobo.R`) y usa el cliente existente
(`kobo_api_fetch_all_asset_data`) con el token y el servidor de la conexión Kobo. El de SurveyMonkey se extrae del código
actual sin cambio de comportamiento.

### 4. El chequeo previo se hace contra el formulario

`collection_mail_mailchimp_check` hoy compara la variable con las variables personalizadas de SurveyMonkey. Para Kobo
compara el nombre del campo con los campos del formulario desplegado y además revisa que sea `hidden` o de texto, que
esté en la raíz (no dentro de un grupo ni de un repeat, porque la ruta del enlace cambiaría), que la raíz del XForm
coincida con la guardada en la campaña y que el formulario acepte envíos sin iniciar sesión (permiso `add_submissions`
de `AnonymousUser` en `/api/v2/assets/<uid>/permission-assignments/`). La app no cambia ese permiso por su cuenta: el
aviso dice dónde activarlo en Kobo. Cada fallo dice la causa y el arreglo, como hoy.

Cuando el formulario se arma en Formularios de la app, el editor puede agregar el campo `t` oculto al marcar el
formulario como encuesta por correo, para que el chequeo no dependa de recordarlo.

### 5. Seguimiento toma la plataforma del enlace de la campaña

La plataforma vive en un solo lugar, el enlace de la campaña (§1); Seguimiento no la repite.
`s$mail_seguimiento$encuestas[[campaign_id]]` sigue guardando un id: un número de SurveyMonkey o el uid de un
formulario de Kobo (empieza con "a"). En una campaña de Kobo vale el formulario elegido si es de Kobo y, si no, el de
los enlaces, así un id viejo de SurveyMonkey no se lee contra Kobo. La lista de opciones
(`/api/recopiladores/mail-sync/options`) devuelve también los formularios publicados de cada perfil de Kobo.

### 6. Monitoreo reconoce el clic en la encuesta de Kobo

`.mcm_clic_en_encuesta` y `.mcm_token` (`monitoreo_mailchimp_lectura.R`) reconocen hoy el enlace por "surveymonkey" o
`?t=`. Se amplían al patrón `d[/<raíz>/<campo>]=` (también codificado con `%5B`, `%2F` y `%5D`) y a los dominios Enketo,
reconociendo el token por su forma de 10 caracteres como ya hacen.

## Consecuencias

- Una campaña con encuesta en Kobo tiene recordatorios solo a quien no respondió, etiqueta "Respondió", archivado y
  lectura en Monitoreo, igual que con SurveyMonkey.
- Con Kobo no se ve quién empezó y no terminó: el conteo de parciales queda en cero y la UI dice "Kobo no registra
  encuestas a medias" en lugar de mostrar un cero como dato.
- Un mismo enlace acepta varios envíos. Se resuelve como hoy con SurveyMonkey: varias completas del mismo token cuentan
  una persona y la hora es la de la primera. Este ADR agrega el conteo de envíos repetidos al resultado, para que se
  vean en lugar de desaparecer.
- El token queda en la base de Kobo como una columna más, igual que hoy la variable personalizada en la base de
  SurveyMonkey. No es un dato personal por sí solo, pero junto con los contactos del `.pulso` identifica a la persona.
  Queda por decidir si Procesamiento lo marca como identificador para que no salga en entregables (aplica a las dos
  plataformas).
- La hora de la completa en Kobo puede venir del dispositivo (`end`) y no del servidor. La prueba de horarios la usa
  igual, y el informe dice de dónde salió.

## Comprobación del 2026-11-18

Con un formulario de prueba en la cuenta de Pulso del servidor EU ("Prueba enlace personal t (Prosecnur)", uid
`aBBfSspncXMdGR9qZL8yPb`: un campo `hidden` llamado `t` y uno de texto):

| Qué se probó | Resultado |
|---|---|
| Raíz del XForm (`/api/v2/assets/<uid>.xml`) | El uid del formulario; el `id` del XForm es otro (el `form_id`). Lo mismo en un formulario anterior de la cuenta |
| Formulario recién publicado | Pide usuario y contraseña hasta dar `add_submissions` a `AnonymousUser` |
| `/x/<id>?d[/<uid>/t]=Ab3dE5gH7j`, corchetes sin codificar | El envío llegó con `t = "Ab3dE5gH7j"` |
| `/single/<id>?d%5B%2F<uid>%2Ft%5D=Zx9yW8vU7t`, codificado | El envío llegó con `t = "Zx9yW8vU7t"` (el primer intento dio 502 del servidor; el reintento entró) |
| Nombre del campo en la API de datos | `t`, sin prefijo de grupo, junto a `_submission_time` en UTC |

Al conectar la interfaz, la prueba con el servidor real encontró dos cosas que los tests simulados no veían: el XForm
(`/api/v2/assets/<uid>.xml`) responde 406 si se pide con `Accept: application/json`, y el cliente de datos de Kobo
devuelve los envíos dentro de `results`. Las dos están corregidas y los tests simulan ahora la forma real.

Falta ver un correo real de Mailchimp con el enlace combinado y su clic registrado. Como la app escribe el enlace
codificado, el riesgo de que Mailchimp altere los corchetes desaparece; lo que queda por ver es que `.mcm_token`
reconozca el token en la URL del clic.

## Implementación propuesta

1. Backend: `plataforma` y `raiz` en el enlace de la campaña, con la generación del enlace Kobo y sus tests.
2. Backend: extraer el lector de SurveyMonkey, agregar el de Kobo y adaptar `.mc_sync_run`, el chequeo y las opciones.
   Tests sin red con respuestas de Kobo grabadas.
3. Backend: Seguimiento con `list(plataforma, id)` y lectura de los valores viejos.
4. Monitoreo: reconocimiento del clic y del token en enlaces de Kobo.
5. Frontend: selector de plataforma en Contactos › Enlace personal (`EnlaceDeEncuesta.tsx`) y formularios de Kobo en el
   selector de encuesta de Seguimiento (`MailchimpPorApi.tsx`).
6. Formularios (opcional): agregar el campo `t` oculto al marcar el formulario como encuesta por correo.

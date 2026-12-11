// Tipos de la columna `type` que el conversor (pyxform 5) reconoce. Un tipo fuera de esta lista ("selec_one",
// "interger") no se convierte: el formulario no se publica y el editor lo decía solo al exportar. La misma lista
// vive en el servidor (api/R/xlsform_editor_validar_conversion.R).

const BASES = new Set([
  "acknowledge", "audio", "audit", "background-audio", "background-geopoint", "barcode", "calculate", "csv-external",
  "date", "datetime", "decimal", "deviceid", "email", "end", "file", "geopoint", "geoshape", "geotrace", "gps",
  "hidden", "image", "imei", "int", "integer", "location", "note", "percentage", "phonenumber", "photo", "range",
  "rank", "simserial", "start", "start-geopoint", "string", "subscriberid", "text", "time", "today", "trigger",
  "username", "video", "xml-external", "select_one", "select_multiple", "select_one_from_file",
  "select_multiple_from_file", "select_one_external", "select1", "begin_group", "end_group", "begin_repeat",
  "end_repeat", "uri:deviceid", "uri:email", "uri:phonenumber", "uri:simserial", "uri:subscriberid", "uri:username",
]);

// Alias de varias palabras ("select one x", "begin group", "date time").
const ALIAS = [
  /^select (one|multiple)( from( file)?| using| external)?\b/, /^select all that apply( from)?\b/,
  /^(begin|end) (group|repeat|loop|looped group)\b/, /^(begin|end)_(loop|looped_group)\b/, /^date ?time$/,
  /^(start|end) time$/, /^(get |q )/, /^add .* prompt/, /^(device|sim|subscriber) id$/, /^phone number$/,
  /^number of days in last /,
];

/** ¿El conversor reconoce este `type`? Vacío cuenta como reconocido: de una fila sin tipo avisa otra regla. */
export function tipoReconocido(raw: string): boolean {
  const t = (raw ?? "").trim();
  if (!t) return true;
  const base = (t.split(/\s+/)[0] ?? "").toLowerCase();
  if (BASES.has(base)) return true;
  const bajo = t.toLowerCase().replace(/\s+/g, " ");
  return ALIAS.some((r) => r.test(bajo));
}

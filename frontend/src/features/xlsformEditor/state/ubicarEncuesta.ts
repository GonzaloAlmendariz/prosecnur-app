// Bloque "Ubicar la encuesta" (pedido de Gonzalo, 9 dic 2026): en el formulario de control, el supervisor escribe
// el código de la encuesta y el formulario le muestra dónde se hizo, con un enlace al mapa, y trae las respuestas
// que eligió el analista, de solo lectura, como referencia. Después vienen sus propias preguntas.
//
// Usa los datos dinámicos de Kobo ("Connect Projects"): una fila `xml-external` nombra los datos de la encuesta y
// las fórmulas los leen con `instance('<nombre>')/root/data[<código> = ${código}]`. La columna propia
// `pulso_formulario` guarda de qué formulario del proyecto salen; no viaja a Kobo, y al publicar el servidor enlaza
// los dos proyectos (api/R/xlsform_datos_vinculados.R). Kobo actualiza esos datos con unos minutos de retraso.
// Funciones puras sobre el borrador; la página las cablea con el diálogo (shell/UbicarEncuestaDialog.tsx).

import { columnaDeEscritura, insertRecord, rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";

export type PreguntaDeEncuesta = {
  name: string;
  label: string;
  /** Tipo completo de la fila (`select_one sexo`). */
  type: string;
  base: string;
  /** Ruta dentro de los datos de Kobo: los grupos que la contienen y su nombre (`datos/sexo`). */
  ruta: string;
};

export type OpcionesUbicarEncuesta = {
  /** Formulario del proyecto que es la encuesta. */
  formId: string;
  encuesta: XlsformEditorWorkbook;
  /** Pregunta de la encuesta con el código que se busca. */
  codigoEnEncuesta: string;
  /** Pregunta de este formulario donde el supervisor escribe el código; `null` crea "Código de la encuesta". */
  codigoEnControl: string | null;
  /** Punto GPS de la encuesta (`geopoint` o `start-geopoint`); `null` si no guarda ubicación. */
  gps: string | null;
  /** Respuestas que se muestran como referencia. */
  clave: readonly string[];
};

const SIN_DATOS = new Set(["note", "end_group", "end_repeat", "begin_group", "begin_repeat"]);
const LEIBLES = new Set(["text", "integer", "decimal", "date", "datetime", "time", "select_one", "select_multiple", "calculate", "geopoint", "start-geopoint", "barcode", "range", "today", "start", "end", "username", "deviceid"]);
const BASES_DE_GPS = new Set(["geopoint", "start-geopoint"]);

const baseDe = (type: string) => type.trim().split(/\s+/)[0]!.toLowerCase().replace("begin group", "begin_group");

/**
 * Las preguntas de la encuesta que se pueden leer desde otro formulario: fuera de grupos que se repiten (sus datos
 * vienen por vuelta, no por encuesta) y con un tipo que tiene valor.
 */
export function preguntasDeEncuesta(wb: XlsformEditorWorkbook): PreguntaDeEncuesta[] {
  const out: PreguntaDeEncuesta[] = [];
  const pila: { name: string; repite: boolean }[] = [];
  const etq = columnaDeEscritura(wb.survey, "label");
  wb.survey.rows.forEach((_, i) => {
    const r = rowToRecord(wb.survey, i);
    const type = (r.type ?? "").trim();
    const partes = type.toLowerCase().split(/\s+/);
    const name = (r.name ?? "").trim();
    if (partes[0] === "begin_group" || partes[0] === "begin_repeat" || (partes[0] === "begin" && partes[1])) {
      pila.push({ name, repite: type.toLowerCase().includes("repeat") });
      return;
    }
    if (partes[0] === "end_group" || partes[0] === "end_repeat" || (partes[0] === "end" && partes[1])) {
      pila.pop();
      return;
    }
    const base = baseDe(type);
    if (!name || SIN_DATOS.has(base) || !LEIBLES.has(base) || pila.some((g) => g.repite)) return;
    out.push({ name, label: (r[etq] ?? r.label ?? "").trim() || name, type, base, ruta: [...pila.map((g) => g.name).filter(Boolean), name].join("/") });
  });
  return out;
}

const CODIGOS = ["codigo", "cod_pulso", "codigo_pulso", "codigo_caso", "ump", "cod_ump", "id", "llave"];

/** La pregunta con el código de la encuesta que más probablemente se busca. */
export function codigoProbable(preguntas: readonly PreguntaDeEncuesta[]): string | null {
  for (const c of CODIGOS) {
    const p = preguntas.find((q) => q.name.toLowerCase() === c);
    if (p) return p.name;
  }
  return preguntas.find((q) => /cod|ump|llave/i.test(q.name) && q.base !== "calculate")?.name ?? null;
}

/** El punto GPS de la encuesta, si guarda uno. */
export function gpsProbable(preguntas: readonly PreguntaDeEncuesta[]): string | null {
  return preguntas.find((q) => BASES_DE_GPS.has(q.base))?.name ?? null;
}

function libre(base: string, usados: Set<string>): string {
  let n = base;
  for (let k = 2; usados.has(n); k += 1) n = `${base}_${k}`;
  usados.add(n);
  return n;
}

/** Lista de opciones de la encuesta copiada al control; si ya hay una con ese nombre y otras opciones, va con otro nombre. */
function copiarLista(control: XlsformEditorWorkbook, encuesta: XlsformEditorWorkbook, lista: string, listas: Set<string>, copiadas: Map<string, string>): string {
  // Dos respuestas con la misma lista usan una sola copia.
  const hecha = copiadas.get(lista);
  if (hecha) return hecha;
  const opcionesDe = (wb: XlsformEditorWorkbook, nombre: string) => wb.choices.rows
    .map((_, i) => rowToRecord(wb.choices, i))
    .filter((r) => (r.list_name ?? "").trim() === nombre);
  const origen = opcionesDe(encuesta, lista);
  const firma = (ops: Record<string, string>[]) => ops.map((o) => `${o.name}=${o.label ?? ""}`).join("|");
  if (listas.has(lista) && firma(opcionesDe(control, lista)) === firma(origen)) { copiadas.set(lista, lista); return lista; }
  const destino = listas.has(lista) ? libre(`${lista}_encuesta`, listas) : (listas.add(lista), lista);
  const etq = columnaDeEscritura(control.choices, "label");
  origen.forEach((o) => insertRecord(control.choices, control.choices.rows.length, { list_name: destino, name: o.name ?? "", [etq]: o.label ?? "" }));
  copiadas.set(lista, destino);
  return destino;
}

export type ResultadoUbicar = { rowIndex: number } | { error: string };

/** Escribe el bloque en la fila `indice` del formulario de control. */
export function insertarUbicarEncuesta(control: XlsformEditorWorkbook, indice: number, op: OpcionesUbicarEncuesta): ResultadoUbicar {
  const preguntas = preguntasDeEncuesta(op.encuesta);
  const porNombre = new Map(preguntas.map((p) => [p.name, p]));
  const codigo = porNombre.get(op.codigoEnEncuesta);
  if (!codigo) return { error: "Elige la pregunta de la encuesta que tiene el código." };
  const gps = op.gps ? porNombre.get(op.gps) ?? null : null;

  const usados = new Set(control.survey.rows.map((_, i) => (rowToRecord(control.survey, i).name ?? "").trim()).filter(Boolean));
  const listas = new Set(control.choices.rows.map((_, i) => (rowToRecord(control.choices, i).list_name ?? "").trim()).filter(Boolean));
  const etq = columnaDeEscritura(control.survey, "label");
  const copiadas = new Map<string, string>();
  const datos = libre("encuesta", usados);
  const grupo = libre("ubicar_encuesta", usados);
  const campo = op.codigoEnControl && usados.has(op.codigoEnControl) ? op.codigoEnControl : libre("codigo_encuesta", usados);
  const n = libre("enc_n", usados);
  const filtro = `instance('${datos}')/root/data[${codigo.ruta} = \${${campo}}]`;
  const primera = `${filtro}[position()=1]`;
  const hay = `\${${n}} > 0`;

  const filas: Record<string, string>[] = [
    { type: "xml-external", name: datos, pulso_formulario: op.formId },
    { type: "begin_group", name: grupo, [etq]: "Encuesta que se supervisa" },
  ];
  if (campo !== op.codigoEnControl) {
    filas.push({ type: "text", name: campo, [etq]: "Código de la encuesta", required: "yes" });
  }
  filas.push(
    { type: "calculate", name: n, calculation: `if(\${${campo}} = '', 0, count(${filtro}))` },
    { type: "note", name: libre("enc_no_hay", usados), [etq]: "No hay una encuesta con ese código. Revisa el código; si la encuesta es de hoy, puede tardar unos minutos en aparecer.", relevant: `\${${campo}} != '' and \${${n}} = 0` },
    { type: "note", name: libre("enc_varias", usados), [etq]: `Hay \${${n}} encuestas con este código: abajo se muestran los datos de la primera.`, relevant: `\${${n}} > 1` },
  );
  if (gps) {
    const punto = libre("enc_gps", usados);
    const lat = libre("enc_lat", usados);
    const lon = libre("enc_lon", usados);
    filas.push(
      { type: "calculate", name: punto, calculation: `${primera}/${gps.ruta}` },
      { type: "calculate", name: lat, calculation: `selected-at(\${${punto}}, 0)` },
      { type: "calculate", name: lon, calculation: `selected-at(\${${punto}}, 1)` },
      { type: "geopoint", name: libre("enc_punto", usados), [etq]: "Punto donde se hizo la encuesta", read_only: "yes", calculation: `\${${punto}}`, relevant: `\${${punto}} != ''` },
      { type: "note", name: libre("enc_mapa", usados), [etq]: `[Abrir la ubicación en el mapa](https://www.google.com/maps/search/?api=1&query=\${${lat}},\${${lon}})`, relevant: `\${${punto}} != ''` },
    );
  }
  for (const nombre of op.clave) {
    const p = porNombre.get(nombre);
    if (!p || p.name === codigo.name || p.name === gps?.name) continue;
    const partes = p.type.trim().split(/\s+/);
    let type = p.base === "select_one" || p.base === "select_multiple"
      ? `${p.base} ${copiarLista(control, op.encuesta, partes[1] ?? "", listas, copiadas)}`
      : ["integer", "decimal", "date", "datetime", "time"].includes(p.base) ? p.base : "text";
    if (p.base === "geopoint" || p.base === "start-geopoint") type = "text";
    filas.push({ type, name: libre(`enc_${p.name}`, usados), [etq]: p.label, read_only: "yes", calculation: `${primera}/${p.ruta}`, relevant: hay });
  }
  filas.push({ type: "end_group" });
  // Lo que anota el supervisor.
  // Una lista "si_no" que ya existe se usa solo si tiene exactamente Sí y No; si no, va una lista con otro nombre.
  const e = columnaDeEscritura(control.choices, "label");
  const opcionesSiNo = control.choices.rows.map((_, i) => rowToRecord(control.choices, i)).filter((r) => (r.list_name ?? "").trim() === "si_no");
  const esSiNo = opcionesSiNo.map((o) => `${(o.name ?? "").trim()}=${(o[e] ?? o.label ?? "").trim()}`).join("|") === "1=Sí|2=No";
  const siNo = listas.has("si_no") && esSiNo ? "si_no" : (() => {
    const l = libre("si_no", listas);
    insertRecord(control.choices, control.choices.rows.length, { list_name: l, name: "1", [e]: "Sí" });
    insertRecord(control.choices, control.choices.rows.length, { list_name: l, name: "2", [e]: "No" });
    return l;
  })();
  filas.push({ type: `select_one ${siNo}`, name: libre("encontro_lugar", usados), [etq]: "¿Encontró el lugar de la encuesta?", required: "yes", relevant: hay });
  if (!usados.has("observaciones")) {
    filas.push({ type: "text", name: libre("observaciones", usados), [etq]: "Observaciones", appearance: "multiline" });
  }
  filas.forEach((f, k) => insertRecord(control.survey, indice + k, f));
  return { rowIndex: indice + 1 };
}

// Una misma pregunta en varios cuestionarios del estudio. Se reconoce por su texto, su tipo y su escala, no por el
// código: dos cuestionarios suelen repetir un código para preguntas distintas.

import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { normalizarEtiqueta } from "../listas/listasModel";
import { cloneWorkbook, ensureColumn, getCell, setCell } from "../parsing/sheetUtils";

export type Opcion = { codigo: string; etiqueta: string };
export type Pregunta = { codigo: string; fila: number; tipo: string; lista: string; texto: string; opciones: Opcion[] };
export type Copia = { formId: string; codigo: string };
export type Vinculo = { pregunta: Pregunta; copias: Copia[] };
export type LibroHermano = { id: string; nombre: string; workbook: XlsformEditorWorkbook };

const NO_ES_PREGUNTA = /^(begin|end)([ _]|$)|^(note|calculate|hidden|start|end|today|deviceid|username|phonenumber|audit|start-geopoint|simserial|subscriberid)$/i;
const columnaTexto = (h: XlsformEditorSheet) => h.columns.find((c) => /^label(::|$)/i.test(c)) ?? "label";
const contenidoOpciones = (o: readonly Opcion[]) => o.map((x) => `${x.codigo}\u0001${normalizarEtiqueta(x.etiqueta)}`).join("\u0002");
const contenido = (p: Pregunta) => [p.tipo, normalizarEtiqueta(p.texto), contenidoOpciones(p.opciones)].join("\u0003");

/** Preguntas del cuestionario por código. */
export function preguntasDe({ survey, choices }: XlsformEditorWorkbook): Map<string, Pregunta> {
  const [texto, etiqueta] = [columnaTexto(survey), columnaTexto(choices)];
  const listas = new Map<string, Opcion[]>();
  choices.rows.forEach((_, r) => {
    const lista = getCell(choices, r, "list_name").trim();
    if (lista) listas.set(lista, [...(listas.get(lista) ?? []), { codigo: getCell(choices, r, "name").trim(), etiqueta: getCell(choices, r, etiqueta).trim() }]);
  });
  const salida = new Map<string, Pregunta>();
  survey.rows.forEach((_, fila) => {
    const [tipo = "", lista = ""] = getCell(survey, fila, "type").trim().split(/\s+/);
    const codigo = getCell(survey, fila, "name").trim();
    if (!tipo || !codigo || NO_ES_PREGUNTA.test(tipo)) return;
    const conLista = /^(select_|rank)/.test(tipo);
    salida.set(codigo, { codigo, fila, tipo, lista: conLista ? lista : "", texto: getCell(survey, fila, texto).trim(), opciones: conLista ? listas.get(lista) ?? [] : [] });
  });
  return salida;
}

/** Contenido a pregunta, solo si no se repite en el cuestionario: con dos "Especifique" no se sabe cuál es cuál. */
function unicas(preguntas: Iterable<Pregunta>): Map<string, Pregunta> {
  const salida = new Map<string, Pregunta | null>();
  for (const p of preguntas) if (p.texto) salida.set(contenido(p), salida.has(contenido(p)) ? null : p);
  return new Map([...salida].filter((e): e is [string, Pregunta] => e[1] !== null));
}

/** Preguntas del cuestionario abierto que están iguales en otros, por código. */
export function vinculosDe(propias: ReadonlyMap<string, Pregunta>, hermanos: ReadonlyMap<string, ReadonlyMap<string, Pregunta>>): Map<string, Vinculo> {
  const ajenas = [...hermanos].map(([formId, preguntas]) => [formId, unicas(preguntas.values())] as const);
  const salida = new Map<string, Vinculo>();
  for (const [clave, pregunta] of unicas(propias.values())) {
    const copias = ajenas.flatMap(([formId, u]) => (u.has(clave) ? [{ formId, codigo: u.get(clave)!.codigo }] : []));
    if (copias.length) salida.set(pregunta.codigo, { pregunta, copias });
  }
  return salida;
}

/** Copias que siguen como estaba la pregunta antes de cambiarla. */
export function copiasSinElCambio(vinculo: Vinculo | undefined, ahora: Pregunta | undefined, hermanos: ReadonlyMap<string, ReadonlyMap<string, Pregunta>>): Copia[] {
  if (!vinculo || !ahora || !ahora.texto || ahora.tipo !== vinculo.pregunta.tipo) return [];
  const cambios = cambiosDe(vinculo.pregunta, ahora);
  if (!cambios.texto && !cambios.opciones) return [];
  return vinculo.copias.filter((c) => {
    const alla = hermanos.get(c.formId)?.get(c.codigo);
    return alla !== undefined && contenido(alla) === contenido(vinculo.pregunta);
  });
}

export type CambiosDePregunta = { texto: { antes: string; ahora: string } | null; opciones: { antes: string; ahora: string }[] | null };

/** Qué cambió entre dos estados de la pregunta. En las opciones, solo las filas distintas. */
export function cambiosDe(antes: Pregunta, ahora: Pregunta): CambiosDePregunta {
  const nombre = (o: Opcion) => `${o.etiqueta || o.codigo} (${o.codigo})`;
  const [viejas, nuevas] = [new Map(antes.opciones.map((o) => [o.codigo, o])), new Map(ahora.opciones.map((o) => [o.codigo, o]))];
  const filas = [
    ...ahora.opciones.filter((o) => viejas.get(o.codigo)?.etiqueta !== o.etiqueta).map((o) => ({ antes: viejas.has(o.codigo) ? nombre(viejas.get(o.codigo)!) : "", ahora: nombre(o) })),
    ...antes.opciones.filter((o) => !nuevas.has(o.codigo)).map((o) => ({ antes: nombre(o), ahora: "" })),
  ];
  const orden = !filas.length && antes.opciones.map((o) => o.codigo).join("\u0001") !== ahora.opciones.map((o) => o.codigo).join("\u0001");
  if (orden) filas.push({ antes: antes.opciones.map((o) => o.etiqueta).join(", "), ahora: ahora.opciones.map((o) => o.etiqueta).join(", ") });
  return { texto: antes.texto !== ahora.texto ? { antes: antes.texto, ahora: ahora.texto } : null, opciones: filas.length ? filas : null };
}

/** El otro cuestionario con el cambio aplicado. `opciones` en falso deja las suyas. */
export function aplicarEnCopia(destino: XlsformEditorWorkbook, codigo: string, origen: XlsformEditorWorkbook, ahora: Pregunta, opciones: boolean): XlsformEditorWorkbook | null {
  const alla = preguntasDe(destino).get(codigo);
  if (!alla) return null;
  const salida = cloneWorkbook(destino);
  setCell(salida.survey, alla.fila, columnaTexto(salida.survey), ahora.texto);
  if (!opciones || !alla.lista || !ahora.lista) return salida;

  const hoja = salida.choices;
  const etiqueta = columnaTexto(hoja);
  const previas = new Map<string, string[]>();
  let lugar = -1;
  hoja.rows = hoja.rows.filter((fila, r) => {
    if (getCell(hoja, r, "list_name").trim() !== alla.lista) return true;
    if (lugar < 0) lugar = r;
    previas.set(getCell(hoja, r, "name").trim(), fila);
    return false;
  });
  for (const c of ["list_name", "name", etiqueta]) ensureColumn(hoja, c);
  const comunes = hoja.columns.filter((c) => origen.choices.columns.includes(c));
  const nuevas = origen.choices.rows.flatMap((_, r) => {
    if (getCell(origen.choices, r, "list_name").trim() !== ahora.lista) return [];
    const cod = getCell(origen.choices, r, "name").trim();
    const fila = previas.has(cod)
      ? [...previas.get(cod)!]
      : hoja.columns.map((c) => (comunes.includes(c) ? getCell(origen.choices, r, c) : ""));
    fila[hoja.columns.indexOf("list_name")] = alla.lista;
    fila[hoja.columns.indexOf("name")] = cod;
    fila[hoja.columns.indexOf(etiqueta)] = getCell(origen.choices, r, columnaTexto(origen.choices));
    return [fila];
  });
  hoja.rows.splice(lugar < 0 ? hoja.rows.length : lugar, 0, ...nuevas);
  return salida;
}

/** Otras preguntas del cuestionario que usan la misma lista: el cambio de opciones también las alcanza. */
export function otrasConLaLista(preguntas: ReadonlyMap<string, Pregunta>, codigo: string): number {
  const lista = preguntas.get(codigo)?.lista;
  return lista ? [...preguntas.values()].filter((p) => p.lista === lista && p.codigo !== codigo).length : 0;
}

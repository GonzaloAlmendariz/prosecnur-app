// Editar un ranking escrito fila por fila (pedido de Gonzalo, 2026-12-02). Al pedir editarlo, el bloque pasa a ser la
// fila compacta que el editor usa para sus propios rankings (`pulso_orden*`) y el motor lo vuelve a escribir al
// exportar, con la misma estructura: `pX`, el grupo `pX_orden` con `pX_cab` y un `pX_l<código>` por opción, y los
// puestos `pX_1ra`… Mismos criterios que `.ot_compacta_desde` de api/R/xlsform_orden_tabla.R.

import { parseType } from "../parsing/parseType";
import { deleteRow, rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { COLUMNAS_ORDEN, MAXIMO_LUGARES, TEXTOS_ANTERIORES, type Trato } from "./modeloOrdenTabla";
import type { RankingExpandido } from "./rankingExpandido";

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Textos que el motor escribe en cada trato: si el bloque usa más los de "usted", se trata de usted.
const TEXTOS_TRATO: Record<Trato, string[]> = {
  tu: ["Escribe cuál:", "Por favor, ordena las opciones que marcaste:", "Ese lugar ya lo tiene otra opción. Elige uno distinto para cada una.", "Usa cada lugar una sola vez."],
  usted: ["Escriba cuál:", "Por favor, ordene las opciones que marcó:", "Ese lugar ya lo tiene otra opción. Elija uno distinto para cada una.", "Use cada lugar una sola vez."],
};

const codigosDeLista = (wb: Pick<XlsformEditorWorkbook, "choices">, lista: string) =>
  wb.choices.rows.flatMap((_, k) => {
    const r = rowToRecord(wb.choices, k);
    return (r.list_name ?? "").trim() === lista ? [(r.name ?? "").trim()] : [];
  });

/** Por qué el ranking no se puede pasar a una pregunta editable, o null si se puede. */
export function motivoParaNoEditar(codigosLista: readonly string[], r: RankingExpandido): string | null {
  const fuera = codigosLista.filter((c) => !r.ordenables.includes(c));
  if (fuera.length > 1) return `La lista tiene ${fuera.length} opciones fuera de la tabla de lugares y solo puede quedar fuera una, la que se marca sola.`;
  if (r.lugares < r.ordenables.length && r.lugares > MAXIMO_LUGARES) return `La tabla tiene ${r.lugares} lugares y se admiten hasta ${MAXIMO_LUGARES}.`;
  return null;
}

/** Pasa el bloque a la fila compacta de la selección y quita sus filas técnicas. */
export function contraerRanking(wb: XlsformEditorWorkbook, r: RankingExpandido): { ok: true } | { ok: false; motivo: string } {
  const motivo = motivoParaNoEditar(codigosDeLista(wb, r.lista), r);
  if (motivo) return { ok: false, motivo };
  const survey = wb.survey;
  const fila = (nombre: string) => r.filasTecnicas.find((i) => (rowToRecord(survey, i).name ?? "").trim() === nombre);
  const texto = (i: number | undefined) => (i == null ? "" : (rowToRecord(survey, i).label ?? "").trim());

  const filaOtro = fila(`${r.nombre}_otro`);
  const relevanteOtro = filaOtro == null ? "" : rowToRecord(survey, filaOtro).relevant ?? "";
  const otro = new RegExp(`selected\\(\\$\\{${escapar(r.nombre)}\\},\\s*'([^']+)'\\)`).exec(relevanteOtro)?.[1] ?? "";
  const sola = codigosDeLista(wb, r.lista).find((c) => !r.ordenables.includes(c)) ?? "";

  const vistos = r.filasTecnicas.flatMap((i) => {
    const rec = rowToRecord(survey, i);
    return Object.entries(rec).filter(([k, v]) => (k.startsWith("label") || k.startsWith("constraint_message")) && v.trim()).map(([, v]) => v.trim());
  });
  const puntaje = (t: Trato) => vistos.filter((v) => TEXTOS_TRATO[t].includes(v)).length;
  const trato: Trato = puntaje("usted") > puntaje("tu") ? "usted" : "tu";

  const instruccion = texto(fila(`${r.nombre}_nota`));
  const otroTexto = texto(filaOtro);
  const maximo = r.lugares < r.ordenables.length ? String(r.lugares) : "";

  // La restricción de la selección se quita si es la que el motor genera con los mismos datos.
  const generada = [
    ...(maximo ? [`count-selected(.) <= ${maximo}`] : []),
    ...(sola ? [`not(selected(., '${sola}') and count-selected(.) > 1)`] : []),
  ].join(" and ");
  const sel = rowToRecord(survey, r.fila);
  const sinEspacios = (s: string) => s.replace(/\s+/g, " ").trim();
  const quitarRestriccion = sinEspacios(sel.constraint ?? "") === generada;

  // Los textos leídos quedan tal cual en sus columnas, sin trato: reexportar da las mismas filas (2026-12-03).
  const mensaje = (i: number | undefined) => (i == null ? "" : (rowToRecord(survey, i).constraint_message ?? "").trim());
  const msgSel = (sel.constraint_message ?? "").trim();
  const viejos = TEXTOS_ANTERIORES[trato];
  const rotuloSola = (() => {
    for (let k = 0; k < wb.choices.rows.length; k++) {
      const c = rowToRecord(wb.choices, k);
      if ((c.list_name ?? "").trim() === r.lista && (c.name ?? "").trim() === sola) return (c.label ?? "").trim() || sola;
    }
    return sola;
  })();
  let msgMax = "";
  let msgSola = "";
  if (maximo && sola) {
    const hasta = viejos.hasta(Number(maximo));
    const soloEsa = viejos.sola(rotuloSola);
    if (msgSel === `${hasta} ${soloEsa}`) { msgMax = hasta; msgSola = soloEsa; } else msgMax = msgSel;
  } else if (maximo) msgMax = msgSel;
  else if (sola) msgSola = msgSel;
  const valores: Record<string, string> = {
    [COLUMNAS_ORDEN.metodo]: "tabla",
    [COLUMNAS_ORDEN.maximo]: maximo,
    [COLUMNAS_ORDEN.otro]: otro,
    [COLUMNAS_ORDEN.otroTexto]: otroTexto,
    [COLUMNAS_ORDEN.sola]: sola,
    [COLUMNAS_ORDEN.texto]: instruccion,
    [COLUMNAS_ORDEN.trato]: "",
    [COLUMNAS_ORDEN.msgMax]: msgMax,
    [COLUMNAS_ORDEN.msgSola]: msgSola,
    [COLUMNAS_ORDEN.msgRepetido]: mensaje(r.filasLugar[0]),
    [COLUMNAS_ORDEN.pie]: texto(fila(`${r.nombre}_pie`)),
    [COLUMNAS_ORDEN.ayudaPapel]: "",
  };
  if (quitarRestriccion) {
    valores.constraint = "";
    for (const c of survey.columns) if (c.startsWith("constraint_message")) valores[c] = "";
  }
  const nuevas: string[] = [COLUMNAS_ORDEN.msgMax, COLUMNAS_ORDEN.msgSola, COLUMNAS_ORDEN.msgRepetido, COLUMNAS_ORDEN.pie, COLUMNAS_ORDEN.ayudaPapel];
  for (const [col, valor] of Object.entries(valores)) {
    // Las columnas de texto se crean aunque queden vacías: marcan que el formulario ya no es anterior.
    if (!valor && !survey.columns.includes(col) && !nuevas.includes(col)) continue;
    let i = survey.columns.indexOf(col);
    if (i < 0) {
      survey.columns.push(col);
      survey.rows = survey.rows.map((row) => [...row, ""]);
      i = survey.columns.length - 1;
    }
    const row = [...(survey.rows[r.fila] ?? [])];
    while (row.length < survey.columns.length) row.push("");
    row[i] = valor;
    survey.rows[r.fila] = row;
  }

  for (const i of [...r.filasTecnicas].sort((a, b) => b - a)) deleteRow(survey, i);

  // La lista de lugares la vuelve a escribir el motor; si ya nadie la usa, se quita.
  const enUso = survey.rows.some((_, i) => parseType(rowToRecord(survey, i).type ?? "").listName === r.listaLugares);
  if (!enUso) {
    for (let k = wb.choices.rows.length - 1; k >= 0; k -= 1) {
      if ((rowToRecord(wb.choices, k).list_name ?? "").trim() === r.listaLugares) deleteRow(wb.choices, k);
    }
  }
  return { ok: true };
}

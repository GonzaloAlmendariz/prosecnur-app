// Lo que la persona revisa antes de agregar un cuestionario pegado: cada pieza con su tipo, su código, las reglas que se
// proponen y si entra o no. Nada toca el formulario hasta `insertarPiezas`, que escribe todo el lote de una vez.

import { ENTRADAS_BANCO, agregarListas, listasDeEntrada } from "../banco/modeloBanco";
import { agregarEspecifique } from "../canvas/ficha/especifiqueOtroModelo";
import { escribirSolas, mensajeSolas, sugeridasSolas } from "../pestanas/armador/opcionesSolasModelo";
import { insertRecord, getCell, setCell } from "../parsing/sheetUtils";
import { nombreLibreDe } from "../state/accionesConstructor";
import { conTipo, insertarLectura, type Lectura, type TipoLeido } from "../state/lecturaEnunciado";
import type { XlsformEditorWorkbook } from "../types";
import { leerPegado, type OpcionPegada, type PiezaPegada } from "./leerPegado";

export type ReglaPropuesta = { id: "limite" | "solas" | "otro"; texto: string; activa: boolean };

export type PiezaRevisada = Omit<PiezaPegada, "clase"> & {
  id: number;
  /** "seccion", un tipo de pregunta, o null cuando no se reconoció. */
  tipo: TipoLeido | "seccion" | null;
  incluida: boolean;
  /** Reglas que la persona apagó. */
  apagadas: ReglaPropuesta["id"][];
};

export const esSeleccion = (tipo: PiezaRevisada["tipo"]) => tipo === "select_one" || tipo === "select_multiple";
const ES_OTRO = /^(otr[oa]s?|other)\b/i;
const otro = (opciones: readonly OpcionPegada[]) => opciones.find((o) => ES_OTRO.test(o.etiqueta)) ?? null;
const solas = (opciones: readonly OpcionPegada[]) => {
  const codigos = new Set(sugeridasSolas(opciones.map((o) => ({ name: o.codigo, label: o.etiqueta }))));
  return opciones.filter((o) => codigos.has(o.codigo));
};

export function revisar(texto: string): PiezaRevisada[] {
  return leerPegado(texto).map(({ clase, ...p }, id) => ({
    ...p, id, tipo: clase === "pregunta" ? p.lectura.tipo : clase === "seccion" ? "seccion" : null, incluida: true, apagadas: [],
  }));
}

export function reglasDe(p: PiezaRevisada): ReglaPropuesta[] {
  const out: Omit<ReglaPropuesta, "activa">[] = [];
  if (p.lectura.regla && p.tipo === p.lectura.tipo) out.push({ id: "limite", texto: `Acepta: ${p.lectura.regla.charAt(0).toLowerCase()}${p.lectura.regla.slice(1)}` });
  if (p.tipo === "select_multiple") {
    const s = solas(p.opciones);
    if (s.length) out.push({ id: "solas", texto: mensajeSolas(s.map((o) => o.etiqueta)).replace(/\.$/, "") });
  }
  const o = esSeleccion(p.tipo) ? otro(p.opciones) : null;
  if (o) out.push({ id: "otro", texto: `"${o.etiqueta}" abre una pregunta de texto para especificar` });
  return out.map((r) => ({ ...r, activa: !p.apagadas.includes(r.id) }));
}

export function conTipoElegido(p: PiezaRevisada, tipo: TipoLeido | "seccion"): PiezaRevisada {
  return { ...p, tipo, lectura: tipo === "seccion" ? p.lectura : conTipo(p.lectura, tipo), apagadas: [] };
}

/** Lo que falta para poder agregarla, o null. */
export function faltante(p: PiezaRevisada): string | null {
  if (p.tipo === null) return "Sin tipo";
  if (!p.lectura.enunciado.trim()) return "Sin texto";
  if (esSeleccion(p.tipo) && !p.opciones.length && !p.lectura.banco) return "Sin opciones";
  return null;
}

/** Sin tipo o sin texto no se puede escribir. Sin opciones sí: se completan después en Listas de opciones. */
export const seAgrega = (p: PiezaRevisada) => p.incluida && p.tipo !== null && p.lectura.enunciado.trim() !== "";

/** Una lista igual a una del banco lleva su nombre ("si_no") y no el de la primera pregunta que la trajo. */
function nombreEnBanco(opciones: readonly OpcionPegada[]): string | null {
  const texto = (l: readonly OpcionPegada[]) => l.map((o) => `${o.codigo}=${o.etiqueta}`).join("|");
  for (const e of ENTRADAS_BANCO) {
    const lista = e.dato === "fijo" ? listasDeEntrada(e.id, { territorio: null, paises: null })?.[0] : null;
    if (lista && texto(lista.opciones) === texto(opciones)) return lista.nombre;
  }
  return null;
}

/** Escribe las piezas incluidas desde `indice`, en su orden. Cada sección se cierra antes de la siguiente. */
export function insertarPiezas(draft: XlsformEditorWorkbook, indice: number, piezas: readonly PiezaRevisada[]): number {
  let fila = indice;
  let abierta = false;
  const cerrar = () => { if (abierta) { insertRecord(draft.survey, fila, { type: "end_group" }); fila += 1; abierta = false; } };
  for (const p of piezas.filter(seAgrega)) {
    if (p.tipo === "seccion") {
      cerrar();
      insertRecord(draft.survey, fila, { type: "begin_group", name: nombreLibreDe(draft, p.lectura.codigo || "seccion"), label: p.lectura.enunciado.trim() });
      fila += 1;
      abierta = true;
      continue;
    }
    const activas = new Set(reglasDe(p).filter((r) => r.activa).map((r) => r.id));
    const celdas = { ...p.lectura.celdas };
    if (!activas.has("limite")) { delete celdas.constraint; delete celdas.constraint_message; }
    if (p.instruccion) celdas.hint = p.instruccion;
    const lectura: Lectura = { ...p.lectura, tipo: p.tipo!, enunciado: p.lectura.enunciado.trim(), celdas };
    const { name, listName } = insertarLectura(draft, fila, lectura);
    if (esSeleccion(p.tipo) && p.opciones.length) {
      // La pregunta ya cita el nombre propuesto: se suelta para que cuente como libre.
      setCell(draft.survey, fila, "type", p.tipo!);
      const r = agregarListas(draft, [{ nombre: nombreEnBanco(p.opciones) ?? listName, columnas: [], opciones: p.opciones }]);
      draft.choices = r.workbook.choices;
      const lista = r.listas[0]!.nombre;
      setCell(draft.survey, fila, "type", `${p.tipo} ${lista}`);
      if (activas.has("solas")) {
        const s = solas(p.opciones);
        setCell(draft.survey, fila, "constraint", escribirSolas(getCell(draft.survey, fila, "constraint"), s.map((o) => o.codigo)));
        setCell(draft.survey, fila, "constraint_message", mensajeSolas(s.map((o) => o.etiqueta)));
      }
      const o = activas.has("otro") ? otro(p.opciones) : null;
      if (o && name && agregarEspecifique(draft, fila, o) != null) fila += 1;
    }
    fila += 1;
  }
  cerrar();
  return fila - indice;
}

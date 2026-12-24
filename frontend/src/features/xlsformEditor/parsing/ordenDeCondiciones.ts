// Condiciones circulares y condiciones que dependen de una pregunta posterior.
//
// La búsqueda anterior seguía las condiciones pregunta por pregunta y no veía la de la sección que las contiene: en el
// cuestionario de demostración, el consentimiento se abría al responder el distrito, y el distrito estaba en una sección
// que se abría al aceptar el consentimiento. Aquí cada pregunta depende también de sus secciones.

import type { BuilderDiagnostic, BuilderNode, XlsformEditorWorkbook, XlsformIndex } from "../types";
import { esMetadato } from "../kit/tiposPregunta";
import { extractExpressionVariables } from "./parseType";

type Arista = { hacia: number; porSeccion: boolean };

/** Columna propia de la app (no se exporta) donde queda lo que ya se revisó de una fila. */
export const COLUMNA_REVISADO = "pulso_revisado";
const REVISADO_POSTERIOR = "depende de ";

const nombreDe = (n: BuilderNode) => n.name.trim() || n.label || `fila ${n.rowIndex + 1}`;

/**
 * De qué filas depende cada una: lo que citan su condición, su cálculo y su condición de obligatoria, y las secciones
 * que la contienen. Ni la validación ni el filtro de opciones cuentan: ODK los evalúa al responder y no los ordena.
 */
function dependencias(index: XlsformIndex): Map<number, Arista[]> {
  const { structure } = index;
  const out = new Map<number, Arista[]>();
  for (const node of structure.outline) {
    const aristas: Arista[] = [];
    const citadas = [node.relevant, node.calculation, node.requiredRaw ?? ""].flatMap((e) => (e ? extractExpressionVariables(e) : []));
    for (const nombre of new Set(citadas)) {
      const destino = index.variablesByName.get(nombre)?.[0];
      if (destino) aristas.push({ hacia: destino.rowIndex, porSeccion: false });
    }
    const contenedor = structure.sections.get(structure.rowToSectionId.get(node.rowIndex) ?? "");
    if (contenedor?.rowIndex != null && contenedor.rowIndex !== node.rowIndex) aristas.push({ hacia: contenedor.rowIndex, porSeccion: true });
    if (aristas.length) out.set(node.rowIndex, aristas);
  }
  return out;
}

/** Grupos de filas que se alcanzan unas a otras (Tarjan, sin recursión). */
function componentesCirculares(grafo: ReadonlyMap<number, Arista[]>): number[][] {
  const orden = new Map<number, number>();
  const bajo = new Map<number, number>();
  const enPila = new Set<number>();
  const pila: number[] = [];
  const out: number[][] = [];
  for (const inicio of grafo.keys()) {
    if (orden.has(inicio)) continue;
    const trabajo: { fila: number; i: number }[] = [{ fila: inicio, i: 0 }];
    while (trabajo.length) {
      const t = trabajo[trabajo.length - 1]!;
      if (t.i === 0) {
        orden.set(t.fila, orden.size);
        bajo.set(t.fila, orden.get(t.fila)!);
        pila.push(t.fila);
        enPila.add(t.fila);
      }
      const arista = grafo.get(t.fila)?.[t.i];
      t.i += 1;
      if (arista) {
        if (!orden.has(arista.hacia)) trabajo.push({ fila: arista.hacia, i: 0 });
        else if (enPila.has(arista.hacia)) bajo.set(t.fila, Math.min(bajo.get(t.fila)!, orden.get(arista.hacia)!));
        continue;
      }
      trabajo.pop();
      const padre = trabajo[trabajo.length - 1];
      if (padre) bajo.set(padre.fila, Math.min(bajo.get(padre.fila)!, bajo.get(t.fila)!));
      if (bajo.get(t.fila) !== orden.get(t.fila)) continue;
      const grupo = pila.splice(pila.indexOf(t.fila));
      grupo.forEach((f) => enPila.delete(f));
      if (grupo.length > 1 || grafo.get(t.fila)?.some((a) => a.hacia === t.fila)) out.push(grupo.sort((a, b) => a - b));
    }
  }
  return out;
}

/** El recorrido más corto que vuelve a su punto de partida, dentro del grupo. */
function cicloMasCorto(grafo: ReadonlyMap<number, Arista[]>, grupo: readonly number[]): { fila: number; porSeccion: boolean }[] {
  const dentro = new Set(grupo);
  let mejor: { fila: number; porSeccion: boolean }[] = [];
  for (const inicio of grupo.slice(0, 200)) {
    const previa = new Map<number, { de: number; porSeccion: boolean }>();
    const cola = [inicio];
    let cierre: { de: number; porSeccion: boolean } | null = null;
    while (cola.length && !cierre) {
      const fila = cola.shift()!;
      for (const a of grafo.get(fila) ?? []) {
        if (!dentro.has(a.hacia)) continue;
        if (a.hacia === inicio) { cierre = { de: fila, porSeccion: a.porSeccion }; break; }
        if (previa.has(a.hacia)) continue;
        previa.set(a.hacia, { de: fila, porSeccion: a.porSeccion });
        cola.push(a.hacia);
      }
    }
    if (!cierre) continue;
    const pasos = [{ fila: cierre.de, porSeccion: cierre.porSeccion }];
    for (let f = cierre.de; f !== inicio;) {
      const p = previa.get(f)!;
      pasos.unshift({ fila: p.de, porSeccion: p.porSeccion });
      f = p.de;
    }
    if (!mejor.length || pasos.length < mejor.length) mejor = pasos;
    if (mejor.length === 1) break;
  }
  return mejor;
}

export function diagnosticosDeOrden(workbook: XlsformEditorWorkbook, index: XlsformIndex): BuilderDiagnostic[] {
  const { structure } = index;
  const out: BuilderDiagnostic[] = [];
  const grafo = dependencias(index);
  const grupoDe = new Map<number, number>();

  componentesCirculares(grafo).forEach((grupo, g) => {
    grupo.forEach((fila) => grupoDe.set(fila, g));
    let pasos = cicloMasCorto(grafo, grupo);
    if (!pasos.length) return;
    // Empieza por una pregunta y no por la sección que la contiene.
    const desde = Math.max(0, pasos.findIndex((p) => !p.porSeccion));
    pasos = [...pasos.slice(desde), ...pasos.slice(0, desde)];
    const nodos = pasos.map((p) => structure.byRow.get(p.fila)!);
    const lectura = pasos.map((p, i) => {
      const siguiente = nombreDe(nodos[(i + 1) % nodos.length]!);
      return `${nombreDe(nodos[i]!)} ${p.porSeccion ? "está en la sección" : "depende de"} ${siguiente}`;
    });
    out.push({
      id: `cycle-${nodos.map(nombreDe).join("→")}`,
      level: "error",
      rowIndex: nodos[0]!.rowIndex,
      title: "Condiciones circulares",
      detail: nodos.length === 1
        ? `${nombreDe(nodos[0]!)} depende de su propia respuesta. El formulario no se convierte así.`
        : `${lectura.join(", ")}. Ninguna puede resolverse antes que las otras y el formulario no se convierte así.`,
    });
  });

  const iRevisado = workbook.survey.columns.indexOf(COLUMNA_REVISADO);
  for (const node of structure.outline) {
    if (!node.relevant.trim() || node.kind === "calculate" || esMetadato(node.typeInfo.base) || node.typeInfo.base === "hidden") continue;
    const fin = structure.spans.get(node.rowIndex)?.end ?? node.rowIndex;
    const posteriores = extractExpressionVariables(node.relevant)
      .map((n) => index.variablesByName.get(n)?.[0])
      .filter((d): d is BuilderNode => !!d && d.kind === "question" && d.rowIndex > fin && !esMetadato(d.typeInfo.base)
        // Con cálculo se llena sola: no espera a que la entrevista llegue ahí.
        && !d.calculation.trim() && d.typeInfo.base !== "hidden"
        && (grupoDe.get(d.rowIndex) ?? -1) !== (grupoDe.get(node.rowIndex) ?? -2))
      .sort((a, b) => a.rowIndex - b.rowIndex);
    const ultima = posteriores[posteriores.length - 1];
    if (!ultima) continue;
    const marca = REVISADO_POSTERIOR + posteriores.map((d) => d.name).join(", ");
    if (iRevisado >= 0 && (workbook.survey.rows[node.rowIndex]?.[iRevisado] ?? "").trim() === marca) continue;
    const mismaSeccion = structure.rowToSectionId.get(ultima.rowIndex) === structure.rowToSectionId.get(node.rowIndex);
    const nombres = new Set(structure.outline.filter((n) => n.rowIndex >= node.rowIndex && n.rowIndex <= fin && n.name).map((n) => n.name));
    // Moverla no puede dejar antes de ella a una pregunta que depende de ella.
    const estorba = structure.outline.some((n) => n.rowIndex > fin && n.rowIndex <= ultima.rowIndex
      && extractExpressionVariables(n.relevant).some((v) => nombres.has(v)));
    out.push({
      id: `condicion-posterior-${node.rowIndex}`,
      level: "warn",
      rowIndex: node.rowIndex,
      title: `La condición depende de una pregunta posterior`,
      detail: `Se abre según ${posteriores.map((d) => `"${d.label || d.name}"`).join(" y ")}, que se responde después. Al avanzar en orden, la entrevista ya pasó por aquí.`,
      ...(mismaSeccion && !estorba ? { arreglo: { etiqueta: `Colocar después de ${ultima.name}`, colocarDespuesDe: { fila: node.rowIndex, destino: ultima.rowIndex } } } : {}),
      revisar: { etiqueta: "Marcar como revisado", hoja: "survey", fila: node.rowIndex, columna: COLUMNA_REVISADO, valor: marca },
    });
  }
  return out;
}

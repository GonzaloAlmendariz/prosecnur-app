// Experimento de tratamiento y control con grupos libres (contraste del manual, 2026-12-02; diseño aprobado por
// Gonzalo ese día). Es el tipo general: el analista define cuántos grupos hay, con qué probabilidad toca cada uno y qué
// ve cada grupo (nada, una nota escrita aquí, o preguntas que ya están en el formulario).
//
// Filas que escribe (prefijo `tc`):
//   - `tc_r` = once(random()): el sorteo, una vez por entrevista;
//   - `tc_grupo` (etiqueta "Grupo asignado"): el código del grupo, equiprobable o con pesos. Queda en la base;
//   - `tc_g<k>`: la nota del grupo k, con relevant `${tc_grupo} = 'k'`;
//   - a las preguntas existentes de un grupo se les suma `${tc_grupo} = 'k'` a su relevant;
//   - lista `tc_grupos` en choices: el nombre de cada grupo (etiquetas del código en la base y en el Impreso, que
//     imprime "Grupo asignado: ____" y nombra el grupo en cada condición).

import { collectRefs, parseExpression } from "../logic";
import { combinarCondicion, quitarRama } from "../canvas-graph/condicionConexion";
import { deleteRow, insertRecord, rowToRecord, setCell } from "../parsing/sheetUtils";
import { indiceInsercion, type DestinoInsercion } from "../state/accionesConstructor";
import type { BuilderStructure, XlsformEditorWorkbook } from "../types";
import { formulaNivel, type NivelConjoint } from "./modeloConjoint";

export type ContenidoGrupo = { tipo: "nada" } | { tipo: "nota"; texto: string } | { tipo: "preguntas"; nombres: string[] };
export type GrupoTratamiento = { nombre: string; peso?: number; contenido: ContenidoGrupo };
export type DisenoTratamiento = { prefijo: string; grupos: GrupoTratamiento[] };

export type NombresTratamiento = { azar: string; grupo: string; lista: string; nota: (k: number) => string };

export const ROTULO_GRUPO = "Grupo asignado";
const NOMBRE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_GRUPOS = 6;

export const nombresTratamiento = (prefijo: string): NombresTratamiento => ({
  azar: `${prefijo}_r`,
  grupo: `${prefijo}_grupo`,
  lista: `${prefijo}_grupos`,
  nota: (k) => `${prefijo}_g${k}`,
});

export const condicionDeGrupo = (prefijo: string, k: number) => `\${${nombresTratamiento(prefijo).grupo}} = '${k}'`;

const nivelesDe = (d: DisenoTratamiento): NivelConjoint[] =>
  d.grupos.map((g, i) => ({ codigo: String(i + 1), texto: g.nombre.trim(), ...(g.peso != null ? { peso: g.peso } : {}) }));

/** Problemas del diseño, en castellano. `preguntas`: los nombres del formulario que se pueden asignar a un grupo. */
export function validarTratamiento(d: DisenoTratamiento, preguntas: readonly string[] = []): string[] {
  const out: string[] = [];
  if (!NOMBRE.test(d.prefijo)) out.push(`El prefijo "${d.prefijo}" no sirve como nombre de variable: usa letras, números y _.`);
  if (d.grupos.length < 2) out.push("Hacen falta al menos dos grupos.");
  if (d.grupos.length > MAX_GRUPOS) out.push(`Van a lo más ${MAX_GRUPOS} grupos.`);
  d.grupos.forEach((g, i) => {
    if (!g.nombre.trim()) out.push(`El grupo ${i + 1} no tiene nombre.`);
    if (g.contenido.tipo === "nota" && !g.contenido.texto.trim()) out.push(`La nota del grupo ${i + 1} está vacía.`);
    if (g.contenido.tipo === "preguntas" && !g.contenido.nombres.length) out.push(`Elige las preguntas que ve el grupo ${i + 1}.`);
    if (g.contenido.tipo === "preguntas" && preguntas.length) {
      const falta = g.contenido.nombres.find((n) => !preguntas.includes(n));
      if (falta) out.push(`La pregunta "${falta}" del grupo ${i + 1} no está en el formulario.`);
    }
  });
  const nombres = d.grupos.map((g) => g.nombre.trim()).filter(Boolean);
  if (new Set(nombres).size !== nombres.length) out.push("Dos grupos tienen el mismo nombre.");
  const asignadas = d.grupos.flatMap((g) => (g.contenido.tipo === "preguntas" ? g.contenido.nombres : []));
  const repetida = asignadas.find((n, i) => asignadas.indexOf(n) !== i);
  if (repetida) out.push(`La pregunta "${repetida}" está en dos grupos.`);
  if (d.grupos.every((g) => g.contenido.tipo === "nada")) out.push("Ningún grupo ve nada: el experimento no cambia lo que se muestra.");
  const pesos = d.grupos.map((g) => g.peso);
  const con = pesos.filter((p) => p != null);
  if (con.length && con.length !== pesos.length) out.push("O todos los grupos llevan peso o ninguno.");
  if (con.length === pesos.length && con.length) {
    const suma = con.reduce((s, p) => s + (p ?? 0), 0);
    if (Math.abs(suma - 1) > 0.001 || con.some((p) => (p ?? 0) <= 0)) out.push(`Los pesos deben ser positivos y sumar 100 % (suman ${Math.round(suma * 1000) / 10} %).`);
  }
  return out;
}

/** Filas nuevas del experimento (survey y choices). Las preguntas existentes no van aquí: se condicionan aparte. */
export function generarTratamiento(d: DisenoTratamiento): { survey: Record<string, string>[]; choices: Record<string, string>[] } {
  const n = nombresTratamiento(d.prefijo);
  const survey: Record<string, string>[] = [
    { type: "calculate", name: n.azar, calculation: "once(random())" },
    { type: "calculate", name: n.grupo, label: ROTULO_GRUPO, calculation: formulaNivel(n.azar, nivelesDe(d)) },
  ];
  d.grupos.forEach((g, i) => {
    if (g.contenido.tipo === "nota") survey.push({ type: "note", name: n.nota(i + 1), label: g.contenido.texto.trim(), relevant: condicionDeGrupo(d.prefijo, i + 1) });
  });
  const choices = d.grupos.map((g, i) => ({ list_name: n.lista, name: String(i + 1), label: g.nombre.trim() }));
  return { survey, choices };
}

// ---------------------------------------------------------------------------------------------------------------------
// Lectura del formulario
// ---------------------------------------------------------------------------------------------------------------------

export type LecturaTratamiento = {
  diseno: DisenoTratamiento;
  /** Filas propias del experimento (sorteo, grupo y notas), en orden. */
  filas: number[];
  /** Fila del cálculo del grupo: ancla para reescribirlo y para "Ver en el Constructor". */
  ancla: number;
};

type FilaLeida = { i: number; name?: string; type?: string; calculation?: string; relevant?: string; label?: string };

const registro = (wb: Pick<XlsformEditorWorkbook, "survey">, i: number) => rowToRecord(wb.survey, i);
const tipoBase = (t: string) => t.trim().split(/\s+/)[0] ?? "";

/** Pesos a partir de la fórmula: equiprobable → sin pesos; con umbrales `< c` acumulados → sus diferencias. */
function pesosDeFormula(formula: string, k: number): (number | undefined)[] {
  const cortes = [...formula.matchAll(/<\s*([0-9.]+)/g)].map((m) => Number(m[1]));
  if (cortes.length !== k - 1) return Array.from({ length: k }, () => undefined);
  const out = cortes.map((c, i) => c - (cortes[i - 1] ?? 0));
  out.push(1 - (cortes[cortes.length - 1] ?? 0));
  return out.map((p) => Math.round(p * 1e6) / 1e6);
}

/** Experimentos de tratamiento y control ya escritos: un `<p>_grupo` sorteado de `<p>_r` con su lista `<p>_grupos`. */
export function leerTratamientos(wb: Pick<XlsformEditorWorkbook, "survey" | "choices"> | null): LecturaTratamiento[] {
  if (!wb) return [];
  const out: LecturaTratamiento[] = [];
  const filas = wb.survey.rows.map((_, i): FilaLeida => {
    const r = registro(wb, i);
    return { i, name: r.name, type: r.type, calculation: r.calculation, relevant: r.relevant, label: r.label };
  });
  const listas = new Map<string, { codigo: string; etiqueta: string }[]>();
  wb.choices.rows.forEach((_, i) => {
    const c = rowToRecord(wb.choices, i);
    const l = (c.list_name ?? "").trim();
    if (l) listas.set(l, [...(listas.get(l) ?? []), { codigo: (c.name ?? "").trim(), etiqueta: (c.label ?? "").trim() }]);
  });
  for (const f of filas) {
    const m = /^(.+)_grupo$/.exec((f.name ?? "").trim());
    if (!m || tipoBase(f.type ?? "") !== "calculate") continue;
    const prefijo = m[1]!;
    const n = nombresTratamiento(prefijo);
    const opciones = listas.get(n.lista);
    const azar = filas.find((x) => (x.name ?? "").trim() === n.azar && /^once\(random\(\)\)$/.test((x.calculation ?? "").replace(/\s+/g, "")));
    if (!opciones || opciones.length < 2 || !azar || !(f.calculation ?? "").includes(`\${${n.azar}}`)) continue;
    const pesos = pesosDeFormula(f.calculation ?? "", opciones.length);
    const grupos: GrupoTratamiento[] = opciones.map((o, idx) => {
      const k = idx + 1;
      const nota = filas.find((x) => (x.name ?? "").trim() === n.nota(k) && tipoBase(x.type ?? "") === "note");
      const conGrupo = filas.filter((x) => x !== nota && x.i !== f.i && citaGrupo(x.relevant ?? "", n.grupo, String(k)));
      const contenido: ContenidoGrupo = nota
        ? { tipo: "nota", texto: (nota.label ?? "").trim() }
        : conGrupo.length
          ? { tipo: "preguntas", nombres: conGrupo.map((x) => (x.name ?? "").trim()) }
          : { tipo: "nada" };
      return { nombre: o.etiqueta || `Grupo ${k}`, ...(pesos[idx] != null ? { peso: pesos[idx] } : {}), contenido };
    });
    // Equiprobable: sin pesos, aunque la lectura los pueda deducir.
    const equi = formulaNivel(n.azar, opciones.map((o) => ({ codigo: o.codigo, texto: o.etiqueta }))) === (f.calculation ?? "").trim();
    const propias = [azar.i, f.i, ...grupos.flatMap((_, idx) => filas.filter((x) => (x.name ?? "").trim() === n.nota(idx + 1)).map((x) => x.i))];
    out.push({
      diseno: { prefijo, grupos: equi ? grupos.map(({ peso: _p, ...g }) => g) : grupos },
      filas: [...new Set(propias)].sort((a, b) => a - b),
      ancla: f.i,
    });
  }
  return out;
}

/** ¿La condición dice, como rama de primer nivel, que el grupo es `k`? */
function citaGrupo(relevant: string, grupo: string, k: string): boolean {
  const ast = parseExpression(relevant);
  if (!ast || ast.kind === "raw") return false;
  const ramas = ast.kind === "logical" && ast.op === "and" ? ast.operands : [ast];
  return ramas.some((r) => r.kind === "compare" && r.op === "=" && r.left.kind === "ref" && r.left.name === grupo && r.right.kind === "literal" && String(r.right.value) === k);
}

// ---------------------------------------------------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------------------------------------------------

export type ResultadoTratamiento = { ok: true; rowIndex: number } | { ok: false; motivos: string[] };

const nombresDel = (draft: XlsformEditorWorkbook) => new Set(draft.survey.rows.map((_, i) => (registro(draft, i).name ?? "").trim()));

/** Suma la condición de su grupo a las preguntas existentes. */
function condicionarPreguntas(draft: XlsformEditorWorkbook, d: DisenoTratamiento) {
  d.grupos.forEach((g, idx) => {
    if (g.contenido.tipo !== "preguntas") return;
    for (const nombre of g.contenido.nombres) {
      const i = draft.survey.rows.findIndex((_, j) => (registro(draft, j).name ?? "").trim() === nombre);
      if (i < 0) continue;
      setCell(draft.survey, i, "relevant", combinarCondicion(registro(draft, i).relevant ?? "", condicionDeGrupo(d.prefijo, idx + 1), "and"));
    }
  });
}

/** Quita de todas las filas la condición sobre el grupo del experimento. */
function descondicionar(draft: XlsformEditorWorkbook, prefijo: string) {
  const grupo = nombresTratamiento(prefijo).grupo;
  draft.survey.rows.forEach((_, i) => {
    const rel = registro(draft, i).relevant ?? "";
    const ast = parseExpression(rel);
    if (rel && ast && ast.kind !== "raw" && collectRefs(ast).has(grupo)) setCell(draft.survey, i, "relevant", quitarRama(rel, grupo));
  });
}

/** Un experimento nuevo en el lugar del «+». */
export function insertarTratamiento(draft: XlsformEditorWorkbook, structure: BuilderStructure, destino: DestinoInsercion, d: DisenoTratamiento): ResultadoTratamiento {
  const usados = nombresDel(draft);
  const problemas = validarTratamiento(d, [...usados]);
  if (problemas.length) return { ok: false, motivos: problemas };
  const { survey } = generarTratamiento(d);
  const listas = new Set(draft.choices.rows.map((_, i) => (rowToRecord(draft.choices, i).list_name ?? "").trim()));
  const choque = survey.find((f) => usados.has(f.name ?? "")) ?? (listas.has(nombresTratamiento(d.prefijo).lista) ? { name: nombresTratamiento(d.prefijo).lista } : null);
  if (choque) return { ok: false, motivos: [`El prefijo "${d.prefijo}" ya se usa en el formulario (${choque.name}). Elige otro.`] };
  return escribirEn(draft, indiceInsercion(structure, destino, draft.survey.rows.length), d);
}

function escribirEn(draft: XlsformEditorWorkbook, indice: number, d: DisenoTratamiento): ResultadoTratamiento {
  const { survey, choices } = generarTratamiento(d);
  survey.forEach((f, k) => insertRecord(draft.survey, indice + k, f));
  choices.forEach((c) => insertRecord(draft.choices, draft.choices.rows.length, c));
  condicionarPreguntas(draft, d);
  return { ok: true, rowIndex: indice };
}

/** Borra las filas y la lista del experimento y quita su condición de las preguntas. */
export function quitarTratamiento(draft: XlsformEditorWorkbook, lectura: LecturaTratamiento): ResultadoTratamiento {
  const n = nombresTratamiento(lectura.diseno.prefijo);
  const propias = new Set(lectura.filas);
  // Otra fila que use el sorteo para algo más que mostrarse (un cálculo, una restricción) se quedaría sin dato.
  for (let i = 0; i < draft.survey.rows.length; i++) {
    if (propias.has(i)) continue;
    const r = registro(draft, i);
    const fuera = Object.entries(r).filter(([c]) => c !== "relevant").map(([, v]) => v ?? "").join(" ");
    const usada = [n.azar, n.grupo].find((x) => fuera.includes(`\${${x}}`));
    if (usada) return { ok: false, motivos: [`"${(r.name ?? "").trim() || `fila ${i + 2}`}" usa "${usada}", que se borraría con el experimento.`] };
  }
  descondicionar(draft, lectura.diseno.prefijo);
  [...propias].sort((a, b) => b - a).forEach((i) => deleteRow(draft.survey, i));
  draft.choices.rows
    .map((_, i) => i)
    .filter((i) => (rowToRecord(draft.choices, i).list_name ?? "").trim() === n.lista)
    .sort((a, b) => b - a)
    .forEach((i) => deleteRow(draft.choices, i));
  return { ok: true, rowIndex: Math.max(0, lectura.ancla - 1) };
}

/** El experimento ya escrito, con el diseño editado: se quita y se vuelve a escribir donde estaba. */
export function reemplazarTratamiento(draft: XlsformEditorWorkbook, lectura: LecturaTratamiento, d: DisenoTratamiento): ResultadoTratamiento {
  // Las filas se borran desde la primera del experimento hacia abajo: esa posición sigue valiendo para reescribirlo.
  const inicio = lectura.filas[0]!;
  const usados = nombresDel(draft);
  for (const i of lectura.filas) usados.delete((registro(draft, i).name ?? "").trim());
  const problemas = validarTratamiento(d, [...usados]);
  if (problemas.length) return { ok: false, motivos: problemas };
  const q = quitarTratamiento(draft, lectura);
  if (!q.ok) return q;
  return escribirEn(draft, inicio, d);
}

export function tratamientoInicial(prefijo: string): DisenoTratamiento {
  return {
    prefijo,
    grupos: [
      { nombre: "Control", contenido: { tipo: "nada" } },
      { nombre: "Tratamiento", contenido: { tipo: "nota", texto: "" } },
    ],
  };
}

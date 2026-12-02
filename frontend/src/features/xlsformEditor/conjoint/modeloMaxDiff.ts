// Experimento MaxDiff o best-worst (contraste del manual, 2026-12-02; diseño aprobado por Gonzalo ese día). En cada
// pantalla se muestra un subconjunto de ítems y el encuestado marca el más y el menos importante.
//
// El editor arma un diseño balanceado (cada ítem sale casi las mismas veces en cada versión) y el sorteo elige una
// versión por encuestado. Filas que escribe (prefijo `md`):
//   - `md_r` = once(random()) y `md_version` (equiprobable): la versión que le tocó, queda en la base;
//   - por pantalla t: `md_t<t>_set` (los códigos de esa pantalla según la versión, separados por espacio) y un grupo
//     field-list `md_t<t>` con `md_t<t>_mas` y `md_t<t>_menos`, ambas `select_one` de la lista de ítems filtradas con
//     selected(${md_t<t>_set}, name); "menos" no acepta el ítem marcado como "más".
// Los ítems son una lista del formulario o la lista `<p>_items` escrita aquí.

import { deleteRow, insertRecord, rowToRecord } from "../parsing/sheetUtils";
import { indiceInsercion, type DestinoInsercion } from "../state/accionesConstructor";
import type { BuilderStructure, XlsformEditorWorkbook } from "../types";
import { formulaNivel } from "./modeloConjoint";

export type DisenoMaxDiff = {
  prefijo: string;
  /** Lista de opciones del formulario con los ítems; vacía si los ítems se escriben aquí (`items`). */
  lista: string;
  /** Ítems escritos aquí (código = posición). Solo si `lista` está vacía. */
  items: string[];
  porPantalla: number;
  pantallas: number;
  versiones: number;
  textoMas: string;
  textoMenos: string;
  /** Pantallas de cada versión: [versión][pantalla] = códigos. Lo arma `armarDiseno`. */
  diseno: string[][][];
};

export type NombresMaxDiff = {
  azar: string;
  version: string;
  listaPropia: string;
  set: (t: number) => string;
  grupo: (t: number) => string;
  mas: (t: number) => string;
  menos: (t: number) => string;
};

const NOMBRE = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const MENSAJE_MENOS = "Ese ítem ya lo marcó como el más importante.";

export const nombresMaxDiff = (p: string): NombresMaxDiff => ({
  azar: `${p}_r`,
  version: `${p}_version`,
  listaPropia: `${p}_items`,
  set: (t) => `${p}_t${t}_set`,
  grupo: (t) => `${p}_t${t}`,
  mas: (t) => `${p}_t${t}_mas`,
  menos: (t) => `${p}_t${t}_menos`,
});

const listaDe = (d: DisenoMaxDiff) => (d.lista.trim() ? d.lista.trim() : nombresMaxDiff(d.prefijo).listaPropia);

/** Generador con semilla, para que el diseño sea reproducible. */
function azarCon(semilla: number): () => number {
  let a = semilla >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Una versión balanceada: cada ítem aparece casi las mismas veces, nunca dos veces en una pantalla. */
function unaVersion(codigos: readonly string[], porPantalla: number, pantallas: number, azar: () => number): string[][] | null {
  const cuenta = new Map(codigos.map((c) => [c, 0]));
  const pares = new Map<string, number>();
  const out: string[][] = [];
  for (let t = 0; t < pantallas; t++) {
    // Los menos usados primero; entre iguales, los que menos se han visto juntos; el azar desempata.
    const elegidos: string[] = [];
    const candidatos = [...codigos];
    while (elegidos.length < porPantalla) {
      let mejor: string | null = null;
      let puntaje = Infinity;
      for (const c of candidatos) {
        if (elegidos.includes(c)) continue;
        const juntos = elegidos.reduce((s, e) => s + (pares.get([c, e].sort().join("|")) ?? 0), 0);
        const p = (cuenta.get(c) ?? 0) * 1000 + juntos * 10 + azar();
        if (p < puntaje) { puntaje = p; mejor = c; }
      }
      if (mejor == null) return null;
      elegidos.push(mejor);
    }
    for (const c of elegidos) cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
    for (let i = 0; i < elegidos.length; i++) for (let j = i + 1; j < elegidos.length; j++) {
      const k = [elegidos[i]!, elegidos[j]!].sort().join("|");
      pares.set(k, (pares.get(k) ?? 0) + 1);
    }
    // Dentro de la pantalla, en orden al azar.
    for (let i = elegidos.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [elegidos[i], elegidos[j]] = [elegidos[j]!, elegidos[i]!]; }
    out.push(elegidos);
  }
  return out;
}

/** El diseño de todas las versiones, a partir de una semilla. */
export function armarDiseno(codigos: readonly string[], porPantalla: number, pantallas: number, versiones: number, semilla: number): string[][][] {
  if (codigos.length < porPantalla || porPantalla < 2 || pantallas < 1 || versiones < 1) return [];
  const azar = azarCon(semilla);
  return Array.from({ length: versiones }, () => unaVersion(codigos, porPantalla, pantallas, azar) ?? []);
}

/** Pantallas que hacen falta para que cada ítem salga `veces` veces por versión. */
export const pantallasSugeridas = (nItems: number, porPantalla: number, veces = 3) => Math.max(1, Math.ceil((nItems * veces) / Math.max(1, porPantalla)));

/** Cuántas veces sale cada ítem en una versión (mínimo y máximo), para decirlo en el panel. */
export function vecesPorItem(diseno: readonly string[][][], codigos: readonly string[]): { min: number; max: number } {
  let min = Infinity;
  let max = 0;
  for (const v of diseno) {
    const cuenta = new Map(codigos.map((c) => [c, 0]));
    for (const p of v) for (const c of p) cuenta.set(c, (cuenta.get(c) ?? 0) + 1);
    for (const n of cuenta.values()) { min = Math.min(min, n); max = Math.max(max, n); }
  }
  return { min: Number.isFinite(min) ? min : 0, max };
}

export function validarMaxDiff(d: DisenoMaxDiff, codigos: readonly string[], listas: readonly string[] = []): string[] {
  const out: string[] = [];
  if (!NOMBRE.test(d.prefijo)) out.push(`El prefijo "${d.prefijo}" no sirve como nombre de variable: usa letras, números y _.`);
  if (d.lista.trim() && listas.length && !listas.includes(d.lista.trim())) out.push(`La lista "${d.lista}" no existe en el formulario.`);
  if (!d.lista.trim()) {
    d.items.forEach((t, i) => { if (!t.trim()) out.push(`El ítem ${i + 1} no tiene texto.`); });
    const textos = d.items.map((t) => t.trim()).filter(Boolean);
    if (new Set(textos).size !== textos.length) out.push("Dos ítems dicen lo mismo.");
  }
  if (codigos.length < 4) out.push("Hacen falta al menos cuatro ítems.");
  if (d.porPantalla < 3 || d.porPantalla > 5) out.push("Por pantalla van de 3 a 5 ítems.");
  if (codigos.length && d.porPantalla >= codigos.length) out.push("Por pantalla deben ir menos ítems que el total; si no, todas las pantallas son iguales.");
  if (d.pantallas < 2 || d.pantallas > 30) out.push("Van de 2 a 30 pantallas.");
  if (d.versiones < 1 || d.versiones > 10) out.push("Van de 1 a 10 versiones.");
  if (!d.textoMas.trim() || !d.textoMenos.trim()) out.push("Faltan las preguntas de más y menos importante.");
  if (!out.length && (d.diseno.length !== d.versiones || d.diseno.some((v) => v.length !== d.pantallas || v.some((p) => p.length !== d.porPantalla)))) {
    out.push("El diseño no corresponde a los parámetros: vuelve a armarlo.");
  }
  return out;
}

/** El conjunto de una pantalla según la versión. */
function formulaSet(d: DisenoMaxDiff, t: number): string {
  const n = nombresMaxDiff(d.prefijo);
  const lit = (v: number) => `'${d.diseno[v]![t]!.join(" ")}'`;
  let expr = lit(d.diseno.length - 1);
  for (let v = d.diseno.length - 2; v >= 0; v--) expr = `if(\${${n.version}} = '${v + 1}', ${lit(v)}, ${expr})`;
  return expr;
}

/** Filas nuevas (survey y, si los ítems se escriben aquí, su lista en choices). */
export function generarMaxDiff(d: DisenoMaxDiff): { survey: Record<string, string>[]; choices: Record<string, string>[] } {
  const n = nombresMaxDiff(d.prefijo);
  const lista = listaDe(d);
  const versiones = Array.from({ length: d.versiones }, (_, i) => ({ codigo: String(i + 1), texto: String(i + 1) }));
  const survey: Record<string, string>[] = [
    { type: "calculate", name: n.azar, calculation: "once(random())" },
    { type: "calculate", name: n.version, calculation: formulaNivel(n.azar, versiones) },
  ];
  for (let t = 1; t <= d.pantallas; t++) {
    const filtro = `selected(\${${n.set(t)}}, name)`;
    survey.push(
      { type: "calculate", name: n.set(t), calculation: formulaSet(d, t - 1) },
      { type: "begin_group", name: n.grupo(t), label: `Pantalla ${t} de ${d.pantallas}`, appearance: "field-list" },
      { type: `select_one ${lista}`, name: n.mas(t), label: d.textoMas.trim(), choice_filter: filtro, required: "yes" },
      { type: `select_one ${lista}`, name: n.menos(t), label: d.textoMenos.trim(), choice_filter: filtro, required: "yes", constraint: `. != \${${n.mas(t)}}`, constraint_message: MENSAJE_MENOS },
      { type: "end_group", name: "" },
    );
  }
  const choices = d.lista.trim() ? [] : d.items.map((t, i) => ({ list_name: n.listaPropia, name: String(i + 1), label: t.trim() }));
  return { survey, choices };
}

// ---------------------------------------------------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------------------------------------------------

export type LecturaMaxDiff = { diseno: DisenoMaxDiff; filas: number[]; ancla: number };

type Fila = { i: number; type: string; name: string; label: string; calculation: string; appearance: string };

/** MaxDiff ya escritos: `<p>_version` sorteada de `<p>_r` y pantallas `<p>_t<t>_set` / `_mas` / `_menos`. */
export function leerMaxDiff(wb: Pick<XlsformEditorWorkbook, "survey" | "choices"> | null): LecturaMaxDiff[] {
  if (!wb) return [];
  const filas: Fila[] = wb.survey.rows.map((_, i) => {
    const r = rowToRecord(wb.survey, i);
    return { i, type: (r.type ?? "").trim(), name: (r.name ?? "").trim(), label: (r.label ?? "").trim(), calculation: (r.calculation ?? "").trim(), appearance: (r.appearance ?? "").trim() };
  });
  const porNombre = new Map(filas.filter((f) => f.name).map((f) => [f.name, f]));
  const out: LecturaMaxDiff[] = [];
  for (const f of filas) {
    const m = /^(.+)_t1_set$/.exec(f.name);
    if (!m || f.type !== "calculate") continue;
    const p = m[1]!;
    const n = nombresMaxDiff(p);
    if (!porNombre.has(n.azar) || !porNombre.has(n.version)) continue;
    const sets: string[][][] = [];
    let t = 1;
    const propias: number[] = [porNombre.get(n.azar)!.i, porNombre.get(n.version)!.i];
    let lista = "";
    let textoMas = "";
    let textoMenos = "";
    while (porNombre.has(n.set(t)) && porNombre.has(n.mas(t)) && porNombre.has(n.menos(t))) {
      const literales = [...porNombre.get(n.set(t))!.calculation.matchAll(/'([^']*)'/g)].map((x) => x[1]!).filter((x) => x.includes(" "));
      sets.push(literales.map((x) => x.trim().split(/\s+/)));
      const mas = porNombre.get(n.mas(t))!;
      lista = mas.type.split(/\s+/)[1] ?? "";
      textoMas = mas.label;
      textoMenos = porNombre.get(n.menos(t))!.label;
      const g = porNombre.get(n.grupo(t));
      const ini = g ? g.i : porNombre.get(n.set(t))!.i;
      // La pantalla: su conjunto, el grupo hasta su cierre.
      propias.push(porNombre.get(n.set(t))!.i, ini, mas.i, porNombre.get(n.menos(t))!.i);
      if (g) {
        const fin = filas.find((x) => x.i > porNombre.get(n.menos(t))!.i && x.type === "end_group");
        if (fin) propias.push(fin.i);
      }
      t++;
    }
    const pantallas = t - 1;
    if (pantallas < 1 || !sets[0]?.length) continue;
    const versiones = sets[0].length;
    const diseno = Array.from({ length: versiones }, (_, v) => sets.map((s) => s[v] ?? []));
    const propia = lista === n.listaPropia;
    const items = propia
      ? wb.choices.rows.map((_, i) => rowToRecord(wb.choices, i)).filter((c) => (c.list_name ?? "").trim() === lista).map((c) => (c.label ?? "").trim())
      : [];
    out.push({
      diseno: { prefijo: p, lista: propia ? "" : lista, items, porPantalla: sets[0][0]?.length ?? 0, pantallas, versiones, textoMas, textoMenos, diseno },
      filas: [...new Set(propias)].sort((a, b) => a - b),
      ancla: porNombre.get(n.version)!.i,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------------------------------------------------

export type ResultadoMaxDiff = { ok: true; rowIndex: number } | { ok: false; motivos: string[] };

const nombresUsados = (draft: XlsformEditorWorkbook) => new Set(draft.survey.rows.map((_, i) => (rowToRecord(draft.survey, i).name ?? "").trim()));
const listasDel = (draft: XlsformEditorWorkbook) => new Set(draft.choices.rows.map((_, i) => (rowToRecord(draft.choices, i).list_name ?? "").trim()));
const codigosDe = (draft: XlsformEditorWorkbook, d: DisenoMaxDiff) =>
  d.lista.trim()
    ? draft.choices.rows.map((_, i) => rowToRecord(draft.choices, i)).filter((c) => (c.list_name ?? "").trim() === d.lista.trim()).map((c) => (c.name ?? "").trim())
    : d.items.map((_, i) => String(i + 1));

function escribirEn(draft: XlsformEditorWorkbook, indice: number, d: DisenoMaxDiff): ResultadoMaxDiff {
  const { survey, choices } = generarMaxDiff(d);
  survey.forEach((f, k) => insertRecord(draft.survey, indice + k, f));
  choices.forEach((c) => insertRecord(draft.choices, draft.choices.rows.length, c));
  return { ok: true, rowIndex: indice };
}

export function insertarMaxDiff(draft: XlsformEditorWorkbook, structure: BuilderStructure, destino: DestinoInsercion, d: DisenoMaxDiff): ResultadoMaxDiff {
  const problemas = validarMaxDiff(d, codigosDe(draft, d), [...listasDel(draft)]);
  if (problemas.length) return { ok: false, motivos: problemas };
  const usados = nombresUsados(draft);
  const choque = generarMaxDiff(d).survey.find((f) => f.name && usados.has(f.name));
  if (choque || (!d.lista.trim() && listasDel(draft).has(nombresMaxDiff(d.prefijo).listaPropia))) {
    return { ok: false, motivos: [`El prefijo "${d.prefijo}" ya se usa en el formulario (${choque?.name ?? nombresMaxDiff(d.prefijo).listaPropia}). Elige otro.`] };
  }
  return escribirEn(draft, indiceInsercion(structure, destino, draft.survey.rows.length), d);
}

/** Borra las filas del experimento y su lista propia, si la tiene. */
export function quitarMaxDiff(draft: XlsformEditorWorkbook, lectura: LecturaMaxDiff): ResultadoMaxDiff {
  const propias = new Set(lectura.filas);
  const nombres = lectura.filas.map((i) => (rowToRecord(draft.survey, i).name ?? "").trim()).filter(Boolean);
  for (let i = 0; i < draft.survey.rows.length; i++) {
    if (propias.has(i)) continue;
    const usada = nombres.find((x) => draft.survey.rows[i]!.some((c) => (c ?? "").includes(`\${${x}}`)));
    if (usada) return { ok: false, motivos: [`"${(rowToRecord(draft.survey, i).name ?? "").trim() || `fila ${i + 2}`}" usa "${usada}", que se borraría con el experimento.`] };
  }
  [...propias].sort((a, b) => b - a).forEach((i) => deleteRow(draft.survey, i));
  if (!lectura.diseno.lista.trim()) {
    const lista = nombresMaxDiff(lectura.diseno.prefijo).listaPropia;
    draft.choices.rows.map((_, i) => i).filter((i) => (rowToRecord(draft.choices, i).list_name ?? "").trim() === lista).sort((a, b) => b - a).forEach((i) => deleteRow(draft.choices, i));
  }
  return { ok: true, rowIndex: Math.max(0, lectura.filas[0]! - 1) };
}

export function reemplazarMaxDiff(draft: XlsformEditorWorkbook, lectura: LecturaMaxDiff, d: DisenoMaxDiff): ResultadoMaxDiff {
  const inicio = lectura.filas[0]!;
  const problemas = validarMaxDiff(d, codigosDe(draft, d), [...listasDel(draft)]);
  if (problemas.length) return { ok: false, motivos: problemas };
  const q = quitarMaxDiff(draft, lectura);
  if (!q.ok) return q;
  return escribirEn(draft, inicio, d);
}

export function maxDiffInicial(prefijo: string, lista = "", codigos: readonly string[] = []): DisenoMaxDiff {
  const items = lista ? [] : ["", "", "", "", "", ""];
  const n = lista ? codigos.length : items.length;
  const porPantalla = 4;
  const pantallas = pantallasSugeridas(n, porPantalla);
  const cods = lista ? codigos : items.map((_, i) => String(i + 1));
  return {
    prefijo,
    lista,
    items,
    porPantalla,
    pantallas,
    versiones: 3,
    textoMas: "¿Cuál es el **más** importante?",
    textoMenos: "¿Cuál es el **menos** importante?",
    diseno: armarDiseno(cods, porPantalla, pantallas, 3, 1),
  };
}

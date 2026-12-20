// Modelo puro del diálogo "Datos del informe" (decisiones G8, G12 y G13 del revamp de Gráficos). Traduce entre lo que
// guarda el backend (`DatosInforme`) y lo que se edita en el diálogo (`BorradorInforme`), y valida antes de enviar con
// las mismas reglas del motor (graficos_informe_datos.R): un error se dice en su campo, nada se descarta en silencio.

import type { DatosInforme, EdicionInforme, VariableCandidata } from "../../../../api/graficosDatosInforme";

export type OrigenPublicos = "bases" | "variable";

export type FilaEdicion = {
  /** Clave local de la fila (React); no viaja al backend. */
  clave: string;
  rotulo: string;
  /** Nombre de la variable del filtro; "" sin elegir. */
  variable: string;
  /** Código de la categoría; "" sin elegir. */
  codigo: string;
  /** Códigos que la edición guardada tenía además del primero (el diálogo edita uno; los demás se conservan). */
  extras: string[];
  /**
   * Lo que el filtro guardado trae por otras variables. El diálogo edita una variable por edición y conserva las demás,
   * para que guardar sin tocarla no amplíe la edición a casos que antes quedaban fuera.
   */
  resto: Record<string, string[]>;
};

/** Una pregunta de la medición anterior: se elige de la lista y su cifra se escribe en su propia casilla. */
export type FilaCifra = {
  /** Clave local de la fila (React); no viaja al backend. */
  clave: string;
  /** Nombre de la pregunta; "" sin elegir. */
  pregunta: string;
  /** La cifra tal como se escribe (de 0 a 100); se lee al validar. */
  cifra: string;
};

export type BorradorInforme = {
  origen: OrigenPublicos;
  /** Clave de la variable de los públicos (`claveVariable`); "" sin elegir. */
  publicos: string;
  anteriorRotulo: string;
  anteriorCifras: FilaCifra[];
  ediciones: FilaEdicion[];
};

export const BORRADOR_VACIO: BorradorInforme = { origen: "bases", publicos: "", anteriorRotulo: "", anteriorCifras: [], ediciones: [] };

/** Una variable candidata se nombra por base y variable: la misma variable puede estar en dos bases. */
export function claveVariable(base: string, variable: string): string {
  return JSON.stringify([base, variable]);
}

export function variableDeClave(clave: string): { base: string; variable: string } | null {
  try {
    const x: unknown = JSON.parse(clave);
    if (Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && typeof x[1] === "string") return { base: x[0], variable: x[1] };
  } catch {
    // Una clave que no es JSON no corresponde a ninguna variable candidata.
  }
  return null;
}

// ---------- Cifras de la medición anterior ----------

export type ErroresCifra = { pregunta?: string; cifra?: string };

export type CifrasLeidas = { cifras: Record<string, number>; errores: Record<string, ErroresCifra> };

let siguienteCifra = 0;
export function nuevaFilaCifra(pregunta = "", cifra = ""): FilaCifra {
  siguienteCifra += 1;
  return { clave: `cifra-${siguienteCifra}`, pregunta, cifra };
}

export function cifrasAFilas(cifras: Record<string, number>): FilaCifra[] {
  return Object.entries(cifras).map(([p, v]) => nuevaFilaCifra(p, String(v)));
}

/**
 * Lee las filas de la medición anterior. Una fila vacía no cuenta; a una a medias le falta lo suyo. La cifra admite
 * coma o punto decimal y va de 0 a 100. Una pregunta elegida dos veces se marca en la segunda.
 * `completas = false` calla lo que falta (se dice al intentar guardar) y deja los errores de lo ya escrito.
 */
export function leerFilasCifras(filas: readonly FilaCifra[], completas = true): CifrasLeidas {
  const cifras: Record<string, number> = {};
  const errores: Record<string, ErroresCifra> = {};
  for (const fila of filas) {
    const escrita = fila.cifra.trim().replace(/\s*%$/, "");
    if (!fila.pregunta && !escrita) continue;
    const e: ErroresCifra = {};
    if (!fila.pregunta) { if (completas) e.pregunta = "Falta la pregunta."; }
    else if (fila.pregunta in cifras) e.pregunta = "Esta pregunta ya tiene cifra.";
    const valor = Number(escrita.replace(",", "."));
    if (!escrita) { if (completas) e.cifra = "Falta la cifra."; }
    else if (!/^-?[0-9]+([.,][0-9]+)?$/.test(escrita) || !Number.isFinite(valor)) e.cifra = "Solo el número.";
    else if (valor < 0 || valor > 100) e.cifra = "De 0 a 100.";
    if (Object.keys(e).length) { errores[fila.clave] = e; continue; }
    if (fila.pregunta && escrita) cifras[fila.pregunta] = valor;
  }
  return { cifras, errores };
}

// ---------- Ediciones ----------

/** Identificador de una edición desde su rótulo: minúsculas sin tildes, letras, números y guiones. */
export function slugEdicion(rotulo: string): string {
  const s = rotulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "edicion";
}

/** Los identificadores de las filas, en orden: el slug del rótulo, con -2, -3 si se repite. */
export function idsDeEdiciones(rotulos: readonly string[]): string[] {
  const usados = new Set<string>();
  return rotulos.map((r) => {
    const base = slugEdicion(r);
    let id = base;
    for (let k = 2; usados.has(id); k += 1) id = `${base}-${k}`;
    usados.add(id);
    return id;
  });
}

let siguienteClave = 0;
export function nuevaFilaEdicion(): FilaEdicion {
  siguienteClave += 1;
  return { clave: `edicion-${siguienteClave}`, rotulo: "", variable: "", codigo: "", extras: [], resto: {} };
}

function filaDesdeEdicion(e: EdicionInforme): FilaEdicion {
  const [[variable = "", codigos = []] = [], ...otras] = Object.entries(e.filtro);
  const [codigo = "", ...extras] = codigos;
  return { ...nuevaFilaEdicion(), rotulo: e.rotulo, variable, codigo, extras, resto: Object.fromEntries(otras) };
}

/**
 * Variables para filtrar ediciones: una por nombre aunque esté en varias bases (el filtro se aplica en cada base que la
 * tiene), con las categorías de todas en el orden en que aparecen.
 */
export type VariableEdicion = { variable: string; rotulo: string; bases: string[]; categorias: { codigo: string; rotulo: string }[] };

export function variablesParaEdiciones(variables: readonly VariableCandidata[]): VariableEdicion[] {
  const porNombre = new Map<string, VariableEdicion>();
  for (const v of variables) {
    const actual = porNombre.get(v.variable);
    if (!actual) {
      porNombre.set(v.variable, { variable: v.variable, rotulo: v.rotulo, bases: [v.base], categorias: [...v.categorias] });
      continue;
    }
    if (!actual.bases.includes(v.base)) actual.bases.push(v.base);
    for (const c of v.categorias) if (!actual.categorias.some((x) => x.codigo === c.codigo)) actual.categorias.push(c);
  }
  return [...porNombre.values()];
}

// ---------- Borrador <-> informe ----------

export function borradorDesdeInforme(informe: DatosInforme | null, variables: readonly VariableCandidata[]): BorradorInforme {
  if (!informe) return { ...BORRADOR_VACIO, anteriorCifras: [], ediciones: [] };
  const pub = informe.publicos;
  let publicos = "";
  if (pub) {
    // Sin base guardada, la primera base que tiene la variable.
    const base = pub.base || variables.find((v) => v.variable === pub.variable)?.base || "";
    publicos = claveVariable(base, pub.variable);
  }
  return {
    origen: pub ? "variable" : "bases",
    publicos,
    anteriorRotulo: informe.medicion_anterior?.rotulo ?? "",
    anteriorCifras: informe.medicion_anterior ? cifrasAFilas(informe.medicion_anterior.cifras) : [],
    ediciones: (informe.ediciones ?? []).map(filaDesdeEdicion),
  };
}

export type ErroresEdicion = { rotulo?: string; variable?: string; codigo?: string };

export type ErroresBorrador = {
  publicos?: string;
  anterior?: string;
  /** Por clave de fila de la medición anterior. */
  cifras: Record<string, ErroresCifra>;
  /** Por clave de fila. */
  ediciones: Record<string, ErroresEdicion>;
};

export type Validacion = { informe: DatosInforme | null; errores: ErroresBorrador; valido: boolean };

export function validarBorrador(b: BorradorInforme, variables: readonly VariableCandidata[]): Validacion {
  const errores: ErroresBorrador = { cifras: {}, ediciones: {} };
  const informe: DatosInforme = {};

  if (b.origen === "variable") {
    const v = variableDeClave(b.publicos);
    if (!v) errores.publicos = "Falta la variable que separa los públicos.";
    else informe.publicos = { origen: "variable", variable: v.variable, base: v.base };
  }

  const { cifras, errores: erroresCifras } = leerFilasCifras(b.anteriorCifras);
  errores.cifras = erroresCifras;
  // Con una fila en error, la fila lo dice; la medición no se envía a medias.
  if (!Object.keys(erroresCifras).length) {
    if (Object.keys(cifras).length) informe.medicion_anterior = { rotulo: b.anteriorRotulo.trim(), cifras };
    else if (b.anteriorRotulo.trim()) errores.anterior = "Faltan las cifras de la medición anterior.";
  }

  const ids = idsDeEdiciones(b.ediciones.map((e) => e.rotulo.trim()));
  const porVariable = new Map(variablesParaEdiciones(variables).map((v) => [v.variable, v]));
  const ediciones: EdicionInforme[] = [];
  b.ediciones.forEach((fila, i) => {
    const e: ErroresEdicion = {};
    const rotulo = fila.rotulo.trim();
    if (!rotulo) e.rotulo = "Falta el rótulo.";
    if (!fila.variable) e.variable = "Falta la variable.";
    else if (!porVariable.has(fila.variable)) e.variable = `${fila.variable} no está en las bases del informe.`;
    if (!fila.codigo) e.codigo = "Falta la categoría.";
    if (Object.keys(e).length) {
      errores.ediciones[fila.clave] = e;
      return;
    }
    const codigos = [...new Set([fila.codigo, ...fila.extras])];
    // La variable que se edita manda sobre la misma variable del resto guardado.
    ediciones.push({ id: ids[i] ?? slugEdicion(rotulo), rotulo, filtro: { ...fila.resto, [fila.variable]: codigos } });
  });
  if (ediciones.length) informe.ediciones = ediciones;

  const valido = !errores.publicos && !errores.anterior && !Object.keys(errores.cifras).length && !Object.keys(errores.ediciones).length;
  return { informe: Object.keys(informe).length ? informe : null, errores, valido };
}

/** "1 edición", "2 ediciones". */
export function rotuloEdiciones(n: number): string {
  return n === 1 ? "1 edición" : `${n} ediciones`;
}

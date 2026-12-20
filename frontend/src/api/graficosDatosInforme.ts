// graficosDatosInforme.ts: datos del informe de Gráficos que no son de una lámina (decisiones G8, G12 y G13).
//
// Contrato: `router_graficos_informe.R` y `graficos_informe_datos.R`. Los públicos (cada base o las categorías de una
// variable), la medición anterior escrita y las ediciones por actor. Todo campo es opcional para el normalizador: un
// payload vacío o un campo que esta versión no entiende cae a "sin declarar", nunca inventa una edición ni una cifra.
// Patrón de `normalizeGraficosShareInspect` y `graficosDiferencias.ts`.

import { apiFetch, handle, headers } from "./core";

export type PublicosInforme = { origen: "variable"; variable: string; base: string };

export type MedicionAnteriorInforme = { rotulo: string; cifras: Record<string, number> };

/** Una edición: el mismo informe sobre los casos que cumplen el filtro (variable -> códigos). */
export type EdicionInforme = { id: string; rotulo: string; filtro: Record<string, string[]> };

export type DatosInforme = {
  publicos?: PublicosInforme;
  medicion_anterior?: MedicionAnteriorInforme;
  ediciones?: EdicionInforme[];
};

export type CategoriaCandidata = { codigo: string; rotulo: string };

/** Variable de una sola opción con dos categorías o más: separa públicos o filtra ediciones. */
export type VariableCandidata = { base: string; variable: string; rotulo: string; categorias: CategoriaCandidata[] };

/** Pregunta de una sola opción a la que se le puede escribir la cifra de la medición anterior (una por nombre). */
export type PreguntaCandidata = { variable: string; rotulo: string; bases: string[] };

export type DatosInformeRespuesta = { informe: DatosInforme | null; variables: VariableCandidata[]; preguntas: PreguntaCandidata[] };

export type DatosInformeGuardado = { informe: DatosInforme | null; saved_at: string | null };

// ---------- Normalizadores ----------

type Registro = Record<string, unknown>;

const esRegistro = (v: unknown): v is Registro => !!v && typeof v === "object" && !Array.isArray(v);
const registro = (v: unknown): Registro => (esRegistro(v) ? v : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const texto = (v: unknown): string => {
  // R con `auto_unbox` puede mandar un escalar como arreglo de uno.
  const x = Array.isArray(v) && v.length === 1 ? v[0] : v;
  if (typeof x === "string") return x.trim();
  if (typeof x === "number" && Number.isFinite(x)) return String(x);
  return "";
};
const numeroONulo = (v: unknown): number | null => {
  const x = Array.isArray(v) && v.length === 1 ? v[0] : v;
  if (x === null || x === undefined || x === "" || typeof x === "boolean") return null;
  const n = typeof x === "number" ? x : Number(x);
  return Number.isFinite(n) ? n : null;
};

/** Códigos de un filtro: un escalar (unboxed) o un arreglo; sin vacíos ni repetidos. */
function codigosDe(v: unknown): string[] {
  const crudos = Array.isArray(v) ? v : [v];
  return [...new Set(crudos.map(texto).filter(Boolean))];
}

export function normalizePublicosInforme(raw: unknown): PublicosInforme | undefined {
  const r = registro(raw);
  const variable = texto(r.variable);
  // Solo el origen por variable se guarda; "bases" es lo de siempre y no se declara.
  if (texto(r.origen) !== "variable" || !variable) return undefined;
  return { origen: "variable", variable, base: texto(r.base) };
}

export function normalizeMedicionAnterior(raw: unknown): MedicionAnteriorInforme | undefined {
  const r = registro(raw);
  const cifras: Record<string, number> = {};
  for (const [pregunta, valor] of Object.entries(registro(r.cifras))) {
    const n = numeroONulo(valor);
    if (pregunta.trim() && n !== null) cifras[pregunta.trim()] = n;
  }
  if (!Object.keys(cifras).length) return undefined;
  return { rotulo: texto(r.rotulo), cifras };
}

export function normalizeEdicionInforme(raw: unknown): EdicionInforme | null {
  const r = registro(raw);
  const id = texto(r.id);
  const rotulo = texto(r.rotulo);
  if (!id || !rotulo) return null;
  const filtro: Record<string, string[]> = {};
  for (const [variable, valor] of Object.entries(registro(r.filtro))) {
    const codigos = codigosDe(valor);
    if (variable.trim() && codigos.length) filtro[variable.trim()] = codigos;
  }
  // Una edición sin filtro sería el informe completo con otro nombre: no se ofrece.
  if (!Object.keys(filtro).length) return null;
  return { id, rotulo, filtro };
}

/** Los datos del informe, o `null` si no hay nada declarado. */
export function normalizeDatosInforme(raw: unknown): DatosInforme | null {
  if (!esRegistro(raw)) return null;
  const out: DatosInforme = {};
  const publicos = normalizePublicosInforme(raw.publicos);
  if (publicos) out.publicos = publicos;
  const anterior = normalizeMedicionAnterior(raw.medicion_anterior);
  if (anterior) out.medicion_anterior = anterior;
  const vistos = new Set<string>();
  const ediciones = lista(raw.ediciones)
    .map(normalizeEdicionInforme)
    .filter((e): e is EdicionInforme => {
      if (!e || vistos.has(e.id)) return false;
      vistos.add(e.id);
      return true;
    });
  if (ediciones.length) out.ediciones = ediciones;
  return Object.keys(out).length ? out : null;
}

function normalizeCategoria(raw: unknown): CategoriaCandidata | null {
  if (typeof raw === "string" || typeof raw === "number") {
    const codigo = texto(raw);
    return codigo ? { codigo, rotulo: codigo } : null;
  }
  const r = registro(raw);
  const codigo = texto(r.codigo);
  if (!codigo) return null;
  return { codigo, rotulo: texto(r.rotulo) || codigo };
}

export function normalizeVariableCandidata(raw: unknown): VariableCandidata | null {
  const r = registro(raw);
  const variable = texto(r.variable);
  if (!variable) return null;
  const vistas = new Set<string>();
  const categorias = lista(r.categorias).map(normalizeCategoria).filter((c): c is CategoriaCandidata => {
    if (!c || vistas.has(c.codigo)) return false;
    vistas.add(c.codigo);
    return true;
  });
  return { base: texto(r.base), variable, rotulo: texto(r.rotulo) || variable, categorias };
}

export function normalizePreguntaCandidata(raw: unknown): PreguntaCandidata | null {
  const r = registro(raw);
  const variable = texto(r.variable);
  if (!variable) return null;
  const bases = [...new Set(lista(Array.isArray(r.bases) ? r.bases : [r.bases]).map(texto).filter(Boolean))];
  return { variable, rotulo: texto(r.rotulo) || variable, bases };
}

export function normalizeDatosInformeRespuesta(raw: unknown): DatosInformeRespuesta {
  const r = registro(raw);
  const vistas = new Set<string>();
  const variables = lista(r.variables).map(normalizeVariableCandidata).filter((v): v is VariableCandidata => {
    if (!v) return false;
    const clave = `${v.base}\u0000${v.variable}`;
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
  const nombres = new Set<string>();
  const preguntas = lista(r.preguntas).map(normalizePreguntaCandidata).filter((p): p is PreguntaCandidata => {
    if (!p || nombres.has(p.variable)) return false;
    nombres.add(p.variable);
    return true;
  });
  return { informe: normalizeDatosInforme(r.informe), variables, preguntas };
}

export function normalizeDatosInformeGuardado(raw: unknown): DatosInformeGuardado {
  const r = registro(raw);
  const saved = texto(r.saved_at);
  return { informe: normalizeDatosInforme(r.informe), saved_at: saved || null };
}

// ---------- Endpoints ----------

const RUTA = "/api/graficos/datos-informe";

export async function getDatosInforme(init?: Pick<RequestInit, "signal">): Promise<DatosInformeRespuesta> {
  const raw = await handle<unknown>(await apiFetch(RUTA, { headers: headers(), signal: init?.signal }));
  return normalizeDatosInformeRespuesta(raw);
}

/** Guarda los datos del informe en la config de Gráficos del proyecto; `null` los borra. Marca el proyecto modificado. */
export async function guardarDatosInforme(informe: DatosInforme | null): Promise<DatosInformeGuardado> {
  const raw = await handle<unknown>(await apiFetch(RUTA, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ informe }),
  }));
  return normalizeDatosInformeGuardado(raw);
}

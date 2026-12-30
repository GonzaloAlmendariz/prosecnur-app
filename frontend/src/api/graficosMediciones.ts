// graficosMediciones.ts: resultados de mediciones anteriores de Gráficos (ADR 0171).
//
// Contrato: `router_graficos_mediciones.R` y `graficos_mediciones.R`. Del estudio anterior solo se guardan porcentajes y
// casos por público. La respuesta trae lo guardado más lo que calcula el motor (el resultado actual de cada público y si
// cada pregunta se puede comparar); `guardables()` separa lo que se envía. Un campo que falta cae a vacío, nunca a cero.

import { apiFetch, handle, headers } from "./core";
import type { JobStart } from "./jobs";

export type OrigenMedicion = "escrita" | "pulso" | "sav" | "estudio";
export type EstadoComparacion = "comparable" | "sin_verificar" | "revisar" | "no_comparable";

export type PreguntaComparada = { id: string; variable: string; corte: string; indicador: string; rotulo: string };
/** `valor` es una cifra escrita; `opciones`, el porcentaje de cada respuesta de la escala actual, leído de una base. */
export type CifraAnterior = { pregunta: string; publico: string; n: number | null; valor: number | null; opciones: Record<string, number> | null };
export type DetalleAnterior = { texto?: string; opciones?: number; sin_equivalente?: string[]; no_sustantivas?: number; ponderada?: boolean; respuestas?: Record<string, string>; mostrar?: boolean };
export type MedicionAnterior = {
  id: string; rotulo: string; origen: OrigenMedicion; fuente: string;
  detalles: Record<string, DetalleAnterior>; cifras: CifraAnterior[];
};
export type Mediciones = { rotulo_actual: string; preguntas: PreguntaComparada[]; publicos: Record<string, boolean>; anteriores: MedicionAnterior[] };

export type EstadoPregunta = { pregunta: string; estado: EstadoComparacion; avisos: string[]; se_dibuja: boolean };
export type PublicoComparado = { clave: string; rotulo: string; total: boolean; casos: number; visible: boolean };
export type OpcionPregunta = { codigo: string; rotulo: string; sustantiva: boolean };
export type PreguntaElegible = { variable: string; rotulo: string; tipo: "una" | "varias"; bases: string[]; ponderada: boolean; corte_sugerido: string; opciones: OpcionPregunta[] };

export type VistaMediciones = {
  rotulo_actual: string;
  publicos: PublicoComparado[];
  preguntas: (PreguntaComparada & { existe: boolean; actuales: { publico: string; valor: number | null; n: number }[] })[];
  anteriores: (MedicionAnterior & { estados: EstadoPregunta[]; leidas: { pregunta: string; publico: string; valor: number | null }[]; sin_publico: number })[];
  candidatas: PreguntaElegible[];
  bases_del_estudio: string[];
};

export type OpcionEmparejada = { codigo: string; rotulo: string; con: string };
export type PreguntaEmparejada = {
  id: string; rotulo: string; texto_actual: string; con: string; texto: string;
  estado: EstadoComparacion | "sin_pregunta"; avisos: string[]; opciones: OpcionEmparejada[];
};
export type Emparejamiento = {
  fuente: string; variable: string;
  /** Columna de ponderación y las que pueden serlo; sin candidatas, la base no la pide. */
  peso: string; pesos: string[];
  variables: { variable: string; rotulo: string }[];
  publicos_leidos: { clave: string; rotulo: string }[];
  publicos: { clave: string; rotulo: string; total: boolean; con: string }[];
  preguntas: PreguntaEmparejada[];
  preguntas_leidas: { variable: string; rotulo: string; tipo: string }[];
  opciones_actuales: Record<string, { codigo: string; rotulo: string }[]>;
};
/** Lo que decidió el analista; lo que falta lo propone el motor. */
export type EleccionEmparejamiento = {
  variable?: string;
  peso?: string;
  publicos?: Record<string, string>;
  preguntas?: Record<string, { variable?: string; opciones?: Record<string, string> }>;
};

// ---------- Normalizadores ----------

type Registro = Record<string, unknown>;
const esRegistro = (v: unknown): v is Registro => !!v && typeof v === "object" && !Array.isArray(v);
const registro = (v: unknown): Registro => (esRegistro(v) ? v : {});
/** Una lista de R: arreglo, un solo valor suelto (`auto_unbox`) o `{}` si está vacía. */
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === null || v === undefined || esRegistro(v) ? [] : [v]);
const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const texto = (v: unknown): string => {
  const x = uno(v);
  return typeof x === "string" ? x : typeof x === "number" && Number.isFinite(x) ? String(x) : "";
};
const numero = (v: unknown): number | null => {
  const x = uno(v);
  if (typeof x === "number") return Number.isFinite(x) ? x : null;
  if (typeof x !== "string" || !x.trim()) return null;
  const n = Number(x);
  return Number.isFinite(n) ? n : null;
};
const si = (v: unknown): boolean => uno(v) === true;
const textos = (v: unknown): string[] => lista(v).map(texto).filter(Boolean);
const mapa = <T,>(v: unknown, f: (x: unknown) => T): Record<string, T> => Object.fromEntries(Object.entries(registro(v)).map(([k, x]) => [k, f(x)]));

const ORIGENES: readonly string[] = ["escrita", "pulso", "sav", "estudio"];
const ESTADOS: readonly string[] = ["comparable", "sin_verificar", "revisar", "no_comparable"];

function detalle(raw: unknown): DetalleAnterior {
  const r = registro(raw);
  const n = numero(r.opciones);
  const sin = textos(r.sin_equivalente);
  return {
    ...(texto(r.texto) ? { texto: texto(r.texto) } : {}),
    ...(n !== null ? { opciones: n } : {}),
    ...(sin.length ? { sin_equivalente: sin } : {}),
    ...(typeof uno(r.no_sustantivas) === "number" ? { no_sustantivas: uno(r.no_sustantivas) as number } : {}),
    ...(typeof uno(r.ponderada) === "boolean" ? { ponderada: si(r.ponderada) } : {}),
    ...(Object.keys(registro(r.respuestas)).length ? { respuestas: mapa(r.respuestas, texto) } : {}),
    ...(typeof uno(r.mostrar) === "boolean" ? { mostrar: si(r.mostrar) } : {}),
  };
}

function cifra(raw: unknown): CifraAnterior {
  const r = registro(raw);
  const op = Object.entries(registro(r.opciones)).flatMap(([k, v]) => { const n = numero(v); return n === null ? [] : [[k, n] as const]; });
  return { pregunta: texto(r.pregunta), publico: texto(r.publico), n: numero(r.n), valor: numero(r.valor), opciones: op.length ? Object.fromEntries(op) : null };
}

export function normalizeVistaMediciones(raw: unknown): VistaMediciones {
  const r = registro(raw);
  return {
    rotulo_actual: texto(r.rotulo_actual),
    publicos: lista(r.publicos).map((x) => { const p = registro(x); return { clave: texto(p.clave), rotulo: texto(p.rotulo) || texto(p.clave), total: si(p.total), casos: numero(p.casos) ?? 0, visible: si(p.visible) }; }),
    preguntas: lista(r.preguntas).map((x) => {
      const p = registro(x);
      return {
        id: texto(p.id), variable: texto(p.variable), corte: texto(p.corte), indicador: texto(p.indicador), rotulo: texto(p.rotulo), existe: si(p.existe),
        actuales: lista(p.actuales).map((y) => { const a = registro(y); return { publico: texto(a.publico), valor: numero(a.valor), n: numero(a.n) ?? 0 }; }),
      };
    }),
    anteriores: lista(r.anteriores).map((x) => {
      const m = registro(x);
      const origen = texto(m.origen);
      return {
        id: texto(m.id), rotulo: texto(m.rotulo), origen: (ORIGENES.includes(origen) ? origen : "escrita") as OrigenMedicion, fuente: texto(m.fuente),
        detalles: mapa(m.detalles, detalle), cifras: lista(m.cifras).map(cifra), sin_publico: numero(m.sin_publico) ?? 0,
        estados: lista(m.estados).map((y) => {
          const e = registro(y);
          const estado = texto(e.estado);
          return { pregunta: texto(e.pregunta), estado: (ESTADOS.includes(estado) ? estado : "revisar") as EstadoComparacion, avisos: textos(e.avisos), se_dibuja: si(e.se_dibuja) };
        }),
        leidas: lista(m.leidas).map((y) => { const c = registro(y); return { pregunta: texto(c.pregunta), publico: texto(c.publico), valor: numero(c.valor) }; }),
      };
    }),
    candidatas: lista(r.candidatas).map((x) => {
      const c = registro(x);
      return {
        variable: texto(c.variable), rotulo: texto(c.rotulo) || texto(c.variable), tipo: texto(c.tipo) === "varias" ? "varias" as const : "una" as const,
        bases: textos(c.bases), ponderada: si(c.ponderada), corte_sugerido: texto(c.corte_sugerido),
        opciones: lista(c.opciones).map((y) => { const o = registro(y); return { codigo: texto(o.codigo), rotulo: texto(o.rotulo) || texto(o.codigo), sustantiva: si(o.sustantiva) }; }),
      };
    }),
    bases_del_estudio: textos(r.bases_del_estudio),
  };
}

export function normalizeEmparejamiento(raw: unknown): Emparejamiento {
  const r = registro(raw);
  const par = (x: unknown) => { const o = registro(x); return { codigo: texto(o.codigo), rotulo: texto(o.rotulo) || texto(o.codigo) }; };
  return {
    fuente: texto(r.fuente), variable: texto(r.variable), peso: texto(r.peso), pesos: textos(r.pesos),
    variables: lista(r.variables).map((x) => { const v = registro(x); return { variable: texto(v.variable), rotulo: texto(v.rotulo) || texto(v.variable) }; }),
    publicos_leidos: lista(r.publicos_leidos).map((x) => { const p = registro(x); return { clave: texto(p.clave), rotulo: texto(p.rotulo) || texto(p.clave) }; }),
    publicos: lista(r.publicos).map((x) => { const p = registro(x); return { clave: texto(p.clave), rotulo: texto(p.rotulo) || texto(p.clave), total: si(p.total), con: texto(p.con) }; }),
    preguntas: lista(r.preguntas).map((x) => {
      const p = registro(x);
      const estado = texto(p.estado);
      return {
        id: texto(p.id), rotulo: texto(p.rotulo), texto_actual: texto(p.texto_actual), con: texto(p.con), texto: texto(p.texto),
        estado: (ESTADOS.includes(estado) ? estado : "sin_pregunta") as PreguntaEmparejada["estado"], avisos: textos(p.avisos),
        opciones: lista(p.opciones).map((y) => ({ ...par(y), con: texto(registro(y).con) })),
      };
    }),
    preguntas_leidas: lista(r.preguntas_leidas).map((x) => { const p = registro(x); return { variable: texto(p.variable), rotulo: texto(p.rotulo) || texto(p.variable), tipo: texto(p.tipo) }; }),
    opciones_actuales: mapa(r.opciones_actuales, (x) => lista(x).map(par)),
  };
}

/** Lo que se guarda, sin lo que calcula el motor. Los públicos van solo si se apartan de su valor de fábrica. */
export function guardables(v: VistaMediciones): Mediciones {
  return {
    rotulo_actual: v.rotulo_actual,
    preguntas: v.preguntas.map(({ id, variable, corte, indicador, rotulo }) => ({ id, variable, corte, indicador, rotulo })),
    publicos: Object.fromEntries(v.publicos.filter((p) => p.visible === p.total).map((p) => [p.clave, p.visible])),
    anteriores: v.anteriores.map(({ id, rotulo, origen, fuente, detalles, cifras }) => ({ id, rotulo, origen, fuente, detalles, cifras })),
  };
}

// ---------- Endpoints ----------

const RUTA = "/api/graficos/mediciones";
const enviar = async (sufijo: string, cuerpo: unknown): Promise<unknown> => handle<unknown>(await apiFetch(`${RUTA}${sufijo}`, {
  method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(cuerpo),
}));

export async function getMediciones(): Promise<VistaMediciones> {
  return normalizeVistaMediciones(await handle<unknown>(await apiFetch(RUTA, { headers: headers() })));
}

export async function guardarMediciones(mediciones: Mediciones): Promise<VistaMediciones> {
  return normalizeVistaMediciones(await enviar("", { mediciones }));
}

/** Lee otra base en un trabajo; `lectura` la nombra al emparejar. El otro archivo no se modifica. */
export async function leerMedicion(origen: { origen: "pulso"; path: string } | { origen: "sav"; file_id: string } | { origen: "estudio"; base: string }): Promise<JobStart & { lectura: string }> {
  const r = registro(await enviar("/leer", origen));
  return { ok: true, job_id: texto(r.job_id), kind: texto(r.kind), lectura: texto(r.lectura) };
}

export async function emparejarMedicion(lectura: string, eleccion: EleccionEmparejamiento): Promise<Emparejamiento> {
  return normalizeEmparejamiento(await enviar("/emparejar", { lectura, eleccion }));
}

/** Agrega los resultados de la base leída; con `medicion`, reemplaza los de esa medición. */
export async function agregarMedicionLeida(lectura: string, eleccion: EleccionEmparejamiento, rotulo: string, medicion?: string): Promise<VistaMediciones> {
  return normalizeVistaMediciones(await enviar("/agregar", { lectura, eleccion, rotulo, ...(medicion ? { medicion } : {}) }));
}

// territorio.ts — las preguntas de lugar del estudio, con el código del INEI de cada opción (motor
// `api/R/territorio_estudio.R`, router `api/R/router_territorio_estudio.R`). Las marca el editor de formularios; si el
// formulario no lo hizo, se marcan en Procesamiento (Analítica, Lugares del estudio). Las leen los mapas de Gráficos y
// el Dashboard.
//
//   GET /api/territorio/estudio?base_datos=
//   PUT /api/territorio/estudio  { base_datos, variable, nivel, ambitos: [{codigo, ubigeo, zona}] } | { restablecer: true }

import { apiFetch, handle, headers } from "./core";
import { codigo, enteroONulo, lista, registro, texto } from "./normalizarR";

export type NivelTerritorio = "departamento" | "provincia" | "distrito";
export type EstadoOpcionLugar = "con_area" | "sin_ubigeo" | "ubigeo_fuera";

export type OpcionDeLugar = {
  codigo: string;
  etiqueta: string;
  ubigeo: string | null;
  /** El nombre del área en el catálogo ("Cercado de Lima"). */
  area: string | null;
  zona: string | null;
  estado: EstadoOpcionLugar;
  /** El ubigeo propuesto por nombre; nunca se aplica solo. */
  sugerido: { ubigeo: string; nombre: string } | null;
};

export type LugarDelEstudio = {
  variable: string;
  etiqueta: string;
  nivel: NivelTerritorio;
  /** "formulario": lo marcó el editor; "procesamiento": se marcó o se corrigió aquí. */
  origen: "formulario" | "procesamiento";
  opciones: OpcionDeLugar[];
  conArea: number;
  total: number;
  zonas: string[];
};

export type CandidataDeLugar = { variable: string; etiqueta: string; opciones: number; nivelSugerido: NivelTerritorio; coinciden: number };

export type TerritorioDelEstudio = {
  baseDatos: string;
  lugares: LugarDelEstudio[];
  /** Preguntas que el formulario marca como lugar y se desmarcaron aquí. */
  desmarcadas: string[];
  candidatas: CandidataDeLugar[];
};

export type AmbitoDeLugar = { codigo: string; ubigeo: string; zona: string };

const NIVELES: readonly NivelTerritorio[] = ["departamento", "provincia", "distrito"];
const nivel = (v: unknown): NivelTerritorio => {
  const t = texto(v);
  return (NIVELES as readonly string[]).includes(t) ? (t as NivelTerritorio) : "distrito";
};
const textoONulo = (v: unknown) => texto(v) || null;
const textos = (v: unknown): string[] => (Array.isArray(v) ? v : v == null ? [] : [v]).map(texto).filter(Boolean);

export function normalizarTerritorioDelEstudio(value: unknown): TerritorioDelEstudio {
  const r = registro(value);
  return {
    baseDatos: texto(r.base_datos),
    lugares: lista(r.lugares).map((l) => ({
      variable: texto(l.variable),
      etiqueta: texto(l.etiqueta),
      nivel: nivel(l.nivel),
      origen: texto(l.origen) === "procesamiento" ? "procesamiento" : "formulario",
      opciones: lista(l.opciones).map((o) => {
        const s = registro(o.sugerido);
        const estado = texto(o.estado);
        return {
          codigo: codigo(o.codigo),
          etiqueta: texto(o.etiqueta),
          ubigeo: textoONulo(o.ubigeo),
          area: textoONulo(o.area),
          zona: textoONulo(o.zona),
          estado: estado === "con_area" || estado === "ubigeo_fuera" ? estado : "sin_ubigeo",
          sugerido: texto(s.ubigeo) ? { ubigeo: texto(s.ubigeo), nombre: texto(s.nombre) } : null,
        };
      }),
      conArea: enteroONulo(l.con_area) ?? 0,
      total: enteroONulo(l.total) ?? 0,
      zonas: textos(l.zonas),
    })),
    desmarcadas: textos(r.desmarcadas),
    candidatas: lista(r.candidatas).map((c) => ({
      variable: texto(c.variable),
      etiqueta: texto(c.etiqueta),
      opciones: enteroONulo(c.opciones) ?? 0,
      nivelSugerido: nivel(c.nivel_sugerido),
      coinciden: enteroONulo(c.coinciden) ?? 0,
    })),
  };
}

export async function apiTerritorioDelEstudio(baseDatos = ""): Promise<TerritorioDelEstudio> {
  const q = baseDatos ? `?base_datos=${encodeURIComponent(baseDatos)}` : "";
  return normalizarTerritorioDelEstudio(await handle<unknown>(await apiFetch(`/api/territorio/estudio${q}`, { headers: headers() })));
}

/** Marca (o corrige) una pregunta de lugar; con `nivel: "ninguno"` la desmarca. Devuelve el territorio actualizado. */
export async function apiTerritorioDeclarar(cuerpo: {
  baseDatos: string;
  variable: string;
  nivel: NivelTerritorio | "ninguno";
  ambitos: readonly AmbitoDeLugar[];
}): Promise<TerritorioDelEstudio> {
  const res = await apiFetch("/api/territorio/estudio", {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ base_datos: cuerpo.baseDatos, variable: cuerpo.variable, nivel: cuerpo.nivel, ambitos: cuerpo.ambitos }),
  });
  return normalizarTerritorioDelEstudio(await handle<unknown>(res));
}

/** Vuelve a lo que dice el formulario para esa pregunta. */
export async function apiTerritorioRestablecer(baseDatos: string, variable: string): Promise<TerritorioDelEstudio> {
  const res = await apiFetch("/api/territorio/estudio", {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ base_datos: baseDatos, variable, restablecer: true }),
  });
  return normalizarTerritorioDelEstudio(await handle<unknown>(res));
}

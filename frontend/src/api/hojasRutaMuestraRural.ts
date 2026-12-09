import { apiFetch, handle, headers } from "./core";

/** Un centro (o grupo de centros chicos) elegido o de reemplazo en la muestra rural (ADR 0158). */
export type CentroDeMuestraRural = {
  /** Código del primer centro del grupo: identifica a la unidad. */
  upm: string;
  centros: string[];
  nombres: string[];
  poblacion: number;
  pi: number;
  titular: boolean;
  cierto: boolean;
  encuestas: number;
  reemplazo: string | null;
  reemplazaA: string | null;
};

export type MargenRural = {
  n: number;
  kMedio: number | null;
  icc: number | null;
  deff: number | null;
  margenMas: number | null;
  margen: number | null;
};

export type MuestraRural = {
  ubigeo: string;
  parametros: { n: number; k: number; semilla: number; icc: number | null };
  marco: { centros: number; conPoblacion: number; unidades: number; poblacion: number };
  centros: CentroDeMuestraRural[];
  encuestas: number;
  margen: MargenRural;
  avisos: string[];
};

const escalar = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const texto = (v: unknown): string => {
  const x = escalar(v);
  return typeof x === "string" ? x : "";
};
const numero = (v: unknown): number | null => {
  const x = escalar(v);
  return typeof x === "number" && Number.isFinite(x) ? x : null;
};
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.map(texto) : typeof v === "string" ? [v] : []);
const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Normalizador defensivo: una fila sin código o sin encuestas válidas no entra. */
export function normalizarMuestraRural(r: unknown): MuestraRural | null {
  const m = objeto(objeto(r).muestra);
  const ubigeo = texto(m.ubigeo);
  if (!/^\d{6}$/.test(ubigeo)) return null;
  const p = objeto(m.parametros);
  const marco = objeto(m.marco);
  const mg = objeto(m.margen);
  const centros = (Array.isArray(m.centros) ? m.centros : []).flatMap((f): CentroDeMuestraRural[] => {
    const x = objeto(f);
    const upm = texto(x.upm);
    if (!/^\d{10}$/.test(upm)) return [];
    return [{
      upm,
      centros: textos(x.centros),
      nombres: textos(x.nombres),
      poblacion: numero(x.poblacion) ?? 0,
      pi: numero(x.pi) ?? 0,
      titular: escalar(x.titular) === true,
      cierto: escalar(x.cierto) === true,
      encuestas: numero(x.encuestas) ?? 0,
      reemplazo: texto(x.reemplazo) || null,
      reemplazaA: texto(x.reemplaza_a) || null,
    }];
  });
  return {
    ubigeo,
    parametros: { n: numero(p.n) ?? 0, k: numero(p.k) ?? 8, semilla: numero(p.semilla) ?? 2017, icc: numero(p.icc) },
    marco: { centros: numero(marco.centros) ?? 0, conPoblacion: numero(marco.con_poblacion) ?? 0, unidades: numero(marco.unidades) ?? 0, poblacion: numero(marco.poblacion) ?? 0 },
    centros,
    encuestas: numero(m.encuestas) ?? 0,
    margen: { n: numero(mg.n) ?? 0, kMedio: numero(mg.k_medio), icc: numero(mg.icc), deff: numero(mg.deff), margenMas: numero(mg.margen_mas), margen: numero(mg.margen) },
    avisos: (Array.isArray(m.avisos) ? m.avisos : []).map((a) => texto(objeto(a).message)).filter(Boolean),
  };
}

export async function apiMuestraRural(ubigeo: string): Promise<MuestraRural | null> {
  const q = new URLSearchParams({ ubigeo });
  return normalizarMuestraRural(await handle<unknown>(await apiFetch(`/api/hojas-ruta/muestra-rural?${q.toString()}`, { headers: headers() })));
}

export type PedidoMuestraRural = { ubigeo: string; n: number; k: number; semilla: number; icc: number | null; soloRurales: boolean };

export async function apiCalcularMuestraRural(p: PedidoMuestraRural): Promise<MuestraRural | null> {
  const cuerpo = { ubigeo: p.ubigeo, n: p.n, k: p.k, semilla: p.semilla, icc: p.icc, solo_rurales: p.soloRurales };
  return normalizarMuestraRural(
    await handle<unknown>(await apiFetch("/api/hojas-ruta/muestra-rural", { method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(cuerpo) })),
  );
}

export async function apiQuitarMuestraRural(ubigeo: string): Promise<void> {
  const q = new URLSearchParams({ ubigeo });
  await handle<unknown>(await apiFetch(`/api/hojas-ruta/muestra-rural?${q.toString()}`, { method: "DELETE", headers: headers() }));
}

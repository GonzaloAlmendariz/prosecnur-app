// monitoreoTerritorialMuestraRural.ts — avance por centro poblado de la muestra rural (ADR 0158 §9).
//
// Contrato: `dashboard.muestra_rural` con `schema = "monitoreo_territorial_muestra_rural_v1"`
// (api/R/monitoreo_territorial_muestra_rural.R). Sin muestra rural el campo no viene y aquí queda `null`.
// Sin la columna del centro poblado atada, las cifras llegan `NA`: quedan `null` y la pantalla dice "sin
// variable"; nunca se convierten en 0.

import { booleano, enteroONulo, escalar, lista, registro, texto } from "./normalizarR";

export const ESQUEMA_MUESTRA_RURAL_MONITOREO = "monitoreo_territorial_muestra_rural_v1";

export type EstadoDeCentroRural = "completo" | "en_curso" | "sin_iniciar" | "sin_variable";

export type CentroRuralDeAvance = {
  upm: string;
  nombres: string[];
  cierto: boolean;
  meta: number;
  enTitular: number | null;
  enReemplazo: number | null;
  efectivas: number | null;
  falta: number | null;
  exceso: number | null;
  reemplazo: string;
  reemplazoNombres: string[];
  usaReemplazo: boolean;
  enAmbos: boolean;
  estado: EstadoDeCentroRural;
};

export type DistritoRuralDeAvance = {
  ubigeo: string;
  distrito: string;
  provincia: string;
  centros: CentroRuralDeAvance[];
  meta: number;
  cuenta: number | null;
  falta: number | null;
  completos: number;
  fueraDeMuestra: number | null;
};

export type AvanceMuestraRural = {
  disponible: boolean;
  columna: string;
  motivo: string;
  distritos: DistritoRuralDeAvance[];
  total: { meta: number; cuenta: number | null; falta: number | null; centros: number; completos: number | null };
  avisos: { codigo: string; mensaje: string }[];
};

const ESTADOS: readonly EstadoDeCentroRural[] = ["completo", "en_curso", "sin_iniciar", "sin_variable"];

function textos(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(texto).filter(Boolean);
  const t = texto(value);
  return t ? [t] : [];
}

function centro(valor: Record<string, unknown>): CentroRuralDeAvance {
  const estado = texto(valor.estado) as EstadoDeCentroRural;
  return {
    upm: texto(valor.upm),
    nombres: textos(valor.nombres),
    cierto: booleano(valor.cierto),
    meta: enteroONulo(valor.meta) ?? 0,
    enTitular: enteroONulo(valor.en_titular),
    enReemplazo: enteroONulo(valor.en_reemplazo),
    efectivas: enteroONulo(valor.efectivas),
    falta: enteroONulo(valor.falta),
    exceso: enteroONulo(valor.exceso),
    reemplazo: texto(valor.reemplazo),
    reemplazoNombres: textos(valor.reemplazo_nombres),
    usaReemplazo: booleano(valor.usa_reemplazo),
    enAmbos: booleano(valor.en_ambos),
    estado: ESTADOS.includes(estado) ? estado : "sin_variable",
  };
}

export function normalizarMuestraRuralMonitoreo(value: unknown): AvanceMuestraRural | null {
  const r = registro(value);
  if (texto(r.schema) !== ESQUEMA_MUESTRA_RURAL_MONITOREO) return null;
  const distritos = lista(r.distritos).map((d) => ({
    ubigeo: texto(d.ubigeo),
    distrito: texto(d.distrito),
    provincia: texto(d.provincia),
    centros: lista(d.centros).map(centro),
    meta: enteroONulo(d.meta) ?? 0,
    cuenta: enteroONulo(d.cuenta),
    falta: enteroONulo(d.falta),
    completos: enteroONulo(d.completos) ?? 0,
    fueraDeMuestra: enteroONulo(d.fuera_de_muestra),
  }));
  if (!distritos.length) return null;
  const t = registro(r.total);
  return {
    disponible: booleano(r.disponible),
    columna: texto(r.columna),
    motivo: texto(r.motivo),
    distritos,
    total: {
      meta: enteroONulo(t.meta) ?? 0,
      cuenta: enteroONulo(t.cuenta),
      falta: enteroONulo(t.falta),
      centros: enteroONulo(t.centros) ?? 0,
      completos: enteroONulo(t.completos),
    },
    avisos: lista(r.avisos).map((a) => ({ codigo: texto(a.code), mensaje: texto(escalar(a.message)) })).filter((a) => a.mensaje),
  };
}

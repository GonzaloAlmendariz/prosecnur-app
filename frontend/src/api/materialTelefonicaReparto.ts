// materialTelefonicaReparto.ts — la asignación por cuota de la campaña telefónica (ADR 0155 §4, etapa 5).
//
//   GET /api/recopiladores/campaigns/telefonica/config   trae `asignacion` (lo guardado) y `reparto` (calculado
//       al leer: cuántos casos de muestra recibe cada operador en cada cuota).
//   PUT /api/recopiladores/campaigns/telefonica/config   con `asignacion` completa la reemplaza entera; sin
//       `semilla` conserva la vigente. 422 E_COLLECTION_TELEFONICA_CONFIG_INVALIDA con `details.problemas`.
//
// Las cantidades son las del backend (collection_barrido_reparto.R): aquí no se recalcula nada.
// Normalización defensiva: R serializa un vector de largo uno como escalar o como arreglo de uno, un NA
// como `null` y una lista con nombre vacía como `{}` o `[]`.

import { apiFetch, handle, headers } from "./core";
import { lecturaCompartida } from "./lecturaCompartida";

/** La cuota única cuando la campaña no usa variable de cuota (`.MBR_UNA_CUOTA`). */
export const CUOTA_UNICA = "Todos los casos";
export const CARGA_MINIMA = 0.1;
export const CARGA_MAXIMA = 2;
export const CARGA_PASO = 0.1;
export const CARGA_POR_DEFECTO = 1;

export type AsignacionTelefonica = {
  /** "" sin variable de cuota; si no, el nombre de un estrato de la campaña. */
  variable_cuota: string;
  semilla: number;
  /** Cuota -> operadores que la atienden, en su orden. Vacío y sin variable: todos atienden la cuota única. */
  operadores_por_cuota: Record<string, string[]>;
  /** Operador -> carga (0.1 a 2.0); el backend la publica para todos los responsables. */
  carga: Record<string, number>;
};

export type CuotaDelReparto = { valor: string; casos: number };

export type RepartoDeOperador = {
  operador: string;
  carga: number;
  /** Cuota -> casos que recibe; una cuota que no atiende no aparece. */
  casos: Record<string, number>;
  total: number;
};

export type RepartoTelefonico = {
  disponible: boolean;
  /** Por qué no hay reparto (sin selección de Cálculo, marco cambiado), tal como lo dice el backend. */
  causa: string;
  cuotas: CuotaDelReparto[];
  por_operador: RepartoDeOperador[];
  sin_operadores: string[];
  /** Cuotas con operadores marcados que la selección no tiene. */
  cuotas_sin_casos: string[];
  sin_asignar: number;
};

/** Lo que la pestaña lee de la configuración: su revisión, estratos, responsables, asignación y reparto. */
export type ConfigDelReparto = {
  campaign_id: string;
  revision: number;
  estratos: string[];
  responsables: string[];
  asignacion: AsignacionTelefonica;
  reparto: RepartoTelefonico;
  en_uso: RepartoEnUso;
};

/** Desde cuándo hay un reparto en uso ("" si la campaña no empezó) y si se puede volver al anterior. */
export type RepartoEnUso = { desde: string; se_puede_volver: boolean };

type Registro = Record<string, unknown>;

function esRegistro(valor: unknown): valor is Registro {
  return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
}

function escalar(valor: unknown): unknown {
  return Array.isArray(valor) && valor.length === 1 ? valor[0] : valor;
}

function texto(valor: unknown): string {
  const v = escalar(valor);
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function numero(valor: unknown): number | null {
  const v = escalar(valor);
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? n : null;
}

function entero(valor: unknown): number {
  const n = numero(valor);
  return n === null ? 0 : Math.max(0, Math.trunc(n));
}

function lista(valor: unknown): unknown[] {
  if (Array.isArray(valor)) return valor;
  return esRegistro(valor) && Object.keys(valor).length ? [valor] : [];
}

function textos(valor: unknown): string[] {
  const vistos = new Set<string>();
  // Un vector de largo uno puede llegar como escalar suelto.
  const valores = typeof valor === "string" ? [valor] : lista(valor);
  for (const v of valores.map(texto)) if (v) vistos.add(v);
  return [...vistos];
}

/** Una lista con nombre de R: `{}` o `[]` si está vacía. */
function porNombre(valor: unknown): Array<[string, unknown]> {
  return esRegistro(valor) ? Object.entries(valor).filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v]) : [];
}

/** Una carga válida en décimos (0.1 a 2.0); fuera de rango o sin forma, la de defecto. */
export function cargaValida(valor: unknown): number {
  const n = numero(valor);
  if (n === null) return CARGA_POR_DEFECTO;
  const decimos = Math.round(n * 10);
  if (Math.abs(n * 10 - decimos) > 1e-6 || decimos < 1 || decimos > 20) return CARGA_POR_DEFECTO;
  return decimos / 10;
}

export function normalizarAsignacion(valor: unknown): AsignacionTelefonica {
  const o = esRegistro(valor) ? valor : {};
  const semilla = numero(o.semilla);
  return {
    variable_cuota: texto(o.variable_cuota),
    semilla: semilla !== null && Number.isInteger(semilla) ? semilla : 0,
    operadores_por_cuota: Object.fromEntries(porNombre(o.operadores_por_cuota).map(([q, ops]) => [q, textos(ops)])),
    carga: Object.fromEntries(porNombre(o.carga).map(([op, c]) => [op, cargaValida(c)])),
  };
}

export function normalizarReparto(valor: unknown): RepartoTelefonico {
  const o = esRegistro(valor) ? valor : {};
  const disponible = escalar(o.disponible) === true;
  if (!disponible) {
    return {
      disponible: false,
      causa: texto(o.causa) || "No hay selección de Cálculo de muestra.",
      cuotas: [], por_operador: [], sin_operadores: [], cuotas_sin_casos: [], sin_asignar: 0,
    };
  }
  const cuotas = lista(o.cuotas).flatMap((c): CuotaDelReparto[] => {
    if (!esRegistro(c)) return [];
    const valorCuota = texto(c.valor);
    return valorCuota ? [{ valor: valorCuota, casos: entero(c.casos) }] : [];
  });
  const por_operador = lista(o.por_operador).flatMap((p): RepartoDeOperador[] => {
    if (!esRegistro(p)) return [];
    const operador = texto(p.operador);
    if (!operador) return [];
    return [{
      operador,
      carga: cargaValida(p.carga),
      casos: Object.fromEntries(porNombre(p.casos).map(([q, n]) => [q, entero(n)])),
      total: entero(p.total),
    }];
  });
  return {
    disponible: true,
    causa: "",
    cuotas,
    por_operador,
    sin_operadores: textos(o.sin_operadores),
    cuotas_sin_casos: textos(o.cuotas_sin_casos),
    sin_asignar: entero(o.sin_asignar),
  };
}

export function normalizarConfigDelReparto(valor: unknown): ConfigDelReparto {
  const o = esRegistro(valor) ? valor : {};
  return {
    campaign_id: texto(o.campaign_id),
    revision: entero(o.revision),
    estratos: textos(o.estratos),
    responsables: textos(o.responsables),
    asignacion: normalizarAsignacion(o.asignacion),
    reparto: normalizarReparto(o.reparto),
    en_uso: {
      desde: esRegistro(o.reparto_en_uso) ? texto(o.reparto_en_uso.desde) : "",
      se_puede_volver: esRegistro(o.reparto_en_uso) && escalar(o.reparto_en_uso.se_puede_volver) === true,
    },
  };
}

export async function apiMaterialTelefonicaReparto(campaignId: string): Promise<ConfigDelReparto> {
  const qs = new URLSearchParams({ id: campaignId });
  const ruta = `/api/recopiladores/campaigns/telefonica/config?${qs.toString()}`;
  return normalizarConfigDelReparto(await lecturaCompartida(ruta, async () => handle<unknown>(await apiFetch(ruta, { headers: headers() }))));
}

/** Reemplaza la asignación entera con la revisión leída; responde la configuración con el reparto nuevo. */
export async function apiMaterialTelefonicaGuardarAsignacion(
  campaignId: string,
  asignacion: AsignacionTelefonica,
  expectedRevision: number,
  /** Solo si la asignación nombra a quien todavía no está en la lista de operadores. */
  responsables?: readonly string[],
  /** Los casos quedan con quien los tiene en la hoja de llamadas. */
  repartoDeLaHoja = false,
): Promise<ConfigDelReparto> {
  return normalizarConfigDelReparto(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/telefonica/config", {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, asignacion, expected_revision: expectedRevision, ...(responsables ? { responsables } : {}), ...(repartoDeLaHoja ? { reparto_de_la_hoja: true } : {}) }),
      }),
    ),
  );
}

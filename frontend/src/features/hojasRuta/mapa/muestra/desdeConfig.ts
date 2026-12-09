import type { HojasRutaIntegratedConfig, HojasRutaSampleSizeConfig, HojasRutaTerritory } from "../../../../api/hojasRuta";
import type { EntradaTamano, ModoAsignacion } from "./motorTamano";

/**
 * Puente entre la configuración del estudio y el espejo del tamaño (U7b).
 * El borrador de Muestra es un parche sobre `integrated_config`; lo que se ve
 * es siempre la configuración con el borrador encima.
 */

export type BorradorMuestra = Partial<Pick<HojasRutaIntegratedConfig, "sample_size_mode" | "n_objetivo" | "n_por_distrito" | "entrevistas_por_manzana" | "replacement_policy">> & {
  sample_size?: Partial<HojasRutaSampleSizeConfig>;
};

export function aplicarBorrador(config: HojasRutaIntegratedConfig, b: BorradorMuestra | null): HojasRutaIntegratedConfig {
  if (!b) return config;
  const porRuta = b.entrevistas_por_manzana ?? config.entrevistas_por_manzana;
  return {
    ...config,
    ...b,
    entrevistas_por_manzana: porRuta,
    max_per_manzana: porRuta,
    n_mode: (b.sample_size_mode ?? config.sample_size_mode) === "external_district" ? "por_distrito" : "total",
    sample_size: reconciliarIcc({ ...config.sample_size, ...b.sample_size }, porRuta),
  };
}

/**
 * ADR 0116 §2 (revisión de U12, A1): con un ICC aplicado, el DEFF sigue al k actual de
 * la ruta. Espejo de `hojas_ruta_icc_reconciliar` en R.
 */
export function reconciliarIcc(ss: HojasRutaSampleSizeConfig, k: number): HojasRutaSampleSizeConfig {
  const icc = ss.icc_aplicado;
  if (ss.design_effect_fuente !== "icc_biblioteca" || !icc || !icc.id) return ss;
  const kk = Math.max(1, Math.round(k));
  if (icc.k_ruta === kk) return ss;
  const deff = Math.round((1 + (kk - 1) * icc.icc) * 10000) / 10000;
  return { ...ss, design_effect: deff, icc_aplicado: { ...icc, k_ruta: kk, deff_resultante: deff } };
}

/** Sumar o restar rutas enteras: el paso del − y + del N es una ruta. */
export const pasoDeRutas = (n: number, porRuta: number, rutas: number) => Math.max(porRuta, Math.round(n / porRuta + rutas) * porRuta);

/**
 * Entrada del espejo. La población de cada distrito es la población objetivo que usa el servidor (decisión del
 * 2026-12-09): la de los rangos de edad del estudio, la misma con que las cuotas pesan cada distrito. Se toma de
 * la última vista previa del servidor (`filasServidor`); un distrito que aún no tiene fila usa la del marco.
 */
export function entradaDesdeConfig(
  config: HojasRutaIntegratedConfig,
  territorios: readonly HojasRutaTerritory[],
  filasServidor?: readonly { ubigeo: string; poblacion: number }[] | null,
): EntradaTamano {
  const s = config.sample_size;
  const confirmados = territorios.filter((t) => config.territorios.includes(t.ubigeo));
  const base2025 = usaBase2025(s);
  const objetivo = new Map((filasServidor ?? []).filter((f) => Number.isFinite(f.poblacion) && f.poblacion > 0).map((f) => [f.ubigeo, f.poblacion]));
  return {
    distritos: confirmados.map((t) => ({ ubigeo: t.ubigeo, distrito: t.distrito, poblacion: base2025 ? poblacionDeReparto(t, true) : (objetivo.get(t.ubigeo) ?? t.poblacion) })),
    modo: config.sample_size_mode,
    nTotal: config.n_objetivo,
    nPorDistrito: config.n_por_distrito ?? {},
    porRuta: config.entrevistas_por_manzana,
    // Igual que `hojas_ruta_estrato_vigente()`: estrato provincia y N que no se escribe por distrito.
    estratoVigente: (s.estrato ?? "distrito") !== "distrito" && config.sample_size_mode !== "external_district",
    parametros: {
      confianza: s.confidence_level,
      margenTotal: s.margin_total,
      margenDistrito: s.margin_district,
      p: s.expected_proportion,
      deff: s.design_effect,
      asignacion: (s.allocation_mode ?? "proportional") as ModoAsignacion,
      piso: s.enforce_district_floor === true,
      respuesta: s.response_rate,
      fpc: s.apply_fpc,
      margenPorDistrito: s.margin_district_overrides,
      deffPorDistrito: s.design_effect_overrides,
    },
  };
}

/** ADR 0131 §2: ¿el reparto usa los adultos urbanos estimados 2025? */
export const usaBase2025 = (s: Pick<HojasRutaSampleSizeConfig, "base_reparto"> | undefined) => s?.base_reparto === "cpv2025_adultos_urbanos";

/**
 * Población con que el espejo reparte: P̂25 con la base 2025, la del marco 2017 si no.
 * Si a un distrito le falta P̂25 se queda con la 2017; el backend, en cambio, da error
 * al guardar (E_HOJAS_RUTA_BASE_2025_INCOMPLETA) y el panel lo avisa antes.
 */
export const poblacionDeReparto = (t: Pick<HojasRutaTerritory, "poblacion" | "p25">, base2025: boolean) =>
  base2025 && typeof t.p25 === "number" && Number.isFinite(t.p25) && t.p25 > 0 ? t.p25 : t.poblacion;

/** DEFF ≈ 1 + (m − 1) · ICC, con m entrevistas por manzana. */
export const deffPorIcc = (porRuta: number, icc: number) => Math.round((1 + (porRuta - 1) * icc) * 100) / 100;

/**
 * Qué población reparte el N entre distritos, dicha en palabras: la de los rangos de edad del estudio (o del
 * filtro de edad de las cuotas), o la de adultos urbanos estimados con la base 2025.
 */
export function rotuloPoblacionReparto(config: Pick<HojasRutaIntegratedConfig, "sample_size" | "age_ranges" | "dimensiones_cuota">): string {
  if (usaBase2025(config.sample_size)) return "adultos urbanos estimados 2025";
  const rangos = config.age_ranges ?? [];
  let min: number | null = rangos.length ? Math.min(...rangos.map((r) => r.min)) : null;
  let max: number | null = rangos.length && rangos.every((r) => r.max != null) ? Math.max(...rangos.map((r) => r.max as number)) : null;
  const filtro = config.dimensiones_cuota?.filtro_edad;
  if (filtro?.min != null) min = min == null ? filtro.min : Math.max(min, filtro.min);
  if (filtro?.max != null) max = max == null ? filtro.max : Math.min(max, filtro.max);
  if (min == null) return "población total del marco";
  return max == null ? `población de ${min} años a más` : `población de ${min} a ${max} años`;
}

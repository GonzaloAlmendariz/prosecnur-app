import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { apiCalcularMuestraRural, apiMuestraRural, apiQuitarMuestraRural, type MuestraRural, type PedidoMuestraRural } from "../../../../api/hojasRutaMuestraRural";

/** Papel de un centro poblado en la muestra rural de su distrito (ADR 0158). */
export type PapelRural = "titular" | "reemplazo";

type Estado = {
  /** undefined: sin leer; null: el distrito no tiene muestra guardada. */
  porDistrito: Record<string, MuestraRural | null | undefined>;
  ocupado: Record<string, boolean>;
  error: Record<string, string | null>;
  leer: (ubigeo: string) => Promise<void>;
  calcular: (p: PedidoMuestraRural) => Promise<void>;
  quitar: (ubigeo: string) => Promise<void>;
};

const mensaje = (e: unknown) => (e instanceof Error ? e.message : "No se pudo completar la selección.");

export const useMuestraRuralStore = create<Estado>((set, get) => {
  const correr = async (ubigeo: string, fn: () => Promise<MuestraRural | null>) => {
    set((s) => ({ ocupado: { ...s.ocupado, [ubigeo]: true }, error: { ...s.error, [ubigeo]: null } }));
    try {
      const m = await fn();
      set((s) => ({ porDistrito: { ...s.porDistrito, [ubigeo]: m } }));
    } catch (e) {
      set((s) => ({ error: { ...s.error, [ubigeo]: mensaje(e) } }));
    } finally {
      set((s) => ({ ocupado: { ...s.ocupado, [ubigeo]: false } }));
    }
  };
  return {
    porDistrito: {},
    ocupado: {},
    error: {},
    leer: async (ubigeo) => {
      if (get().porDistrito[ubigeo] !== undefined || get().ocupado[ubigeo]) return;
      await correr(ubigeo, () => apiMuestraRural(ubigeo));
    },
    calcular: (p) => correr(p.ubigeo, () => apiCalcularMuestraRural(p)),
    quitar: (ubigeo) => correr(ubigeo, async () => {
      await apiQuitarMuestraRural(ubigeo);
      return null;
    }),
  };
});

/** La muestra rural guardada de un distrito; la lee del proyecto la primera vez. */
export function useMuestraRural(ubigeo: string | null) {
  const muestra = useMuestraRuralStore((s) => (ubigeo ? s.porDistrito[ubigeo] : undefined));
  const ocupado = useMuestraRuralStore((s) => (ubigeo ? Boolean(s.ocupado[ubigeo]) : false));
  const error = useMuestraRuralStore((s) => (ubigeo ? (s.error[ubigeo] ?? null) : null));
  const leer = useMuestraRuralStore((s) => s.leer);
  useEffect(() => {
    if (ubigeo) void leer(ubigeo);
  }, [ubigeo, leer]);
  return { muestra: muestra ?? null, leida: muestra !== undefined, ocupado, error };
}

/** Código de cada centro poblado con su papel en la muestra: los de un grupo comparten el de su unidad. */
export function papelesDeMuestra(m: MuestraRural | null): Map<string, PapelRural> {
  const out = new Map<string, PapelRural>();
  for (const c of m?.centros ?? []) {
    for (const codigo of c.centros) if (!out.has(codigo) || c.titular) out.set(codigo, c.titular ? "titular" : "reemplazo");
  }
  return out;
}

/** Los papeles de la muestra del distrito, para el mapa. */
export function usePapelesRurales(ubigeo: string | null): Map<string, PapelRural> {
  const { muestra } = useMuestraRural(ubigeo);
  return useMemo(() => papelesDeMuestra(muestra), [muestra]);
}

/** Nombre de una unidad: el del primer centro y, si es un grupo, cuántos más lleva. */
export function nombreDeUnidad(nombres: readonly string[], aNombre: (s: string) => string): string {
  const primero = nombres[0] ? aNombre(nombres[0]) : "Sin nombre";
  return nombres.length > 1 ? `${primero} y ${nombres.length - 1} más` : primero;
}

import { useMemo } from "react";
import { mezclar } from "../lienzo/capas";
import type { PiezaManzana } from "../lienzo/piezas";
import { TONOS_ZONA } from "./zonasDistrito";

/**
 * Relleno de las manzanas en la capa Manzanas de un distrito: un tinte suave del tono de su zona censal, para que las
 * zonas se distingan entre ellas también por dentro. En Viviendas y NSE manda la coropleta y la zona va sólo en su borde.
 */
export function useTinteZona(tonos: ReadonlyMap<string, number>): ((m: PiezaManzana, lejos: boolean) => string | null) | undefined {
  return useMemo(() => {
    if (!tonos.size || typeof document === "undefined") return undefined;
    const css = getComputedStyle(document.documentElement);
    const base = css.getPropertyValue("--pulso-mapa-manzana").trim();
    // Sin el token no hay con qué mezclar: las manzanas quedan con el relleno de la capa.
    if (!base) return undefined;
    // Nombres literales: el contrato de tokens no lee nombres armados.
    const tokens = ["--pulso-mapa-tono-0", "--pulso-mapa-tono-1", "--pulso-mapa-tono-2", "--pulso-mapa-tono-3", "--pulso-mapa-tono-4", "--pulso-mapa-tono-5", "--pulso-mapa-tono-6", "--pulso-mapa-tono-7"] as const;
    const tintes = tokens.slice(0, TONOS_ZONA).map((t) => mezclar(base, css.getPropertyValue(t).trim(), 0.42));
    return (m: PiezaManzana) => {
      const t = tonos.get(m.zona.trim());
      return t === undefined ? null : tintes[t % tintes.length];
    };
  }, [tonos]);
}

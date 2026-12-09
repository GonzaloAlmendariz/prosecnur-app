import { useEffect, useState } from "react";
import { apiHojasRutaCentrosPoblados, type CentroPoblado } from "../../../../api/hojasRutaCentrosPoblados";
import type { Caja } from "../lienzo/camara";
import { proyectarLonLat } from "../lienzo/camara";
import { mezclar, type CajaOcupada } from "../lienzo/capas";
import type { UtilLienzo } from "../lienzo/LienzoMapa";
import { nombreDistrito } from "../nombres";

/**
 * Capa "Centros poblados" de la vista de distrito: las localidades del Censo 2017 (urbanas y rurales) con su código y
 * su población censada, para los estudios que salen de las manzanas de la ciudad. La lista va en el panel y los
 * símbolos en el mapa.
 */

export type CentroEnMapa = CentroPoblado & { x: number; y: number };

export type EstadoCentros = { centros: CentroEnMapa[] | null; cargando: boolean; aviso: string | null };

// Una promesa por distrito para la sesión: la capa no cambia con el estudio.
const cache = new Map<string, Promise<{ centros: CentroEnMapa[]; aviso: string | null }>>();

function pedir(ubigeo: string) {
  let p = cache.get(ubigeo);
  if (!p) {
    p = apiHojasRutaCentrosPoblados(ubigeo).then((r) => ({
      centros: r.centros.map((c) => {
        const [x, y] = proyectarLonLat(c.lon, c.lat);
        return { ...c, x, y };
      }),
      aviso: r.ok ? null : r.aviso,
    }));
    p.catch(() => cache.delete(ubigeo));
    cache.set(ubigeo, p);
  }
  return p;
}

/** Los centros poblados del distrito; solo se piden mientras la capa está abierta. */
export function useCentrosPoblados(ubigeo: string | null): EstadoCentros {
  const [estado, setEstado] = useState<{ ubigeo: string; centros: CentroEnMapa[] | null; aviso: string | null } | null>(null);
  useEffect(() => {
    if (!ubigeo) return;
    let vivo = true;
    pedir(ubigeo).then(
      (r) => vivo && setEstado({ ubigeo, centros: r.centros, aviso: r.aviso }),
      (e: unknown) => vivo && setEstado({ ubigeo, centros: null, aviso: e instanceof Error ? e.message : "No se pudieron leer los centros poblados." }),
    );
    return () => {
      vivo = false;
    };
  }, [ubigeo]);
  const actual = ubigeo && estado?.ubigeo === ubigeo ? estado : null;
  return { centros: actual?.centros ?? null, cargando: Boolean(ubigeo && !actual), aviso: actual?.aviso ?? null };
}

/**
 * Caja de encuadre de un centro poblado: unos 3 km alrededor del punto. En el campo no hay manzanas ni calles que
 * dibujar, así que un encuadre más cerrado deja el mapa en blanco; a esta escala se ven los vecinos y el límite.
 */
export function cajaDeCentro(c: Pick<CentroEnMapa, "x" | "y">): Caja {
  const r = 1500;
  return [c.x - r, c.y - r, c.x + r, c.y + r];
}

/**
 * Orden de la lista y de los rótulos: los más poblados primero (la capital del distrito suele ir arriba); los que el
 * directorio no trae van al final, y los empates por código del censo.
 */
export function ordenarCentros<T extends Pick<CentroPoblado, "poblacion" | "area" | "codccpp">>(centros: readonly T[]): T[] {
  return [...centros].sort(
    (a, b) =>
      (b.poblacion ?? -1) - (a.poblacion ?? -1) ||
      Number(b.area === "urbana") - Number(a.area === "urbana") ||
      a.codccpp.localeCompare(b.codccpp),
  );
}

/** Radio del símbolo más grande, en píxeles de pantalla. */
export const RADIO_MAX = 18;
/** Radio de los centros poblados con muy poca gente: siguen viéndose. */
export const RADIO_MIN = 2.5;

/**
 * Radio del símbolo de un centro poblado: el área del círculo es proporcional a su población censada, con el más
 * poblado del distrito en `RADIO_MAX`. Sin población censada (o sin dato) va el radio mínimo, como anillo.
 */
export function radioDeCentro(poblacion: number | null, maxima: number): number {
  if (!poblacion || poblacion <= 0 || maxima <= 0) return RADIO_MIN;
  return Math.max(RADIO_MIN, RADIO_MAX * Math.sqrt(poblacion / maxima));
}

export const poblacionMaxima = (centros: readonly Pick<CentroPoblado, "poblacion">[]): number =>
  centros.reduce((m, c) => Math.max(m, c.poblacion ?? 0), 0);

const seTocan = (a: CajaOcupada, b: CajaOcupada) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Tope de rótulos en pantalla: con más, el mapa se vuelve ilegible aunque no se pisen. */
const MAX_ROTULOS = 60;

/** El nombre del censo ("CAPILLA DE ÑAUPE") como se escribe ("Capilla de Ñaupe"), como los nombres de distrito. */
export const nombreDelCentro = (c: Pick<CentroPoblado, "nombre" | "codccpp">): string =>
  c.nombre
    ? nombreDistrito(c.nombre)
        // "Túpac Amaru II", no "Ii"; y la mayúscula tras un paréntesis: "Bello Horizonte (Las Palmas)".
        .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (m) => m.toUpperCase())
        .replace(/\((\p{L})/gu, (_, l: string) => `(${l.toLocaleUpperCase("es-PE")}`)
    : c.codccpp;

/**
 * Dibuja los centros poblados en pantalla con tamaño fijo a cualquier zoom: círculos cuya área es proporcional a la
 * población censada (Directorio de Centros Poblados, CPV 2017). El urbano va en el color de la capa y el rural en un
 * tono claro con borde; el que no tiene población censada, como anillo. Los grandes van debajo para que no tapen a
 * los chicos. El señalado desde el panel lleva un anillo y siempre su nombre.
 */
export function dibujarCentrosPoblados(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  centros: readonly CentroEnMapa[],
  senalado: string | null,
  ocupadas: readonly CajaOcupada[],
  reserva: { arriba: number; abajo: number },
): void {
  const maxima = poblacionMaxima(centros);
  const enPantalla = centros
    .map((c) => {
      const [x, y] = u.aPantalla(c.x, c.y);
      return { c, x, y, r: radioDeCentro(c.poblacion, maxima) };
    })
    .filter(({ x, y, r }) => x > -r && y > -r && x < u.tamano.w + r && y < u.tamano.h + r);
  const { acento, fondo, texto, suave } = u.colores;
  const rural = mezclar(fondo, acento, 0.45);
  const anillo = mezclar(fondo, acento, 0.75);
  ctx.save();
  for (const { c, x, y, r } of [...enPantalla].sort((a, b) => b.r - a.r)) {
    const habitada = (c.poblacion ?? 0) > 0;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (!habitada) {
      ctx.fillStyle = fondo;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = anillo;
      ctx.stroke();
      continue;
    }
    ctx.globalAlpha = r > 8 ? 0.88 : 1;
    ctx.fillStyle = c.area === "urbana" ? acento : rural;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = c.area === "urbana" ? 1.5 : 1;
    ctx.strokeStyle = c.area === "urbana" ? fondo : acento;
    ctx.stroke();
  }
  // Rótulos: el señalado primero; luego los más poblados, si caben sin pisarse y hasta el tope.
  ctx.textBaseline = "middle";
  ctx.textAlign = "left"; // el lienzo puede venir con "center" de otra capa
  const pintadas: CajaOcupada[] = [];
  const orden = [...enPantalla].sort(
    (a, b) => Number(b.c.idccpp === senalado) - Number(a.c.idccpp === senalado) || (b.c.poblacion ?? -1) - (a.c.poblacion ?? -1),
  );
  orden.forEach(({ c, x, y, r }, i) => {
    const activo = c.idccpp === senalado;
    if (!activo && pintadas.length >= MAX_ROTULOS) return;
    // Los primeros en población llevan un rótulo más marcado: se lee la jerarquía del distrito de un vistazo.
    const principal = activo || i < 6 || r >= RADIO_MAX * 0.5;
    ctx.font = principal ? "650 12px -apple-system, system-ui, sans-serif" : "500 11px -apple-system, system-ui, sans-serif";
    const nombre = nombreDelCentro(c);
    const w = ctx.measureText(nombre).width + 4;
    const sep = (activo ? Math.max(r + 6, 12) : r) + 5;
    // Si el nombre se sale por la derecha del mapa, va a la izquierda del punto.
    const izquierda = x + sep + w > u.tamano.w - 8;
    const dx = izquierda ? -(sep + w - 4) : sep;
    const caja = { x: x + dx - 2, y: y - 8, w, h: 16 };
    if (y < reserva.arriba || y > Math.min(u.tamano.h - reserva.abajo, u.libreAbajo ?? Infinity)) return;
    if (!activo && (pintadas.some((p) => seTocan(p, caja)) || ocupadas.some((p) => seTocan(p, caja)))) return;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.strokeStyle = fondo;
    ctx.strokeText(nombre, x + dx, y);
    ctx.fillStyle = activo ? acento : principal ? texto : suave;
    ctx.fillText(nombre, x + dx, y);
    pintadas.push(caja);
  });
  const s = orden.find(({ c }) => c.idccpp === senalado);
  if (s) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = acento;
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(s.r + 6, 12), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Regiones naturales del Perú (Pulgar Vidal) de la costa a la selva: el orden de la tabla del panel. */
export const REGIONES_NATURALES = ["Chala", "Yunga marítima", "Yunga fluvial", "Quechua", "Suni", "Puna", "Janca", "Rupa Rupa", "Omagua"] as const;

export type ResumenCentros = {
  centros: number;
  /** Suma de la población censada de los que la traen; `conDato` dice cuántos son. */
  poblacion: number;
  viviendas: number;
  conDato: number;
  sinPoblacion: number;
  porArea: { area: "urbana" | "rural"; centros: number; poblacion: number }[];
  porRegion: { region: string; centros: number; poblacion: number }[];
};

/**
 * Cifras del distrito para el panel: todas salen de la misma lista y la población de cada grupo suma la del distrito
 * (los que el directorio no trae cuentan como centros pero no suman población).
 */
export function resumirCentros(centros: readonly Pick<CentroPoblado, "area" | "poblacion" | "viviendas" | "regionNatural">[]): ResumenCentros {
  const area = new Map<"urbana" | "rural", { centros: number; poblacion: number }>();
  const region = new Map<string, { centros: number; poblacion: number }>();
  let poblacion = 0, viviendas = 0, conDato = 0, sinPoblacion = 0;
  for (const c of centros) {
    const p = c.poblacion ?? 0;
    if (c.poblacion !== null) conDato += 1;
    if (!p) sinPoblacion += 1;
    poblacion += p;
    viviendas += c.viviendas ?? 0;
    if (c.area) {
      const a = area.get(c.area) ?? { centros: 0, poblacion: 0 };
      a.centros += 1;
      a.poblacion += p;
      area.set(c.area, a);
    }
    if (c.regionNatural) {
      const r = region.get(c.regionNatural) ?? { centros: 0, poblacion: 0 };
      r.centros += 1;
      r.poblacion += p;
      region.set(c.regionNatural, r);
    }
  }
  const posicion = (r: string) => {
    const i = (REGIONES_NATURALES as readonly string[]).indexOf(r);
    return i < 0 ? REGIONES_NATURALES.length : i;
  };
  return {
    centros: centros.length,
    poblacion,
    viviendas,
    conDato,
    sinPoblacion,
    porArea: (["urbana", "rural"] as const).flatMap((a) => (area.has(a) ? [{ area: a, ...area.get(a)! }] : [])),
    porRegion: [...region].map(([r, v]) => ({ region: r, ...v })).sort((a, b) => posicion(a.region) - posicion(b.region)),
  };
}

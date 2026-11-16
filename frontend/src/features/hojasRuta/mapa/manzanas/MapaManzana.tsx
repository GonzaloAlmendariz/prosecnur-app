import { useMemo } from "react";
import type { PiezaManzana, PiezaVia } from "../lienzo/piezas";

/**
 * Mapa propio de una manzana (Gonzalo, 2026-11-16: "necesito ver la manzana en sí misma, que en el mapa ella sea la
 * protagonista y las calles principales también se vean"). Encuadra la manzana con unos 200 m alrededor: sus vecinas
 * apenas marcadas, las calles con su jerarquía y la manzana en el color del módulo. Debajo, las calles más cercanas por
 * nombre, que es como se la ubica en campo. Los reemplazos no entran: un reemplazo sustituye a la titular, no la
 * complementa.
 */
const RADIO_M = 200;
const MAX_CERCANAS = 3;

function trazoPoligono(anillos: readonly number[][]): string {
  let d = "";
  for (const r of anillos) {
    for (let i = 0; i + 1 < r.length; i += 2) d += `${i === 0 ? "M" : "L"}${r[i]} ${r[i + 1]}`;
    d += "Z";
  }
  return d;
}

function trazoLinea(lineas: readonly number[][]): string {
  let d = "";
  for (const l of lineas) for (let i = 0; i + 1 < l.length; i += 2) d += `${i === 0 ? "M" : "L"}${l[i]} ${l[i + 1]}`;
  return d;
}

/** Distancia en metros de un punto a la vía más cercana de sus tramos. */
export function distanciaAVia(px: number, py: number, lineas: readonly number[][]): number {
  let min = Infinity;
  for (const l of lineas) {
    for (let i = 0; i + 3 < l.length; i += 2) {
      const [ax, ay, bx, by] = [l[i], l[i + 1], l[i + 2], l[i + 3]];
      const dx = bx - ax, dy = by - ay;
      const t = dx || dy ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))) : 0;
      min = Math.min(min, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
    }
  }
  return min;
}

const MINUSCULAS = new Set(["de", "del", "la", "las", "los", "y", "e"]);
/** "JR. ANDRES SANTIAGO VIGIL" → "Jr. Andres Santiago Vigil": la cartografía INEI trae los nombres en mayúsculas. */
export function nombreDeVia(nombre: string): string {
  const n = nombre.trim();
  if (n !== n.toLocaleUpperCase("es-PE")) return n;
  return n.toLocaleLowerCase("es-PE").split(/\s+/).map((p, i, todas) => (i > 0 && MINUSCULAS.has(p) && !todas[i - 1].endsWith(".") ? p : p.charAt(0).toLocaleUpperCase("es-PE") + p.slice(1))).join(" ");
}

/**
 * Las calles con nombre más cercanas a una manzana, una vez cada nombre, de la más cercana a la más lejana. La
 * distancia se mide desde el borde de la manzana (sus vértices), no desde su centro: en una manzana grande, desde el
 * centro todas las calles que la rodean quedaban "a 72 m".
 */
export function callesCercanas(borde: readonly number[][], vias: readonly PiezaVia[], n = MAX_CERCANAS): { nombre: string; metros: number; rango: number }[] {
  const porNombre = new Map<string, { nombre: string; metros: number; rango: number }>();
  const puntos: [number, number][] = [];
  for (const anillo of borde) for (let i = 0; i + 1 < anillo.length; i += 2) puntos.push([anillo[i], anillo[i + 1]]);
  for (const v of vias) {
    const nombre = nombreDeVia(v.nombre);
    if (!nombre) continue;
    const metros = Math.min(...puntos.map(([x, y]) => distanciaAVia(x, y, v.anillos)));
    const previa = porNombre.get(nombre);
    if (!previa || metros < previa.metros) porNombre.set(nombre, { nombre, metros, rango: v.rango });
  }
  return [...porNombre.values()].sort((a, b) => a.metros - b.metros).slice(0, n);
}

export function MapaManzana({ manzana, vecinas, vias }: { manzana: PiezaManzana; vecinas: readonly PiezaManzana[]; vias: readonly PiezaVia[] }) {
  const vista = useMemo(() => {
    const [cx, cy] = [(manzana.caja[0] + manzana.caja[2]) / 2, (manzana.caja[1] + manzana.caja[3]) / 2];
    const media = Math.max(RADIO_M, (manzana.caja[2] - manzana.caja[0]) * 0.9, (manzana.caja[3] - manzana.caja[1]) * 0.9);
    const caja: [number, number, number, number] = [cx - media * 1.6, cy - media, cx + media * 1.6, cy + media];
    const dentro = (c: readonly number[]) => c[2] >= caja[0] && c[0] <= caja[2] && c[3] >= caja[1] && c[1] <= caja[3];
    const visibles = vias.filter((v) => dentro(v.caja));
    return {
      caja,
      vecinas: vecinas.filter((m) => m.id !== manzana.id && dentro(m.caja)).map((m) => trazoPoligono(m.anillos)).join(""),
      vias: ([1, 2, 3] as const).map((r) => ({ rango: r, d: trazoLinea(visibles.filter((v) => v.rango === r).flatMap((v) => v.anillos)) })),
      esta: trazoPoligono(manzana.anillos),
      cercanas: callesCercanas(manzana.anillos, visibles),
    };
  }, [manzana, vecinas, vias]);
  const [x0, y0, x1, y1] = vista.caja;
  return (
    <figure className="hr-mapa-manzana">
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`La manzana y su entorno${vista.cercanas.length ? `, junto a ${vista.cercanas.map((c) => c.nombre).join(", ")}` : ""}`}>
        <path className="hr-mapa-manzana-vecinas" d={vista.vecinas} />
        {vista.vias.map((v) => (v.d ? <path key={v.rango} className="hr-mapa-manzana-via" data-rango={v.rango} d={v.d} /> : null))}
        <path className="hr-mapa-manzana-esta" d={vista.esta} />
      </svg>
      {vista.cercanas.length ? (
        <figcaption>
          <span>Calles cercanas</span>
          <ul>
            {vista.cercanas.map((c) => (
              <li key={c.nombre}><i className="hr-via-muestra" data-rango={c.rango} aria-hidden="true" />{c.nombre}<small>{c.metros < 15 ? "en su borde" : `a ${Math.round(c.metros)} m`}</small></li>
            ))}
          </ul>
        </figcaption>
      ) : null}
    </figure>
  );
}

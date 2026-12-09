// Catálogo › Hoja de zona: el mapa real de la zona censal en la maqueta, en vez de una cuadrícula con marcadores
// (mismo criterio que la Cara 2 de la ficha; Gonzalo, 2026-11-16: "porque el mapa tiene que ser asi si se peude
// msotrr una pquena elegante"). Las manzanas de la zona en gris, las titulares en el color del módulo con su número
// de UMP y los reemplazos con borde punteado e insignia "R", como en el PDF. La cartografía es la de Hojas de ruta (una lectura por distrito);
// mientras se lee, o si la zona no está en ella, queda la trama con los marcadores.

import { useMemo } from "react";

import type { UnidadTerritorial } from "../../../api/materialTerritorial";
import type { PiezaManzana } from "../../hojasRuta/mapa/lienzo/piezas";
import { useGeometriaDistrito } from "../../hojasRuta/mapa/territorio/useGeometriaDistrito";

const AIRE = 0.1;

/** La insignia del PDF (hojas_ruta_hoja_zona_pdf.R): "UMP 17" → "17" en la titular y "R 17" → "R17" en el reemplazo. */
const insigniaTitular = (label: string) => label.replace(/^UMP\s*/i, "");
const insigniaReemplazo = (label: string) => label.replace(/^R\s*/i, "R");

function trazo(anillos: readonly number[][]): string {
  let d = "";
  for (const r of anillos) {
    for (let i = 0; i + 1 < r.length; i += 2) d += `${i === 0 ? "M" : "L"}${r[i]} ${r[i + 1]}`;
    d += "Z";
  }
  return d;
}

/** Las piezas de la zona y de sus UMP, con la caja que las encuadra; `null` si ninguna UMP está en la cartografía. */
export function encuadreDeZona(
  manzanas: readonly PiezaManzana[],
  titulares: readonly UnidadTerritorial[],
  reemplazos: readonly UnidadTerritorial[],
  zona: string,
) {
  const porId = new Map(manzanas.map((m) => [m.id, m]));
  // La insignia dice lo mismo que el PDF (hojas_ruta_hoja_zona_pdf.R): el número de la UMP en la titular ("UMP 17" → "17")
  // y "R" con el de su titular en el reemplazo ("R 17" → "R17").
  const tit = titulares.map((u) => ({ insignia: insigniaTitular(u.label), pieza: porId.get(u.unit_id) })).filter((x): x is { insignia: string; pieza: PiezaManzana } => Boolean(x.pieza));
  const ree = reemplazos.map((u) => ({ insignia: insigniaReemplazo(u.label), pieza: porId.get(u.unit_id) })).filter((x): x is { insignia: string; pieza: PiezaManzana } => Boolean(x.pieza));
  if (!tit.length && !ree.length) return null;
  const z = zona.trim();
  const deLaZona = manzanas.filter((m) => m.zona.trim() === z);
  const base = [...deLaZona, ...tit.map((t) => t.pieza), ...ree.map((r) => r.pieza)];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const m of base) {
    x0 = Math.min(x0, m.caja[0]); y0 = Math.min(y0, m.caja[1]);
    x1 = Math.max(x1, m.caja[2]); y1 = Math.max(y1, m.caja[3]);
  }
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const caja: [number, number, number, number] = [x0 - w * AIRE, y0 - h * AIRE, x1 + w * AIRE, y1 + h * AIRE];
  const usadas = new Set([...tit.map((t) => t.pieza.id), ...ree.map((r) => r.pieza.id)]);
  return { caja, deLaZona: deLaZona.filter((m) => !usadas.has(m.id)), titulares: tit, reemplazos: ree };
}

export function MapaDeZona({ ubigeo, zona, titulares, reemplazos }: { ubigeo: string; zona: string; titulares: readonly UnidadTerritorial[]; reemplazos: readonly UnidadTerritorial[] }) {
  const { piezas, cargando, error } = useGeometriaDistrito(ubigeo || null);
  const vista = useMemo(() => (piezas ? encuadreDeZona(piezas.manzanas, titulares, reemplazos, zona) : null), [piezas, titulares, reemplazos, zona]);
  if (!vista) {
    return (
      // Mientras llega la cartografía la vista no es juzgable (auditoría M20); sin ella, la causa en vez de un plano vacío.
      <section className="rec-maqueta-bloque rec-maqueta-plano" aria-label="Mapa de la zona" aria-busy={cargando} data-audit-ready={cargando ? "false" : "vacio:mapa-sin-cartografia"}>
        {cargando ? (
          <span className="rec-maqueta-plano-nota" role="status"><span className="rec-maqueta-trama-nota">Cargando el mapa</span></span>
        ) : (
          <span className="rec-maqueta-plano-nota"><span className="rec-maqueta-trama-nota">
            {!ubigeo ? "La zona no trae ubigeo: el mapa se dibuja a mano" : piezas ? "Las manzanas de la zona no están en la cartografía" : error?.replace(/\.$/, "") ?? "Este distrito no tiene manzanas en la cartografía"}
          </span></span>
        )}
        {titulares.map((u) => <span key={u.unit_id} className="rec-maqueta-pin">{insigniaTitular(u.label)}</span>)}
        {reemplazos.map((u) => <span key={u.unit_id} className="rec-maqueta-pin is-reemplazo">{insigniaReemplazo(u.label)}</span>)}
      </section>
    );
  }
  const [x0, y0, x1, y1] = vista.caja;
  const radio = Math.max(x1 - x0, y1 - y0) * 0.022;
  return (
    <section className="rec-maqueta-bloque rec-maqueta-plano is-real" aria-label={`Mapa de la zona ${zona}`}>
      <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} preserveAspectRatio="xMidYMid meet" role="presentation">
        <path className="rec-mapa-zona-propias" d={vista.deLaZona.map((m) => trazo(m.anillos)).join("")} />
        {vista.reemplazos.length ? <path className="rec-mapa-zona-reemplazo" d={vista.reemplazos.map((r) => trazo(r.pieza.anillos)).join("")} /> : null}
        <path className="rec-mapa-zona-titular" d={vista.titulares.map((t) => trazo(t.pieza.anillos)).join("")} />
        {[...vista.titulares.map((t) => ({ ...t, reemplazo: false })), ...vista.reemplazos.map((r) => ({ ...r, reemplazo: true }))].map((t) => {
          // En la esquina superior derecha de la manzana, no encima: así la manzana se ve entera.
          const cx = t.pieza.caja[2] + radio * 0.6, cy = t.pieza.caja[1] - radio * 0.6;
          const r = t.insignia.length > 2 ? radio * 1.2 : radio;
          return (
            <g key={t.pieza.id} className={`rec-mapa-zona-insignia${t.reemplazo ? " is-reemplazo" : ""}`}>
              <circle cx={cx} cy={cy} r={r} />
              <text x={cx} y={cy} fontSize={radio * (t.insignia.length > 2 ? 0.95 : 1.15)} textAnchor="middle" dominantBaseline="central">{t.insignia}</text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}

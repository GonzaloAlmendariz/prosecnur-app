import { useId } from "react";
import type { CapaDeCallesLista } from "./useCallesDelMapa";
// Los tokens --pulso-mapa-* viven en tokens-datos.css, que se importa donde se usa.
import "../../../../../app/tokens-datos.css";
import "./callesDelMapa.css";

/**
 * Fondo de calles de un mapa SVG de Monitoreo: manzanas tenues y vías en tres grosores con borde, la de mayor
 * jerarquía encima en los cruces. Va debajo de las manzanas de la ruta, los puntos y los caminos.
 */
export function FondoDeCalles({ calles }: { calles: CapaDeCallesLista }) {
  const { capa } = calles;
  if (!capa.manzanas && !capa.piezas.length) return null;
  // Sin manzanas (varios distritos enteros), con el grosor de la vista de distrito miles de avenidas tapan el mapa:
  // la avenida va como hilo y la vía expresa como trazo, sin borde.
  const grosores = capa.manzanas ? calles.grosores : calles.grosores.map((g) => {
    const px = g.rango === 3 ? 2.4 : g.rango === 2 ? 0.7 : 0;
    return { ...g, relleno: px * calles.upp, borde: 0 };
  }).filter((g) => g.relleno > 0);
  return (
    <g className={`mon-calles${capa.manzanas ? "" : " is-solo-vias"}`} aria-hidden="true" data-vias={String(capa.piezas.length)}>
      {capa.manzanas ? <path className="mon-calles-manzanas" d={capa.manzanas} /> : null}
      {grosores.map(({ rango, borde }) =>
        capa.vias[rango] ? <path key={`b${rango}`} className={`mon-calles-borde is-rango-${rango}`} d={capa.vias[rango]} style={{ strokeWidth: borde }} /> : null,
      )}
      {grosores.map(({ rango, relleno }) =>
        capa.vias[rango] ? <path key={`r${rango}`} className={`mon-calles-via is-rango-${rango}`} d={capa.vias[rango]} style={{ strokeWidth: relleno }} /> : null,
      )}
    </g>
  );
}

/**
 * Nombres de las vías, con halo del fondo, sin choques entre sí ni con los puntos del mapa. Van encima de las
 * manzanas de la ruta y debajo de los puntos, que no pierden contraste.
 */
export function RotulosDeCalles({ calles }: { calles: CapaDeCallesLista }) {
  const base = useId().replace(/:/g, "");
  if (!calles.rotulos.length) return null;
  return (
    <g className="mon-calles-rotulos" aria-hidden="true" data-rotulos={String(calles.rotulos.length)}>
      {calles.rotulos.map((r, i) => {
        const clase = `mon-calles-rotulo is-rango-${r.rango}`;
        const estilo = { fontSize: r.cuerpo, strokeWidth: r.cuerpo * 0.3 };
        if (r.curva) {
          const id = `${base}-via-${i}`;
          return (
            <g key={`${r.clave}-${i}`}>
              <path id={id} d={r.curva} fill="none" stroke="none" />
              <text className={clase} style={estilo} dominantBaseline="central">
                <textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{r.texto}</textPath>
              </text>
            </g>
          );
        }
        return (
          <text
            key={`${r.clave}-${i}`}
            className={clase}
            style={estilo}
            x={r.x}
            y={r.y}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(${r.grados.toFixed(2)} ${r.x.toFixed(2)} ${r.y.toFixed(2)})`}
          >
            {r.texto}
          </text>
        );
      })}
    </g>
  );
}

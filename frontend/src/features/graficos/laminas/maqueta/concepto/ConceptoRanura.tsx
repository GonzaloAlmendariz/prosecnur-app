// Pinta la escena conceptual de una ranura. Los rectángulos de datos son rectángulos unitarios con `transform`: al cambiar
// una cifra se desplazan y se estiran sin rehacer el layout. La primera vez que se ve un gráfico, sus filas crecen desde el
// eje y las cifras aparecen al llegar; al volver a la lámina ya no se mueve nada.

import { useEffect, useId, useMemo, useState, type CSSProperties } from "react";
import type { Pieza } from "./piezas";
import { escenaConcepto, type EntradaConcepto } from "./escenaConcepto";
import { escenaDeEdicion } from "../../editorGrafico/escenaDeEdicion";
import { ZonaDeBarra } from "../../editorGrafico/ZonaDeBarra";
import "./conceptoRanura.css";

/** Gráficos ya vistos con sus cifras: no repiten la entrada. */
const vistos = new Set<string>();

type Props = EntradaConcepto & {
  clave: string;
  /** Se están recalculando: el dibujo anterior sigue, atenuado. */
  recalculando?: boolean;
  /** El gráfico se está editando: cada barra responde al cursor y se une con su celda de la tabla de variables. */
  enEdicion?: boolean;
};

export function ConceptoRanura({ clave, recalculando = false, enEdicion = false, dibujo, titulo, nota, filas, circular, llave, quienes, filete, w, h, familia }: Props) {
  const conLlave = !!llave;
  const escena = useMemo(() => {
    const entrada = { dibujo, titulo, nota, filas, circular, llave: conLlave ? { k: llave.k, x: llave.x, y: llave.y } : null, quienes, filete, w, h, familia };
    return enEdicion ? escenaDeEdicion(entrada) : { piezas: escenaConcepto(entrada), w, h };
  },
    // La llave llega como objeto nuevo en cada render: entra por sus medidas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dibujo, titulo, nota, filas, circular, conLlave, llave?.k, llave?.x, llave?.y, quienes, filete, w, h, familia, enEdicion]);
  const [nuevo] = useState(() => !vistos.has(clave));
  const hay = !!dibujo;
  useEffect(() => { if (hay) vistos.add(clave); }, [hay, clave]);
  return (
    <svg className={`pulso-concepto${nuevo && hay ? " is-entrada" : ""}${recalculando ? " is-recalculando" : ""}`} viewBox={`0 0 ${escena.w} ${escena.h}`} preserveAspectRatio="xMidYMid meet"
      aria-hidden="true" focusable="false" data-concepto={dibujo?.forma ?? "espera"}>
      {escena.piezas.map((p, i) => p.tipo === "zona" ? (enEdicion ? <ZonaDeBarra key={`zona-${p.fila}-${i}`} zona={p} /> : null) : <PiezaConcepto key={`${p.tipo}-${i}`} p={p} />)}
    </svg>
  );
}

function PiezaConcepto({ p }: { p: Pieza }) {
  switch (p.tipo) {
    case "texto":
      return (
        <text className={[p.cifra && "pulso-concepto-cifra", p.halo && "pulso-concepto-halo"].filter(Boolean).join(" ") || undefined} x={p.giro ? 0 : p.x} y={p.giro ? 0 : p.y} fontSize={p.z} fontWeight={p.peso} textAnchor={p.ancla} style={{ fill: p.color }}
          transform={p.giro ? `translate(${p.x} ${p.y}) rotate(-90)` : undefined}>{p.texto}</text>
      );
    case "marco":
      return <rect x={p.x} y={p.y} width={p.w} height={p.h} rx={p.rx} style={{ fill: p.color, stroke: p.borde }} />;
    case "datos":
      return (
        <g className={`pulso-concepto-datos is-${p.eje}`} style={{ transformOrigin: `${p.ox}px ${p.oy}px`, "--orden": Math.min(p.orden, 5) } as CSSProperties}>
          {p.rects.map((r, k) => (
            <rect key={k} width={1} height={1} style={{ fill: r.color, transform: `translate(${r.x}px, ${r.y}px) scale(${r.w}, ${r.h})` }} />
          ))}
        </g>
      );
    case "trazo":
      return (
        <path className={p.dato ? "pulso-concepto-trazo" : undefined} d={p.d} strokeWidth={p.grosor} strokeLinejoin="round" strokeLinecap="round" pathLength={p.dato ? 1 : undefined}
          fillOpacity={p.opacidad} style={{ stroke: p.color, fill: p.relleno ?? "none" }} />
      );
    case "punto":
      return p.mitad
        ? <path className="pulso-concepto-punto" d={`M${p.x} ${p.y - p.r}a${p.r} ${p.r} 0 0 1 0 ${p.r * 2}z`} style={{ fill: p.color }} />
        : <circle className="pulso-concepto-punto" cx={p.x} cy={p.y} r={p.r} style={{ fill: p.color }} />;
    case "torta":
      return <Torta p={p} />;
    case "mapa":
      return (
        <svg x={p.caja.x} y={p.caja.y} width={p.caja.w} height={p.caja.h} viewBox={`0 0 ${p.vista[0]} ${p.vista[1]}`} preserveAspectRatio={p.entero ? "xMidYMid meet" : "xMidYMid slice"} overflow="hidden">
          <g className="pulso-concepto-mapa">{p.areas.map((a, k) => <path key={k} d={a.d} style={{ fill: a.color || "none" }} />)}</g>
        </svg>
      );
    default:
      return null;
  }
}

function Torta({ p }: { p: Extract<Pieza, { tipo: "torta" }> }) {
  const id = useId();
  const total = p.partes.reduce((a, b) => a + b.v, 0) || 1, rm = (p.r + p.hueco) / 2, grosor = p.r - p.hueco;
  const P = (a: number, r: number) => `${(p.x + r * Math.sin(a)).toFixed(2)} ${(p.y - r * Math.cos(a)).toFixed(2)}`;
  let desde = 0;
  // Una sola respuesta (o la espera) es el anillo entero, sin la costura de una porción que se cierra sobre sí misma.
  if (p.partes.length === 1) return <circle cx={p.x} cy={p.y} r={rm} strokeWidth={grosor} fill="none" style={{ stroke: p.partes[0].color }} />;
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x={p.x - p.r - 3} y={p.y - p.r - 3} width={2 * p.r + 6} height={2 * p.r + 6}>
        <circle className="pulso-concepto-barrido" cx={p.x} cy={p.y} r={rm} fill="none" stroke="white" strokeWidth={grosor + 4} pathLength={1} transform={`rotate(-90 ${p.x} ${p.y})`} />
      </mask>
      <g className="pulso-concepto-porciones" mask={`url(#${id})`}>
        {p.partes.map((q, k) => {
          const a0 = desde, frac = q.v / total, a1 = a0 + Math.min(frac, 0.9999) * 2 * Math.PI, g = a1 - a0 > Math.PI ? 1 : 0;
          desde = a0 + frac * 2 * Math.PI;
          return (
            <path key={k} style={{ fill: q.color }}
              d={`M${P(a0, p.r)}A${p.r} ${p.r} 0 ${g} 1 ${P(a1, p.r)}L${P(a1, p.hueco)}${p.hueco ? `A${p.hueco} ${p.hueco} 0 ${g} 0 ${P(a0, p.hueco)}` : ""}Z`} />
          );
        })}
      </g>
    </g>
  );
}

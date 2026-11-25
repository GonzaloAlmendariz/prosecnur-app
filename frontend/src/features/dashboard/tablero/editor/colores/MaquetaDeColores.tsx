/**
 * Maqueta de un gráfico con los colores de una lista de opciones: cómo se verá la lista en el tablero. Una escala
 * se dibuja como barras apiladas al 100 % (el bloque Escala); una lista sin orden, como una dona con su leyenda.
 *
 * Es un dibujo: los tamaños son fijos y no salen del estudio. Los colores llegan ya como CSS (un `var(--token)` o el
 * hex simulado de la vista para daltonismo).
 */

/** Tamaños de muestra de las piezas: geometría del dibujo, no una cifra del estudio. */
const PESOS = [22, 31, 17, 26, 12, 19, 9, 14] as const;
const FILAS_DE_ESCALA = [0, 3, 5] as const;

const tono = (color: string) => ({ fill: color });
const trazo = (color: string) => ({ stroke: color });

function Apiladas({ tokens }: { tokens: readonly string[] }) {
  const ancho = 232;
  return (
    <>
      {FILAS_DE_ESCALA.map((giro, fila) => {
        const pesos = tokens.map((_, i) => PESOS[(i + giro) % PESOS.length]);
        const total = pesos.reduce((s, p) => s + p, 0);
        let x = 76;
        const y = 16 + fila * 34;
        return (
          <g key={fila}>
            <rect x={8} y={y + 3} width={52 - fila * 8} height={5} rx={2.5} className="tablero-colores-maqueta-linea" />
            <rect x={8} y={y + 12} width={36} height={5} rx={2.5} className="tablero-colores-maqueta-linea" />
            {tokens.map((t, i) => {
              const w = (ancho * pesos[i]) / total;
              const pieza = <rect key={`${t}-${i}`} x={x} y={y} width={Math.max(0, w - 1.5)} height={20} rx={2} style={tono(t)} />;
              x += w;
              return pieza;
            })}
          </g>
        );
      })}
    </>
  );
}

function Dona({ tokens }: { tokens: readonly string[] }) {
  const r = 38;
  const largo = 2 * Math.PI * r;
  const pesos = tokens.map((_, i) => PESOS[i % PESOS.length]);
  const total = pesos.reduce((s, p) => s + p, 0);
  let desde = 0;
  const visibles = tokens.slice(0, 6);
  return (
    <>
      <g transform="rotate(-90 64 60)">
        {tokens.map((t, i) => {
          const tramo = (largo * pesos[i]) / total;
          const arco = (
            <circle key={`${t}-${i}`} cx={64} cy={60} r={r} fill="none" strokeWidth={18} strokeDasharray={`${Math.max(0, tramo - 1.5)} ${largo}`} strokeDashoffset={-desde} style={trazo(t)} />
          );
          desde += tramo;
          return arco;
        })}
      </g>
      {visibles.map((t, i) => {
        const y = 60 - (visibles.length * 16) / 2 + i * 16 + 3;
        return (
          <g key={`${t}-${i}`}>
            <rect x={136} y={y} width={10} height={10} rx={2.5} style={tono(t)} />
            <rect x={154} y={y + 2.5} width={[96, 72, 110, 60, 84, 66][i]} height={5} rx={2.5} className="tablero-colores-maqueta-linea" />
            <rect x={288} y={y + 2.5} width={20} height={5} rx={2.5} className="tablero-colores-maqueta-cifra" />
          </g>
        );
      })}
    </>
  );
}

export function MaquetaDeColores({ colores: tokens, escala }: { colores: readonly string[]; escala: boolean }) {
  return (
    <svg className="tablero-colores-maqueta" viewBox="0 0 320 120" role="img" aria-label={escala ? "Vista previa en un gráfico de escala" : "Vista previa en una dona"} data-forma={escala ? "escala" : "dona"}>
      {escala ? <Apiladas tokens={tokens} /> : <Dona tokens={tokens} />}
    </svg>
  );
}

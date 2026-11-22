/**
 * Miniatura de una maqueta de lámina para la galería: un esquema dibujado a escala de miniatura, no la lámina
 * real encogida (a ese tamaño su texto no se lee y una lámina sin titular queda casi en blanco). Cada esquema
 * muestra dónde va cada pieza con pocas formas gruesas: el titular, la cifra, las barras, los renglones de
 * texto, el mapa o la imagen.
 *
 * Mismo vocabulario y mismas variables de color que las maquetas de los tipos de bloque
 * (`editor/maquetas/MaquetaDeTipo.tsx`, `maquetas.css`): la apagada cambia la paleta sin tocar el dibujo. Se
 * dibuja sobre 96 por 54, la proporción de la lámina.
 */

import type { ReactNode } from "react";
import type { Maqueta } from "../modelo/tipos";
import "../editor/maquetas/maquetas.css";

const A = "var(--mq-a)";
const B = "var(--mq-b)";
const C = "var(--mq-c)";
const TINTA = "var(--mq-tinta)";
const LINEA = "var(--mq-linea)";

const caja = (x: number, y: number, w: number, h: number, tono: string, clave: string, r = 1.5) => (
  <rect key={clave} x={x} y={y} width={w} height={h} rx={r} style={{ fill: tono }} />
);

/** Titular: un bloque grueso y oscuro. */
const titular = (x: number, y: number, w: number, clave: string, h = 5) => caja(x, y, w, h, TINTA, clave, 1.5);

/** Renglón de texto: una barra fina. */
const renglon = (x: number, y: number, w: number, clave: string) => caja(x, y, w, 2.5, LINEA, clave, 1.25);

/** Cifra: un número grande del color de los datos. */
const cifra = (x: number, y: number, tamano: number, clave: string, texto = "42") => (
  <text key={clave} x={x} y={y} style={{ fill: A, fontSize: tamano, fontWeight: 800, letterSpacing: "-0.03em" }}>
    {texto}
  </text>
);

/** Barras horizontales con su rótulo. */
const barras = (x: number, y: number, ancho: number, clave: string, largos: readonly number[] = [1, 0.72, 0.5, 0.3]) =>
  largos.map((p, i) => [caja(x, y + i * 7.5 + 1.25, ancho * 0.2, 2.5, LINEA, `${clave}r${i}`, 1.25), caja(x + ancho * 0.26, y + i * 7.5, ancho * 0.74 * p, 5, i === 0 ? A : B, `${clave}b${i}`)]);

const AREAS = ["M8 16 L22 11 L28 22 L16 29 L7 25 Z", "M22 11 L40 10 L42 21 L28 22 Z", "M16 29 L28 22 L42 21 L46 34 L24 40 Z"] as const;

function dibujo(maqueta: Maqueta): ReactNode {
  switch (maqueta) {
    case "portada":
      return [caja(58, 0, 38, 54, C, "lado", 0), caja(8, 17, 10, 1.5, A, "marca", 0.75), titular(8, 22, 38, "t", 6), renglon(8, 33, 30, "r1"), renglon(8, 38, 22, "r2"), cifra(62, 33, 15, "n", "850")];
    case "separador":
      return [cifra(8, 30, 22, "n", "02"), caja(40, 14, 14, 2.5, A, "ceja", 1.25), titular(40, 20, 44, "t", 6), renglon(40, 32, 38, "r1"), renglon(40, 37, 30, "r2"), renglon(40, 42, 34, "r3")];
    case "cierre":
      return [
        caja(8, 20, 10, 1.5, A, "marca", 0.75),
        titular(8, 25, 30, "t", 6),
        caja(50, 12, 38, 30, C, "ficha", 2.5),
        ...[0, 1, 2, 3].flatMap((i) => [caja(54, 17 + i * 6, 10, 2.5, LINEA, `k${i}`, 1.25), caja(68, 17 + i * 6, 16, 2.5, TINTA, `v${i}`, 1.25)]),
      ];
    case "cifra":
      return [titular(8, 8, 46, "t"), cifra(8, 38, 22, "n"), renglon(8, 44, 34, "r1"), renglon(58, 26, 30, "r2"), renglon(58, 31, 26, "r3"), renglon(58, 36, 20, "r4")];
    case "tres-cifras":
      return [titular(8, 8, 46, "t"), ...[0, 1, 2].flatMap((i) => [cifra(8 + i * 29, 36, 14, `n${i}`, ["42", "31", "18"][i]), renglon(8 + i * 29, 41, 20, `r${i}`)])];
    case "cita":
      return [caja(8, 12, 2.5, 30, A, "filete", 1.25), cifra(16, 24, 13, "n"), titular(16, 29, 62, "t1"), titular(16, 37, 44, "t2"), renglon(16, 46, 26, "r")];
    case "grafico":
      return [titular(8, 7, 46, "t"), barras(8, 18, 80, "g")];
    case "grafico-texto":
      return [titular(8, 7, 46, "t"), barras(8, 18, 48, "g"), renglon(64, 20, 24, "r1"), renglon(64, 25, 24, "r2"), renglon(64, 30, 20, "r3"), renglon(64, 35, 22, "r4"), renglon(64, 40, 14, "r5")];
    case "comparacion":
      return [titular(8, 7, 46, "t"), caja(8, 16, 16, 3, B, "fa"), barras(8, 23, 36, "a", [1, 0.6, 0.35]), caja(52, 16, 16, 3, B, "fb"), barras(52, 23, 36, "b", [0.7, 0.9, 0.4]), caja(47.5, 16, 1, 30, C, "medio", 0.5)];
    case "mapa":
      return [
        ...AREAS.map((d, i) => <path key={`a${i}`} d={d} style={{ fill: [A, B, C][i], stroke: "var(--mq-fondo)", strokeWidth: 1 }} />),
        titular(56, 12, 32, "t"),
        cifra(56, 32, 14, "n"),
        renglon(56, 37, 30, "r1"),
        renglon(56, 42, 22, "r2"),
      ];
    case "texto":
      return [
        titular(8, 8, 50, "t"),
        ...[0, 1, 2].flatMap((i) => [<circle key={`p${i}`} cx={11} cy={22.5 + i * 9} r={3} style={{ fill: A }} />, renglon(18, 20 + i * 9, 62 - i * 8, `r${i}a`), renglon(18, 24 + i * 9, 40 - i * 4, `r${i}b`)]),
      ];
    case "imagen":
      return [
        caja(8, 9, 38, 36, C, "img", 2.5),
        <circle key="sol" cx={18} cy={19} r={3.5} style={{ fill: B }} />,
        <path key="monte" d="M10 43 L24 27 L32 35 L37 30 L44 43 Z" style={{ fill: B }} />,
        titular(54, 16, 34, "t"),
        renglon(54, 26, 32, "r1"),
        renglon(54, 31, 28, "r2"),
        renglon(54, 36, 20, "r3"),
      ];
    case "metodologia":
      return [titular(8, 8, 40, "t"), ...[0, 1, 2, 3].flatMap((i) => [caja(8, 20 + i * 7, 22, 2.5, LINEA, `k${i}`, 1.25), caja(36, 20 + i * 7, 34 - i * 5, 2.5, TINTA, `v${i}`, 1.25), caja(8, 24.5 + i * 7, 80, 0.5, C, `f${i}`, 0)])];
    default:
      return null;
  }
}

export function MiniaturaDeMaqueta({ maqueta, apagada = false }: { maqueta: Maqueta; apagada?: boolean }) {
  return (
    <span className="tablero-maqueta tablero-rec-miniatura" data-maqueta={maqueta} data-estado={apagada ? "apagada" : "disponible"} aria-hidden="true">
      <svg viewBox="0 0 96 54" focusable="false">
        <rect x={0} y={0} width={96} height={54} style={{ fill: "var(--mq-fondo)" }} />
        {dibujo(maqueta)}
      </svg>
    </span>
  );
}

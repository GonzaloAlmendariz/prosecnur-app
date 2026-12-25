// El encuadre del mapa chico de una manzana: ella al centro y las vecinas que caen dentro. Metros, con y hacia el sur
// (así los manda la geometría compacta de Hojas de ruta, y así los dibuja un SVG).

export type ManzanaConForma = { id: string; anillos: readonly (readonly number[])[] };

type Caja = [number, number, number, number];

function cajaDe(anillos: ManzanaConForma["anillos"]): Caja {
  const c: Caja = [Infinity, Infinity, -Infinity, -Infinity];
  for (const a of anillos) for (let i = 0; i + 1 < a.length; i += 2) {
    c[0] = Math.min(c[0], a[i]); c[1] = Math.min(c[1], a[i + 1]); c[2] = Math.max(c[2], a[i]); c[3] = Math.max(c[3], a[i + 1]);
  }
  return c;
}

/** Proporción del dibujo (ancho sobre alto) y el aire alrededor de la manzana. */
const PROPORCION = 2;
const AIRE = 1.9;
/** Nunca menos de esto de alto, en metros: una manzana de 40 m se ve con su cuadra. */
const ALTO_MINIMO = 160;

export function encuadreDeManzana<T extends ManzanaConForma>(manzanas: readonly T[], id: string): { x: number; y: number; ancho: number; alto: number; propia: T; vecinas: T[] } | null {
  const propia = manzanas.find((m) => m.id === id);
  if (!propia) return null;
  const [x0, y0, x1, y1] = cajaDe(propia.anillos);
  const alto = Math.max(ALTO_MINIMO, (y1 - y0) * AIRE, ((x1 - x0) * AIRE) / PROPORCION);
  const ancho = alto * PROPORCION;
  const x = (x0 + x1) / 2 - ancho / 2;
  const y = (y0 + y1) / 2 - alto / 2;
  const vecinas = manzanas.filter((m) => {
    if (m.id === id) return false;
    const [a, b, c, d] = cajaDe(m.anillos);
    return c >= x && a <= x + ancho && d >= y && b <= y + alto;
  });
  return { x, y, ancho, alto, propia, vecinas };
}

/** `[x0, y0, x1, y1, …]` por anillo a un trazo de SVG. */
export function trazoDeAnillos(anillos: ManzanaConForma["anillos"]): string {
  return anillos.map((a) => {
    const puntos: string[] = [];
    for (let i = 0; i + 1 < a.length; i += 2) puntos.push(`${a[i]} ${a[i + 1]}`);
    return `M${puntos.join("L")}Z`;
  }).join("");
}

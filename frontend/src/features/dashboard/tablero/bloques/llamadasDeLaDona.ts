/**
 * Llamadas de la dona: la cifra de cada porción alrededor del anillo, unida por una guía (prototipo, `bloques.js`,
 * `dona`). Con llamadas, el dibujo es un rectángulo de 150 x 100 (`CAJA_CON_LLAMADAS`, de x = -25 a 125) con el anillo
 * en el centro y las llamadas a los lados; solo se ponen cuando el marco de la dona deja ese espacio (`Dona.tsx`).
 *
 * Por lado, de arriba abajo, cada llamada queda al menos a `PASO_DE_LLAMADA` de la anterior y dentro del cuadro.
 * Archivo puro: sin React.
 */

/** Radio y grosor del anillo con llamadas (sin ellas, 40 y 16: `Dona.tsx`). */
export const RADIO_CON_LLAMADAS = 34;
export const GROSOR_CON_LLAMADAS = 13;
/** Cuadro del dibujo con llamadas: el anillo en (50, 50) y 25 unidades a cada lado para las cifras. */
export const CAJA_CON_LLAMADAS = { x: -25, ancho: 150, alto: 100 } as const;
/** Porción mínima, en porcentaje del contorno, que lleva llamada. */
export const MINIMO_CON_LLAMADA = 3;
/** Distancia mínima entre dos llamadas de un mismo lado, en unidades del cuadro. */
export const PASO_DE_LLAMADA = 8;

export type Llamada = {
  clave: string;
  lado: "izq" | "der";
  /** Altura del texto, en unidades del cuadro (0 a 100). */
  y: number;
  /** Donde empieza el texto (borde cercano al anillo), en unidades del cuadro. */
  x: number;
  /** Guía: del borde del anillo a un codo y al texto. */
  guia: [number, number][];
};

/**
 * `conLlamada` decide qué porciones llevan llamada; de partida, las de `MINIMO_CON_LLAMADA` o más. Mientras la dona pasa
 * de un reparto a otro se decide sobre el reparto final, para que una llamada no aparezca ni se vaya a medio camino; el
 * lugar sale del arco que se ve en ese cuadro.
 */
export function llamadasDeLaDona(
  arcos: readonly { clave: string; desde: number; largo: number }[],
  conLlamada: (a: { clave: string; largo: number }) => boolean = (a) => a.largo >= MINIMO_CON_LLAMADA,
): Llamada[] {
  const borde = RADIO_CON_LLAMADAS + GROSOR_CON_LLAMADAS / 2;
  const lados: Record<"izq" | "der", { clave: string; dx: number; dy: number; y: number }[]> = { izq: [], der: [] };
  for (const a of arcos) {
    if (!conLlamada(a)) continue;
    // El anillo empieza arriba y gira en el sentido del reloj.
    const medio = ((a.desde + a.largo / 2) / 100) * 2 * Math.PI - Math.PI / 2;
    const dx = Math.cos(medio);
    const dy = Math.sin(medio);
    lados[dx >= 0 ? "der" : "izq"].push({ clave: a.clave, dx, dy, y: 50 + dy * (borde + 6) });
  }
  const out: Llamada[] = [];
  for (const lado of ["izq", "der"] as const) {
    const lista = [...lados[lado]].sort((p, q) => p.y - q.y);
    // De arriba abajo, sin pisarse; si la última se sale por abajo, se suben todas lo que falte.
    let previo = -Infinity;
    for (const o of lista) {
      o.y = Math.max(o.y, previo + PASO_DE_LLAMADA, 4);
      previo = o.y;
    }
    const exceso = lista.length ? lista[lista.length - 1].y - 96 : 0;
    if (exceso > 0) for (const o of lista) o.y -= exceso;
    for (let k = lista.length - 2; k >= 0; k--) lista[k].y = Math.min(lista[k].y, lista[k + 1].y - PASO_DE_LLAMADA);
    const signo = lado === "der" ? 1 : -1;
    for (const o of lista) {
      const y = Math.min(100, Math.max(0, o.y));
      const x0 = 50 + o.dx * (borde + 1);
      const y0 = 50 + o.dy * (borde + 1);
      const x1 = 50 + signo * (borde + 6);
      const x2 = 50 + signo * (borde + 9);
      out.push({ clave: o.clave, lado, y, x: 50 + signo * (borde + 10), guia: [[x0, y0], [x1, y], [x2, y]] });
    }
  }
  // En el orden de los arcos.
  const orden = new Map(arcos.map((a, k) => [a.clave, k]));
  return out.sort((p, q) => (orden.get(p.clave) ?? 0) - (orden.get(q.clave) ?? 0));
}

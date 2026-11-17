import type { UtilLienzo } from "../lienzo/LienzoMapa";
import { mezclar } from "../lienzo/capas";
import { radioCiudad, type CiudadAtlas } from "./ciudades";
import type { DisenoDelAtlas } from "./disenoDelAtlas";

/**
 * Las ciudades del atlas en pantalla: un círculo de área proporcional a la población, relleno del
 * acento si está en el estudio, y su nombre con anticolisión simple (ganan las del estudio y las
 * grandes). Puro salvo el contexto del canvas.
 */
export function dibujarCiudadesAtlas(ctx: CanvasRenderingContext2D, u: UtilLienzo, ciudades: readonly CiudadAtlas[], enEstudio: readonly string[], enfocada: string | null, diseno: DisenoDelAtlas | null = null) {
  const acento = u.colores.acento;
  // Con el diseño calculado (estrato provincia) el punto dice la condición: fija rellena, aleatoria a medio tono
  // con borde del acento, no seleccionada hueca con borde gris punteado. Sin diseño, en el estudio o no.
  const condicionDe = (codigo: string) => diseno?.porCiudad.get(codigo)?.condicion ?? null;
  // La ciudad enfocada ya muestra sus distritos con nombre: su círculo, encima, tapaba el centro.
  const puntos = ciudades
    .filter((c) => c.codigo !== enfocada)
    .map((c) => {
      const condicion = condicionDe(c.codigo);
      return { c, p: u.aPantalla(c.centroMundo[0], c.centroMundo[1]), r: radioCiudad(c.poblacion), condicion, est: diseno ? condicion === "fija" || condicion === "aleatoria" : enEstudio.includes(c.codigo) };
    });
  for (const { c, p, r, est, condicion } of puntos) {
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
    ctx.fillStyle = condicion === "aleatoria" ? mezclar(u.colores.fondo, acento, 0.42) : condicion === "no-seleccionada" ? u.colores.fondo : est ? acento : mezclar(u.colores.fondo, acento, 0.16);
    ctx.fill();
    ctx.lineWidth = enfocada === c.codigo ? 2.4 : condicion === "aleatoria" ? 2 : 1.2;
    ctx.strokeStyle = enfocada === c.codigo ? u.colores.texto
      : condicion === "aleatoria" ? acento
        : condicion === "no-seleccionada" ? mezclar(u.colores.fondo, u.colores.texto, 0.45)
          : est ? mezclar(acento, u.colores.texto, 0.3) : mezclar(u.colores.fondo, acento, 0.7);
    ctx.setLineDash(condicion === "no-seleccionada" ? [2.5, 2] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.font = "600 12px -apple-system, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const ocupado: [number, number, number, number][] = [];
  const orden = [...puntos].sort((a, b) => Number(b.est) - Number(a.est) || b.c.poblacion - a.c.poblacion);
  const libre = (caja: readonly number[]) => !ocupado.some((o) => !(caja[2] < o[0] || caja[0] > o[2] || caja[3] < o[1] || caja[1] > o[3]));
  for (const { c, p, r, est } of orden) {
    const w = ctx.measureText(c.nombre).width, y = p[1];
    // A la derecha del círculo; si choca, a la izquierda (Pisco quedaba sin nombre junto a Ica).
    const derecha = p[0] + r + 5, izquierda = p[0] - r - 5;
    const cajaDerecha: [number, number, number, number] = [derecha - 2, y - 8, derecha + w + 2, y + 8];
    const cajaIzquierda: [number, number, number, number] = [izquierda - w - 2, y - 8, izquierda + 2, y + 8];
    const lugar = libre(cajaDerecha) ? { x: derecha, caja: cajaDerecha, alinear: "left" as const }
      : libre(cajaIzquierda) ? { x: izquierda, caja: cajaIzquierda, alinear: "right" as const } : null;
    if (!lugar) continue;
    ocupado.push(lugar.caja);
    ctx.font = `${est ? 700 : 600} 12px -apple-system, system-ui, sans-serif`;
    ctx.textAlign = lugar.alinear;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = u.colores.fondo;
    ctx.strokeText(c.nombre, lugar.x, y);
    ctx.fillStyle = u.colores.texto;
    ctx.fillText(c.nombre, lugar.x, y);
  }
  ctx.textAlign = "left";
}

/** La ciudad bajo un punto de pantalla (círculo más 4 px de holgura), la más chica primero. */
export function ciudadEnPantalla(u: UtilLienzo, ciudades: readonly CiudadAtlas[], px: number, py: number): CiudadAtlas | null {
  let mejor: CiudadAtlas | null = null;
  let mejorR = Infinity;
  for (const c of ciudades) {
    const [x, y] = u.aPantalla(c.centroMundo[0], c.centroMundo[1]);
    const r = radioCiudad(c.poblacion);
    if (Math.hypot(px - x, py - y) <= r + 4 && r < mejorR) {
      mejor = c;
      mejorR = r;
    }
  }
  return mejor;
}

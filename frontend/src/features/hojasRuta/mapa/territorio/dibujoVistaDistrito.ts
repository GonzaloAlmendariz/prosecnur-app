import type { CapaLienzo, UtilLienzo } from "../lienzo/LienzoMapa";
import { dibujarContornos, dibujarNombresFuera, mezclar, type ContornoDistrito } from "../lienzo/capas";
import { dibujarAtribucion } from "../lienzo/limites";
import type { PiezaVia } from "../lienzo/piezas";
import { dibujarRotulosCalles, dibujarViaResaltada } from "../lienzo/trazoCalles";
import { nombreDistrito } from "../nombres";

/**
 * Lo que la página dibuja alrededor de la vista de distrito (Z3): la base limpia (el distrito en blanco, los vecinos
 * atenuados y en gris), la vía señalada desde la lista y, en pantalla, los nombres de las calles y su fuente.
 */

/** Los distritos de la ciudad bajo el de la vista: el abierto en el color del fondo, los vecinos en gris tenue. */
export function dibujarFondoDistrito(ctx: CanvasRenderingContext2D, u: UtilLienzo, contornos: readonly ContornoDistrito[], adentro: string) {
  dibujarContornos(ctx, u, contornos, (c) =>
    c.ubigeo === adentro
      ? { relleno: u.colores.fondo, borde: u.colores.distritoBorde, grosor: 1 }
      : { relleno: mezclar(u.colores.fondo, u.colores.distrito, 0.5), borde: mezclar(u.colores.fondo, u.colores.distritoBorde, 0.7), grosor: 0.8 },
  );
}

export function dibujarMundoDistrito(ctx: CanvasRenderingContext2D, u: UtilLienzo, vias: readonly PiezaVia[], resaltada: string | null) {
  if (resaltada) dibujarViaResaltada(ctx, u, vias, resaltada);
}

/** La fuente de las calles, como la pide su licencia: "Vías: INEI 2017" u "OpenStreetMap". */
export function atribucionCalles(fuente: string | null): string {
  if (!fuente) return "";
  // La fuente principal manda: el backend declara "INEI 2017 con respaldo OSM/Overture" cuando el INEI cubre el distrito.
  if (/inei|censal/i.test(fuente)) return "Vías: INEI 2017";
  if (/osm|openstreetmap/i.test(fuente)) return "Vías: OpenStreetMap";
  if (/overture/i.test(fuente)) return "Vías: Overture Maps";
  return "";
}

// La miga y los controles ocupan la franja de arriba; la leyenda, la escala y el zoom, la de abajo. En ventanas de hasta
// 1100 px los controles bajan a una segunda fila (vistaDistrito.css) y la franja de arriba crece con ellos.
const RESERVA = { arriba: 52, abajo: 78 };
const RESERVA_ESTRECHA = { arriba: 96, abajo: 78 };
const ventanaEstrecha = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(max-width: 1100px)").matches;
/** Las mismas franjas, para que el encuadre del distrito deje su contorno entero entre los controles (Z15 c). */
export const franjasDistrito = () => (ventanaEstrecha() ? RESERVA_ESTRECHA : RESERVA);

export function dibujarPantallaDistrito(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  o: { capa: CapaLienzo; vias: readonly PiezaVia[]; longitudPorClave: ReadonlyMap<string, number>; vecinos: readonly ContornoDistrito[]; fuenteCalles: string | null; fracciones?: ReadonlyMap<PiezaVia, number> },
) {
  const ocupadas = o.capa === "calles" && o.vias.length ? dibujarRotulosCalles(ctx, u, o.vias, o.longitudPorClave, ventanaEstrecha() ? RESERVA_ESTRECHA : RESERVA, o.fracciones) : [];
  dibujarNombresFuera(ctx, u, o.vecinos.map((c) => ({ clave: c.ubigeo, nombre: nombreDistrito(c.nombre), x: c.rotulo[0], y: c.rotulo[1] })), ocupadas);
  dibujarAtribucion(ctx, u, [o.capa === "calles" && o.vias.length ? atribucionCalles(o.fuenteCalles) : "", "Límites: IGN vía OCHA, CC BY 3.0 IGO"].filter(Boolean).join(". "));
}

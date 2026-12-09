import type { CapaLienzo, UtilLienzo } from "../lienzo/LienzoMapa";
import { dibujarContornos, dibujarNombresFuera, mezclar, type ContornoDistrito } from "../lienzo/capas";
import { dibujarAtribucion } from "../lienzo/limites";
import type { PiezaManzana, PiezaVia, PiezaZona } from "../lienzo/piezas";
import { dibujarRotulosCalles, dibujarViaResaltada } from "../lienzo/trazoCalles";
import { nombreDistrito } from "../nombres";
import type { FocoDistrito } from "./focoDistrito";
import { dibujarRotulosZonas, dibujarZonasDistrito, type ModoZonas } from "./zonasDistrito";

/**
 * Lo que la página dibuja alrededor de la vista de distrito (Z3): la base limpia (el distrito en blanco, los vecinos
 * atenuados y en gris), el límite de sus zonas censales, lo señalado desde el panel y, en pantalla, los nombres de las
 * calles, el código de cada zona y su fuente.
 */

/** Los distritos de la ciudad bajo el de la vista: el abierto en el color del fondo, los vecinos en gris tenue. */
/**
 * Fondo de la vista de distrito. Con `relieveAdentro` (distrito fuera de las ciudades del atlas, sin manzanas que
 * pintar) el distrito no se rellena: el relieve de su departamento se lee entero adentro y los vecinos quedan velados.
 */
export function dibujarFondoDistrito(ctx: CanvasRenderingContext2D, u: UtilLienzo, contornos: readonly ContornoDistrito[], adentro: string, relieveAdentro = false) {
  dibujarContornos(ctx, u, contornos, (c) =>
    c.ubigeo === adentro
      ? { relleno: relieveAdentro ? "transparent" : u.colores.fondo, borde: relieveAdentro ? u.colores.texto : u.colores.distritoBorde, grosor: relieveAdentro ? 1.5 : 1 }
      : { relleno: mezclar(u.colores.fondo, u.colores.distrito, 0.5), borde: mezclar(u.colores.fondo, u.colores.distritoBorde, 0.7), grosor: 0.8 },
  );
}

export function dibujarMundoDistrito(
  ctx: CanvasRenderingContext2D,
  u: UtilLienzo,
  o: { vias: readonly PiezaVia[]; resaltada: string | null; zonas: readonly PiezaZona[]; manzanas: readonly PiezaManzana[]; resaltado: FocoDistrito | null; encuadrado: FocoDistrito | null; tonos: ReadonlyMap<string, number>; modo: ModoZonas },
) {
  dibujarZonasDistrito(ctx, u, o);
  if (o.resaltada) dibujarViaResaltada(ctx, u, o.vias, o.resaltada);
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
  o: {
    capa: CapaLienzo;
    vias: readonly PiezaVia[];
    longitudPorClave: ReadonlyMap<string, number>;
    vecinos: readonly ContornoDistrito[];
    fuenteCalles: string | null;
    fracciones?: ReadonlyMap<PiezaVia, number>;
    puntosZona: ReadonlyMap<string, [number, number]>;
    zonaResaltada: string | null;
    tonosZona: ReadonlyMap<string, number>;
    /** Capa Zonas: todos los códigos de zona en el mapa; en las demás, sólo el de la zona señalada. */
    rotularZonas: boolean;
    /** Otras fuentes que se ven en el mapa (relieve, centros poblados del censo), tras la de los límites. */
    fuentesExtra?: readonly string[];
  },
) {
  const reserva = ventanaEstrecha() ? RESERVA_ESTRECHA : RESERVA;
  const calles = o.capa === "calles" && o.vias.length ? dibujarRotulosCalles(ctx, u, o.vias, o.longitudPorClave, reserva, o.fracciones) : [];
  const ocupadas = [...calles, ...dibujarRotulosZonas(ctx, u, o.puntosZona, o.zonaResaltada, calles, reserva, o.tonosZona, o.rotularZonas)];
  dibujarNombresFuera(ctx, u, o.vecinos.map((c) => ({ clave: c.ubigeo, nombre: nombreDistrito(c.nombre), x: c.rotulo[0], y: c.rotulo[1] })), ocupadas);
  dibujarAtribucion(ctx, u, [o.capa === "calles" && o.vias.length ? atribucionCalles(o.fuenteCalles) : "", "Límites: IGN vía OCHA, CC BY 3.0 IGO", ...(o.fuentesExtra ?? [])].filter(Boolean).join(". "));
}

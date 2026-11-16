import { agruparUmpQueSePisan, centroDeGrupo } from "./agrupar";
import { ALTO_DE_GRUPO, anchoDeGrupo } from "./marcador";
import { separarEnEspiral, seTocanEnPantalla, type CajaEnPantalla, type PuntoEnPantalla, type PuntoSeparado } from "./separar";

/**
 * Dónde van las píldoras de los grupos de UMP y los marcadores sueltos, sin
 * pisarse. Agrupar a 18 px entre centros no basta: la píldora mide unos 46 x 20
 * px, y en Los Olivos a 1024 px quedaba un racimo de píldoras encimadas sobre
 * la avenida aunque sus marcadores no se tocaran.
 *
 * Regla: ninguna píldora pisa a otra ni a un marcador suelto, con
 * `AIRE_DE_PILDORA` px de aire.
 * 1. Las píldoras se ponen de la más grande a la más chica; la que choca se
 *    abre en espiral por su caja real, hasta `DESVIO_MAXIMO_DE_PILDORA` px de
 *    su lugar (quien dibuja traza una guía al punto real).
 * 2. Si no cabe, su grupo se funde con el de la píldora que la tapa y se vuelve
 *    a empezar; igual con un marcador suelto que la espiral no logra sacar de
 *    una píldora. Se repite hasta que nada choca (cada fusión quita un grupo,
 *    así que termina).
 */

export const AIRE_DE_PILDORA = 4;
export const DESVIO_MAXIMO_DE_PILDORA = 40;
/** Centro a centro entre dos marcadores sueltos de UMP (24 px de diámetro y 4 de aire). */
const SEPARACION_DE_SUELTOS = 28;
/** Radio de un marcador de UMP en pantalla. */
const RADIO = 12;

export type PildoraUbicada<T extends PuntoEnPantalla> = {
  grupo: T[];
  /** El centro real de sus miembros. */
  px: number;
  py: number;
  /** Donde se dibuja. */
  sx: number;
  sy: number;
  texto: string;
  /** La caja que ocupa en pantalla: con la píldora de atrás (3 px arriba a la derecha) y el punto de aviso. */
  caja: CajaEnPantalla;
};

export type UbicacionDeUmp<T extends PuntoEnPantalla> = {
  sueltos: PuntoSeparado<T>[];
  pildoras: PildoraUbicada<T>[];
};

export const textoDeGrupo = (miembros: number) => `${miembros} UMP`;

/** La caja de una píldora de `ancho` px centrada en (x, y). */
export function cajaDePildora(x: number, y: number, ancho: number): CajaEnPantalla {
  return { x: x - ancho / 2, y: y - ALTO_DE_GRUPO / 2 - 4, w: ancho + 3, h: ALTO_DE_GRUPO + 4 };
}

/** Lugares que prueba una píldora alrededor del suyo, del más cercano al más lejano, sin pasar del desvío máximo. */
function lugaresEnEspiral(x: number, y: number): Array<[number, number]> {
  const lugares: Array<[number, number]> = [[x, y]];
  for (let paso = 1; paso <= 80; paso += 1) {
    const radio = 5 * Math.sqrt(paso);
    if (radio > DESVIO_MAXIMO_DE_PILDORA) break;
    const angulo = paso * 2.4;
    lugares.push([x + Math.cos(angulo) * radio, y + Math.sin(angulo) * radio]);
  }
  return lugares;
}

/** La caja de un marcador suelto. */
const cajaDeSuelto = (x: number, y: number): CajaEnPantalla => ({ x: x - RADIO, y: y - RADIO, w: RADIO * 2, h: RADIO * 2 });

/** `medir(texto)`: el ancho del texto con la fuente de la píldora. `agrupar` en falso: todos sueltos, sin píldoras. */
export function ubicarUmp<T extends PuntoEnPantalla>(
  puntos: readonly T[],
  medir: (texto: string) => number,
  agrupar = true,
): UbicacionDeUmp<T> {
  let grupos: T[][] = agrupar ? agruparUmpQueSePisan(puntos) : puntos.map((punto) => [punto]);
  for (let vuelta = 0; vuelta <= puntos.length; vuelta += 1) {
    const resultado = intentar(grupos, medir);
    if (resultado.tipo === "listo") return resultado.ubicacion;
    grupos = resultado.grupos;
  }
  // No debería llegar aquí: cada vuelta funde dos grupos. Por las dudas, la última ubicación.
  const ultima = intentar(grupos, medir);
  return ultima.tipo === "listo" ? ultima.ubicacion : { sueltos: separarEnEspiral(puntos, SEPARACION_DE_SUELTOS), pildoras: [] };
}

type Intento<T extends PuntoEnPantalla> = { tipo: "listo"; ubicacion: UbicacionDeUmp<T> } | { tipo: "fundir"; grupos: T[][] };

function fundir<T>(grupos: T[][], a: T[], b: T[]): T[][] {
  const unido = [...a, ...b];
  return [...grupos.filter((grupo) => grupo !== a && grupo !== b), unido];
}

function intentar<T extends PuntoEnPantalla>(grupos: T[][], medir: (texto: string) => number): Intento<T> {
  const conPildora = grupos.filter((grupo) => grupo.length > 1).sort((a, b) => b.length - a.length);
  const pildoras: PildoraUbicada<T>[] = [];
  for (const grupo of conPildora) {
    const { x, y } = centroDeGrupo(grupo);
    const texto = textoDeGrupo(grupo.length);
    const ancho = anchoDeGrupo(medir(texto));
    const lugar = lugaresEnEspiral(x, y).find(([sx, sy]) => {
      const caja = cajaDePildora(sx, sy, ancho);
      return pildoras.every((otra) => !seTocanEnPantalla(caja, otra.caja, AIRE_DE_PILDORA));
    });
    if (!lugar) {
      // No cabe cerca de su lugar: se funde con la píldora más cercana que la tapa.
      const caja = cajaDePildora(x, y, ancho);
      const tapan = pildoras.filter((otra) => seTocanEnPantalla(caja, otra.caja, AIRE_DE_PILDORA + DESVIO_MAXIMO_DE_PILDORA));
      const cercana = (tapan.length ? tapan : pildoras)
        .reduce<PildoraUbicada<T> | null>((mejor, otra) => (!mejor || Math.hypot(otra.sx - x, otra.sy - y) < Math.hypot(mejor.sx - x, mejor.sy - y) ? otra : mejor), null);
      if (cercana) return { tipo: "fundir", grupos: fundir(grupos, grupo, cercana.grupo) };
      continue;
    }
    pildoras.push({ grupo, px: x, py: y, sx: lugar[0], sy: lugar[1], texto, caja: cajaDePildora(lugar[0], lugar[1], ancho) });
  }
  const solos = grupos.filter((grupo) => grupo.length === 1).map((grupo) => grupo[0]);
  // La espiral mide el suelto con una caja de 28 px (24 y 2 de cada lado); la píldora crece 2 px más: 4 de aire.
  const fijas = pildoras.map(({ caja }) => ({ x: caja.x - 2, y: caja.y - 2, w: caja.w + 4, h: caja.h + 4 }));
  const sueltos = separarEnEspiral(solos, SEPARACION_DE_SUELTOS, fijas);
  for (const suelto of sueltos) {
    const caja = cajaDeSuelto(suelto.sx, suelto.sy);
    const pisada = pildoras.find((pildora) => seTocanEnPantalla(caja, pildora.caja, AIRE_DE_PILDORA));
    if (pisada) {
      const propio = grupos.find((grupo) => grupo.length === 1 && grupo[0] === solos[sueltos.indexOf(suelto)]);
      if (propio) return { tipo: "fundir", grupos: fundir(grupos, propio, pisada.grupo) };
    }
  }
  return { tipo: "listo", ubicacion: { sueltos, pildoras } };
}

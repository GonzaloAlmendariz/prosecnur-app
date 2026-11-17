import type { UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { ContornoDistrito } from "../../../../hojasRuta/mapa/lienzo/capas";
import { dibujarContornos } from "../../../../hojasRuta/mapa/lienzo/capas";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { HALO_DEL_ELEGIDO, LARGO_DE_FLECHA, RADIO_DE_FORMULARIO, RADIO_DE_UMP, TAMANO_DEL_NUMERO, cajaDeMarcadorDibujado, dibujarFlecha, dibujarGuia, dibujarMarcador, dibujarMarcadorDeGrupo, type FormaDeMarcador } from "../lienzo/marcador";
import { debeAgrupar, resumenDeGrupo, type PalabraDeAviso } from "../lienzo/agrupar";
import { ubicarUmp } from "../lienzo/ubicarGrupos";
import { AIRE_DE_PUNTA, apartarFlechas, cajaLibre, dentroDeCaja, dentroDeLaCaja, flechaDelFormulario, retirarPunta, type Flecha } from "../lienzo/flechas";
import { cajaQueAbarca, conMargen } from "../lienzo/geometria";
import { RESERVA_DE_BORDES, reservaMedida, separarEnEspiral, ubicarRotuloRecordado, type CajaEnPantalla } from "../lienzo/separar";
import { progreso, rebote, suaveSalida, type RegistroDeLlegadas } from "../lienzo/animacion";
import { deslizar, desplazamientoDibujado } from "../lienzo/deslizDelRotulo";
import { cajaDeTarjeta, dibujarTarjetaEnCaja, estadoConCierre, estadoDeTarjeta, type DatosDeTarjeta } from "../lienzo/tarjetaEmergente";
import type { MemoriaDelLienzo } from "../lienzo/memoriaDelLienzo";
import type { PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import type { ManzanaDelRecorrido } from "./useCartografiaDelRecorrido";
import { ALTO_APILADO, ALTO_EN_LINEA, SEPARACION_EN_LINEA, ubicarRotulosDelCampo, type RotuloPorUbicar, type RotuloUbicado } from "./rotulosDelCampo";
import { FRANJAS_DEL_RECORRIDO, franjasMedidas } from "./encuadreDelNivel";

/**
 * Lo que cada nivel de Recorrido por GPS pinta sobre el lienzo. El componente
 * decide QUÉ se ve (filas, casos, capa); aquí sólo se dibuja y se registran
 * las zonas de clic, en pantalla y antes que la manzana de abajo.
 */

// ---------- Todo el campo ----------

export function dibujarFondoDelCampo(ctx: CanvasRenderingContext2D, u: UtilLienzo, colores: ColoresDelRecorrido, contornos: readonly ContornoDistrito[], activos: ReadonlySet<string>) {
  dibujarContornos(ctx, u, contornos, (contorno) => (activos.has(contorno.ubigeo)
    ? { relleno: colores.superficie, borde: colores.navy, grosor: 1.6 }
    : { relleno: u.colores.distrito, borde: u.colores.distritoBorde, grosor: 0.8 }));
}

export type RotuloDeDistrito = {
  ubigeo: string;
  nombre: string;
  /** Punto del mundo donde va el nombre. */
  x: number;
  y: number;
  /** "23 de 25 UMP": completas o subsanadas sobre el total. */
  capsula: string;
  conPendientes: boolean;
  /** El color de la píldora: completo, en curso o atrasado (el criterio de Avance › Distritos). */
  tono: "completo" | "en-curso" | "atrasado";
  detalle: string;
  entrar: () => void;
};

function colorDelTono(tono: RotuloDeDistrito["tono"], colores: ColoresDelRecorrido): string {
  if (tono === "atrasado") return colores.ump.atrasado;
  return tono === "en-curso" ? colores.ump.pendiente : colores.ump.completa;
}

/**
 * El último reparto de rótulos: cada repintado sin cambio de cámara ni de medida (el paso del puntero, por
 * ejemplo) lo reusa en vez de recalcularlo.
 */
let ultimoReparto: { clave: string; ubicados: RotuloUbicado[] } | null = null;
function ubicarConMemoria(rotulos: readonly RotuloPorUbicar[], ancho: number, zona: { arriba: number; abajo: number }): RotuloUbicado[] {
  const clave = `${ancho.toFixed(1)}|${zona.arriba.toFixed(1)}|${zona.abajo.toFixed(1)}|${rotulos.map((r) => `${r.clave}:${r.x.toFixed(2)}:${r.y.toFixed(2)}:${r.anchoNombre.toFixed(1)}:${r.anchoPildora.toFixed(1)}:${r.prioridad ?? 0}`).join(";")}`;
  if (ultimoReparto?.clave === clave) return ultimoReparto.ubicados;
  const ubicados = ubicarRotulosDelCampo(rotulos, ancho, zona);
  ultimoReparto = { clave, ubicados };
  return ubicados;
}

/**
 * El nombre de cada distrito con su píldora de UMP cerradas, dentro de la
 * zona libre (bajo la miga y sobre la leyenda medida) y sin tocarse:
 * apilados sobre su distrito si caben todos; si no, en una línea y, el que
 * no cabe sobre su distrito, a un lado con una guía (`ubicarRotulosDelCampo`).
 * El que no encuentra lugar libre queda como un punto del color de su estado.
 */
export function dibujarRotulosDelCampo(ctx: CanvasRenderingContext2D, pincel: PincelDelLienzo, rotulos: readonly RotuloDeDistrito[]) {
  const { util, colores, sobre, registrar } = pincel;
  const { w, h } = util.tamano;
  ctx.save();
  const porUbicar = rotulos.map((rotulo) => {
    const [x, y] = util.aPantalla(rotulo.x, rotulo.y);
    ctx.font = `700 13px ${colores.fuente}`;
    const anchoNombre = ctx.measureText(rotulo.nombre).width + 8;
    ctx.font = `700 11px ${colores.fuente}`;
    const anchoPildora = ctx.measureText(rotulo.capsula).width + 18;
    // Al apartar rótulos, primero los atrasados, luego los que tienen pendientes.
    return { clave: rotulo.ubigeo, x, y, anchoNombre, anchoPildora, prioridad: rotulo.tono === "atrasado" ? 2 : rotulo.conPendientes ? 1 : 0 };
  });
  const zona = { arriba: FRANJAS_DEL_RECORRIDO.arriba, abajo: h - franjasMedidas(h, util.libreAbajo).abajo };
  const ubicados = ubicarConMemoria(porUbicar, w, zona);
  // El distrito sin lugar para su rótulo queda como un punto del color de su estado, con su detalle al pasar el
  // puntero y el clic que lo abre; va debajo de los rótulos.
  ubicados.forEach((ubicado, indice) => {
    if (ubicado.forma !== "oculto") return;
    const rotulo = rotulos[indice];
    const { x, y } = porUbicar[indice];
    const clave = `d:${rotulo.ubigeo}`;
    ctx.beginPath();
    ctx.arc(x, y, sobre === clave ? 6.5 : 5, 0, Math.PI * 2);
    ctx.fillStyle = colorDelTono(rotulo.tono, colores);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = sobre === clave ? colores.texto : colores.superficie;
    ctx.stroke();
    registrar({ clave, x, y, r: 10, rotulo: rotulo.detalle, accion: rotulo.entrar });
  });
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ubicados.forEach((ubicado, indice) => {
    if (ubicado.forma === "oculto") return;
    const rotulo = rotulos[indice];
    const { anchoNombre, anchoPildora } = porUbicar[indice];
    const { caja } = ubicado;
    const clave = `d:${rotulo.ubigeo}`;
    if (ubicado.guia) dibujarGuia(ctx, ubicado.guia.desde[0], ubicado.guia.desde[1], ubicado.guia.hasta[0], ubicado.guia.hasta[1], colores.suave);
    // Apilado: el nombre centrado arriba y la píldora debajo. En una línea: el nombre a la izquierda y la píldora al lado.
    const enLinea = ubicado.forma === "en-linea";
    const nombreX = enLinea ? caja.x + anchoNombre / 2 : caja.x + caja.w / 2;
    const nombreY = enLinea ? caja.y + ALTO_EN_LINEA / 2 : caja.y + 7;
    const pildoraX = enLinea ? caja.x + anchoNombre + SEPARACION_EN_LINEA : caja.x + (caja.w - anchoPildora) / 2;
    const pildoraY = enLinea ? caja.y : caja.y + ALTO_APILADO - 22;
    ctx.textAlign = "center";
    ctx.font = `700 13px ${colores.fuente}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = colores.superficie;
    ctx.strokeText(rotulo.nombre, nombreX, nombreY);
    ctx.fillStyle = colores.texto;
    ctx.fillText(rotulo.nombre, nombreX, nombreY);
    ctx.font = `700 11px ${colores.fuente}`;
    ctx.beginPath();
    ctx.roundRect(pildoraX, pildoraY, anchoPildora, 22, 11);
    ctx.fillStyle = colorDelTono(rotulo.tono, colores);
    ctx.fill();
    if (sobre === clave) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = colores.texto;
      ctx.stroke();
    }
    ctx.fillStyle = colores.tinta;
    ctx.fillText(rotulo.capsula, pildoraX + anchoPildora / 2, pildoraY + 11.5);
    pincel.ocupar(caja);
    registrar({ clave, x: pildoraX + anchoPildora / 2, y: pildoraY + 11, r: Math.max(enLinea ? 22 : 46, anchoPildora / 2), rotulo: rotulo.detalle, accion: rotulo.entrar });
  });
  ctx.restore();
}

// ---------- Distrito ----------

export type ColorDeManzana = { manzana: ManzanaDelRecorrido; color: string };

/** Las manzanas en uso de la ruta, teñidas del color de su estado bajo su marcador (como `bajoVias` del diseño). */
export function dibujarManzanasDeLaRuta(ctx: CanvasRenderingContext2D, u: UtilLienzo, manzanas: readonly ColorDeManzana[]) {
  ctx.save();
  for (const { manzana, color } of manzanas) {
    const trazo = u.trazo(manzana);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = color;
    ctx.fill(trazo, "evenodd");
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5 * u.px;
    ctx.stroke(trazo);
  }
  ctx.restore();
}

/** Centro a centro entre dos marcadores abiertos: el diámetro y 4 px (UMP) o 3 px (formulario) de aire. */
export const SEPARACION_DE_UMP = RADIO_DE_UMP * 2 + 4;
export const SEPARACION_DE_FORMULARIO = RADIO_DE_FORMULARIO * 2 + 3;
/** Centro a centro entre el elegido, con su halo, y un marcador vecino: el halo no roza al vecino (3 px de aire). */
export const SEPARACION_DEL_ELEGIDO = RADIO_DE_FORMULARIO + HALO_DEL_ELEGIDO + RADIO_DE_FORMULARIO + 3;

export type MarcadorDeUmp = {
  ump: string;
  x: number;
  y: number;
  color: string;
  rotulo: string;
  entrar: () => void;
  /** Lleva aviso (pendiente, o sin parte en la capa de ocurrencias): el grupo que la contiene lo cuenta. */
  aviso?: boolean;
};

/** Margen, en metros por lado, de la caja a la que acerca el clic en un grupo: deja ver las manzanas vecinas. */
const MARGEN_DE_GRUPO_M = 120;

/**
 * Un marcador numerado por UMP, de 24 px a cualquier zoom. De lejos
 * (`debeAgrupar`), los que se pisan de verdad van en un marcador de grupo con
 * su conteo que al clic acerca la cámara a ellos (`acercar`); los grupos son
 * chicos (`agruparUmpQueSePisan`): encadenados sin tope, en Los Olivos a
 * 1024 px 24 de 25 UMP quedaban en una sola píldora. Ninguna píldora pisa a
 * otra ni a un marcador suelto (`ubicarUmp`): la que choca se abre en espiral
 * con una guía a su lugar real y, si no cabe, se funde con la vecina. Los
 * sueltos se abren en espiral a 28 px de centro a centro (4 px de aire).
 * El grupo es una píldora neutra con su conteo ("24 UMP"), no un marcador de
 * color: antes tomaba el color de su último miembro y un grupo con 22 de 24
 * completas se leía "UMP 24, pendiente". Si dentro hay UMP con aviso, un punto
 * del color de aviso y su conteo en el rótulo del cursor (`palabra`).
 */
export function dibujarMarcadoresDeUmp(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  marcadores: readonly MarcadorDeUmp[],
  acercar?: (caja: Caja, clave: string) => void,
  palabra: PalabraDeAviso = { singular: "pendiente", plural: "pendientes" },
  colorDeAviso?: string,
) {
  const { util, colores, sobre, registrar } = pincel;
  const enPantalla = marcadores.map((marcador) => {
    const [px, py] = util.aPantalla(marcador.x, marcador.y);
    return { marcador, px, py };
  });
  // Sólo se agrupan los que se pisan de verdad; ninguna píldora pisa a otra ni a un suelto (`ubicarUmp`).
  ctx.save();
  ctx.font = `700 ${TAMANO_DEL_NUMERO}px ${colores.fuente}`;
  const { sueltos: puntos, pildoras } = ubicarUmp(enPantalla, (texto) => ctx.measureText(texto).width, Boolean(acercar) && debeAgrupar(util.camara.s));
  ctx.restore();
  for (const p of puntos) {
    if (p.sx !== p.px || p.sy !== p.py) dibujarGuia(ctx, p.px, p.py, p.sx, p.sy, colores.suave);
  }
  // La píldora abierta de su lugar lleva su guía al centro real de sus UMP.
  for (const pildora of pildoras) {
    if (Math.hypot(pildora.sx - pildora.px, pildora.sy - pildora.py) > 1) dibujarGuia(ctx, pildora.px, pildora.py, pildora.sx, pildora.sy, colores.suave);
  }
  for (const p of puntos) {
    const clave = `u:${p.marcador.ump}`;
    dibujarMarcador(ctx, p.sx, p.sy, p.marcador.ump, p.marcador.color, colores, { r: RADIO_DE_UMP, sobre: sobre === clave, fuente: colores.fuente });
    registrar({ clave, x: p.sx, y: p.sy, rotulo: p.marcador.rotulo, accion: p.marcador.entrar });
  }
  if (!acercar) return;
  for (const { grupo, sx: x, sy: y } of pildoras) {
    const umps = grupo.map((punto) => punto.marcador.ump);
    const clave = `g:${umps.join(",")}`;
    const resumen = resumenDeGrupo(grupo.map((punto) => ({ aviso: Boolean(punto.marcador.aviso) })), palabra);
    const conAviso = grupo.filter((punto) => punto.marcador.aviso).map((punto) => punto.marcador.ump);
    const ancho = dibujarMarcadorDeGrupo(ctx, x, y, resumen.texto, resumen.conAviso ? (colorDeAviso ?? colores.ump.pendiente) : null, {
      tinta: colores.tinta,
      sombra: colores.sombra,
      fondo: colores.superficie,
      fondoAtras: colores.superficie2,
      borde: colores.borde,
      texto: colores.texto,
    }, { sobre: sobre === clave, fuente: colores.fuente });
    const caja = cajaQueAbarca([], grupo.map((punto) => [punto.marcador.x, punto.marcador.y] as const));
    registrar({
      clave,
      x,
      y,
      r: Math.max(18, ancho / 2),
      rotulo: `${resumen.rotulo} (${enLista(conAviso.length ? conAviso : umps)}): clic para acercar`,
      accion: () => { if (caja) acercar(conMargen(caja, MARGEN_DE_GRUPO_M), clave); },
    });
  }
}

/** "64, 74 y 61". */
function enLista(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

// ---------- UMP ----------

/** La manzana en uso, rellena y con borde; la otra (titular o reemplazo), sólo con borde punteado. */
export function dibujarManzanasDeLaUmp(ctx: CanvasRenderingContext2D, u: UtilLienzo, colores: ColoresDelRecorrido, manzanas: readonly ManzanaDelRecorrido[]) {
  ctx.save();
  for (const manzana of manzanas) {
    const trazo = u.trazo(manzana);
    if (manzana.enUso) {
      ctx.fillStyle = colores.manzanaEnUso;
      ctx.fill(trazo, "evenodd");
    }
    ctx.strokeStyle = colores.navy;
    ctx.lineWidth = 2 * u.px;
    ctx.setLineDash(manzana.enUso ? [] : [6 * u.px, 4 * u.px]);
    ctx.stroke(trazo);
  }
  ctx.restore();
}

/**
 * El rótulo de cada manzana de la UMP ("UMP 67, manzana 0180"), con halo
 * blanco para leerse sobre los tramos que lo cruzan y apartado de los
 * marcadores (`ocupadas`): sube o baja de a un renglón hasta quedar libre.
 * Con `memoria` conserva su lugar de un cuadro al siguiente mientras siga
 * libre (`ubicarRotuloRecordado`); si queda tapado, se desliza al nuevo
 * lugar en 180 ms (`deslizDelRotulo.ts`) en vez de saltar. Va después de los marcadores, así que los
 * tramos quedan debajo. Devuelve las cajas de los rótulos puestos (su
 * destino, aunque vayan en camino), para que la tarjeta no los tape: el
 * rótulo se ubica antes y la tarjeta se acomoda a él.
 */
export function dibujarRotulosDeManzana(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  rotulos: ReadonlyArray<{ x: number; y: number; texto: string }>,
  ocupadas: readonly CajaEnPantalla[] = [],
  memoria: MemoriaDelLienzo | null = null,
): CajaEnPantalla[] {
  const { util, colores } = pincel;
  const puestas: CajaEnPantalla[] = [...ocupadas];
  const propias: CajaEnPantalla[] = [];
  ctx.save();
  ctx.font = `700 11px ${colores.fuente}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const rotulo of rotulos) {
    const [cx, cy] = util.aPantalla(rotulo.x, rotulo.y);
    const w = ctx.measureText(rotulo.texto).width + 8;
    const h = 16;
    const previo = memoria?.rotulo(rotulo.texto) ?? null;
    const { x: destinoX, y: destinoY, dx, dy } = ubicarRotuloRecordado({ x: cx, y: cy, w, h }, puestas, previo);
    // Si su lugar quedó tapado, se desliza al nuevo; el destino es lo que cuenta para la tarjeta y los demás rótulos.
    const desliz = deslizar(previo, { dx, dy }, pincel.ahora);
    memoria?.fijarRotulo(rotulo.texto, { dx, dy, w, h, ancla: [rotulo.x, rotulo.y], desliz });
    const dibujado = desplazamientoDibujado({ dx, dy, desliz }, pincel.ahora);
    if (dibujado.enCamino) pincel.seguirAnimando();
    const x = cx + dibujado.dx;
    const y = cy + dibujado.dy;
    const caja = { x: destinoX - w / 2, y: destinoY - h / 2, w, h };
    puestas.push(caja);
    propias.push(caja);
    pincel.ocupar({ x: x - w / 2, y: y - h / 2, w, h });
    ctx.lineWidth = 4;
    ctx.strokeStyle = colores.superficie;
    ctx.strokeText(rotulo.texto, x, y);
    ctx.fillStyle = colores.navy;
    ctx.fillText(rotulo.texto, x, y);
  }
  ctx.restore();
  return propias;
}

/** Lo que la reproducción presta al dibujo: cuándo llegó cada formulario y la tarjeta del último. */
export type AnimacionDeLlegadas = {
  registro: RegistroDeLlegadas;
  /** Datos de la tarjeta emergente del formulario; `null` si no lleva. */
  tarjeta: (id: string) => DatosDeTarjeta | null;
  /** La tarjeta decidida y los rótulos puestos en cuadros anteriores: nada salta mientras se ve. */
  memoria?: MemoriaDelLienzo;
};

export type PuntoDeTramo = { id: string; x: number; y: number };

/**
 * Tramos del día de un encuestador: sólo entre formularios seguidos. El tramo
 * hacia el formulario que acaba de llegar se dibuja de a poco (320 ms).
 */
export function dibujarTramos(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  tramos: ReadonlyArray<{ puntos: readonly PuntoDeTramo[]; color: string }>,
  animacion: AnimacionDeLlegadas | null = null,
) {
  const { util, ahora } = pincel;
  ctx.save();
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.75;
  for (const tramo of tramos) {
    if (tramo.puntos.length < 2) continue;
    ctx.beginPath();
    let previo: [number, number] | null = null;
    for (const punto of tramo.puntos) {
      let [px, py] = util.aPantalla(punto.x, punto.y);
      const avance = animacion ? progreso(animacion.registro.t0(punto.id), ahora, 0, 320) : 1;
      if (!previo) {
        ctx.moveTo(px, py);
      } else if (avance < 1) {
        px = previo[0] + (px - previo[0]) * avance;
        py = previo[1] + (py - previo[1]) * avance;
        ctx.lineTo(px, py);
        break;
      } else {
        ctx.lineTo(px, py);
      }
      previo = [px, py];
    }
    ctx.strokeStyle = tramo.color;
    ctx.stroke();
  }
  ctx.restore();
}

export type MarcadorDeCaso = {
  id: string;
  numero: number;
  x: number;
  y: number;
  color: string;
  forma: FormaDeMarcador;
  rotulo: string;
  elegir: () => void;
  /** Fuera de la vista: además de elegirlo, la cámara va a él. */
  ir: () => void;
  /**
   * Los formularios a los que lo une un tramo (el anterior primero, después el
   * siguiente). Fuera de la vista, su flecha va donde el tramo con uno visible
   * cruza el borde.
   */
  vecinos?: readonly string[];
};

/**
 * Lo que deja `dibujarMarcadoresDeCaso`: las cajas de sus marcadores y la tarjeta, que se pinta al final y no tapa
 * ni los marcadores ni las cajas `rotulos` (los rótulos de manzana, que se ponen después de los marcadores).
 */
export type MarcadoresPuestos = { ocupadas: CajaEnPantalla[]; dibujarTarjeta: (rotulos?: readonly CajaEnPantalla[]) => void };

/**
 * Un marcador por formulario con GPS. El que quedó fuera de la vista (o
 * asoma bajo la miga, la leyenda o la escala) se muestra como flecha en el
 * borde de la zona libre, donde su tramo con un formulario visible lo cruza,
 * apartada de los marcadores visibles y de las otras flechas (`flechas.ts`);
 * va desvanecida salvo que sea el elegido (ese va a color pleno con su halo). En la reproducción, el que llega aparece con rebote y una onda, y
 * el último lleva su tarjeta emergente, con el número del color de su
 * marcador; mientras algo se mueve se pide otro cuadro, hasta que la tarjeta
 * llega a alfa 0. La tarjeta no se pinta aquí: se devuelve para pintarla
 * encima de todo (también de los rótulos de manzana).
 */
export function dibujarMarcadoresDeCaso(
  ctx: CanvasRenderingContext2D,
  pincel: PincelDelLienzo,
  marcadores: readonly MarcadorDeCaso[],
  elegido: string | null,
  animacion: AnimacionDeLlegadas | null = null,
): MarcadoresPuestos {
  const { util, colores, sobre, registrar, ahora } = pincel;
  const { w, h } = util.tamano;
  // La franja de abajo se mide (leyenda, escala y zoom): un formulario bajo la leyenda se ve como flecha, no tapado.
  const reserva = reservaMedida(h, util.libreAbajo, { ...RESERVA_DE_BORDES, arriba: 56 });
  // La zona libre achicada en el radio: el marcador que asoma bajo la leyenda pasa entero a flecha.
  const libre = cajaLibre(w, h, reserva, RADIO_DE_FORMULARIO + 1);
  const reales = marcadores.map((marcador) => {
    const [px, py] = util.aPantalla(marcador.x, marcador.y);
    return { marcador, px, py };
  });
  const seVe = (punto: { px: number; py: number }) => !libre || dentroDeCaja(libre, punto.px, punto.py);
  const porId = new Map(reales.map((punto) => [punto.marcador.id, punto]));
  // Sólo los que se ven se abren en espiral entre sí; uno abierto no sale de la zona libre.
  const visibles = separarEnEspiral(reales.filter(seVe), SEPARACION_DE_FORMULARIO).map((p) => {
    const dentro = libre ? dentroDeLaCaja(libre, p.sx, p.sy) : { x: p.sx, y: p.sy };
    return { ...p, sx: dentro.x, sy: dentro.y };
  });
  const fueraDeVista = libre ? reales.filter((punto) => !seVe(punto)) : [];
  const flechasCrudas = fueraDeVista.map((punto) => {
    const vecinos = (punto.marcador.vecinos ?? []).flatMap((id) => {
      const vecino = porId.get(id);
      return vecino && seVe(vecino) ? [vecino] : [];
    });
    return libre ? flechaDelFormulario(libre, punto, vecinos) : null;
  });
  const conFlecha = fueraDeVista.flatMap((punto, indice) => {
    const flecha = flechasCrudas[indice];
    return flecha ? [{ punto, flecha }] : [];
  });
  // Ninguna flecha encima de un marcador visible ni de otra flecha; la del elegido, con su halo, más lejos. La punta
  // queda a `AIRE_DE_PUNTA` px de la miga, la leyenda y el borde: la flecha retrocede sobre su recta, antes y después
  // de apartarse.
  const zonaDePuntas = cajaLibre(w, h, reserva, AIRE_DE_PUNTA);
  const sinTocar = (flecha: Flecha) => (zonaDePuntas ? retirarPunta(flecha, zonaDePuntas, LARGO_DE_FLECHA) : flecha);
  const apartadas = libre
    ? apartarFlechas(
      conFlecha.map((f) => sinTocar(f.flecha)),
      visibles.map((p) => ({ x: p.sx, y: p.sy })),
      SEPARACION_DE_FORMULARIO,
      libre,
      conFlecha.map((f) => (f.punto.marcador.id === elegido ? SEPARACION_DEL_ELEGIDO : undefined)),
    ).map(sinTocar)
    : [];
  const lugar = new Map<string, { x: number; y: number; fuera: Flecha | null }>();
  for (const p of visibles) lugar.set(p.marcador.id, { x: p.sx, y: p.sy, fuera: null });
  conFlecha.forEach(({ punto }, indice) => {
    const flecha = apartadas[indice];
    lugar.set(punto.marcador.id, { x: flecha.x, y: flecha.y, fuera: flecha });
  });
  const ocupadas: CajaEnPantalla[] = [];
  for (const p of visibles) {
    if (p.sx === p.px && p.sy === p.py) continue;
    dibujarGuia(ctx, p.px, p.py, p.sx, p.sy, colores.suave);
  }
  const ultima = animacion?.registro.ultima() ?? null;
  let tarjeta: { id: string; x: number; y: number; datos: DatosDeTarjeta; t0: number } | null = null;
  const cajasParaLaTarjeta: Array<{ id: string; caja: CajaEnPantalla }> = [];
  for (const p of reales) {
    const puesto = lugar.get(p.marcador.id);
    if (!puesto) continue;
    const clave = `c:${p.marcador.id}`;
    const { x, y, fuera } = puesto;
    const t0 = animacion?.registro.t0(p.marcador.id) ?? null;
    const aparece = progreso(t0, ahora, 260, 460);
    if (aparece <= 0) continue;
    const onda = progreso(t0, ahora, 260, 900);
    if (onda > 0 && onda < 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 12 + 30 * suaveSalida(onda), 0, Math.PI * 2);
      ctx.strokeStyle = p.marcador.color;
      ctx.globalAlpha = 0.55 * (1 - onda);
      ctx.lineWidth = 3 * (1 - onda) + 0.5;
      ctx.stroke();
      ctx.restore();
    }
    const esElegido = elegido === p.marcador.id;
    if (fuera) dibujarFlecha(ctx, x, y, fuera.angulo, esElegido ? p.marcador.color : colores.suave);
    dibujarMarcador(ctx, x, y, p.marcador.numero, p.marcador.color, colores, {
      r: RADIO_DE_FORMULARIO * rebote(aparece),
      forma: p.marcador.forma,
      activo: aparece >= 1 && esElegido,
      sobre: sobre === clave,
      tenue: Boolean(fuera) && !esElegido,
      fuente: colores.fuente,
    });
    ocupadas.push({ x: x - RADIO_DE_FORMULARIO - 1, y: y - RADIO_DE_FORMULARIO - 1, w: RADIO_DE_FORMULARIO * 2 + 2, h: RADIO_DE_FORMULARIO * 2 + 2 });
    // Para la tarjeta, el marcador entero en la pantalla de este cuadro: halo del elegido, aro bajo el puntero y sombra.
    const alcance = cajaDeMarcadorDibujado(x, y, { activo: aparece >= 1 && esElegido, sobre: sobre === clave });
    cajasParaLaTarjeta.push({ id: p.marcador.id, caja: alcance });
    // El último lleva su tarjeta sólo si su marcador se ve: en el borde (la cámara ya volvió) taparía a los demás.
    if (t0 != null && p.marcador.id === ultima && !fuera) {
      const datos = animacion?.tarjeta(p.marcador.id) ?? null;
      // El número de la tarjeta va del color de su marcador en la capa elegida, no del estado del caso.
      if (datos) tarjeta = { id: p.marcador.id, x, y, datos: { ...datos, color: p.marcador.color }, t0 };
    }
    registrar({
      clave,
      x,
      y,
      r: 16,
      rotulo: fuera ? `${p.marcador.numero}. Fuera de la vista: clic para ir` : p.marcador.rotulo,
      accion: fuera ? p.marcador.ir : p.marcador.elegir,
    });
  }
  if (animacion?.registro.animando(ahora)) pincel.seguirAnimando();
  const puesta = tarjeta;
  // La tarjeta va del lado que no tapa marcadores visibles ni rótulos de manzana, dentro de la zona libre.
  // Las cajas son las de este cuadro (la cámara que acompaña puede estar en vuelo); la del propio punto no cuenta.
  const marcadoresAjenos = cajasParaLaTarjeta.filter((item) => item.id !== puesta?.id).map((item) => item.caja);
  return {
    ocupadas,
    // La tarjeta va encima de todo. Prefiere no tapar marcadores; nunca tapa el suyo ni los rótulos de manzana.
    dibujarTarjeta: (rotulos = []) => {
      if (!puesta) return;
      const cierre = animacion?.registro.tarjetaCerradaEn() ?? null;
      const estado = estadoConCierre(estadoDeTarjeta(ahora - puesta.t0 - 300), cierre == null ? null : ahora - cierre);
      const memoria = animacion?.memoria ?? null;
      // Decidida al planear la cámara o al aparecer: no cambia de variante ni de lado, sigue al punto.
      let caja = memoria?.tarjetaDe(puesta.id, puesta.x, puesta.y) ?? null;
      if (!caja) {
        const propio = cajaDeMarcadorDibujado(puesta.x, puesta.y);
        const entorno = { ocupadas: marcadoresAjenos, intocables: [propio, ...rotulos], limiteAbajo: h - reserva.abajo };
        caja = cajaDeTarjeta(puesta.x, puesta.y, w, reserva.arriba, entorno);
        if (estado.alfa > 0.01) memoria?.fijarTarjeta(puesta.id, puesta.x, puesta.y, caja);
      }
      if (caja.visible) pincel.ocupar({ x: caja.x - 8, y: caja.y - 8, w: caja.w + 16, h: caja.h + 16 });
      // Mientras vive (también su salida, hasta alfa 0) se pide otro cuadro.
      if (estado.viva) pincel.seguirAnimando();
      if (estado.alfa <= 0) return;
      dibujarTarjetaEnCaja(ctx, puesta.x, puesta.y, puesta.datos, estado, colores, caja);
    },
  };
}

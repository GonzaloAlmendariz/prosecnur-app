// La escena de un gráfico en la maqueta conceptual (Gonzalo, 2026-12-22): su pregunta, su dibujo con las cifras de la
// lámina final y, si hace falta, una nota. Una figura principal por fila, hasta seis filas y letra de 13 px o más. Puro:
// `ConceptoRanura` la pinta y las pruebas la leen.

import type { DibujoEscala, DibujoMaqueta, DibujoPartes } from "../../../../../api/graficosMaqueta";
import { dibujarAnios } from "./dibujoAnios";
import { dibujarBarras, dibujarBrecha, dibujarDivergente, dibujarEscala, dibujarGrupos, dibujarHistograma, dibujarRango } from "./dibujosBarras";
import { dibujarCalor, dibujarCifra, dibujarCuadrantes, dibujarMapa, dibujarNube, dibujarRadar, dibujarSerie, dibujarTabla, dibujarTorta } from "./dibujosOtros";
import { dibujarPaneles, dibujarPendiente, dibujarPuntos } from "./dibujosPuntos";
import { renglones } from "./medirTexto";
import { altoLeyenda, LETRA_MINIMA, suma, TINTA, Trazador, type Caja, type Pieza } from "./piezas";

export type EntradaConcepto = {
  /** `null` mientras llegan las cifras: pistas grises, ningún número. */
  dibujo: DibujoMaqueta | null;
  titulo: string | null;
  nota: { texto: string; aviso: boolean } | null;
  /** Filas que se esperan, para las pistas de la espera. */
  filas: number;
  circular: boolean;
  /** Las `k` primeras filas habilitan la pregunta de al lado: la llave sale de ellas y llega a (`x`, `y`), desde la esquina de esta ranura. */
  llave?: { k: number; x: number; y: number } | null;
  /** Quiénes responden la pregunta: va bajo ella, como en la lámina. */
  quienes?: string | null;
  w: number;
  h: number;
  familia: string;
  /** Con una línea entre temas (`filete_temas` del gráfico). */
  filete?: boolean;
  /** Filas que se dibujan como máximo; la mesa de edición las muestra todas. */
  maxFilas?: number;
};

/** ¿Tiene dibujo conceptual? Si no, la maqueta muestra la ficha del tipo. */
export function tieneDibujo(d: DibujoMaqueta | null | undefined): d is DibujoMaqueta {
  return !!d && d.forma !== "sin_dibujo" && d.forma !== "sin_datos" && d.forma !== "error";
}

/** La leyenda que sirve a todos los bloques, o vacía si un color nombra respuestas distintas (acuerdo y satisfacción). */
export function leyendaComun(escalas: readonly DibujoEscala[]): { rotulo: string; color: string }[] {
  // La escala más larga ordena: una de cinco puntos contiene a la de cuatro.
  const orden = [...escalas].sort((a, b) => b.categorias.length - a.categorias.length), salida: { rotulo: string; color: string }[] = [];
  for (const e of orden) for (const [i, k] of e.categorias.entries()) {
    if (!k.leyenda || !e.filas.some((f) => f.u[i] > 0)) continue;
    const mismo = salida.find((q) => q.rotulo === k.rotulo || q.color === k.color);
    if (!mismo) salida.push({ rotulo: k.rotulo, color: k.color });
    else if (mismo.rotulo !== k.rotulo || mismo.color !== k.color) return [];
  }
  return salida;
}

/** Por bloque, la leyenda que va a su pie: la del tramo cuando el siguiente cambia de escala, vacía si sigue. En columnas, sólo si una sirve a todos. */
export function leyendasPorTramo(escalas: readonly DibujoEscala[], vertical: boolean): { rotulo: string; color: string }[][] | null {
  const todas = leyendaComun(escalas);
  if (todas.length) return escalas.map((_, i) => (i === escalas.length - 1 ? todas : []));
  if (!vertical) return null;
  let desde = 0;
  return escalas.map((_, i) => {
    if (i < escalas.length - 1 && leyendaComun(escalas.slice(desde, i + 2)).length) return [];
    const tramo = leyendaComun(escalas.slice(desde, i + 1));
    desde = i + 1;
    return tramo;
  });
}

function partes(t: Trazador, d: DibujoPartes, c: Caja): void {
  const n = d.partes.length, vertical = d.apiladas || c.w / n < 220, sep = vertical ? 10 : 24;
  const pesos = d.partes.map((p) => (vertical && "filas" in p.dibujo ? Math.min(6, p.dibujo.filas.length) + 1.6 : p.dibujo.forma === "serie" ? 6 : 1)), total = pesos.reduce((a, b) => a + b, 0);
  // Bloques seguidos con la misma escala comparten una sola leyenda, al pie del último.
  const escalas = d.partes.flatMap((p) => (p.dibujo.forma === "escala" ? [p.dibujo] : []));
  const leyendas = n > 1 && escalas.length === n ? leyendasPorTramo(escalas, vertical) : null;
  const altos = d.partes.map((_, i) => (leyendas?.[i] ? altoLeyenda(leyendas[i], c.x, c.x + c.w, t.familia) : 0)), hl = suma(altos);
  const libre = (vertical ? c.h - hl : c.w) - sep * (n - 1);
  let a = vertical ? c.y : c.x;
  d.partes.forEach((p, i) => {
    const q = (libre * pesos[i]) / total, caja = vertical ? { x: c.x, y: a, w: c.w, h: q } : { x: a, y: c.y, w: q, h: c.h - hl };
    if (i) t.marco(vertical ? c.x : a - sep / 2, vertical ? a - sep / 2 : c.y, vertical ? c.w : 1, vertical ? 1 : c.h, TINTA.linea);
    const L = p.titulo ? renglones(p.titulo, caja.w - (p.dibujo.forma === "escala" && p.dibujo.caja ? 100 : 0), 14, 700, caja.h >= 130 ? 2 : 1, t.familia) : [];
    L.forEach((l, k) => t.texto(caja.x, caja.y + 13 + k * 17, l, 14, { peso: 700 }));
    // El rótulo de la columna de cifras comparte el último renglón del título del bloque.
    const sube = p.dibujo.forma === "escala" && p.dibujo.filas.length > 1 && !!p.dibujo.caja;
    const cab = L.length ? L.length * 17 + (sube ? -15 : 6) : 0;
    t.bloqueActual = i;
    dibujar(t, p.dibujo, { ...caja, y: caja.y + cab, h: caja.h - cab }, p.titulo, !leyendas);
    if (vertical && altos[i]) t.leyenda(leyendas![i], c.x, c.x + c.w, a + q + altos[i] - 3);
    a += q + sep + (vertical ? altos[i] : 0);
  });
  if (!vertical && leyendas) t.leyenda(leyendas[n - 1], c.x, c.x + c.w, c.y + c.h - 3);
}

const mismoTexto = (a: string, b: string): boolean => { const n = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); return n(a) === n(b); };

function dibujar(t: Trazador, d: DibujoMaqueta, c: Caja, titulo: string | null, leyenda = true): void {
  switch (d.forma) {
    case "escala": {
      // La única afirmación encabeza su barra, como en la lámina; si ya está escrita arriba, no se repite.
      const f = d.filas.length === 1 ? d.filas[0] : null, propia = f && titulo ? [f.tema, f.rotulo].filter((x) => x && !mismoTexto(x, titulo)).join(", ") : "";
      const L = propia ? renglones(propia, c.w, 14, 700, c.h >= 130 ? 2 : 1, t.familia) : [], cab = L.length ? L.length * 17 + 5 : 0;
      L.forEach((l, k) => t.texto(c.x, c.y + 13 + k * 17, l, 14, { peso: 700 }));
      dibujarEscala(t, d, { ...c, y: c.y + cab, h: c.h - cab }, !(f && titulo), leyenda);
      break;
    }
    case "divergente": dibujarDivergente(t, d, c); break;
    case "barras": dibujarBarras(t, d, c); break;
    case "torta": dibujarTorta(t, d, c); break;
    case "calor": dibujarCalor(t, d, c); break;
    case "cuadrantes": dibujarCuadrantes(t, d, c); break;
    case "brecha": dibujarBrecha(t, d, c); break;
    case "serie": dibujarSerie(t, d, c); break;
    case "radar": dibujarRadar(t, d, c); break;
    case "grupos": dibujarGrupos(t, d, c); break;
    case "histograma": dibujarHistograma(t, d, c); break;
    case "tabla": dibujarTabla(t, d, c); break;
    case "nube": dibujarNube(t, d, c); break;
    case "mapa": dibujarMapa(t, d, c); break;
    case "rango": dibujarRango(t, d, c); break;
    case "paneles": dibujarPaneles(t, d, c); break;
    case "pendiente": dibujarPendiente(t, d, c); break;
    case "anios": dibujarAnios(t, d, c); break;
    case "puntos": dibujarPuntos(t, d, c); break;
    case "cifra": dibujarCifra(t, d, c); break;
    case "partes": partes(t, d, c); break;
    default: break;
  }
}

function espera(t: Trazador, e: EntradaConcepto, c: Caja): void {
  if (e.circular) {
    // Donde quedará: a la izquierda en un panel chico, arriba y al centro en uno angosto (dibujarTorta).
    const chico = c.h < 170, r = Math.min(c.h / 2 - 4, c.w * 0.2, 122);
    t.piezas.push({ tipo: "torta", x: c.x + (chico ? r + 2 : Math.max(r + 4, c.w * (c.w < 400 ? 0.5 : 0.24))), y: c.y + c.h / 2, r, hueco: r * 0.6, partes: [{ v: 1, color: TINTA.pista }] });
    if (c.w < 400) return;
    for (let i = 0; i < 3; i++) t.marco(c.x + c.w * 0.5, c.y + c.h / 2 - 48 + i * 40, c.w * [0.36, 0.28, 0.32][i], 14, TINTA.pista, { rx: 3 });
    return;
  }
  const n = Math.max(1, Math.min(e.filas, 6, Math.floor(c.h / 22))), paso = c.h / n, h = Math.min(24, paso * 0.55);
  for (let i = 0; i < n; i++) {
    const y = c.y + paso * (i + 0.5);
    t.marco(c.x, y - 5, c.w * [0.24, 0.19, 0.27, 0.21, 0.25, 0.18][i % 6], 10, TINTA.pista, { rx: 3 });
    t.marco(c.x + c.w * 0.32, y - h / 2, c.w * 0.68, h, TINTA.pista, { rx: 3 });
  }
}

/** Sitio de la llave a la derecha de las cifras. */
const SITIO_LLAVE = 30;

/** Las barras del filtro y su llave, como en la lámina: las que habilitan en el color principal, el resto tenue. */
function filtroConLlave(t: Trazador, d: DibujoMaqueta & { forma: "barras" }, c: Caja, llave: { k: number; x: number; y: number }): void {
  const f = dibujarBarras(t, { ...d, filas: d.filas.map((x, i) => ({ ...x, color: null, destacada: i < llave.k })) }, { ...c, w: c.w - SITIO_LLAVE });
  if (!f) return;
  const x = c.x + c.w - 14, y = (i: number) => f.y0 + f.paso * (i + 0.5), a = y(0) - f.h / 2, b = y(Math.min(llave.k, f.n) - 1) + f.h / 2, xt = llave.x - 20;
  t.piezas.push({ tipo: "trazo", d: `M${x - 7} ${a}H${x}V${b}H${x - 7}M${x} ${(a + b) / 2}H${xt}V${llave.y}H${llave.x - 6}`, color: TINTA.principal, grosor: 1.8 });
}

export function escenaConcepto(e: EntradaConcepto): Pieza[] {
  const t = new Trazador(e.familia, e.maxFilas), chica = e.h < 150, z = chica || e.w < 420 ? 14 : 15, peso = chica || e.w < 420 ? 700 : 400;
  t.filete = !!e.filete;
  t.inicio = e.dibujo?.inicio ?? null;
  t.inicioCorto = e.dibujo?.inicioCorto ?? null;
  // La cifra suelta lleva su rótulo debajo, no una cabecera.
  const cifra = e.dibujo?.forma === "cifra";
  // El rótulo de la columna de cifras comparte el último renglón de la pregunta: las filas ganan ese alto.
  const sube = e.dibujo?.forma === "escala" && e.dibujo.filas.length > 1 && !!e.dibujo.caja;
  const L = e.titulo && !cifra ? renglones(e.titulo, e.w - (sube ? 104 : 0), z, peso, e.h >= 200 ? 2 : 1, e.familia) : [];
  L.forEach((l, i) => t.texto(0, 14 + i * 18, l, z, { peso }));
  const quienes = e.quienes && L.length && !sube ? 16 : 0;
  if (quienes) t.texto(0, 14 + L.length * 18, e.quienes as string, LETRA_MINIMA, { color: TINTA.suave, max: e.w });
  const cab = !L.length ? 0 : sube ? L.length * 18 - 15 : L.length * 18 + quienes + (chica ? 5 : 9), pie = e.nota && e.h >= 90 ? 20 : 0;
  const c: Caja = { x: 0, y: cab, w: e.w, h: Math.max(20, e.h - cab - pie) };
  if (e.llave && e.dibujo?.forma === "barras") filtroConLlave(t, e.dibujo, c, e.llave);
  else if (e.dibujo) dibujar(t, e.dibujo, c, L.length ? e.titulo : null); else espera(t, e, c);
  if (pie && e.nota) t.texto(0, e.h - 4, e.nota.texto, LETRA_MINIMA, { color: e.nota.aviso ? TINTA.aviso : TINTA.suave, peso: e.nota.aviso ? 700 : 400, max: e.w });
  return t.piezas;
}

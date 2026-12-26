/**
 * Cada bloque de una escena crece hasta llenar su lugar y queda centrado (prototipo aprobado, `escenario.js`,
 * `ajustar`): se prueba su escala desde la mayor de su lugar hacia la menor legible en sala y se queda con la
 * primera con la que el bloque entra entero en su caja. Si ni con la menor entra, el bloque toma la caja entera y
 * deja fuera las filas que no caben, enteras, diciendo cuántas ("y 4 más"); lo que no es una fila se desvanece al
 * pie. Antes de dejar una fila fuera, la letra baja a la del prototipo aprobado (12 px). Nunca se corta una fila a la mitad.
 *
 * Mide en el escenario quieto (con las animaciones en curso canceladas por quien lo llama), por proporciones entre
 * cajas dentro del mismo marco escalado: la escala del marco no cuenta.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { mayorQueCabe, primerasPalabras, rotulosEnteros } from "../bloques/cortePorPalabra";
import { ZOOM_MINIMO, ZOOM_MINIMO_CON_LATERAL } from "./reparto";

/** Filas de un bloque que la escena puede dejar fuera, enteras. */
const FILAS =
  ".tb-barras > .tb-barra, .tb-escala > li, .tb-orden > .tb-orden-fila, .tb-cruce > li, .tb-agrupadas > li, .tb-dona-ley > li:not(.tb-dona-otras), .tb-radar-valores > li, .tb-mapa-numeros > li, .tb-tabla tbody > tr, .tb-calor > .tb-calor-fila, .tb-paneles.is-de-bloques > .tb-paneles-panel";
/** Un panel comparado no se vacía: las filas de su cuerpo no se dejan fuera, el panel sale entero o se queda. */
const filasDe = (cuerpo: HTMLElement): HTMLElement[] => [...cuerpo.querySelectorAll<HTMLElement>(FILAS)].filter((f) => f.closest(".tb-paneles-cuerpo") === null);

/** Cajas que recortan sus propias filas dentro del cuerpo. */
const CAJAS_DE_FILAS = ".tb-dona-ley, .tb-radar-valores, .tb-mapa-numeros, .tb-tabla-marco";
/**
 * Rejillas que se desplazan a lo ancho fuera de la escena (el mapa de calor): en la escena no hay desplazamiento, así
 * que una columna fuera de la vista es un grupo escondido. El bloque baja su escala hasta que entran todas.
 */
const CAJAS_DE_ANCHO = ".tb-calor";
/** Alto que se reserva al pie del cuerpo para decir cuántas filas quedaron fuera. */
const RESERVA_DE_LA_NOTA = 22;
const PASO = 0.05;
/** Hasta cuántas veces la letra menor crece un dibujo que llena su caja: más allá, la letra le quita lugar al dibujo. */
const CRECE_LLENO = 1.4;
/** Un mapa crece menos: su lista de áreas muestra las que caben, y con la letra más grande pierde áreas. */
const CRECE_LLENO_MAPA = 1.15;
/**
 * Lo que se aprieta, en orden, antes de dejar una fila fuera (`escenario.css`): el aire entre filas, los rótulos a una
 * línea (el entero va en `title`) y, al final, lo mínimo que todavía separa una fila de otra.
 */
const COMPACTOS = ["si", "linea", "minimo"] as const;
/** Líneas que se prueban para los rótulos de fila en una lámina, en orden (`escenario.css`, `data-lineas`). */
export const LINEAS_DE_ROTULO = [2, 3] as const;
/** Hasta qué parte de su letra mayor baja un bloque para dejar sus rótulos en dos líneas antes de probar tres. */
export const CEDE_LA_LETRA = 0.8;
/** Rótulos de fila que no deben quedar cortados en una lámina mientras la letra pueda bajar. */
// El rótulo de cada cifra de una fila también: con la letra mayor, tres cifras en una escena decían "¿Conoce la misión y
// los…" en columnas de 70 px con media lámina vacía al lado (revisión del 2026-12-09).
const ROTULOS_QUE_NO_SE_CORTAN = ".tb-barra-rot, .tb-escala-rot, .tb-dona-ley-rot, .tb-agrupada-rot, .tb-cruce-nombre, .tb-calor-rot, .tb-tabla-rot, .tb-cifra-rot";

/** ¿Algún rótulo de fila visible queda cortado en sus líneas? Mide por layout (alto de su caja frente a su contenido). */
export function rotulosCortados(articulo: HTMLElement, rotulos: string = ROTULOS_QUE_NO_SE_CORTAN): boolean {
  return [...articulo.querySelectorAll<HTMLElement>(rotulos)].some((r) => r.closest('[data-fuera="si"]') === null && r.scrollHeight > r.clientHeight + 1);
}

/**
 * Rótulos de barras (barras, ranking y múltiple) que no pasan a una línea si en ella quedan cortados (R20): con
 * rótulos largos, todos terminaban en la misma frase con puntos suspensivos ("Considera que la atención…") y las filas
 * no se distinguían. Antes de cortarlos a una línea, el bloque deja fuera las filas que no caben y dice cuáles.
 */
const ROTULOS_DE_BARRAS = ".tb-barra-rot";

/** ¿El escalón deja cortado a una línea algún rótulo de barras? "si" conserva las líneas de `data-lineas`. */
export function escalonCortaRotulos(escalon: string, articulo: HTMLElement): boolean {
  return escalon !== "si" && rotulosCortados(articulo, ROTULOS_DE_BARRAS);
}

/** Rótulo de una fila, en cualquiera de sus formas. */
const ROTULO_DE_FILA = ".tb-paneles-nombre, .tb-barra-rot, .tb-escala-rot, .tb-dona-ley-rot, th, [class$='-rot']";
/**
 * Ancho de cuerpo, en píxeles del bloque, desde el que un bloque se dibuja en su forma ancha (las barras con rótulo,
 * pista y cifra en una fila; la dona con la leyenda al lado): los bloques pasan a su forma angosta por debajo de
 * 340 a 420 px (`bloques.css`); se deja margen para el relleno del cuerpo. La escala mayor se acota para no caer en la forma angosta si la caja lo permite.
 */
const ANCHO_DE_LA_FORMA_ANCHA = 440;
/** En foco, con dos gráficos a la vista, la letra manda: el ancho justo de la forma ancha de cada tipo (`bloques.css`). */
const ANCHO_EN_FOCO: Readonly<Record<string, number>> = { barras: 384, multiple: 384, dona: 344 };
/** Tipos que tienen forma angosta de filas (rótulo arriba, pista abajo): los demás crecen sin ese tope. */
const CON_FORMA_ANGOSTA = new Set(["barras", "ranking", "multiple", "escala", "cruce", "comparar_bases", "dona"]);

/** Fondo de una fila en pantalla. Una fila de rejilla (`display: contents`, el mapa de calor) no tiene caja: la de sus celdas. */
export function fondoDeFila(f: HTMLElement): number {
  const r = f.getBoundingClientRect();
  if (r.height > 0.5 || !f.children.length) return r.bottom;
  return Math.max(...[...f.children].map((c) => c.getBoundingClientRect().bottom));
}

/**
 * Orden en que se dejan fuera las filas que no caben (decisión del lead, 2026-11-23): se quedan primero las que la
 * escena señala (la opción resaltada, el código de una cifra destacada o el ancla de una anotación), después las de
 * mayor valor publicado; las que salen, al revés. Las que quedan se ven en su orden original y "y N más" dice cuántas
 * faltan. No se suma ni se recalcula nada: la prioridad la arma quien dibuja el bloque con los códigos señalados y el
 * orden de los valores que publica el motor (`data-prioridad`, una lista de códigos). Una fila sin código (una tabla,
 * un mapa de calor) sale desde abajo, después de las que tienen uno fuera de la lista.
 */
export function ordenDeSalida(filas: readonly HTMLElement[], prioridad: readonly string[]): HTMLElement[] {
  const rango = (f: HTMLElement): number => {
    const codigo = f.dataset.ancla;
    const i = codigo === undefined ? -1 : prioridad.indexOf(codigo);
    return i >= 0 ? i : prioridad.length + (codigo === undefined ? 1 : 0);
  };
  return filas
    .map((f, i) => ({ f, i, r: rango(f) }))
    .sort((x, y) => y.r - x.r || y.i - x.i)
    .map((x) => x.f);
}

const prioridadDe = (slot: HTMLElement | null): string[] => {
  try {
    const v: unknown = JSON.parse(slot?.dataset.prioridad ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};

/** El nombre de una fila que queda fuera: el texto de su rótulo, sin la base que pueda llevar al lado. */
function nombreDeFila(f: HTMLElement): string {
  const rotulo = f.querySelector<HTMLElement>(ROTULO_DE_FILA);
  if (!rotulo) return "";
  const propio = [...rotulo.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? "").join("").trim();
  if (propio) return propio;
  // Un rótulo con nombre y base en hijos (el cruce): el nombre solo, nunca los dos pegados.
  const nombre = rotulo.querySelector<HTMLElement>("[class$='-nombre']");
  if (nombre) return (nombre.textContent ?? "").trim();
  return [...rotulo.children].map((h) => (h.textContent ?? "").trim()).filter(Boolean).join(" ") || (rotulo.textContent ?? "").trim();
}

/**
 * Los nombres de las filas que quedaron fuera, tal como van tras "y N más" en la nota del pie: enteros si caben en una
 * línea del ancho del cuerpo; si no, cortados por palabra entera con los puntos al final; si ni una palabra cabe, nada
 * (la nota dice solo cuántas). Se mide con un texto oculto de la misma letra (`.tb-quedan-medida`, `laminas.css`). Las
 * filas que faltan siguen enteras en la tabla equivalente del bloque, para quien lee con lector de pantalla.
 */
export function cualesQueCaben(cuerpo: HTMLElement, quedan: number, nombres: readonly string[]): string {
  const entero = `: ${nombres.join(", ")}`;
  const medida = document.createElement("span");
  medida.className = "tb-quedan-medida";
  medida.setAttribute("aria-hidden", "true");
  cuerpo.appendChild(medida);
  const ancho = cuerpo.clientWidth;
  const cabe = (cuales: string) => {
    medida.textContent = `y ${quedan} más${cuales}`;
    return medida.scrollWidth <= ancho + 1;
  };
  let puesto = "";
  if (!ancho || cabe(entero)) puesto = entero;
  else {
    const palabras = nombres.join(", ").split(/\s+/);
    if (palabras.length > 1 && cabe(`: ${primerasPalabras(palabras, 1)}`)) {
      puesto = `: ${primerasPalabras(palabras, mayorQueCabe(palabras.length, (k) => cabe(`: ${primerasPalabras(palabras, k)}`)))}`;
    }
  }
  medida.remove();
  return puesto;
}

/** ¿Lo que se ve del cuerpo cabe, con el lugar de la nota al pie si dejó filas fuera? */
function cabe(cuerpo: HTMLElement, filas: readonly HTMLElement[], conNota: boolean): boolean {
  const rc = cuerpo.getBoundingClientRect();
  const k = rc.height / (cuerpo.offsetHeight || 1) || 1;
  if ([...cuerpo.querySelectorAll<HTMLElement>(CAJAS_DE_FILAS)].some((c) => c.scrollHeight > c.clientHeight + 2)) return false;
  if (cuerpo.scrollHeight > cuerpo.clientHeight + 2) return false;
  const vistas = filas.filter((f) => f.dataset.fuera !== "si");
  if (!vistas.length) return true;
  const fondo = Math.max(...vistas.map(fondoDeFila));
  return fondo <= rc.bottom - (conNota ? RESERVA_DE_LA_NOTA * k : 0) + 1;
}

/**
 * Cuántas filas de `orden` salen, de 1 a `tope`: las menos con las que `cabe` pasa, o `tope` si ni así. Deja marcadas
 * (`data-fuera`) las primeras de `orden` en esa cuenta. Cada prueba fuerza un layout del cuerpo; dejarlas fuera de a una
 * costaba una prueba por fila (más de un segundo por paso de escena con tablas largas). Con más filas fuera el resto
 * cabe igual o mejor, así que se busca por mitades y la cuenta es la misma que recorriendo de a una.
 */
export function menosFilasFuera(orden: readonly HTMLElement[], tope: number, cabeAsi: () => boolean): number {
  if (tope < 1) return 0;
  const marcar = (k: number): void => {
    orden.forEach((f, i) => {
      if (i < k) f.dataset.fuera = "si";
      else f.removeAttribute("data-fuera");
    });
  };
  marcar(1);
  if (cabeAsi()) return 1;
  marcar(tope);
  if (tope === 1 || !cabeAsi()) return tope;
  // Cabe con `hasta` filas fuera y no con `desde`.
  let desde = 1;
  let hasta = tope;
  while (hasta - desde > 1) {
    const medio = (desde + hasta) >> 1;
    marcar(medio);
    if (cabeAsi()) hasta = medio;
    else desde = medio;
  }
  marcar(hasta);
  return hasta;
}

/**
 * Deja fuera, enteras, las filas que no caben (`data-fuera`), en el orden de `ordenDeSalida`, y dice cuántas
 * (`data-quedan`) y cuáles (`data-cuales`); lo que no es una fila y no cabe se desvanece (`data-recorta`). Si todo cabe no deja marca.
 */
export function dejarFueraLoQueNoCabe(cuerpo: HTMLElement, prioridad: readonly string[] = prioridadDe(cuerpo.closest<HTMLElement>(".tb-esc-bloque"))): void {
  cuerpo.removeAttribute("data-quedan");
  cuerpo.removeAttribute("data-cuales");
  cuerpo.removeAttribute("data-recorta");
  const filas = filasDe(cuerpo);
  for (const f of filas) f.removeAttribute("data-fuera");
  if (cabe(cuerpo, filas, false)) return;
  const fuera = menosFilasFuera(ordenDeSalida(filas, prioridad), filas.length - 1, () => cabe(cuerpo, filas, true));
  if (fuera) {
    cuerpo.dataset.quedan = String(fuera);
    const nombres = filas.filter((f) => f.dataset.fuera === "si").map(nombreDeFila).filter(Boolean);
    if (nombres.length === fuera) {
      const cuales = cualesQueCaben(cuerpo, fuera, nombres);
      if (cuales) cuerpo.dataset.cuales = cuales;
    }
  }
  if (!cabe(cuerpo, filas, fuera > 0)) cuerpo.dataset.recorta = "si";
}

/** ¿El bloque entra entero en su lugar con la escala puesta? */
function entra(lugar: HTMLElement, articulo: HTMLElement, cuerpo: HTMLElement | null): boolean {
  const rl = lugar.getBoundingClientRect();
  const ra = articulo.getBoundingClientRect();
  if (ra.height > rl.height + 1 || ra.width > rl.width + 1) return false;
  if (articulo.scrollWidth > articulo.clientWidth + 2) return false;
  if (cuerpo && (cuerpo.scrollHeight > cuerpo.clientHeight + 2 || cuerpo.scrollWidth > cuerpo.clientWidth + 2)) return false;
  if ([...articulo.querySelectorAll<HTMLElement>(CAJAS_DE_ANCHO)].some((c) => c.scrollWidth > c.clientWidth + 2)) return false;
  return [...articulo.querySelectorAll<HTMLElement>(CAJAS_DE_FILAS)].every((c) => c.scrollHeight <= c.clientHeight + 2);
}

/**
 * Paso de fila de las barras, en em del bloque (`--esc-paso`, que lee `escenario.css`): de él salen el grueso de la barra
 * y el aire entre filas, con el cálculo de la página. El de partida es el del prototipo; el mayor deja la barra y el aire
 * en sus topes de lámina (1.2em y 1em).
 */
export const PASO_DE_PARTIDA = 1.9;
export const PASO_MAXIMO = 3;
const ESCALON_DE_PASO = 0.1;

/**
 * Un bloque de barras que entra con su escala mayor y aún deja alto libre lo da al cuerpo de las barras: el paso de fila
 * crece (barra más gruesa y algo más de aire, los dos con tope) mientras el bloque entre. Lo que sobra después queda
 * repartido arriba y abajo: las filas no se separan para llenar la caja.
 */
export function crecerElCuerpo(slot: HTMLElement, cabe: () => boolean, libre: () => number): number {
  slot.style.removeProperty("--esc-paso");
  if (!slot.querySelector(".tb-barras, .tb-orden") || libre() < 0.08) return PASO_DE_PARTIDA;
  let paso = PASO_DE_PARTIDA;
  for (let p = PASO_DE_PARTIDA + ESCALON_DE_PASO; p <= PASO_MAXIMO + 1e-6 && libre() > 0.04; p = Math.round((p + ESCALON_DE_PASO) * 100) / 100) {
    slot.style.setProperty("--esc-paso", `${p}em`);
    if (!cabe()) break;
    paso = p;
  }
  if (paso === PASO_DE_PARTIDA) slot.style.removeProperty("--esc-paso");
  else slot.style.setProperty("--esc-paso", `${paso}em`);
  return paso;
}

/** `crecerElCuerpo` sobre un bloque de la escena, medido contra su lugar. */
function crecerEnSuLugar(slot: HTMLElement, lugar: HTMLElement, articulo: HTMLElement, cuerpo: HTMLElement | null): void {
  crecerElCuerpo(
    slot,
    () => entra(lugar, articulo, cuerpo),
    () => 1 - articulo.getBoundingClientRect().height / (lugar.getBoundingClientRect().height || 1),
  );
}

/** Tope del aire entre filas de un bloque apretado, en em. */
const AIRE_COMPACTO_MAXIMO = 0.7;

/**
 * Un bloque apretado que entra y aún deja unos píxeles los reparte entre sus filas (`--esc-aire-compacto`): la separación
 * queda pareja en vez de sobrar toda abajo.
 */
function repartirElAire(slot: HTMLElement, cabeConEste: () => boolean): void {
  let aire = "";
  for (let a = slot.dataset.compacto === "minimo" ? 0.24 : 0.54; a <= AIRE_COMPACTO_MAXIMO + 1e-6; a = Math.round((a + 0.04) * 100) / 100) {
    slot.style.setProperty("--esc-aire-compacto", `${a}em`);
    if (!cabeConEste()) break;
    aire = `${a}em`;
  }
  if (aire) slot.style.setProperty("--esc-aire-compacto", aire);
  else slot.style.removeProperty("--esc-aire-compacto");
}

/**
 * De los escalones que dejan menos filas fuera se queda el más holgado, y el alto que sobra se reparte entre las filas
 * que quedan: sin esto, al salir una fila las demás seguían apretadas arriba con un hueco debajo.
 */
function dejarFueraLasMenos(slot: HTMLElement, cuerpo: HTMLElement): void {
  const prioridad = prioridadDe(slot);
  const articulo = cuerpo.closest<HTMLElement>(".tb-bloque") ?? cuerpo;
  const salen = () => {
    dejarFueraLoQueNoCabe(cuerpo, prioridad);
    return Number(cuerpo.dataset.quedan ?? 0);
  };
  let mejor: { escalon: (typeof COMPACTOS)[number]; salen: number } | null = null;
  let masApretado: (typeof COMPACTOS)[number] = COMPACTOS[0];
  for (const c of COMPACTOS) {
    slot.dataset.compacto = c;
    const n = salen();
    // Un escalón que corta los rótulos de barras a una línea no compite (R20).
    if (escalonCortaRotulos(c, articulo)) continue;
    masApretado = c;
    if (!mejor || n < mejor.salen) mejor = { escalon: c, salen: n };
  }
  // Sin filas que dejar fuera (un mapa, una tabla que se recorta), lo más apretado es lo que más muestra.
  if (!mejor?.salen) {
    if (slot.dataset.compacto !== masApretado) {
      slot.dataset.compacto = masApretado;
      salen();
    }
    return;
  }
  // El último escalón probado ya dejó sus filas fuera: si es el mejor, no se vuelve a medir.
  if (slot.dataset.compacto !== mejor.escalon) {
    slot.dataset.compacto = mejor.escalon;
    salen();
  }
  const filas = filasDe(cuerpo);
  repartirElAire(slot, () => cabe(cuerpo, filas, true));
}

const animacionesDe = (slot: HTMLElement): Animation[] => (typeof slot.getAnimations === "function" ? slot.getAnimations({ subtree: true }) : []);
const blancoDe = (a: Animation): Element | null => (a.effect && "target" in a.effect && a.effect.target instanceof Element ? a.effect.target : null);
/** El nombre de una animación de CSS (`pulso-mov-llena`); `undefined` en las que crea el código. */
const nombreDeAnimacion = (a: Animation): string | undefined => ("animationName" in a ? String(a.animationName) : undefined);

/**
 * Lleva las animaciones en curso a un paso de su final y devuelve cómo dejarlas donde iban. Una fila que entra
 * desplazada cuenta en el alto que desborda su caja: medida así, ninguna escala entraba, y al abrir la sala o la lectura en
 * una escena con gráfico este se quedaba con la letra menor y la mitad de su lugar vacía. Un paso antes y no el final, que
 * las daría por terminadas.
 *
 * Probar escalones esconde filas, y eso cancela sus animaciones: al volver a verse, el navegador crea otras. Moverle el
 * tiempo a una cancelada la revive en pausa y su barra se queda en cero; quien sigue desde ahí es la que la reemplaza.
 */
function conLaEntradaTerminada(slot: HTMLElement, animaciones: readonly Animation[]): () => void {
  const movidas: [Animation, CSSNumberish][] = [];
  for (const a of animaciones) {
    const fin = a.effect?.getComputedTiming().endTime;
    const iba = a.currentTime;
    if (a.playState !== "running" || typeof fin !== "number" || !Number.isFinite(fin) || iba === null) continue;
    a.currentTime = Math.max(0, fin - 0.01);
    movidas.push([a, iba]);
  }
  return () => {
    const vivas = animacionesDe(slot);
    for (const [a, iba] of movidas) {
      const sigue = a.playState !== "idle" ? a : vivas.find((v) => blancoDe(v) === blancoDe(a) && nombreDeAnimacion(v) === nombreDeAnimacion(a));
      if (sigue) sigue.currentTime = iba;
    }
  };
}

/**
 * Corre `medir` sin que se note: probar escalones esconde y vuelve a mostrar filas, y al volver a verse su barra crecía
 * otra vez desde cero (a media altura se leía una barra que no es la de su cifra). Lo que no se estaba moviendo antes de
 * medir queda en su estado final; lo que sí, sigue su camino.
 */
export function sinRepetirMovimientos<T>(slot: HTMLElement, medir: () => T): T {
  const enCurso = animacionesDe(slot);
  const antes = new Set(enCurso.map(blancoDe));
  const seguir = conLaEntradaTerminada(slot, enCurso);
  const r = medir();
  seguir();
  // Una animación sin fin (la señal de espera) no tiene estado final al que llevarla.
  for (const a of animacionesDe(slot)) if (!antes.has(blancoDe(a)) && a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  return r;
}

/** Letra de cuerpo de un bloque, en píxeles antes de su escala. */
const LETRA_DEL_BLOQUE = 13;

/**
 * Pone la escala del dibujo y, en el lugar, su letra (`--esc-letra`, sin unidad): la pregunta sobre el gráfico va a 0.84
 * de esa letra (prototipo, `bq-titulo`), así crece con el gráfico y su alto se mide con cada escala que se prueba.
 */
export function ponerZoom(slot: HTMLElement, lugar: HTMLElement, z: number): void {
  lugar.style.setProperty("--lam-zoom", String(z));
  slot.style.setProperty("--esc-letra", String(Math.round(z * LETRA_DEL_BLOQUE * 10) / 10));
}

/**
 * La mayor escala de la escalera `max`, `max - PASO`, ... hasta `piso` con la que `prueba` pasa, o `null` si ni la menor
 * pasa. Cada prueba fuerza un layout de la escena; recorrer la escalera de a un escalón costaba hasta treinta por bloque y
 * hacía lento cada paso de escena. Si una escala entra, también entra cualquier menor, así que se busca por mitades: primero la
 * mayor (el caso común), después la menor y entre las dos. Deja puesta la escala de la última prueba.
 */
export function mayorEscalaQueEntra(max: number, piso: number, prueba: (z: number) => boolean): number | null {
  const escalon = (k: number): number => Math.round((max - k * PASO) * 100) / 100;
  let ultimo = 0;
  while (escalon(ultimo + 1) >= piso - 1e-6) ultimo += 1;
  if (prueba(escalon(0))) return escalon(0);
  if (ultimo === 0 || !prueba(escalon(ultimo))) return null;
  // Entra en `hasta` y no en `desde`.
  let desde = 0;
  let hasta = ultimo;
  while (hasta - desde > 1) {
    const medio = (desde + hasta) >> 1;
    if (prueba(escalon(medio))) hasta = medio;
    else desde = medio;
  }
  return escalon(hasta);
}

/** Ajusta un bloque de la escena a su lugar. Devuelve la escala elegida y si tuvo que dejar filas fuera. */
export function ajustarBloque(slot: HTMLElement): { zoom: number; lleno: boolean } | null {
  return sinRepetirMovimientos(slot, () => ajustarA(slot));
}

function ajustarA(slot: HTMLElement): { zoom: number; lleno: boolean } | null {
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
  if (!lugar || !articulo) return null;
  const cuerpo = articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  const minimo = Number(slot.dataset.zoomMin) || 1;
  // El ancho del lugar sin escala (el del `.tb-lam-bloque` lleva la suya): el de la caja del bloque en la escena.
  const conForma = CON_FORMA_ANGOSTA.has(lugar.dataset.tipo ?? "");
  const enFoco = slot.closest("[data-disposicion]") !== null && slot.dataset.formaComparada === undefined;
  const anchoDeLaFormaAncha = (enFoco ? ANCHO_EN_FOCO[lugar.dataset.tipo ?? ""] : undefined) ?? ANCHO_DE_LA_FORMA_ANCHA;
  const porAncho = conForma && slot.clientWidth > 0 ? Math.floor((slot.clientWidth / anchoDeLaFormaAncha) * 100) / 100 : Infinity;
  // Con la tarjeta de diferencias el ancho no baja la letra de la menor de siempre (`zoomPreferido`): solo el alto.
  const max = Math.max(minimo, Number(slot.dataset.zoomPreferido) || 0, Math.min(Number(slot.dataset.zoomMax) || 1, porAncho));
  const min = Math.min(max, minimo);
  if (cuerpo) {
    cuerpo.removeAttribute("data-quedan");
    cuerpo.removeAttribute("data-cuales");
    cuerpo.removeAttribute("data-recorta");
    cuerpo.querySelectorAll<HTMLElement>("[data-fuera]").forEach((f) => f.removeAttribute("data-fuera"));
  }
  slot.dataset.ajuste = "natural";
  slot.removeAttribute("data-compacto");
  slot.style.removeProperty("--esc-paso");
  slot.style.removeProperty("--esc-aire-compacto");
  // Los rótulos se miden enteros (el corte por palabra de la pasada anterior se vuelve a hacer después, sobre la caja final).
  rotulosEnteros(articulo);
  // Un rótulo largo en una lámina (R20): primero baja la letra por escalones con los rótulos en dos líneas; si ni con
  // la menor entran, se prueban tres líneas; solo si tampoco, el bloque entra con sus rótulos cortados por palabra.
  for (const lineas of LINEAS_DE_ROTULO) {
    slot.dataset.lineas = String(lineas);
    // En dos líneas la letra cede por escalones hasta una parte de la mayor; más abajo rinde más una línea más.
    const piso = lineas === LINEAS_DE_ROTULO[0] ? Math.max(min, Math.round(max * CEDE_LA_LETRA * 100) / 100) : min;
    const z = mayorEscalaQueEntra(max, piso, (x) => {
      ponerZoom(slot, lugar, x);
      return entra(lugar, articulo, cuerpo) && !rotulosCortados(articulo);
    });
    if (z !== null) {
      ponerZoom(slot, lugar, z);
      crecerEnSuLugar(slot, lugar, articulo, cuerpo);
      return { zoom: z, lleno: false };
    }
  }
  // Con los rótulos cortados por palabra: primero en tres líneas y, si así no entra, en dos. Antes se pasaba de tres líneas
  // directo a una (`data-compacto="linea"`): dos gráficos lado a lado decían "Las autoridades informan a…" con un tercio
  // de su lugar vacío, donde dos líneas sí cabían.
  for (const lineas of [...LINEAS_DE_ROTULO].reverse()) {
    slot.dataset.lineas = String(lineas);
    const z = mayorEscalaQueEntra(max, min, (x) => {
      ponerZoom(slot, lugar, x);
      return entra(lugar, articulo, cuerpo);
    });
    if (z !== null) {
      ponerZoom(slot, lugar, z);
      crecerEnSuLugar(slot, lugar, articulo, cuerpo);
      return { zoom: z, lleno: false };
    }
  }
  ponerZoom(slot, lugar, min);
  // Antes de dejar filas fuera, se aprieta por escalones el aire entre filas y su alto (la letra sigue en la menor legible).
  for (const c of COMPACTOS) {
    slot.dataset.compacto = c;
    // Los rótulos de barras no se cortan a una línea para que entren todas las filas (R20).
    if (entra(lugar, articulo, cuerpo) && !escalonCortaRotulos(c, articulo)) {
      repartirElAire(slot, () => entra(lugar, articulo, cuerpo));
      return { zoom: min, lleno: false };
    }
  }
  // Antes de dejar una fila fuera, la letra baja un escalón más, a la del prototipo aprobado (12 px, la de la tarjeta de
  // diferencias): un público o un medio escondido tras "y 1 más" se pierde en una presentación, y una letra un poco
  // menor no (revisión de los recorridos de Acredita y DCI, 2026-12-19: nueve públicos dejaban fuera al noveno).
  // Una pregunta de ordenamiento (`.tb-orden`) queda fuera: sus filas se estiran al alto de su rejilla y la medida no
  // se repite igual de una pasada a otra.
  if (min >= ZOOM_MINIMO && ZOOM_MINIMO_CON_LATERAL < min && !articulo.querySelector(".tb-orden")) {
    for (const c of COMPACTOS) {
      slot.dataset.compacto = c;
      const z = mayorEscalaQueEntra(min, ZOOM_MINIMO_CON_LATERAL, (x) => {
        ponerZoom(slot, lugar, x);
        return entra(lugar, articulo, cuerpo) && !escalonCortaRotulos(c, articulo);
      });
      if (z !== null) {
        ponerZoom(slot, lugar, z);
        repartirElAire(slot, () => entra(lugar, articulo, cuerpo));
        return { zoom: z, lleno: false };
      }
    }
    ponerZoom(slot, lugar, min);
  }
  // Ni así: el bloque toma su caja entera y deja fuera las filas que no caben.
  slot.dataset.ajuste = "lleno";
  if (!cuerpo) return { zoom: min, lleno: true };
  dejarFueraLasMenos(slot, cuerpo);
  if (cuerpo.dataset.quedan || cuerpo.dataset.recorta) return { zoom: min, lleno: true };
  // Un dibujo que se estira a su caja (un mapa, unas líneas) nunca entra con su alto propio y quedaba con la letra menor
  // aunque dentro de la caja sobrara lugar: con la caja llena y todo a la vista, su letra crece mientras siga entrando.
  const apretado = slot.dataset.compacto;
  slot.removeAttribute("data-compacto");
  const z = mayorEscalaQueEntra(Math.min(max, Math.round(min * (articulo.querySelector(".tb-mapa-numeros") ? CRECE_LLENO_MAPA : CRECE_LLENO) * 100) / 100), min, (x) => {
    ponerZoom(slot, lugar, x);
    return entra(lugar, articulo, cuerpo) && !rotulosCortados(articulo);
  });
  if (z === null && apretado) slot.dataset.compacto = apretado;
  ponerZoom(slot, lugar, z ?? min);
  return { zoom: z ?? min, lleno: true };
}

/**
 * Ajusta todos los bloques de una escena (y de la capa de presentación) a sus lugares. Los gráficos comparados de una
 * misma escena quedan con una misma letra: la menor de las que eligió cada uno (con una menor siempre entran), así dos
 * gráficos lado a lado se leen parejos (requisito del dueño, 2026-11-23).
 */
export function ajustarBloquesDeEscena(raiz: HTMLElement): void {
  const comparados: { slot: HTMLElement; zoom: number }[] = [];
  const todos: { slot: HTMLElement; zoom: number; lleno: boolean }[] = [];
  const arriba = conBloquesArriba(raiz);
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-zoom-max]").forEach((s) => {
    s.style.removeProperty("--esc-desfase");
    if (arriba) s.setAttribute("data-arriba", "");
    else s.removeAttribute("data-arriba");
    const r = ajustarBloque(s);
    if (r && !s.hasAttribute("data-tenue")) todos.push({ slot: s, ...r });
    if (r && !r.lleno && s.dataset.formaComparada !== undefined) comparados.push({ slot: s, zoom: r.zoom });
  });
  // Los gráficos en lugares del mismo tamaño llevan la misma letra (prototipo: "misma letra para los bloques del mismo
  // rango"), con la tarjeta de diferencias y sin ella.
  if (raiz.hasAttribute("data-lateral")) igualarPorTamano(todos);
  // Sin la tarjeta, se igualan los gráficos de filas que entraron enteros: una cifra o una tabla que toma su caja no
  // arrastran a sus vecinos a la letra menor.
  else if (arriba) igualarPorTamano(todos.filter((b) => !b.lleno && CON_FORMA_ANGOSTA.has(b.slot.querySelector<HTMLElement>(".tb-lam-bloque")?.dataset.tipo ?? "")));
  if (comparados.length >= 2) {
    const menor = Math.min(...comparados.map((c) => c.zoom));
    for (const c of comparados) {
      if (c.zoom <= menor) continue;
      const lugar = c.slot.querySelector<HTMLElement>(".tb-lam-bloque");
      if (lugar) ponerZoom(c.slot, lugar, menor);
    }
  }
  if (!arriba) return;
  // Cada fila de lugares iguales baja junta: los gráficos arrancan a la misma altura, bajo su pregunta, y el conjunto va
  // algo por encima del centro de su lugar (prototipo, `componer`, `CENTRO`).
  for (const fila of filasDeLugares(todos.filter((b) => !b.lleno).map((b) => b.slot))) centrarJuntos(fila, CENTRO);
}

/** Parte del alto libre que queda arriba del conjunto de gráficos (prototipo, `CENTRO`): algo por encima del centro. */
export const CENTRO = 0.4;

/**
 * ¿Los gráficos de la escena arrancan arriba de su lugar y bajan juntos (`data-arriba`)? En toda escena de gráficos menos
 * la vista general de la página y la escena con la tarjeta de diferencias, que tiene su propia alineación (`lateral.ts`).
 */
export const conBloquesArriba = (raiz: HTMLElement): boolean => raiz.dataset.composicion !== "pagina" && !raiz.hasAttribute("data-lateral") && !raiz.dataset.disposicion;

/** Los lugares agrupados por fila: mismo borde de arriba, mismo alto y mismo ancho (los de un mismo rango). */
export function filasDeLugares(slots: readonly HTMLElement[]): HTMLElement[][] {
  const filas = new Map<string, HTMLElement[]>();
  for (const s of slots) {
    const k = `${Math.round(s.offsetTop)}|${Math.round(s.offsetHeight)}|${Math.round(s.offsetWidth)}`;
    filas.set(k, [...(filas.get(k) ?? []), s]);
  }
  return [...filas.values()];
}

/**
 * Con la tarjeta de diferencias, los gráficos que ocupan lugares del mismo tamaño llevan la misma letra: la menor de las
 * que eligió cada uno (con una menor siempre entran). Así la rejilla queda pareja (requisito del dueño: "elegante,
 * simétrica, fluida y bien acomodada").
 */
export function igualarPorTamano(bloques: readonly { slot: HTMLElement; zoom: number; lleno: boolean }[]): void {
  const grupos = new Map<string, { slot: HTMLElement; zoom: number; lleno: boolean }[]>();
  for (const b of bloques) {
    const k = `${Math.round(b.slot.offsetWidth)}x${Math.round(b.slot.offsetHeight)}`;
    grupos.set(k, [...(grupos.get(k) ?? []), b]);
  }
  for (const g of grupos.values()) {
    const menor = Math.min(...g.map((b) => b.zoom));
    for (const b of g) {
      const lugar = b.slot.querySelector<HTMLElement>(".tb-lam-bloque");
      const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
      if (b.lleno || b.zoom <= menor || !lugar || !articulo) continue;
      ponerZoom(b.slot, lugar, menor);
      crecerEnSuLugar(b.slot, lugar, articulo, articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo"));
    }
  }
}

/**
 * Gráficos de una fila: arrancan a la misma altura (`escenario.css`, `data-arriba`) y el conjunto baja junto la parte
 * `parte` del alto que le sobra al más alto (la mitad, o algo menos para quedar por encima del centro): ni se
 * desalinean ni dejan el vacío solo abajo.
 */
export function centrarJuntos(slots: readonly HTMLElement[], parte = 0.5): void {
  const medidas = slots.flatMap((slot) => {
    const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
    const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
    if (!lugar || !articulo) return [];
    const rs = slot.getBoundingClientRect();
    return [{ slot, libre: lugar.getBoundingClientRect().height - articulo.getBoundingClientRect().height, k: rs.height / (slot.offsetHeight || rs.height || 1) || 1 }];
  });
  if (!medidas.length) return;
  const libre = Math.min(...medidas.map((m) => m.libre));
  if (libre <= 2) return;
  for (const m of medidas) m.slot.style.setProperty("--esc-desfase", `${Math.round((libre * parte) / m.k)}px`);
}

/** Filas que se pueden dejar fuera, para quien mide (el arnés busca filas cortadas a la mitad). */
export const SELECTOR_DE_FILAS = FILAS;

/**
 * ¿El dibujo de un bloque ya ajustado pide más que su lugar? Pasa cuando su contenido cambió después del ajuste (las
 * cifras llegaron con el bloque ya medido sobre su señal de carga) y nadie lo volvió a ajustar: el bloque queda con la
 * escala que eligió para la señal y, centrado en su lugar, pisa el titular y el pie (D4). Un bloque que toma su caja
 * entera (`lleno`) ya recorta lo que no cabe.
 */
export function desbordaSuLugar(slot: HTMLElement): boolean {
  if (slot.dataset.ajuste === "lleno") return false;
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
  if (!lugar || !articulo) return false;
  const rl = lugar.getBoundingClientRect();
  const ra = articulo.getBoundingClientRect();
  return ra.height > rl.height + 2 || ra.width > rl.width + 2;
}

/** Movimientos con fin en curso dentro de los bloques de la escena (vuelos, entradas, filas que se reordenan). */
export function movimientosDeLosBloques(raiz: HTMLElement): Animation[] {
  return [...raiz.querySelectorAll<HTMLElement>("[data-esc-clave]")].flatMap((el) =>
    typeof el.getAnimations === "function"
      ? el.getAnimations({ subtree: true }).filter((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity)
      : [],
  );
}

/**
 * Vigila que ningún bloque de la escena quede más grande que su lugar (D4). Revisa al montar, cuando cambia el tamaño
 * del dibujo de un bloque y cuando terminan los movimientos en curso: nunca mide en pleno movimiento (con un bloque
 * que entra desplazado o filas que se reordenan, las cajas en pantalla no son las de su lugar), sino que espera a que
 * terminen. Si un bloque desborda, vuelve a ajustar la escena entera. Devuelve con qué dejar de vigilar.
 */
export function vigilarDesbordes(raiz: HTMLElement, ajustar: () => void): () => void {
  let vivo = true;
  let cuadro = 0;
  let esperando = false;
  const revisar = (): void => {
    if (!vivo || esperando) return;
    const enCurso = movimientosDeLosBloques(raiz);
    if (enCurso.length) {
      esperando = true;
      // `finished` se rechaza si el movimiento se cancela (un vuelo que se corta para empezar otro): igual se revisa.
      void Promise.allSettled(enCurso.map((a) => a.finished)).then(() => {
        esperando = false;
        programar();
      });
      return;
    }
    if ([...raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-zoom-max]")].some(desbordaSuLugar)) ajustar();
  };
  const programar = (): void => {
    if (!vivo) return;
    if (typeof requestAnimationFrame !== "function") return revisar();
    cancelAnimationFrame(cuadro);
    cuadro = requestAnimationFrame(revisar);
  };
  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(programar) : null;
  raiz.querySelectorAll(".tb-esc-bloque > .tb-lam-bloque > .tb-bloque").forEach((a) => ro?.observe(a));
  programar();
  return () => {
    vivo = false;
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(cuadro);
    ro?.disconnect();
  };
}

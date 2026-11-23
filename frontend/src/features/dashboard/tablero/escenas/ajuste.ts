/**
 * Cada bloque de una escena crece hasta llenar su lugar y queda centrado (prototipo aprobado, `escenario.js`,
 * `ajustar`): se prueba su escala desde la mayor de su lugar hacia la menor legible en sala y se queda con la
 * primera con la que el bloque entra entero en su caja. Si ni con la menor entra, el bloque toma la caja entera y
 * deja fuera las filas que no caben, enteras, diciendo cuántas ("y 4 más"); lo que no es una fila se desvanece al
 * pie. La letra nunca baja de la menor legible y nunca se corta una fila a la mitad.
 *
 * Mide en el escenario quieto (con las animaciones en curso canceladas por quien lo llama), por proporciones entre
 * cajas dentro del mismo marco escalado: la escala del marco no cuenta.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

/** Filas de un bloque que la escena puede dejar fuera, enteras. */
const FILAS =
  ".tb-barras > .tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li, .tb-dona-ley > li:not(.tb-dona-otras), .tb-radar-valores > li, .tb-mapa-numeros > li, .tb-tabla tbody > tr, .tb-calor > .tb-calor-fila";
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
/**
 * Ancho de cuerpo, en píxeles del bloque, desde el que un bloque se dibuja en su forma ancha (las barras con rótulo,
 * pista y cifra en una fila; la dona con la leyenda al lado): los bloques pasan a su forma angosta por debajo de
 * 340 a 420 px (`bloques.css`); se deja margen para el relleno del cuerpo. La escala mayor se acota para no caer en la forma angosta si la caja lo permite.
 */
const ANCHO_DE_LA_FORMA_ANCHA = 440;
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
 * Deja fuera, enteras, las filas que no caben (`data-fuera`), en el orden de `ordenDeSalida`, y dice cuántas
 * (`data-quedan`); lo que no es una fila y no cabe se desvanece (`data-recorta`). Si todo cabe no deja marca.
 */
export function dejarFueraLoQueNoCabe(cuerpo: HTMLElement, prioridad: readonly string[] = prioridadDe(cuerpo.closest<HTMLElement>(".tb-esc-bloque"))): void {
  cuerpo.removeAttribute("data-quedan");
  cuerpo.removeAttribute("data-recorta");
  const filas = [...cuerpo.querySelectorAll<HTMLElement>(FILAS)];
  for (const f of filas) f.removeAttribute("data-fuera");
  if (cabe(cuerpo, filas, false)) return;
  let fuera = 0;
  for (const f of ordenDeSalida(filas, prioridad)) {
    if (fuera >= filas.length - 1) break;
    f.dataset.fuera = "si";
    fuera += 1;
    if (cabe(cuerpo, filas, true)) break;
  }
  if (fuera) cuerpo.dataset.quedan = String(fuera);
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

/** Aire de partida y tope entre filas, en em del bloque (`--esc-aire`, que leen las barras en `escenario.css`). */
const AIRE_DE_PARTIDA = 0.7;
const AIRE_MAXIMO = 2.2;

/**
 * Un bloque que entra con su escala mayor y aún deja mucho alto libre gana aire entre filas (y con él, alto), antes
 * de centrarse: un gráfico solo a todo el ancho no queda flotando entre dos franjas vacías.
 */
function crecerElAire(slot: HTMLElement, lugar: HTMLElement, articulo: HTMLElement, cuerpo: HTMLElement | null): void {
  const libre = () => 1 - articulo.getBoundingClientRect().height / (lugar.getBoundingClientRect().height || 1);
  if (libre() < 0.2) return;
  let aire = AIRE_DE_PARTIDA;
  for (let a = AIRE_DE_PARTIDA + 0.15; a <= AIRE_MAXIMO + 1e-6 && libre() > 0.12; a = Math.round((a + 0.15) * 100) / 100) {
    slot.style.setProperty("--esc-aire", `${a}em`);
    if (!entra(lugar, articulo, cuerpo)) break;
    aire = a;
  }
  if (aire === AIRE_DE_PARTIDA) slot.style.removeProperty("--esc-aire");
  else slot.style.setProperty("--esc-aire", `${aire}em`);
}

/** Ajusta un bloque de la escena a su lugar. Devuelve la escala elegida y si tuvo que dejar filas fuera. */
export function ajustarBloque(slot: HTMLElement): { zoom: number; lleno: boolean } | null {
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
  if (!lugar || !articulo) return null;
  const cuerpo = articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  const minimo = Number(slot.dataset.zoomMin) || 1;
  // El ancho del lugar sin escala (el del `.tb-lam-bloque` lleva la suya): el de la caja del bloque en la escena.
  const conForma = CON_FORMA_ANGOSTA.has(lugar.dataset.tipo ?? "");
  const porAncho = conForma && slot.clientWidth > 0 ? Math.floor((slot.clientWidth / ANCHO_DE_LA_FORMA_ANCHA) * 100) / 100 : Infinity;
  const max = Math.max(minimo, Math.min(Number(slot.dataset.zoomMax) || 1, porAncho));
  const min = Math.min(max, minimo);
  if (cuerpo) {
    cuerpo.removeAttribute("data-quedan");
    cuerpo.removeAttribute("data-recorta");
    cuerpo.querySelectorAll<HTMLElement>("[data-fuera]").forEach((f) => f.removeAttribute("data-fuera"));
  }
  slot.dataset.ajuste = "natural";
  slot.removeAttribute("data-compacto");
  slot.style.removeProperty("--esc-aire");
  for (let z = max; z >= min - 1e-6; z = Math.round((z - PASO) * 100) / 100) {
    lugar.style.setProperty("--lam-zoom", String(z));
    if (entra(lugar, articulo, cuerpo)) {
      crecerElAire(slot, lugar, articulo, cuerpo);
      return { zoom: z, lleno: false };
    }
  }
  lugar.style.setProperty("--lam-zoom", String(min));
  // Antes de dejar filas fuera, se aprieta el aire entre filas y su alto (la letra sigue en la menor legible).
  slot.dataset.compacto = "si";
  if (entra(lugar, articulo, cuerpo)) return { zoom: min, lleno: false };
  // Ni así: el bloque toma su caja entera y deja fuera las filas que no caben.
  slot.dataset.ajuste = "lleno";
  if (cuerpo) dejarFueraLoQueNoCabe(cuerpo);
  return { zoom: min, lleno: true };
}

/**
 * Ajusta todos los bloques de una escena (y de la capa de presentación) a sus lugares. Los gráficos comparados de una
 * misma escena quedan con una misma letra: la menor de las que eligió cada uno (con una menor siempre entran), así dos
 * gráficos lado a lado se leen parejos (requisito del dueño, 2026-11-23).
 */
export function ajustarBloquesDeEscena(raiz: HTMLElement): void {
  const comparados: { slot: HTMLElement; zoom: number }[] = [];
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-zoom-max]").forEach((s) => {
    s.style.removeProperty("--esc-desfase");
    const r = ajustarBloque(s);
    if (r && !r.lleno && s.dataset.formaComparada !== undefined) comparados.push({ slot: s, zoom: r.zoom });
  });
  if (comparados.length < 2) return;
  const menor = Math.min(...comparados.map((c) => c.zoom));
  for (const c of comparados) {
    if (c.zoom <= menor) continue;
    c.slot.querySelector<HTMLElement>(".tb-lam-bloque")?.style.setProperty("--lam-zoom", String(menor));
  }
  centrarJuntos(comparados.map((c) => c.slot));
}

/**
 * Gráficos comparados lado a lado: arrancan a la misma altura (`escenario.css`) y el conjunto queda centrado en
 * vertical: todos bajan la mitad del alto que le sobra al más alto, así ni se desalinean ni dejan vacío solo abajo.
 */
export function centrarJuntos(slots: readonly HTMLElement[]): void {
  const medidas = slots.flatMap((slot) => {
    const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
    const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
    if (!lugar || !articulo) return [];
    const rs = slot.getBoundingClientRect();
    return [{ slot, libre: lugar.getBoundingClientRect().height - articulo.getBoundingClientRect().height, k: rs.height / (slot.offsetHeight || rs.height || 1) || 1 }];
  });
  if (medidas.length < 2) return;
  const libre = Math.min(...medidas.map((m) => m.libre));
  if (libre <= 2) return;
  for (const m of medidas) m.slot.style.setProperty("--esc-desfase", `${Math.round(libre / 2 / m.k)}px`);
}

/** Filas que se pueden dejar fuera, para quien mide (el arnés busca filas cortadas a la mitad). */
export const SELECTOR_DE_FILAS = FILAS;

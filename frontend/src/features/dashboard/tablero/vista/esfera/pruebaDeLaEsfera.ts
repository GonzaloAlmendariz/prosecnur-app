/**
 * Piezas de prueba de la esfera en la sala montada (la app y el tablero publicado): happy-dom no mide, así que se le da un
 * lugar a la sala, a su caja y a cada gráfico a la vista, y con eso Intro abre las herramientas como en pantalla.
 *
 * Solo lo importan los tests (`*.test.tsx`).
 */

import { act } from "react";

function conCaja(el: Element, left: number, top: number, width: number, height: number): void {
  el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
}

const CAPA = ".tb-pres-lamina .tb-esc-capa:not(.is-saliendo)";

/** La sala, su caja y los gráficos a la vista, con medidas de una pantalla de 1280 x 800. */
export function darLugarALaSala(): void {
  const sala = document.querySelector(".tb-pres");
  const caja = document.querySelector(".tb-pres-caja");
  if (sala) conCaja(sala, 0, 0, 1280, 800);
  if (caja) conCaja(caja, 40, 20, 1200, 675);
  document.querySelectorAll(`${CAPA} .tb-esc-bloque[data-esc-clave]`).forEach((s, i) => conCaja(s, 100 + i * 560, 170, 500, 400));
}

const asentar = async (veces = 8) => {
  for (let k = 0; k < veces; k += 1) await act(async () => new Promise((r) => setTimeout(r, 15)));
};

/** Las herramientas del nivel que se ve. */
export const herramientas = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>(".tb-esf-menu .tb-esf-item")];

/** El nombre a la vista de una herramienta (sus líneas, unidas). */
export const nombreDe = (b: Element): string => [...b.querySelectorAll(".tb-esf-nom > span:not(.tb-esf-detalle)")].map((t) => t.textContent ?? "").join(" ");

/** Los nombres a la vista del nivel que se ve, en su orden. */
export const nombres = (): string[] => herramientas().map(nombreDe);

/** La herramienta con ese nombre a la vista, o `undefined`. */
export const herramienta = (nombre: string): HTMLButtonElement | undefined => herramientas().find((b) => nombreDe(b) === nombre);

/** Abre las herramientas del gráfico en foco con Intro sobre el paso actual del hilo, como con el teclado. */
export async function abrirHerramientas(): Promise<void> {
  darLugarALaSala();
  const paso = document.querySelector<HTMLElement>(`${CAPA} .tb-esc-hilo-paso[aria-current]`) ?? document.body;
  await act(async () => {
    paso.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  });
  await asentar(3);
}

/**
 * Abre las herramientas y recorre ese camino por los nombres a la vista ("Comparar", "Sexo"): cada uno abre su nivel o
 * hace lo suyo. Una herramienta que no está o está apagada corta el camino con un error que dice cuáles hay.
 */
export async function deLaEsfera(...camino: string[]): Promise<void> {
  if (!document.querySelector(".tb-esf")) await abrirHerramientas();
  for (const nombre of camino) {
    const b = herramienta(nombre);
    if (!b) throw new Error(`no está "${nombre}" entre: ${nombres().join(", ")}`);
    await act(async () => b.click());
    await asentar();
  }
}

/** Cierra las herramientas abiertas, si las hay (Esc hasta el primer nivel y una más). */
export async function cerrarHerramientas(): Promise<void> {
  for (let k = 0; k < 6 && document.querySelector(".tb-esf"); k += 1) {
    const dentro = document.querySelector<HTMLElement>(".tb-esf .tb-esf-item, .tb-esf .tb-esf-centro");
    await act(async () => {
      dentro?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    await asentar(2);
  }
  // La esfera se va al terminar su salida (unos 320 ms): se espera a que se vaya, con tope, para que la prueba no dependa
  // de lo rápida que esté la máquina.
  for (let k = 0; k < 60 && document.querySelector(".tb-esf"); k += 1) await asentar(1);
}

// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ATRIBUTO_LLEGA, observarLlegadas } from "./llegadaDeDatos";

/** Reloj manual: el umbral se mide contra él y no contra el reloj real. */
let t = 0;
const ahora = () => t;
const lote = () => new Promise<void>((r) => setTimeout(r, 0));

let raiz: HTMLDivElement;
let detener: () => void = () => {};

function espera(): HTMLElement {
  const nodo = document.createElement("div");
  nodo.className = "pulso-loading-block pulso-loading-block--inline";
  return nodo;
}

function contenido(n = 1): HTMLElement[] {
  return Array.from({ length: n }, (_, i) => {
    const nodo = document.createElement("section");
    nodo.textContent = `Fila ${i + 1}`;
    return nodo;
  });
}

/** Relevo como lo hace React en un mismo commit: retira la espera y monta el contenido en el mismo padre. */
function relevar(padre: HTMLElement, viejo: Element, nuevos: Element[]) {
  viejo.remove();
  for (const n of nuevos) padre.appendChild(n);
}

beforeEach(() => {
  t = 0;
  raiz = document.createElement("div");
  document.body.appendChild(raiz);
});

afterEach(() => {
  detener();
  detener = () => {};
  raiz.remove();
  vi.useRealTimers();
});

describe("observarLlegadas", () => {
  test("una espera de más de 200 ms reemplazada marca el contenido y lo desmarca al terminar la animación", async () => {
    detener = observarLlegadas(raiz, { ahora });
    const padre = document.createElement("div");
    raiz.appendChild(padre);
    const carga = espera();
    padre.appendChild(carga);
    await lote();
    t = 450;
    const [dato] = contenido();
    relevar(padre, carga, [dato]);
    await lote();
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(true);
    dato.dispatchEvent(new Event("animationend", { bubbles: true }));
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
  });

  test("sin animationend, el respaldo retira la marca", async () => {
    detener = observarLlegadas(raiz, { ahora, respaldoMs: 30 });
    const carga = espera();
    raiz.appendChild(carga);
    await lote();
    t = 300;
    const [dato] = contenido();
    relevar(raiz, carga, [dato]);
    await lote();
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(true);
    // El animationend de un hijo no cuenta como el propio.
    const hijo = document.createElement("span");
    dato.appendChild(hijo);
    hijo.dispatchEvent(new Event("animationend", { bubbles: true }));
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(true);
    await new Promise((r) => setTimeout(r, 50));
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
  });

  test("lo que ya estaba al instalar cuenta desde la instalación", async () => {
    const envoltorio = document.createElement("div");
    envoltorio.setAttribute("data-audit-ready", "false");
    envoltorio.appendChild(espera());
    raiz.appendChild(envoltorio);
    detener = observarLlegadas(raiz, { ahora });
    t = 250;
    const [dato] = contenido();
    relevar(raiz, envoltorio, [dato]);
    await lote();
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(true);
  });

  test("una espera breve no se anima: el dato entra en seco", async () => {
    detener = observarLlegadas(raiz, { ahora });
    const carga = espera();
    raiz.appendChild(carga);
    await lote();
    t = 120;
    const [dato] = contenido();
    relevar(raiz, carga, [dato]);
    await lote();
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
  });

  test("una espera anidada en una vista recién montada también mide su tiempo", async () => {
    detener = observarLlegadas(raiz, { ahora });
    const vista = document.createElement("main");
    const panel = document.createElement("div");
    const silueta = document.createElement("div");
    silueta.className = "pulso-skeleton pulso-skeleton--fila";
    panel.appendChild(silueta);
    vista.appendChild(panel);
    t = 1000;
    raiz.appendChild(vista);
    await lote();
    t = 1100;
    const [rapido] = contenido();
    relevar(panel, silueta, [rapido]);
    await lote();
    expect(rapido.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
  });

  test("mutaciones sin espera retirada no marcan nada", async () => {
    detener = observarLlegadas(raiz, { ahora });
    const viejo = document.createElement("p");
    raiz.appendChild(viejo);
    await lote();
    t = 5000;
    const nuevos = contenido(3);
    relevar(raiz, viejo, nuevos);
    for (const n of contenido(2)) raiz.appendChild(n);
    await lote();
    expect(raiz.querySelectorAll(`[${ATRIBUTO_LLEGA}]`)).toHaveLength(0);
  });

  test("no marca otra espera, ni style, ni el contenido de otro padre", async () => {
    detener = observarLlegadas(raiz, { ahora });
    const padre = document.createElement("div");
    const vecino = document.createElement("div");
    raiz.append(padre, vecino);
    const carga = espera();
    padre.appendChild(carga);
    await lote();
    t = 600;
    const otraEspera = espera();
    const estilo = document.createElement("style");
    const ajeno = document.createElement("p");
    carga.remove();
    padre.append(otraEspera, estilo);
    vecino.appendChild(ajeno);
    await lote();
    expect(otraEspera.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
    expect(estilo.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
    expect(ajeno.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
  });

  test("respeta el tope de elementos por lote", async () => {
    detener = observarLlegadas(raiz, { ahora });
    const carga = espera();
    raiz.appendChild(carga);
    await lote();
    t = 300;
    relevar(raiz, carga, contenido(20));
    await lote();
    expect(raiz.querySelectorAll(`[${ATRIBUTO_LLEGA}]`)).toHaveLength(12);
  });

  test("la limpieza desconecta el observador y retira las marcas pendientes", async () => {
    const parar = observarLlegadas(raiz, { ahora });
    const carga = espera();
    raiz.appendChild(carga);
    await lote();
    t = 300;
    const [dato] = contenido();
    relevar(raiz, carga, [dato]);
    await lote();
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(true);
    parar();
    expect(dato.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);

    const otra = espera();
    raiz.appendChild(otra);
    await lote();
    t = 900;
    const [tarde] = contenido();
    relevar(raiz, otra, [tarde]);
    await lote();
    expect(tarde.hasAttribute(ATRIBUTO_LLEGA)).toBe(false);
  });
});

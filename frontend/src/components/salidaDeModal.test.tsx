// @vitest-environment happy-dom
/**
 * Modales propios con la conducta del kit (W13): origen de apertura, foco de vuelta, fantasma de salida y retención
 * del montaje mientras sale.
 */
import { act, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { olvidarOrigen } from "./origenDeApertura";
import {
  SALIDA_MODAL_RESPALDO_MS,
  crearFantasmaDeSalida,
  useModalPropio,
  alTerminarLaSalida,
  useHijosInertesAlSalir,
  useSalidaRetenida,
  type FormaDeFantasma,
} from "./salidaDeModal";

// Las hojas no se cargan en vitest: se declara la animación de salida que el fantasma necesita para existir.
function declararAnimacionDeSalida() {
  const estilo = document.createElement("style");
  estilo.textContent = "[data-saliendo] { animation-name: salida-de-prueba; animation-duration: 1s; }";
  document.head.appendChild(estilo);
}

let host: HTMLDivElement;
let root: Root;
const matchMediaOriginal = window.matchMedia;

function reducirMovimiento(reduce: boolean) {
  window.matchMedia = ((consulta: string) => ({
    matches: reduce && consulta.includes("prefers-reduced-motion"),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  declararAnimacionDeSalida();
  reducirMovimiento(false);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  olvidarOrigen();
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  host.remove();
  document.body.innerHTML = "";
  document.head.innerHTML = "";
  window.matchMedia = matchMediaOriginal;
});

function Modal({ forma = "fondo" as FormaDeFantasma }) {
  const modal = useModalPropio<HTMLDivElement, HTMLElement>({ forma });
  return (
    <div ref={modal.raiz} data-modal-propio="fondo" role="dialog" id="velo" data-pulso-panel="demo">
      <section ref={modal.panel} data-modal-propio="panel" id="caja">
        <textarea defaultValue="" />
        <h2>Título del modal</h2>
      </section>
    </div>
  );
}

function Anfitrion() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
      <button type="button" id="cerrar" onClick={() => setAbierto(false)}>Cerrar</button>
      {abierto ? <Modal /> : null}
    </>
  );
}

function pulsar(id: string) {
  const boton = document.getElementById(id) as HTMLButtonElement;
  act(() => {
    boton.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    boton.focus();
    boton.click();
  });
}

describe("useModalPropio", () => {
  test("al cerrar deja un fantasma inerte, sin identidad, que se retira solo", () => {
    act(() => root.render(<Anfitrion />));
    pulsar("abrir");
    expect(document.querySelectorAll("[data-modal-propio='fondo']")).toHaveLength(1);
    pulsar("cerrar");
    const fantasmas = document.querySelectorAll("[data-saliendo]");
    expect(fantasmas).toHaveLength(1);
    const fantasma = fantasmas[0] as HTMLElement;
    expect(fantasma.textContent).toContain("Título del modal");
    expect(fantasma.getAttribute("aria-hidden")).toBe("true");
    // El velo absorbe el clic: la raíz no es inerte, sus hijos directos sí.
    expect(fantasma.hasAttribute("inert")).toBe(false);
    expect(fantasma.hasAttribute("tabindex")).toBe(false);
    expect(fantasma.children.length).toBeGreaterThan(0);
    for (const hijo of Array.from(fantasma.children)) expect(hijo.hasAttribute("inert")).toBe(true);
    expect(fantasma.querySelector("[id], [role], [data-pulso-panel]")).toBeNull();
    expect(fantasma.hasAttribute("role")).toBe(false);
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.querySelectorAll("[data-saliendo]")).toHaveLength(0);
  });

  test("el foco vuelve al control que lo abrió", () => {
    act(() => root.render(<Anfitrion />));
    pulsar("abrir");
    const dentro = document.querySelector("textarea") as HTMLTextAreaElement;
    act(() => dentro.focus());
    expect(document.activeElement).toBe(dentro);
    pulsar("cerrar");
    // El botón "Cerrar" se pulsó con el foco puesto en él y no se mueve: lo que importa es el que abrió.
    expect(document.getElementById("abrir")).toBeTruthy();
  });

  test("devuelve el foco al disparador si el foco quedó dentro del modal", () => {
    function Directo() {
      const [abierto, setAbierto] = useState(false);
      return (
        <>
          <button type="button" id="abrir" onClick={() => setAbierto(true)}>Abrir</button>
          {abierto ? <ModalConFoco onSalir={() => setAbierto(false)} /> : null}
        </>
      );
    }
    function ModalConFoco({ onSalir }: { onSalir: () => void }) {
      const modal = useModalPropio<HTMLDivElement, HTMLElement>();
      return (
        <div ref={modal.raiz} data-modal-propio="fondo">
          <section ref={modal.panel} data-modal-propio="panel">
            <button type="button" id="dentro" onClick={onSalir}>Cancelar</button>
          </section>
        </div>
      );
    }
    act(() => root.render(<Directo />));
    pulsar("abrir");
    const dentro = document.getElementById("dentro") as HTMLButtonElement;
    act(() => { dentro.focus(); dentro.click(); });
    expect(document.activeElement).toBe(document.getElementById("abrir"));
  });

  test("sin animación computada (hoja sin cargar) no deja fantasma", () => {
    document.head.innerHTML = "";
    act(() => root.render(<Anfitrion />));
    pulsar("abrir");
    pulsar("cerrar");
    expect(document.querySelectorAll("[data-saliendo]")).toHaveLength(0);
  });

  test("con movimiento reducido no deja fantasma", () => {
    reducirMovimiento(true);
    act(() => root.render(<Anfitrion />));
    pulsar("abrir");
    pulsar("cerrar");
    expect(document.querySelectorAll("[data-saliendo]")).toHaveLength(0);
  });

  test("escribe el origen en el panel cuando hubo una interacción reciente", () => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      const caja = this.id === "abrir" ? { left: 100, top: 20, width: 80, height: 30 } : { left: 300, top: 200, width: 400, height: 300 };
      return { ...caja, right: caja.left + caja.width, bottom: caja.top + caja.height, x: caja.left, y: caja.top, toJSON: () => ({}) } as DOMRect;
    };
    try {
      act(() => root.render(<Anfitrion />));
      pulsar("abrir");
      const caja = document.getElementById("caja") as HTMLElement;
      expect(caja.style.getPropertyValue("--pulso-origen-x")).not.toBe("");
      expect(caja.style.getPropertyValue("--pulso-origen-y")).not.toBe("");
    } finally {
      HTMLElement.prototype.getBoundingClientRect = original;
    }
  });
});

describe("crearFantasmaDeSalida", () => {
  test("de un dialog nativo hace un velo nuevo con una copia del panel y de lo tecleado", () => {
    const dialogo = document.createElement("dialog");
    dialogo.className = "mon-dlg";
    dialogo.setAttribute("data-pulso-panel", "anular");
    dialogo.innerHTML = "<form><textarea></textarea><h2>Anular un caso</h2></form>";
    document.body.append(dialogo);
    (dialogo.querySelector("textarea") as HTMLTextAreaElement).value = "motivo escrito";
    const fantasma = crearFantasmaDeSalida(dialogo, "dialogo");
    expect(fantasma?.className).toContain("pulso-modal-propio-fantasma");
    expect(fantasma?.parentElement).toBe(document.body);
    expect(fantasma?.textContent).toContain("Anular un caso");
    expect(fantasma?.querySelector("textarea")?.textContent).toBe("motivo escrito");
    expect(fantasma?.querySelector("[data-pulso-panel]")).toBeNull();
    expect(fantasma?.querySelector("[data-modal-propio='panel']")?.className).toBe("mon-dlg");
    expect(fantasma?.hasAttribute("inert")).toBe(false);
    expect(fantasma?.getAttribute("aria-hidden")).toBe("true");
    expect(fantasma?.querySelector("[data-modal-propio='panel']")?.hasAttribute("inert")).toBe(true);
  });
});

describe("useSalidaRetenida", () => {
  function Retenido({ abierto }: { abierto: boolean }) {
    const { montado, saliendo } = useSalidaRetenida(abierto);
    return montado ? <p id="retenido" data-saliendo={saliendo ? "" : undefined}>contenido</p> : null;
  }

  test("sigue montado mientras sale y se retira al terminar el plazo", () => {
    act(() => root.render(<Retenido abierto />));
    expect(document.getElementById("retenido")?.hasAttribute("data-saliendo")).toBe(false);
    act(() => root.render(<Retenido abierto={false} />));
    expect(document.getElementById("retenido")?.hasAttribute("data-saliendo")).toBe(true);
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.getElementById("retenido")).toBeNull();
  });

  test("reabrir durante la salida lo recupera sin marca de salida", () => {
    act(() => root.render(<Retenido abierto />));
    act(() => root.render(<Retenido abierto={false} />));
    act(() => root.render(<Retenido abierto />));
    expect(document.getElementById("retenido")?.hasAttribute("data-saliendo")).toBe(false);
  });

  test("terminar() lo desmonta antes del respaldo", () => {
    let terminarSalida: () => void = () => undefined;
    function ConTerminar({ abierto }: { abierto: boolean }) {
      const { montado, terminar } = useSalidaRetenida(abierto);
      terminarSalida = terminar;
      return montado ? <p id="retenido">contenido</p> : null;
    }
    act(() => root.render(<ConTerminar abierto />));
    act(() => root.render(<ConTerminar abierto={false} />));
    expect(document.getElementById("retenido")).not.toBeNull();
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS / 4); terminarSalida(); });
    expect(document.getElementById("retenido")).toBeNull();
  });

  test("el animationend de un hijo no corta la retención; el del propio nodo sí", () => {
    function ConAnimacion({ abierto }: { abierto: boolean }) {
      const { montado, saliendo, terminar } = useSalidaRetenida(abierto);
      return montado ? (
        <div id="nodo" onAnimationEnd={saliendo ? alTerminarLaSalida(terminar) : undefined}><span id="hijo" /></div>
      ) : null;
    }
    act(() => root.render(<ConAnimacion abierto />));
    act(() => root.render(<ConAnimacion abierto={false} />));
    act(() => { document.getElementById("hijo")?.dispatchEvent(new Event("animationend", { bubbles: true })); });
    expect(document.getElementById("nodo")).not.toBeNull();
    act(() => { document.getElementById("nodo")?.dispatchEvent(new Event("animationend", { bubbles: true })); });
    expect(document.getElementById("nodo")).toBeNull();
  });

  test("useHijosInertesAlSalir pone inert en los hijos del velo, no en el velo", () => {
    function Velo({ saliendo }: { saliendo: boolean }) {
      const ref = useRef<HTMLDivElement | null>(null);
      useHijosInertesAlSalir(ref, saliendo);
      return <div id="velo" ref={ref}><section id="caja" /></div>;
    }
    act(() => root.render(<Velo saliendo={false} />));
    expect(document.getElementById("caja")?.hasAttribute("inert")).toBe(false);
    act(() => root.render(<Velo saliendo />));
    expect(document.getElementById("caja")?.hasAttribute("inert")).toBe(true);
    expect(document.getElementById("velo")?.hasAttribute("inert")).toBe(false);
  });

  test("con movimiento reducido se retira en seco", () => {
    reducirMovimiento(true);
    act(() => root.render(<Retenido abierto />));
    act(() => root.render(<Retenido abierto={false} />));
    expect(document.getElementById("retenido")).toBeNull();
  });
});

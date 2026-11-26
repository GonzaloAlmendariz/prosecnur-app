// @vitest-environment happy-dom
/**
 * Con los controles en la esfera de esquina no hay contador: mientras lo hecho en vivo calcula (dos gráficos tardaron
 * de 15 a 20 s en silencio con el estudio real), la esfera lo dice con su arco y el rótulo "Calculando" (D9).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ControlDelVivo, MandosDePresentar } from "../../escenas/fuente";
import { BarraDeSala } from "../BarraDeSala";
import { CLAVE_DE_LOS_CONTROLES } from "../controlesDeSala";

let host: HTMLDivElement;
let root: Root;

const nada = () => undefined;
const mandos = { indice: 7, total: 8, fin: false, rejilla: false, mapa: false, expositor: false, atajos: false, automatica: false, enPausa: false } as unknown as MandosDePresentar;
const control = (calculando: boolean) =>
  ({ calculando, disponible: true, exploracion: { nivel: "escena", puede: { atras: true, rehacer: false }, atras: nada, rehacer: nada, volverAlGuion: nada } }) as unknown as ControlDelVivo;

function pintar(calculando: boolean) {
  act(() => root.render(<BarraDeSala mandos={mandos} alNegro={nada} mas={false} alMas={nada} vivo={{ control: control(calculando) }} />));
}

beforeEach(() => {
  vi.stubGlobal("localStorage", { getItem: (k: string) => (k === CLAVE_DE_LOS_CONTROLES ? "esfera" : null), setItem: nada, removeItem: nada });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe("la esfera de esquina dice cuando calcula", () => {
  it("calculando: el botón queda ocupado, con su arco, y el rótulo se ve y se anuncia", () => {
    pintar(true);
    const boton = host.querySelector(".tb-sala-esquina");
    expect(boton?.getAttribute("aria-busy")).toBe("true");
    expect(boton?.querySelector(".tb-sala-esquina-anillo")).not.toBeNull();
    const estado = host.querySelector('[role="status"]');
    expect(estado?.textContent).toBe("Calculando");
    expect(estado?.hasAttribute("data-visible")).toBe(true);
  });

  it("sin cálculo en curso: ni arco ni rótulo, y la región de estado queda vacía", () => {
    pintar(false);
    const boton = host.querySelector(".tb-sala-esquina");
    expect(boton?.hasAttribute("aria-busy")).toBe(false);
    expect(boton?.querySelector(".tb-sala-esquina-anillo")).toBeNull();
    expect(host.querySelector('[role="status"]')?.textContent).toBe("");
  });
});

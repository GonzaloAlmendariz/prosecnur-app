// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CalcMuestraComponente } from "../../../../api/calcMuestra";
import { useBorradorDeParametros } from "../../general/useBorradorDeParametros";
import { defaultComponente } from "../../sharedCore";
import { useCalcMuestraStore } from "../../store";
import { CampoConUnidad } from "../CampoConUnidad";

let caja: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
});
afterEach(() => { act(() => raiz.unmount()); caja.remove(); });

const campo = () => caja.querySelector("input") as HTMLInputElement;
function escribir(texto: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo(), texto);
    campo().dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const salir = () => act(() => { campo().dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
const boton = (texto: string) => [...caja.querySelectorAll("button")].find((b) => b.textContent?.includes(texto));

describe("CampoConUnidad", () => {
  it("conserva lo escrito y cambia el número solo con el botón", () => {
    const onNumero = vi.fn();
    const onImposible = vi.fn();
    const Vista = () => {
      const [v, setV] = useState(0.8);
      return <CampoConUnidad clave="tasa_respuesta" etiqueta="Tasa" valor={v} onImposible={onImposible} onNumero={(n) => { onNumero(n); setV(n); }} />;
    };
    act(() => raiz.render(<Vista />));
    expect(campo().value).toBe("80");
    escribir("0.6");
    salir();
    expect(campo().value).toBe("0.6");
    expect(onNumero).not.toHaveBeenCalled();
    expect(onImposible).toHaveBeenLastCalledWith(true);
    expect(caja.textContent).toContain("0.6 % es inferior a 1 %");
    act(() => boton("Usar 60 %")!.click());
    expect(campo().value).toBe("60");
    expect(onNumero).toHaveBeenLastCalledWith(0.6);
    expect(onImposible).toHaveBeenLastCalledWith(false);
  });

  it("vaciar el campo y salir recupera el valor vigente", () => {
    act(() => raiz.render(<CampoConUnidad clave="e" etiqueta="Margen" valor={0.05} onNumero={vi.fn()} />));
    escribir("");
    salir();
    expect(campo().value).toBe("5");
  });
});

describe("parámetros con un resultado calculado", () => {
  const calculado = { ...defaultComponente(), id: "c1", resultado: { n_objetivo: 400 } } as CalcMuestraComponente;

  it("el cambio espera a Calcular y volver al mismo valor lo retira", () => {
    useCalcMuestraStore.getState().setBorradorParametros("c1", null);
    const onComponente = vi.fn();
    let b!: ReturnType<typeof useBorradorDeParametros>;
    const Vista = () => { b = useBorradorDeParametros(calculado, onComponente); return null; };
    act(() => raiz.render(<Vista />));
    act(() => b.cambiar({ e: 0.07 }));
    expect(b.pendiente).toBe(true);
    expect(b.comp.parametros.e).toBe(0.07);
    expect(onComponente).not.toHaveBeenCalled();
    act(() => b.cambiar({ e: calculado.parametros.e }));
    expect(b.pendiente).toBe(false);
    act(() => b.cambiar({ e: 0.07 }));
    act(() => b.aplicar());
    expect(onComponente).toHaveBeenCalledWith("c1", { parametros: { e: 0.07 } });
  });
});

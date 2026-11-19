// @vitest-environment happy-dom
/**
 * El pulso de confirmación del soltado: solo la tarjeta que recibió lleva `data-recibio`, se apaga sola y no
 * aparece al cargar ni por un re-render ajeno.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Grupo } from "../../api/codificacion";
import { PanelCodigos } from "./codificar/PanelCodigos";
import { tarjetasDeCodigos } from "./codificar/modeloDeCodificar";
import { DURACION_DEL_PULSO_MS, usePulsoDelReceptor } from "./usePulsoDelReceptor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let pulso: ReturnType<typeof usePulsoDelReceptor>;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const g = (id: string): Grupo => ({ id, codigo: id, etiqueta: `Código ${id}`, respuestas: [], origen: "nuevo" });
const noop = () => undefined;
const ids = ["1", "2", "3"];

function Mesa() {
  pulso = usePulsoDelReceptor();
  const [ajeno, setAjeno] = useState(0);
  return (
    <div data-ajeno={ajeno}>
      <button type="button" data-ajeno-boton onClick={() => setAjeno((n) => n + 1)} />
      <PanelCodigos
        tarjetas={tarjetasDeCodigos(ids.map(g), [])}
        grupos={ids.map(g)}
        respuestas={[]}
        casosConTexto={0}
        permiteVarios={false}
        arrastrando={false}
        receptor={pulso.receptor}
        avisos={new Map()}
        siguiente="9"
        pendientesDeNuevo={null}
        onAbrirNuevo={noop}
        onCrear={noop}
        onCancelarNuevo={noop}
        onCambiar={noop}
        onEliminar={noop}
        onMover={noop}
        onQuitarRespuesta={noop}
        onAgregarRespuesta={noop}
      />
    </div>
  );
}

const conPulso = () => [...host.querySelectorAll("[data-recibio]")].map((n) => n.getAttribute("aria-label"));

describe("pulso del receptor", () => {
  test("al cargar no hay pulso", () => {
    act(() => root.render(<Mesa />));
    expect(conPulso()).toEqual([]);
  });

  test("solo la tarjeta que recibió lleva la marca", () => {
    act(() => root.render(<Mesa />));
    act(() => pulso.marcar("2"));
    expect(conPulso()).toHaveLength(1);
    expect(conPulso()[0]).toContain("Código 2");
  });

  test("se limpia solo a los 600 ms", () => {
    act(() => root.render(<Mesa />));
    act(() => pulso.marcar("2"));
    act(() => { vi.advanceTimersByTime(DURACION_DEL_PULSO_MS - 1); });
    expect(conPulso()).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(1); });
    expect(conPulso()).toEqual([]);
  });

  test("un re-render ajeno no lo repite una vez apagado", () => {
    act(() => root.render(<Mesa />));
    act(() => pulso.marcar("2"));
    act(() => { vi.advanceTimersByTime(DURACION_DEL_PULSO_MS); });
    act(() => { (host.querySelector("[data-ajeno-boton]") as HTMLButtonElement).click(); });
    expect(conPulso()).toEqual([]);
  });

  test("un soltado nuevo reemplaza al anterior y reinicia el plazo", () => {
    act(() => root.render(<Mesa />));
    act(() => pulso.marcar("1"));
    act(() => { vi.advanceTimersByTime(400); });
    act(() => pulso.marcar("3"));
    expect(conPulso()).toHaveLength(1);
    expect(conPulso()[0]).toContain("Código 3");
    act(() => { vi.advanceTimersByTime(400); });
    expect(conPulso()).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(200); });
    expect(conPulso()).toEqual([]);
  });
});

// @vitest-environment happy-dom
// Tomar con el teclado (espacio sobre el asa) monta el fantasma del DragOverlay con la réplica de lo tomado y deja el
// original marcado como hueco; soltar (Escape cancela) retira la marca. Estructura, tira y mazo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../laminas/miniaturas/useMiniaturasLote", () => ({
  useMiniaturasLote: () => ({ entradas: {}, avance: null, reintentar: () => undefined }),
}));
vi.mock("../laminas/reglaPreguntas/useConteoRegla", () => ({
  useConteoRegla: () => ({ conteo: null, cargando: false, error: null, codigo: null }),
}));

import type { Slide, SlideType } from "../../../api/graficos";
import { EstructuraInforme } from "../laminas/EstructuraInforme";
import { construirEstructura } from "../laminas/modeloEstructura";
import { ListaTarjetasMazo } from "../laminas/mazoResumen/ListaTarjetasMazo";
import type { PropuestaMazo } from "../laminas/mazoResumen/modeloMazo";
import { TiraMiniaturas } from "../laminas/TiraMiniaturas";

const s = (id: string, tipo: SlideType, payload: Record<string, unknown> = {}): Slide => ({ id, tipo, payload });
const graf = { graficador: "p_barras_apiladas", args: { var: "P1" } };
const estructura = construirEstructura([
  s("a", "p_slide_portada", { titulo: "Estudio" }),
  s("d", "p_slide_seccion", { titulo: "Perfil" }),
  s("e", "p_slide_1_grafico", { titulo: "Edad.", grafico: graf }),
]);

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.querySelectorAll(".pulso-f6-fantasma").forEach((n) => n.remove()); });

const tecla = (el: Element, key: string, code: string) =>
  act(() => { el.dispatchEvent(new KeyboardEvent("keydown", { key, code, bubbles: true, cancelable: true })); });

/** Espacio sobre el asa: dnd-kit toma la lámina con el sensor de teclado. */
async function tomar(asa: Element) {
  (asa as HTMLElement).focus();
  tecla(asa, " ", "Space");
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
}

const fantasma = () => document.body.querySelector(".pulso-f6-fantasma");

describe("fantasma en las listas ordenables", () => {
  it("Estructura: réplica de la fila en el portal y la fila de origen como hueco", async () => {
    act(() => root.render(<EstructuraInforme estructura={estructura} posicionActiva={1} onSeleccionar={() => undefined} validacion={{}} />));
    expect(fantasma()).toBeNull();
    const asa = host.querySelector('[aria-label="Mover lámina 3: Edad"]')!;
    await tomar(asa);
    const f = fantasma();
    expect(f, "fantasma montado").not.toBeNull();
    expect(f!.className).toContain("is-fila");
    expect(f!.textContent).toContain("Edad.");
    expect(host.contains(f)).toBe(false);
    expect(asa.closest("li")!.className).toContain("is-arrastrando");
    tecla(asa, "Escape", "Escape");
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    expect(asa.closest("li")!.className).not.toContain("is-arrastrando");
  });

  it("tira: réplica de la miniatura y el original como hueco", async () => {
    act(() => root.render(<TiraMiniaturas estructura={estructura} posicionActiva={1} onIr={() => undefined} />));
    const asa = host.querySelector('[aria-label="Mover lámina 3: Edad"]')!;
    await tomar(asa);
    const f = fantasma();
    expect(f).not.toBeNull();
    expect(f!.className).toContain("is-miniatura");
    expect(f!.querySelector(".pulso-f6-miniatura-fantasma")).not.toBeNull();
    expect(asa.closest("li")!.className).toContain("is-arrastrando");
  });

  it("mazo: réplica de la tarjeta y la tarjeta de origen como hueco", async () => {
    const base: PropuestaMazo = {
      id: "panorama", clase: "panorama", tarjeta: "p_slide_1_grafico:panorama", tipo: "p_slide_1_grafico", nombre: "Panorama",
      claseTarjeta: "grafico", publicos: ["docentes"], graficador: "p_panorama", slot: "grafico", args: {}, reglaEnPalabras: "", falta: null,
    };
    act(() => root.render(
      <ListaTarjetasMazo propuestas={[{ ...base, id: "contraste", nombre: "Contraste" }, base]} elegidas={{}} editando={null} miniaturas={{}}
        scope="active" idLateral="lat" onAlternar={() => undefined} onEditar={() => undefined} onOrdenar={() => undefined} />,
    ));
    const asa = host.querySelector('[aria-label="Mover Panorama"]')!;
    await tomar(asa);
    const f = fantasma();
    expect(f).not.toBeNull();
    expect(f!.className).toContain("is-tarjeta");
    expect(f!.textContent).toContain("Panorama");
    expect(asa.closest("li")!.className).toContain("is-arrastrando");
  });
});

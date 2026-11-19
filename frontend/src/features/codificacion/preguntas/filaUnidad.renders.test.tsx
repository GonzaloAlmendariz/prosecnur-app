// @vitest-environment happy-dom
/**
 * Fluidez del arrastre en Preguntas: al cambiar el destino, el cuerpo de las filas que no son ni el destino
 * viejo ni el nuevo no se vuelve a pintar. Se cuenta con una sonda en el estado de cada fila.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DndContext, KeyboardSensor, useSensor, useSensors, type CollisionDetection } from "@dnd-kit/core";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Unidad } from "./modeloUnidades";

const pintadas = vi.hoisted(() => new Map<string, number>());
vi.mock("./EstadoUnidad", () => ({
  EstadoUnidad: ({ unidad }: { unidad: { id: string } }) => {
    pintadas.set(unidad.id, (pintadas.get(unidad.id) ?? 0) + 1);
    return null;
  },
}));

const { ListaUnidades } = await import("./ListaUnidades");
const { armarUnidades, seccionesVisibles } = await import("./modeloUnidades");
const { FORMULARIO } = await import("./unidadesDePrueba");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  pintadas.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const unidades = armarUnidades(FORMULARIO);
const secciones = seccionesVisibles(unidades, "todas", "");
const nada = () => undefined;
const { admiteEmparejar, destinoDeArrastre } = await import("./modeloUnidades");
const sueltas = unidades.filter(admiteEmparejar);

// Dónde cae el puntero lo decide la prueba: happy-dom no mide cajas, así que la colisión se simula.
let sobre: string | null = null;
const colision: CollisionDetection = () => (sobre ? [{ id: sobre }] : []);

function Mesa({ levantada, propio }: { levantada: Unidad | null; propio: number }) {
  const sensores = useSensors(useSensor(KeyboardSensor));
  return (
    <DndContext sensors={sensores} collisionDetection={colision}>
      <div data-propio={propio}>
        <ListaUnidades
          secciones={secciones}
          hayUnidades
          buscando={false}
          seleccion={null}
          ocupada=""
          recienUnida=""
          levantada={levantada}
          onSeleccionar={() => nada()}
          onEmparejar={() => nada()}
          onVerTodas={nada}
        />
      </div>
    </DndContext>
  );
}

const filaDe = (id: string) => host.querySelector(`[data-unidad="${id}"]`) as HTMLElement;
const levantarConTeclado = (id: string) => {
  const asa = filaDe(id).querySelector(".pulso-preg-asa") as HTMLElement;
  act(() => { asa.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true })); });
};

describe("FilaUnidad memo", () => {
  test("hay filas que pueden recibir, para que la prueba mida algo", () => {
    const [origen, a, b] = sueltas;
    expect(sueltas.length).toBeGreaterThanOrEqual(3);
    expect(destinoDeArrastre(origen!, a!)).not.toBeNull();
    expect(destinoDeArrastre(origen!, b!)).not.toBeNull();
  });

  test("pintar la lista otra vez con las mismas props no repinta el cuerpo de ninguna fila", () => {
    act(() => root.render(<Mesa levantada={null} propio={0} />));
    const antes = new Map(pintadas);
    expect(antes.size).toBeGreaterThan(2);
    act(() => root.render(<Mesa levantada={null} propio={1} />));
    expect(pintadas).toEqual(antes);
  });

  test("cambiar el destino enciende la fila nueva y no repinta el cuerpo de ninguna", () => {
    const [origen, a, b] = sueltas as [Unidad, Unidad, Unidad];
    sobre = null;
    act(() => root.render(<Mesa levantada={origen} propio={0} />));
    levantarConTeclado(origen.id);
    const alLevantar = new Map(pintadas);

    sobre = a.id;
    act(() => root.render(<Mesa levantada={origen} propio={1} />));
    expect(filaDe(a.id).hasAttribute("data-sobre")).toBe(true);
    expect(filaDe(b.id).hasAttribute("data-sobre")).toBe(false);
    expect(pintadas).toEqual(alLevantar);

    sobre = b.id;
    act(() => root.render(<Mesa levantada={origen} propio={2} />));
    expect(filaDe(a.id).hasAttribute("data-sobre")).toBe(false);
    expect(filaDe(b.id).hasAttribute("data-sobre")).toBe(true);
    expect(pintadas).toEqual(alLevantar);
  });
});

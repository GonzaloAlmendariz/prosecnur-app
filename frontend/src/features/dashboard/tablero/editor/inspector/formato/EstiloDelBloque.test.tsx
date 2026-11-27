// @vitest-environment happy-dom
/** La sección Estilo de la pestaña Formato: escribe `aspecto.estilo`, y en un texto ofrece el título de sección. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bloqueDePrueba } from "../../../bloques/pruebaDeBloques";
import { useTableroStore } from "../../../estado/useTableroStore";
import { tableroVacio } from "../../../modelo/normalizar";
import type { Bloque, Tablero } from "../../../modelo/tipos";
import { bloqueDeSeccion } from "../../biblioteca/accionesBiblioteca";
import { ENTRADA_DE_SECCION, gruposDeBloques } from "../../biblioteca/modeloBiblioteca";
import { EstiloDelBloque } from "./EstiloDelBloque";
import { conFormatoPegado, copiaDeFormato } from "./modeloFormato";

vi.mock("../../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroResolver: vi.fn(() => new Promise(() => undefined)),
}));

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function montar(b: Bloque) {
  const doc: Tablero = { ...tableroVacio(), paginas: [{ id: "p1", nombre: "Perfil", icono: "", base_datos: null, filtro: null, bloques: [b] }] };
  useTableroStore.setState({ documento: doc, guardado: doc, carga: "listo" });
  act(() => root.render(<Zona />));
}
function Zona() {
  const b = useTableroStore((s) => s.documento!.paginas[0].bloques[0]);
  return <EstiloDelBloque bloque={b} />;
}
const guardado = () => useTableroStore.getState().documento!.paginas[0].bloques[0];
const radio = (nombre: string) => [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => r.textContent?.trim() === nombre);

describe("sección Estilo", () => {
  it("ofrece tarjeta y destacado, y guarda el elegido sin tocar la posición ni la consulta", () => {
    const b = bloqueDePrueba("cifra", {}, { titulo: "Edad" });
    montar(b);
    expect([...host.querySelectorAll('.tablero-seg [role="radio"]')].map((r) => r.textContent?.trim())).toEqual(["Tarjeta", "Destacado"]);
    expect(radio("Tarjeta")?.getAttribute("aria-checked")).toBe("true");
    act(() => radio("Destacado")?.click());
    expect(guardado().aspecto).toEqual({ titulo: "Edad", estilo: "destacado" });
    expect(guardado().posicion).toEqual(b.posicion);
    expect(guardado().consulta).toEqual(b.consulta);
    act(() => radio("Tarjeta")?.click());
    expect(guardado().aspecto).toEqual({ titulo: "Edad" });
  });

  it("un gráfico de una serie ofrece seis muestras de color con nombre, sin color libre, y guarda la elegida", () => {
    montar(bloqueDePrueba("barras", {}, { titulo: "Edad" }));
    const muestras = [...host.querySelectorAll<HTMLButtonElement>(".tablero-muestra")];
    expect(muestras.map((m) => m.getAttribute("aria-label"))).toEqual(["Azul", "Ocre", "Verde azulado", "Violeta", "Mostaza", "Coral"]);
    expect(host.querySelector('input[type="color"]')).toBeNull();
    expect(muestras[0].getAttribute("aria-checked")).toBe("true");
    act(() => muestras[2].click());
    expect(guardado().aspecto).toEqual({ titulo: "Edad", color: 3 });
    act(() => host.querySelectorAll<HTMLButtonElement>(".tablero-muestra")[0].click());
    expect(guardado().aspecto).toEqual({ titulo: "Edad" });
    // Un tipo de varias series no lo ofrece.
    montar(bloqueDePrueba("dona"));
    expect(host.querySelector(".tablero-muestra")).toBeNull();
  });

  it("solo un texto ofrece el título de sección, con un interruptor", () => {
    montar(bloqueDePrueba("cifra"));
    expect(host.querySelector('[role="switch"]')).toBeNull();
    montar({ ...bloqueDePrueba("texto"), consulta: null });
    const interruptor = host.querySelector<HTMLElement>('[role="switch"]');
    expect(host.textContent).toContain("Título de sección");
    act(() => interruptor?.click());
    expect(guardado().aspecto.estilo).toBe("seccion");
    // Como título de sección no hay marco que elegir.
    expect(host.querySelector('[role="radio"]')).toBeNull();
  });
});

describe("el estilo fuera del inspector", () => {
  it("copiar formato lleva el estilo", () => {
    const copia = copiaDeFormato({ titulo: "Edad", estilo: "destacado", color: 4 });
    expect(copia).toEqual({ estilo: "destacado", color: 4 });
    expect(conFormatoPegado({ titulo: "Sexo" }, "barras", copia)).toEqual({ titulo: "Sexo", estilo: "destacado", color: 4 });
  });

  it("la biblioteca ofrece el título de sección junto al texto, y nace a todo el ancho con ese estilo", () => {
    const texto = gruposDeBloques(false, () => true, "").find((g) => g.familia === "Texto")!;
    expect(texto.tipos.map((e) => e.nombre).slice(0, 2)).toEqual(["Texto", "Título de sección"]);
    expect(gruposDeBloques(false, () => true, "seccion").flatMap((g) => g.tipos)).toEqual([ENTRADA_DE_SECCION]);
    const b = bloqueDeSeccion(tableroVacio());
    expect(b).toMatchObject({ tipo: "texto", consulta: null, posicion: { ancho: 12, alto: 2 }, aspecto: { estilo: "seccion" } });
  });
});

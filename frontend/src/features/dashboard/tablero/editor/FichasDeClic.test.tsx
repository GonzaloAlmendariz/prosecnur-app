// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { useTableroStore } from "../estado/useTableroStore";
import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Pagina, Tablero } from "../modelo/tipos";
import { FichasDeClic } from "./FichasDeClic";

const enLugar = (b: Bloque, col: number): Bloque => ({ ...b, posicion: { col, fila: 0, ancho: 4, alto: 4 } });
const origen = enLugar(bloqueDePrueba("barras", { variables: ["sexo"] }, { titulo: "Sexo" }, "o"), 0);
const otro = enLugar(bloqueDePrueba("barras", { variables: ["edu"] }, { titulo: "Educación" }, "d"), 4);
const texto = enLugar({ ...bloqueDePrueba("texto", {}, {}, "t"), consulta: null }, 8);
const pagina: Pagina = { id: "p1", nombre: "P", icono: "", base_datos: null, filtro: null, bloques: [origen, otro, texto] };

function pintar(tablero: Tablero) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(<FichasDeClic origen={tablero.paginas[0].bloques[0]} pagina={tablero.paginas[0]} tablero={tablero} titulo={(b) => String(b.aspecto.titulo ?? b.id)} />));
  return { host, cerrar: () => { act(() => root.unmount()); host.remove(); } };
}

describe("fichas de clic en el lienzo", () => {
  it("una ficha por cada otro bloque con datos; Filtra solo si la pregunta es un filtro", () => {
    const t: Tablero = { ...tableroVacio(), revision: 1, paginas: [pagina] };
    const { host, cerrar } = pintar(t);
    const grupos = host.querySelectorAll("[role='radiogroup']");
    expect(grupos).toHaveLength(1);
    expect(grupos[0].getAttribute("aria-label")).toBe("Clic en Sexo sobre Educación");
    const filtra = [...grupos[0].querySelectorAll("[role='radio']")].find((b) => b.textContent === "Filtra") as HTMLButtonElement;
    expect(filtra.disabled).toBe(true);
    cerrar();
  });

  it("elegir No afecta lo escribe en el bloque de origen", () => {
    const t: Tablero = { ...tableroVacio(), revision: 1, cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} }, paginas: [pagina] };
    useTableroStore.setState({ documento: t, guardado: t, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] } });
    const { host, cerrar } = pintar(t);
    const noAfecta = [...host.querySelectorAll("[role='radio']")].find((b) => b.textContent === "No afecta") as HTMLButtonElement;
    act(() => noAfecta.click());
    expect(useTableroStore.getState().documento?.paginas[0].bloques[0].interaccion).toEqual({ destinos: { d: "ignora" } });
    cerrar();
  });
});

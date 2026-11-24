// @vitest-environment happy-dom
/**
 * Menú del lienzo: una opción apagada sigue en el recorrido del teclado, dice su causa y no hace nada.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tableroVacio } from "../modelo/normalizar";
import type { Pagina } from "../modelo/tipos";
import { MenuFlotante, type GrupoDeMenu } from "./MenuFlotante";
import { MenuPagina } from "./MenuPagina";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
async function montar(nodo: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
  await act(async () => raiz?.render(nodo));
}

afterEach(async () => {
  await act(async () => raiz?.unmount());
  document.body.innerHTML = "";
});

const opciones = () => [...document.querySelectorAll<HTMLButtonElement>("[role='menuitem']")];
const tecla = (key: string) =>
  act(async () => {
    document.querySelector("[role='menu']")?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });

describe("opción apagada", () => {
  it("se enfoca con las flechas, describe su causa y el clic no la ejecuta ni cierra el menú", async () => {
    const borrar = vi.fn();
    const cerrar = vi.fn();
    const grupos: GrupoDeMenu[] = [{ id: "g", opciones: [{ id: "a", texto: "Duplicar", alElegir: vi.fn() }, { id: "b", texto: "Borrar", causa: "El tablero necesita al menos una página.", alElegir: borrar }] }];
    await montar(<MenuFlotante lugar={{ x: 10, y: 10 }} ariaLabel="Página" grupos={grupos} alCerrar={cerrar} />);
    const [primera, apagada] = opciones();
    expect(document.activeElement).toBe(primera);
    await tecla("ArrowDown");
    expect(document.activeElement).toBe(apagada);
    expect(apagada.hasAttribute("disabled")).toBe(false);
    expect(apagada.getAttribute("aria-disabled")).toBe("true");
    const idCausa = apagada.getAttribute("aria-describedby");
    expect(idCausa && document.getElementById(idCausa)?.textContent).toBe("El tablero necesita al menos una página.");
    await act(async () => apagada.click());
    expect(borrar).not.toHaveBeenCalled();
    expect(cerrar).not.toHaveBeenCalled();
    expect(primera.hasAttribute("aria-disabled")).toBe(false);
  });

  it("el foco entra en el menú también cuando la primera opción está apagada", async () => {
    await montar(<MenuFlotante lugar={{ x: 10, y: 10 }} ariaLabel="Página" grupos={[{ id: "g", opciones: [{ id: "a", texto: "Borrar", causa: "Causa." }] }]} alCerrar={vi.fn()} />);
    expect(document.activeElement).toBe(opciones()[0]);
  });
});

describe("menú de la página", () => {
  const pagina: Pagina = { id: "p1", nombre: "Uno", icono: "", base_datos: null, filtro: null, bloques: [] };
  const menu = (paginas: Pagina[]) => (
    <MenuPagina lugar={{ x: 10, y: 10 }} tablero={{ ...tableroVacio(), paginas }} pagina={pagina} fuente={null} alCerrar={vi.fn()} alRenombrar={vi.fn()} alDuplicar={vi.fn()} alBorrar={vi.fn()}
      bases={[{ base_datos: "a", rotulo: "Estudiantes" }, { base_datos: "b", rotulo: "Docentes" }]} baseActual="a" alBasar={vi.fn()} />
  );
  const borrar = () => opciones().find((o) => o.textContent?.startsWith("Borrar"));

  it("la única página no se borra y dice por qué; con dos, se puede", async () => {
    await montar(menu([pagina]));
    expect(borrar()?.textContent).toBe("BorrarEl tablero necesita al menos una página.");
    await act(async () => raiz?.render(menu([pagina, { ...pagina, id: "p2" }])));
    expect(borrar()?.textContent).toBe("Borrar");
    expect(borrar()?.hasAttribute("aria-disabled")).toBe(false);
  });

  it("la base que ya usa la página sale apagada con su causa y la otra se puede elegir", async () => {
    await montar(menu([pagina]));
    await act(async () => opciones().find((o) => o.textContent === "Base de la página")?.click());
    const [, actual, otra] = opciones();
    expect(actual.textContent).toBe("EstudiantesEs la base actual de la página.");
    expect(actual.getAttribute("aria-disabled")).toBe("true");
    expect(otra.textContent).toBe("Docentes");
    expect(otra.hasAttribute("aria-disabled")).toBe(false);
  });
});

// @vitest-environment happy-dom
/**
 * Defecto 8 de la verificación desde el disco (2026-11-25): en "Ajustes" no se veía qué opción estaba elegida ("En barra",
 * "Del recorrido" se leían tenues, como apagadas). Lo elegido lleva un visto y su nombre queda en la tinta de siempre.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { Palette, SlidersHorizontal } from "../../../../vendor/lucide-react";
import { MenuDeMas } from "./MenuDeMas";

it("la opción elegida lleva su visto y las demás no", () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  const grupos = [
    {
      clave: "controles",
      rotulo: "Controles",
      acciones: [
        { clave: "barra", texto: "En barra", Icono: SlidersHorizontal, causa: null, radio: true, pulsada: true, hacer: () => undefined },
        { clave: "esfera", texto: "En esfera", Icono: Palette, causa: null, radio: true, pulsada: false, hacer: () => undefined },
      ],
    },
  ];
  act(() => raiz.render(<MenuDeMas grupos={grupos} etiqueta="Ajustes" lugar="tb-sala-ajustes" alCerrar={() => undefined} />));
  const items = [...host.querySelectorAll<HTMLElement>("[role='menuitemradio']")];
  expect(items.map((b) => [b.textContent, b.getAttribute("aria-checked"), !!b.querySelector(".tb-sala-elegida")])).toEqual([
    ["En barra", "true", true],
    ["En esfera", "false", false],
  ]);
  act(() => raiz.unmount());
  host.remove();
});

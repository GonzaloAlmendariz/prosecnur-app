// C22: la ayuda de atajos lista los del editor de la pestaña activa. En Láminas y Vista general no hay Timeline,
// Canvas, picker (N), ajuste (F) ni zoom: anunciarlos ahí es prometer teclas que no hacen nada.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { atajosDePestana, ShortcutsModal } from "./ShortcutsModal";

const DEL_CLASICO = /Timeline|Canvas|canvas|picker|Zoom|zoom|slide/;
const teclas = (pestana: Parameters<typeof atajosDePestana>[0]) => atajosDePestana(pestana, "Ctrl").map((a) => a.keys.join("+"));

describe("atajosDePestana", () => {
  it("Láminas anuncia J/K, Alt+↑/↓ y «/», y nada del clásico", () => {
    const lista = atajosDePestana("laminas", "Ctrl");
    expect(teclas("laminas")).toEqual(expect.arrayContaining(["J", "K", "/", "Alt+↑", "Alt+↓", "Ctrl+1", "Ctrl+."]));
    expect(teclas("laminas")).not.toEqual(expect.arrayContaining(["N"]));
    expect(teclas("laminas")).not.toContain("F");
    expect(teclas("laminas")).not.toContain("T");
    expect(teclas("laminas")).not.toContain("V");
    expect(lista.map((a) => a.label).join(" ")).not.toMatch(DEL_CLASICO);
  });

  it("Vista general anuncia su recorrido de tarjetas y nada del clásico", () => {
    const lista = atajosDePestana("informe", "⌘");
    expect(lista.map((a) => a.keys.join("+"))).toEqual(expect.arrayContaining(["←+→", "Enter", "⌘+A", "Alt+←+↑", "Supr"]));
    expect(lista.map((a) => a.keys.join("+"))).not.toContain("J");
    expect(lista.map((a) => a.label).join(" ")).not.toMatch(DEL_CLASICO);
  });

  it("todas las pestañas ofrecen deshacer y la ayuda", () => {
    for (const p of ["laminas", "informe", "identidad", "reglas", "word"] as const) {
      expect(teclas(p)).toEqual(expect.arrayContaining(["Ctrl+Z", "?"]));
    }
  });
});

const pintar = (search: string) => renderToStaticMarkup(
  createElement(MemoryRouter, { initialEntries: [`/graficos${search}`] }, createElement(ShortcutsModal, { onClose: () => undefined })),
);

describe("ShortcutsModal", () => {
  it("en Láminas (pestaña por defecto) no pinta los grupos Canvas ni Vista del clásico", () => {
    for (const search of ["", "?pestana=laminas"]) {
      const html = pintar(search);
      expect(html).toContain("Lámina siguiente");
      expect(html).toContain("Buscar una lámina en la Estructura");
      expect(html).not.toMatch(/Modo Timeline|Ajustar canvas|Zoom in/);
    }
  });

  it("un enlace viejo al Editor anterior abre Láminas", () => {
    const html = pintar("?pestana=clasico");
    expect(html).toContain("Lámina siguiente");
    expect(html).not.toContain("Modo Timeline");
  });

  it("en Vista general pinta su recorrido", () => {
    const html = pintar("?pestana=vista-general");
    expect(html).toContain("Abrir la lámina en Láminas");
    expect(html).not.toContain("Modo Timeline");
  });
});

// P1 de la segunda pasada: el modal era un div con capa 100 que la barra del informe tapaba. Monta el Dialog del kit
// (capa modal, animación, Escape y foco de vuelta) y su pie habla en llano.
describe("ShortcutsModal sobre el Dialog del kit", () => {
  it("se dibuja con el marco del kit, no con un div propio", () => {
    const html = pintar("?pestana=laminas");
    expect(html).toContain("pulso-dialog");
    expect(html).toContain('aria-label="Cerrar los atajos de teclado"');
    expect(html).not.toMatch(/z-index:\s*100|rgba\(15, 23, 42/);
  });

  it("el pie dice cuándo no actúan, sin jerga ni raya", () => {
    const html = pintar("?pestana=laminas");
    expect(html).toContain("Mientras escribes en un campo, los atajos no actúan.");
    expect(html).not.toMatch(/textarea|undo nativo|—/);
    expect(html).not.toContain("text-transform:uppercase");
  });

  it("en el Informe la nota del foco va como subtítulo", () => {
    expect(pintar("?pestana=vista-general")).toContain("En el Informe actúan con el foco en una tarjeta.");
    expect(pintar("?pestana=laminas")).not.toContain("con el foco en una tarjeta");
  });
});

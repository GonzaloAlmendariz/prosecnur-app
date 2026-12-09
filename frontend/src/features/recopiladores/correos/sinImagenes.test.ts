// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";

import { aplicarSinImagenes } from "./sinImagenes";

function documento(cuerpo: string): Document {
  return new DOMParser().parseFromString(`<!doctype html><html><body>${cuerpo}</body></html>`, "text/html");
}

describe("vista Sin imágenes", () => {
  it("cambia cada imagen con alt por su texto, con el estilo que el correo le declara, y quita las decorativas", () => {
    const doc = documento(
      '<td><img src="logo.png" width="158" alt="Dirección de Calidad" style="font-family:Arial;font-size:13px;color:#ffffff;"></td>' +
        '<td><img src="onda.png" width="600" alt=""></td>' +
        '<td><a href="#" style="background:#0b1f54">Empezar aquí</a></td>',
    );
    expect(aplicarSinImagenes(doc)).toBe(1);
    const caja = doc.querySelector("[data-pulso-alt]") as HTMLElement;
    expect(caja.textContent).toBe("Dirección de Calidad");
    expect(caja.style.width).toBe("158px");
    expect(caja.style.color).toMatch(/^(#ffffff|rgb\(255, 255, 255\))$/);
    // Las imágenes quedan ocultas (la capa de edición las sigue encontrando).
    const imgs = Array.from(doc.querySelectorAll("img")) as HTMLElement[];
    expect(imgs).toHaveLength(2);
    expect(imgs.every((i) => i.style.display === "none")).toBe(true);
    expect(caja.nextElementSibling).toBe(imgs[0]);
    // El botón no es una imagen: sigue ahí.
    expect(doc.querySelector("a")?.textContent).toBe("Empezar aquí");
  });

  it("un correo sin imágenes no cambia", () => {
    const doc = documento("<p>Hola</p>");
    expect(aplicarSinImagenes(doc)).toBe(0);
    expect(doc.body.innerHTML).toBe("<p>Hola</p>");
  });
});

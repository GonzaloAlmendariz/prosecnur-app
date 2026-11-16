// @vitest-environment happy-dom
import fs from "node:fs";
import path from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccionPrincipal, TARJETA_SECUNDARIA, TarjetaAccionable } from "./TarjetaAccionable";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hoja = fs.readFileSync(path.join(__dirname, "tarjeta-accionable.css"), "utf8");

afterEach(() => {
  document.body.innerHTML = "";
});

describe("TarjetaAccionable", () => {
  it("la raíz no es interactiva y la acción principal es un solo botón con el título", () => {
    const html = renderToStaticMarkup(
      <TarjetaAccionable acciones={<button type="button" aria-label="Más acciones">...</button>}>
        <h3><AccionPrincipal onClick={() => {}}>Barrido</AccionPrincipal></h3>
        <p>2.297 casos</p>
      </TarjetaAccionable>,
    );
    expect(html).toMatch(/^<article class="pulso-tarjeta-accionable pulso-tarjeta-accionable--tarjeta" data-tarjeta-accionable="tarjeta">/);
    expect(html).toContain('<button type="button" class="pulso-tarjeta-accionable__principal">Barrido</button>');
    // La secundaria es hermana de la principal, no hija.
    expect(html).toContain('<div class="pulso-tarjeta-accionable__acciones"><button type="button" aria-label="Más acciones">');
    expect(html.match(/<button/g)).toHaveLength(2);
  });

  it("con to navega con un enlace y con href abre un destino externo", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TarjetaAccionable as="li" variante="fila"><AccionPrincipal to="/monitoreo">Monitoreo</AccionPrincipal></TarjetaAccionable>
        <TarjetaAccionable><AccionPrincipal href="https://example.org" target="_blank" rel="noreferrer">Hoja</AccionPrincipal></TarjetaAccionable>
      </MemoryRouter>,
    );
    expect(html).toContain('<li class="pulso-tarjeta-accionable pulso-tarjeta-accionable--fila" data-tarjeta-accionable="fila"><a class="pulso-tarjeta-accionable__principal" href="/monitoreo">Monitoreo</a></li>');
    expect(html).toContain('<a class="pulso-tarjeta-accionable__principal" href="https://example.org" target="_blank" rel="noreferrer">Hoja</a>');
  });

  it("el clic en la acción principal la dispara y el de la secundaria no la arrastra", async () => {
    const abrir = vi.fn();
    const quitar = vi.fn();
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(
        <TarjetaAccionable acciones={<button type="button" className={TARJETA_SECUNDARIA} onClick={quitar}>Quitar</button>}>
          <AccionPrincipal onClick={abrir}>Proyecto</AccionPrincipal>
        </TarjetaAccionable>,
      );
    });
    const [principal, secundaria] = [...host.querySelectorAll("button")];
    await act(async () => { principal.click(); });
    await act(async () => { secundaria.click(); });
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(quitar).toHaveBeenCalledTimes(1);
    await act(async () => { root.unmount(); });
  });

  it("la hoja estira la acción, pinta los estados en la tarjeta y respeta el movimiento reducido", () => {
    expect(hoja).toMatch(/\.pulso-tarjeta-accionable__principal::after\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;/);
    expect(hoja).toMatch(/\.pulso-tarjeta-accionable:has\(\.pulso-tarjeta-accionable__principal:focus-visible\)\s*\{\s*outline:\s*var\(--mov-foco\)/);
    expect(hoja).toContain("transform: translateY(var(--mov-hover-lift));");
    expect(hoja).toContain("transform: scale(var(--mov-press-tarjeta));");
    expect(hoja).toMatch(/@media \(hover: hover\) and \(pointer: fine\)/);
    expect(hoja).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(hoja).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });
});

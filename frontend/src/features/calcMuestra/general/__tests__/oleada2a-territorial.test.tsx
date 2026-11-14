// @vitest-environment happy-dom
/**
 * Etapa 2 del plan de maquetas (oleada 2, línea A): la entrega territorial
 * lleva la línea del tipo fijado, la cabecera de la pestaña, el recorrido en
 * cuatro tarjetas (grupo `equal`) y los estados leyendo, error y sin tipo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { normalizarPlannerModos } from "../../../../api/planner";
import { estadoEntregaTerritorial } from "../entregaTerritorial";
import { EntregaTerritorial } from "../TerritorialHandoff";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let ubicacion = "";
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function Ubicacion() {
  const location = useLocation();
  ubicacion = `${location.pathname}${location.search}`;
  return null;
}

const modosTerritorial = (origen: "declarado" | "deducido", seleccion: "ump_aleatoria" | "conveniencia" = "ump_aleatoria") =>
  normalizarPlannerModos({ perfiles: ["territorial"], territorial: { seleccion }, origen, revision: 1 });

describe("estadoEntregaTerritorial", () => {
  it("leyendo mientras no hay respuesta, error si falló", () => {
    expect(estadoEntregaTerritorial(null, null)).toEqual({ clave: "leyendo" });
    expect(estadoEntregaTerritorial(null, "Sin conexión")).toEqual({ clave: "error", mensaje: "Sin conexión" });
  });

  it("el tipo declarado en la Ficha se nombra con su rótulo", () => {
    expect(estadoEntregaTerritorial(modosTerritorial("declarado"), null)).toEqual({ clave: "listo", tipo: "Territorial aleatorio" });
    expect(estadoEntregaTerritorial(modosTerritorial("declarado", "conveniencia"), null)).toEqual({ clave: "listo", tipo: "Territorial por cuotas" });
  });

  it("un tipo deducido de los módulos no está fijado en la Ficha", () => {
    expect(estadoEntregaTerritorial(modosTerritorial("deducido"), null)).toEqual({ clave: "sin-tipo" });
    expect(estadoEntregaTerritorial(normalizarPlannerModos({ perfiles: [], origen: "declarado" }), null)).toEqual({ clave: "sin-tipo" });
  });
});

function montar(estado: Parameters<typeof EntregaTerritorial>[0]["estado"], onReintentar = vi.fn(), onOpen = vi.fn()) {
  act(() => root.render(
    <MemoryRouter initialEntries={["/calc-muestra?modo=territorial-handoff"]}>
      <EntregaTerritorial estado={estado} onOpen={onOpen} onReintentar={onReintentar} />
      <Ubicacion />
    </MemoryRouter>,
  ));
  return { onReintentar, onOpen };
}

const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

describe("EntregaTerritorial", () => {
  it("con el tipo fijado: línea, cabecera de pestaña, cuatro tarjetas y Hojas de ruta en minúscula", () => {
    const { onOpen } = montar({ clave: "listo", tipo: "Territorial aleatorio" });
    const texto = host.textContent ?? "";
    expect(texto).toContain("Tipo fijado en la Ficha del estudio: Territorial aleatorio.");
    expect(texto).toContain("Zonas, rutas y viviendas se resuelven en Hojas de ruta");
    expect(texto).toContain("Diseño de rutas, pestaña 1 de 1");
    expect(texto).toContain("El territorial aleatorio se diseña en Hojas de ruta");
    expect(texto).not.toMatch(/Hojas de Ruta/);
    expect(texto).not.toContain("—");
    // El párrafo largo se reemplazó por el recorrido.
    expect(texto).not.toContain("Cálculo de muestra cubre todo menos");

    const grupo = host.querySelector('[data-qa-geometry-group="calc-muestra/territorial-recorrido"]');
    expect(grupo?.getAttribute("data-qa-geometry-contract")).toBe("equal");
    const tarjetas = [...(grupo?.querySelectorAll("[data-qa-geometry-member]") ?? [])];
    expect(tarjetas.map((t) => t.textContent)).toEqual([
      "Hojas de rutaZonasmarco cartográfico",
      "Hojas de rutaManzanasselección aleatoria",
      "Hojas de rutaViviendastitulares y reemplazos",
      "Material y MonitoreoCamporutas y seguimiento",
    ]);
    expect(tarjetas[3].getAttribute("data-destacada")).toBe("true");
    expect(host.querySelector(".cmv2-handoff-icon .lucide-send")).not.toBeNull();
    expect(host.querySelector(".lucide-map-pinned")).toBeNull();
    expect(host.querySelector("[data-audit-ready]")?.getAttribute("data-audit-ready")).toBe("true");

    act(() => boton("Abrir Hojas de ruta")?.click());
    expect(onOpen).toHaveBeenCalledTimes(1);
    act(() => boton("Cambiar el tipo en la Ficha del estudio")?.click());
    expect(new URL(ubicacion, "http://x").searchParams.get("panel")).toBe("estudio");
  });

  it("leyendo: lo dice y no marca la vista como lista", () => {
    montar({ clave: "leyendo" });
    expect(host.textContent).toContain("Leyendo el tipo del estudio");
    expect(host.querySelector("[data-audit-ready]")?.getAttribute("data-audit-ready")).toBe("false");
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(boton("Abrir Hojas de ruta")).toBeUndefined();
  });

  it("error: dice la causa y Reintentar vuelve a pedir el tipo", () => {
    const { onReintentar } = montar({ clave: "error", mensaje: "El servidor no respondió." });
    expect(host.textContent).toContain("No se pudo leer el tipo del estudio");
    expect(host.textContent).toContain("El servidor no respondió.");
    act(() => boton("Reintentar")?.click());
    expect(onReintentar).toHaveBeenCalledTimes(1);
  });

  it("sin tipo: Ir a la Ficha abre la Ficha del estudio", () => {
    montar({ clave: "sin-tipo" });
    expect(host.textContent).toContain("El tipo del estudio no está declarado");
    expect(host.textContent).not.toContain("Tipo fijado");
    expect(host.querySelector("[data-audit-ready]")?.getAttribute("data-audit-ready")).toBe("vacio:sin-tipo");
    act(() => boton("Ir a la Ficha")?.click());
    expect(new URL(ubicacion, "http://x").searchParams.get("panel")).toBe("estudio");
  });
});

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { destinoEnMonitoreo } from "./destinoEnMonitoreo";

describe("destinoEnMonitoreo", () => {
  it("lee el rótulo de sección y pestaña y arma la dirección del modo", () => {
    expect(destinoEnMonitoreo("telefonico", "Control › Supervisión")).toBe("/monitoreo?modo=telefonico&seccion=control&pestana=supervision");
    expect(destinoEnMonitoreo("territorial", "Modelo › Metas y muestra")).toBe("/monitoreo?modo=territorial&seccion=modelo&pestana=metas");
    expect(destinoEnMonitoreo("aulas", "Insumos › Fuentes, Entrega de Material")).toBe("/monitoreo?modo=aulas&seccion=insumos&pestana=fuentes");
    expect(destinoEnMonitoreo("aulas", "Control")).toBe("/monitoreo?modo=aulas&seccion=control");
  });

  it("no inventa un destino que Monitoreo no tiene", () => {
    // El correo decía "Avance › Correo", que no existe: la pestaña Correo está en Control.
    expect(destinoEnMonitoreo("acreditacion", "Avance › Correo")).toBeNull();
    expect(destinoEnMonitoreo("acreditacion", "Control › Correo")).toBe("/monitoreo?modo=acreditacion&seccion=control&pestana=correo");
    expect(destinoEnMonitoreo("aulas", "Sala › Nada")).toBeNull();
  });
});

describe("contrato: cada lugar que nombra el Traspaso existe en Monitoreo", () => {
  // Se leen los rótulos tal como están escritos en los armadores de filas: un rótulo viejo (como el "Avance ›
  // Correo" que tuvo el correo) deja de existir en Monitoreo y este test lo pone en rojo.
  const fuentes = ["filasDelTraspaso.ts", "../telefonica/filasDelTraspasoTelefonico.ts"]
    .map((f) => readFileSync(fileURLToPath(new URL(f, import.meta.url)), "utf8"))
    .join("\n");
  const rotulos = [...new Set([...fuentes.matchAll(/"((?:Insumos|Modelo|Control|Avance)(?: › [^",]+)?)(?:, [^"]*)?"/g)].map((m) => m[1]))];
  const MODOS = ["aulas", "acreditacion", "territorial", "telefonico"] as const;

  it("encuentra los rótulos", () => {
    expect(rotulos).toEqual(expect.arrayContaining(["Control › Correo", "Control › Supervisión", "Insumos › Fuentes", "Modelo › Cuotas"]));
  });

  for (const rotulo of rotulos) {
    it(rotulo, () => {
      expect(MODOS.some((modo) => destinoEnMonitoreo(modo, rotulo) !== null)).toBe(true);
    });
  }
});

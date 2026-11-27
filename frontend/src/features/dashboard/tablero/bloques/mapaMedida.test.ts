/**
 * Segunda prueba con un estudio real (2026-11-25): el conmutador del mapa de resultado se llamaba distinto según el
 * ancho del bloque ("Por departamento de nacimiento" en dos tercios y "Resultado" en mitad), porque nombraba la
 * pregunta con el recorte que alcanzaba. El conmutador nombra la medida, igual en cualquier ancho: "Casos" y
 * "Porcentaje" (o "Promedio").
 */
import { expect, it } from "vitest";
import { rotuloDeLaMedida } from "./Mapa";

it("un solo nombre por medida, sin depender del título ni del ancho", () => {
  expect(rotuloDeLaMedida({ tipo: "codigo", codigo: "1" })).toBe("Porcentaje");
  expect(rotuloDeLaMedida({ tipo: "promedio", codigo: "promedio" })).toBe("Promedio");
  expect(rotuloDeLaMedida(null)).toBe("Porcentaje");
});

it("en la lista del mapa al lado, una fila crece con su nombre (de 30 a 46 px): no tiene tope de alto que la monte sobre la siguiente", async () => {
  const { readFileSync } = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const filas = [...hoja.matchAll(/\.tb-mapa\[data-lado="si"\] \.tb-mapa-numeros > li \{([^}]*)\}/g)].map((m) => m[1]).join(" ");
  expect(filas).not.toMatch(/max-height:\s*\d/);
  expect(filas).toMatch(/min-height:\s*clamp\(30px,[^;]*46px\)/);
});

it("un área de base pequeña dice sus casos en la lista, no un porcentaje que se lee como resultado", async () => {
  const { cifraEnLaLista, textoDeBasesPequenas } = await import("./Mapa");
  expect(cifraEnLaLista(true, 1, "100.0 %")).toBe("1 caso");
  expect(cifraEnLaLista(true, 12, "41.7 %")).toBe("12 casos");
  expect(cifraEnLaLista(false, 400, "41.7 %")).toBe("41.7 %");
  expect(cifraEnLaLista(true, null, "41.7 %")).toBe("41.7 %");
  // Casi todas las áreas de base pequeña: la leyenda lo dice con la cuenta.
  expect(textoDeBasesPequenas(22, 23, 30)).toBe("22 de 23 áreas con menos de 30 casos");
  expect(textoDeBasesPequenas(2, 23, 30)).toBe("Base reducida (menos de 30 casos)");
});

import { describe, expect, it } from "vitest";
import type { IndiceDelPaquete } from "../features/dashboard/tablero/modelo/tipos";
import { compararDelIndice, leerCompararDeDireccion, rutaDeCompararPagina } from "./compararDelPaquete";
import { escribirDireccion } from "./VisorApp";

const indice = (rutas: string[]): IndiceDelPaquete =>
  ({ archivos: rutas.map((ruta) => ({ ruta, clase: ruta.startsWith("datos/_comparar/") ? "comparar" : "datos", bytes: 10 })) }) as unknown as IndiceDelPaquete;

describe("Comparar por en el tablero publicado", () => {
  it("la ruta es la de R, con el nombre en segmento estable", () => {
    expect(rutaDeCompararPagina("p1", "E2_sex")).toBe("datos/_comparar/p1+E2_sex.json");
    expect(rutaDeCompararPagina("p1", "año")).toBe("datos/_comparar/p1+a~C3~B1o.json");
  });

  it("las preguntas que se ofrecen salen de los archivos del índice, con sus páginas", () => {
    const m = compararDelIndice(indice(["datos/p1/todos.json", "datos/p1/E2_sex=1.json", "datos/_comparar/p1+E2_sex.json", "datos/_comparar/p2+E2_sex.json", "datos/_comparar/p2+a~C3~B1o.json", "datos/_comparar/p1+E2_sex.js"]));
    expect([...m.keys()].sort()).toEqual(["año", "E2_sex"].sort());
    expect([...(m.get("E2_sex") ?? [])].sort()).toEqual(["p1", "p2"]);
    expect([...(m.get("año") ?? [])]).toEqual(["p2"]);
  });

  it("un paquete sin esos archivos o sin índice no ofrece nada", () => {
    expect(compararDelIndice(indice(["datos/p1/todos.json"])).size).toBe(0);
    expect(compararDelIndice(null).size).toBe(0);
  });

  it("la dirección lee y escribe comparar=<variable>", () => {
    expect(leerCompararDeDireccion("?pagina=p1&comparar=E2_sex")).toBe("E2_sex");
    expect(leerCompararDeDireccion("?pagina=p1")).toBeNull();
    expect(escribirDireccion("p1", [], null, "E2_sex")).toBe("?pagina=p1&comparar=E2_sex");
    expect(escribirDireccion("p1", [])).toBe("?pagina=p1");
  });
});

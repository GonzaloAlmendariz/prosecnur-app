import { describe, expect, it } from "vitest";

import { parsearDireccion } from "../../../../lib/navegacion/direccion";
import { tableroVacio } from "../modelo/normalizar";
import { agregarPagina } from "../modelo/operaciones";
import type { Pagina } from "../modelo/tipos";
import { resolverPagina } from "./pestanasTablero";

const pagina = (id: string): Pagina => ({ id, nombre: id, icono: "", base_datos: null, filtro: null, bloques: [] });
const tablero = { ...tableroVacio(), paginas: [pagina("p1"), pagina("p2")] };

describe("resolverPagina", () => {
  it("abre la página que nombra la dirección por su id", () => {
    expect(resolverPagina(tablero, "p2")).toEqual({ pagina: tablero.paginas[1], retirada: false });
  });

  it("sin pestaña abre la primera, sin aviso", () => {
    expect(resolverPagina(tablero, null)).toEqual({ pagina: tablero.paginas[0], retirada: false });
  });

  it("una página que ya no existe abre la primera y lo marca para decirlo en pantalla", () => {
    expect(resolverPagina(tablero, "p9")).toEqual({ pagina: tablero.paginas[0], retirada: true });
  });

  it("un tablero sin páginas no abre ninguna ni marca retiro", () => {
    expect(resolverPagina(tableroVacio(), "p1")).toEqual({ pagina: null, retirada: false });
  });
});

describe("ids de página que pasan por la dirección (QA de E2, G1)", () => {
  const pestanaDe = (id: string) => parsearDireccion("/tablero", `?seccion=diseno&pestana=${encodeURIComponent(id)}`)?.pestana ?? null;

  it("una página nueva se abre después de escribir su id en la dirección", () => {
    const { documento, id } = agregarPagina({ ...tableroVacio(), paginas: [pagina("p1")] });
    expect(resolverPagina(documento, pestanaDe(id))).toEqual({ pagina: documento.paginas[1], retirada: false });
  });

  it("un documento guardado con guion bajo o mayúsculas en el id también abre", () => {
    const t = { ...tableroVacio(), paginas: [pagina("p1"), pagina("p_Panorama_2")] };
    expect(resolverPagina(t, pestanaDe("p_Panorama_2")).pagina?.id).toBe("p_Panorama_2");
  });
});

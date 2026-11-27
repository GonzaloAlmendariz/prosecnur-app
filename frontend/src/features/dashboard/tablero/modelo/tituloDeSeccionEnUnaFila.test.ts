/**
 * Título de sección en una fila (decisión de Gonzalo, 2026-11-27): bajo el filete quedaban unos 40 px hasta las
 * tarjetas y el manual pide 16. El título nace con una fila de alto y ese es su mínimo; las filas de la rejilla no
 * cambian. El contenido se apoya al pie de su celda (`bloques/manual.css`, que vigila `detallesDelManual.test.tsx`).
 */
import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { tiradorConLimites } from "../editor/limites/limitesDelTirador";
import { minimoDelBloque } from "../editor/acomodar/modeloAcomodo";
import { posicionPedida } from "../editor/inspector/formato/modeloFormato";
import { CATALOGO } from "./catalogo";
import { tamanoMinimoDelBloque } from "./capacidadDeTipos";
import { TAMANO_DE_SECCION } from "./estiloDeBloque";
import { tamanoConAsa } from "./operaciones";
import type { Bloque } from "./tipos";

const conAlto = (aspecto: Bloque["aspecto"], alto: number): Bloque => {
  const b = bloqueDePrueba("texto", {}, aspecto);
  return { ...b, consulta: null, posicion: { col: 0, fila: 3, ancho: 12, alto } };
};
const seccion = (alto: number): Bloque => conAlto({ estilo: "seccion", titulo: "Perfil" }, alto);
const texto = (alto: number): Bloque => conAlto({ titulo: "Nota" }, alto);

describe("título de sección en una fila", () => {
  it("nace con una fila de alto, a todo el ancho", () => {
    expect(TAMANO_DE_SECCION).toEqual({ ancho: 12, alto: 1 });
  });

  it("su mínimo es una fila; el de un texto común no cambia", () => {
    expect(tamanoMinimoDelBloque(seccion(2)).alto).toBe(1);
    expect(minimoDelBloque(seccion(2)).alto).toBe(1);
    expect(tamanoMinimoDelBloque(texto(3)).alto).toBe(CATALOGO.texto.minAlto);
    expect(CATALOGO.texto.minAlto).toBeGreaterThan(1);
  });

  it("el tirador, el asa y el campo Alto lo dejan en una fila", () => {
    // El tirador deja bajar a una fila sin frase; un texto común se detiene en su mínimo.
    expect(tiradorConLimites(seccion(2), "s", 0, -1)).toEqual({ dc: 0, df: -1, alternativa: null, pista: null });
    expect(3 + tiradorConLimites(texto(3), "s", 0, -2).df).toBe(CATALOGO.texto.minAlto);
    expect(tamanoConAsa(seccion(2), "s", 0, -3).alto).toBe(1);
    expect(posicionPedida("texto", seccion(2).posicion, { alto: 1 }, seccion(2).aspecto).alto).toBe(1);
    expect(posicionPedida("texto", texto(3).posicion, { alto: 1 }, texto(3).aspecto).alto).toBe(CATALOGO.texto.minAlto);
  });
});

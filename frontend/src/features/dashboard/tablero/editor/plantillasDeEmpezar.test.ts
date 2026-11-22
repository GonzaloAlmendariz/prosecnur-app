import { describe, expect, it } from "vitest";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Pagina, Tablero } from "../modelo/tipos";
import {
  CATALOGO_DE_PLANTILLAS,
  armarAutomaticamente,
  esquemaDePagina,
  plantillasDisponibles,
  plantillasParaArmar,
  resumenDelArmado,
  textoDelResumen,
} from "./plantillasDeEmpezar";

function bloque(id: string, tipo: Bloque["tipo"], col: number, fila: number, ancho: number, alto: number): Bloque {
  return { id, tipo, posicion: { col, fila, ancho, alto }, consulta: null, aspecto: {}, interaccion: {}, animacion: {} };
}

function pagina(id: string, bloques: Bloque[]): Pagina {
  return { id, nombre: id, icono: "", filtro: null, bloques };
}

function tablero(paginas: Pagina[], revision = 4): Tablero {
  return { ...tableroVacio(), revision, paginas };
}

describe("plantillas de Empezar", () => {
  it("el catálogo nombra las cinco plantillas en el orden del diseño", () => {
    expect(CATALOGO_DE_PLANTILLAS.map((p) => p.nombre)).toEqual([
      "Panorama",
      "Preguntas",
      "Comparaciones",
      "Perfil de la muestra",
      "En blanco",
    ]);
  });

  it("solo se ven las plantillas que el motor sabe armar", () => {
    expect(plantillasDisponibles(["panorama", "blanco"]).map((p) => p.clave)).toEqual(["panorama", "blanco"]);
    expect(plantillasDisponibles(["blanco", "perfil", "panorama"]).map((p) => p.clave)).toEqual(["panorama", "perfil", "blanco"]);
    // Una clave que el catálogo no conoce no inventa tarjeta.
    expect(plantillasDisponibles(["panorama", "otra"]).map((p) => p.clave)).toEqual(["panorama"]);
  });

  it("armar automáticamente exige al menos dos plantillas con contenido", () => {
    expect(plantillasParaArmar(["panorama", "blanco"])).toEqual([]);
    expect(plantillasParaArmar(["panorama", "preguntas", "blanco"])).toEqual(["panorama", "preguntas"]);
  });

  it("resume páginas y bloques con concordancia de número", () => {
    const doc = tablero([pagina("p1", [bloque("a", "cifra", 0, 0, 3, 2), bloque("b", "barras", 3, 0, 9, 4)]), pagina("p2", [bloque("c", "tabla", 0, 0, 12, 4)])]);
    expect(resumenDelArmado(doc)).toEqual({ paginas: 2, bloques: 3 });
    expect(textoDelResumen({ paginas: 2, bloques: 3 })).toBe("2 páginas, 3 bloques");
    expect(textoDelResumen({ paginas: 1, bloques: 1 })).toBe("1 página, 1 bloque");
    expect(textoDelResumen({ paginas: 1, bloques: 0 })).toBe("1 página, sin bloques");
  });

  it("el esquema ubica cada bloque en proporción a la rejilla y nombra su figura", () => {
    const esquema = esquemaDePagina(pagina("p1", [bloque("a", "cifra", 0, 0, 3, 2), bloque("b", "barras", 3, 0, 9, 4), bloque("c", "cruce", 0, 4, 12, 4)]));
    expect(esquema.filas).toBe(8);
    expect(esquema.bloques).toEqual([
      { id: "a", figura: "cifra", x: 0, y: 0, ancho: 25, alto: 25 },
      { id: "b", figura: "barras", x: 25, y: 0, ancho: 75, alto: 50 },
      { id: "c", figura: "tabla", x: 0, y: 50, ancho: 100, alto: 50 },
    ]);
    expect(esquemaDePagina(pagina("vacia", [])).bloques).toEqual([]);
  });

  it("armar automáticamente junta las páginas sin repetir ids y conserva la revisión vigente", () => {
    const a = tablero([pagina("p1", [bloque("b1", "cifra", 0, 0, 3, 2)])], 7);
    const b = tablero([pagina("p1", [bloque("b1", "barras", 0, 0, 6, 4)]), pagina("p2", [])], 7);
    const junto = armarAutomaticamente([a, b]);
    expect(junto.revision).toBe(7);
    expect(junto.paginas.map((p) => p.id)).toEqual(["p1", "p1-2", "p2"]);
    const idsDeBloque = junto.paginas.flatMap((p) => p.bloques.map((x) => x.id));
    expect(new Set(idsDeBloque).size).toBe(idsDeBloque.length);
    expect(() => armarAutomaticamente([])).toThrow();
  });
});

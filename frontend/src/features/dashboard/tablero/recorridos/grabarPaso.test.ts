import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import type { Pagina } from "../modelo/tipos";
import { bloqueQueSeGraba, maquetaParaBloque, pasosGrabados } from "./grabarPaso";
import type { DatosParaProponer } from "./laminasDePartida";
import { tableroDePrueba } from "./recorridosDePrueba";

const t = tableroDePrueba();
const panorama = t.paginas[0];
const datos: DatosParaProponer = {
  categorias: (v) => (v === "E2_sex" ? [{ codigo: "1", etiqueta: "Hombre" }, { codigo: "2", etiqueta: "Mujer" }] : []),
  seccion: () => null,
};

describe("Grabar paso", () => {
  it("la maqueta sale del bloque elegido", () => {
    const de = (id: string) => maquetaParaBloque(panorama.bloques.find((b) => b.id === id)!);
    expect(de("b_mapa")).toBe("mapa");
    expect(de("b_cifras")).toBe("tres-cifras");
    expect(de("b_confianza")).toBe("grafico");
  });

  it("graba el bloque elegido con el filtro de la vista previa, y el titular lo nombra", () => {
    const [p, ...resto] = pasosGrabados(t, panorama, [{ variable: "E2_sex", codigo: "2" }], "b_confianza", datos);
    expect(resto).toEqual([]);
    expect(p).toMatchObject({ maqueta: "grafico", pagina: "p_panorama", foco: "b_confianza", filtro: [{ variable: "E2_sex", codigo: "2" }] });
    expect(p.titular).toContain("Mujer");
  });

  it("sin bloque elegido toma el primer gráfico de la página y deja fuera un filtro que el tablero no declara", () => {
    expect(bloqueQueSeGraba(panorama, null)?.id).toBe("b_sexo");
    const [p] = pasosGrabados(t, panorama, [{ variable: "P_no_declarada", codigo: "1" }], null, datos);
    expect(p.filtro).toEqual([]);
  });

  it("una página sin bloques que calcen deja un separador con su nombre", () => {
    const vacia: Pagina = { id: "p_x", nombre: "Notas", icono: "", base_datos: null, filtro: null, bloques: [] };
    const [p] = pasosGrabados({ ...t, paginas: [...t.paginas, vacia] }, vacia, [], null, datos);
    expect(p).toMatchObject({ maqueta: "separador", titular: "Notas" });
  });

  it("una escala de más de diez preguntas se graba en dos láminas (W21)", () => {
    const variables = Array.from({ length: 12 }, (_, i) => `A${i + 1}`);
    const escala = bloqueDePrueba("escala", { variables }, { titulo: "Actitudes" }, "b_escala");
    const pagina: Pagina = { ...panorama, bloques: [...panorama.bloques, escala] };
    const t2 = { ...t, paginas: [pagina, ...t.paginas.slice(1)] };
    const pasos = pasosGrabados(t2, pagina, [], "b_escala", datos, () => "s-dos");
    expect(pasos.map((p) => p.tramo)).toEqual([[0, 6], [6, 12]]);
    expect(pasos.map((p) => p.titular)).toEqual(["Actitudes (1 de 2)", "Actitudes (2 de 2)"]);
    expect(pasos[1].id).toBe("s-dos");
  });
});

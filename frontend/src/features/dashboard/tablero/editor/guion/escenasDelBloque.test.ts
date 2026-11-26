import { describe, expect, it } from "vitest";

import { tableroDePrueba } from "../../recorridos/recorridosDePrueba";
import { avisoDeCambioCitado, escenasQueMuestran, firmaDeLoCitado, nombreDeLaMarca, porRecorrido, textoDeLaMarca, textoDeLaOpcion } from "./escenasDelBloque";

const t = tableroDePrueba();

describe("las escenas que muestran un bloque", () => {
  it("encuentra cada escena que lo enciende, con su número en el recorrido", () => {
    const escenas = escenasQueMuestran(t, "b_cifras");
    expect(escenas.map((e) => [e.escena, e.numero])).toEqual([["e_uno_ancho", 4], ["e_tres_fila", 10], ["e_cuatro_rejilla", 11]]);
    expect(escenas[0]).toMatchObject({ recorrido: "r_gerencia", nombre: "Para la gerencia", titular: "Mujeres entrevistadas" });
  });

  it("un bloque que ninguna escena muestra no tiene escenas", () => {
    expect(escenasQueMuestran(t, "b_legitimidad")).toEqual([]);
  });

  it("agrupa por recorrido en el orden del tablero", () => {
    const otro = { ...t.recorridos[0], id: "r_otro", nombre: "  ", pasos: t.recorridos[0].pasos.slice(9, 10) };
    const escenas = escenasQueMuestran({ recorridos: [...t.recorridos, otro] }, "b_cifras");
    const grupos = porRecorrido(escenas);
    expect(grupos.map((g) => [g.nombre, g.escenas.map((e) => e.numero)])).toEqual([["Para la gerencia", [4, 10, 11]], ["Recorrido sin nombre", [1]]]);
  });
});

describe("textos de la marca", () => {
  const una = escenasQueMuestran(t, "b_cifras").slice(0, 1);
  const tres = escenasQueMuestran(t, "b_cifras");

  it("dice en cuántas escenas está, con concordancia", () => {
    expect(textoDeLaMarca(una)).toBe("En 1 escena");
    expect(textoDeLaMarca(tres)).toBe("En 3 escenas");
  });

  it("el nombre accesible dice lo que hace al pulsarla", () => {
    expect(nombreDeLaMarca(una)).toBe("Abrir la escena con este bloque");
    expect(nombreDeLaMarca(tres)).toBe("Elegir entre las 3 escenas con este bloque");
  });

  it("cada opción del menú lleva el número y el titular, o solo el número", () => {
    expect(textoDeLaOpcion({ numero: 4, titular: "Mujeres entrevistadas" })).toBe("Escena 4: Mujeres entrevistadas");
    expect(textoDeLaOpcion({ numero: 2, titular: "" })).toBe("Escena 2");
  });
});

describe("aviso al cambiar un bloque que una escena muestra (K10)", () => {
  it("dice la causa y dónde se ve el cambio", () => {
    expect(avisoDeCambioCitado(escenasQueMuestran(t, "b_cifras"))).toEqual({
      mensaje: "Este bloque está en 3 escenas",
      detalle: "El cambio también se ve en Para la gerencia (escenas 4, 10 y 11).",
    });
    expect(avisoDeCambioCitado(escenasQueMuestran(t, "b_cifras").slice(1, 2))).toEqual({
      mensaje: "Este bloque está en 1 escena",
      detalle: "El cambio también se ve en Para la gerencia (escena 10).",
    });
  });

  it("sin escenas no hay aviso", () => {
    expect(avisoDeCambioCitado([])).toBeNull();
  });

  it("la firma cambia con el tipo y con las preguntas, no con el título", () => {
    const b = t.paginas[0].bloques.find((x) => x.id === "b_sexo");
    if (!b) throw new Error("centinela: b_sexo");
    const firma = firmaDeLoCitado(b);
    expect(firmaDeLoCitado({ ...b, aspecto: { ...b.aspecto, titulo: "Otro" } } as typeof b)).toBe(firma);
    expect(firmaDeLoCitado({ ...b, tipo: b.tipo === "barras" ? "dona" : "barras" })).not.toBe(firma);
    if (b.consulta) expect(firmaDeLoCitado({ ...b, consulta: { ...b.consulta, variables: ["otra"] } })).not.toBe(firma);
  });
});

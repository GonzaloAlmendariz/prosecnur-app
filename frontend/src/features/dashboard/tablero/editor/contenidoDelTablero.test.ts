import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import { contenidoQueSeReemplaza } from "./contenidoDelTablero";

describe("lo que se pierde al aplicar una plantilla", () => {
  it("un tablero vacío no pide confirmación", () => {
    expect(contenidoQueSeReemplaza(tableroVacio())).toEqual([]);
  });

  it("dice qué hay declarado en Datos y cuántas páginas, en llano", () => {
    const t = {
      ...tableroVacio(),
      cortes: { variables: ["sexo", "edu"], cruzar_dos: false, formas: {} },
      agrupaciones: { A7: [{ id: "_otros", etiqueta: "Otros", codigos: ["98", "99"] }] },
      rotulos: { sexo: "Sexo" },
      excluidas: ["x"],
    };
    expect(contenidoQueSeReemplaza(t)).toEqual([
      "2 filtros declarados",
      "Agrupaciones en 1 pregunta",
      "1 rótulo",
      "1 pregunta sacada del tablero",
    ]);
  });
});

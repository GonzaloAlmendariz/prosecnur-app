import { describe, expect, it } from "vitest";

import { DURACION_DE_PARTIDA } from "../modelo/tecladoDePresentacion";
import { detalleDeEscena, resumenDelRecorrido, segundosEnAutomatica, textoDeDuracion, vecinaEnElGuion } from "./resumenDelRecorrido";

const con = (segundos: number | null) => ({ movimiento: { segundos } });

describe("resumen del recorrido", () => {
  it("la duración suma los segundos de cada escena, y la que no declara toma los de partida de la presentación", () => {
    expect(segundosEnAutomatica([con(null), con(12), con(null)])).toBe(2 * DURACION_DE_PARTIDA + 12);
    expect(segundosEnAutomatica([])).toBe(0);
  });

  it("la duración se escribe en segundos, minutos y horas, sin partes en cero", () => {
    expect(textoDeDuracion(45)).toBe("45 s");
    expect(textoDeDuracion(60)).toBe("1 min");
    expect(textoDeDuracion(80)).toBe("1 min 20 s");
    expect(textoDeDuracion(3600)).toBe("1 h");
    expect(textoDeDuracion(3900)).toBe("1 h 5 min");
  });

  it("el resumen concuerda con el número y no da una duración sin escenas", () => {
    expect(resumenDelRecorrido(Array.from({ length: 8 }, () => con(null)))).toBe(`8 escenas, ${textoDeDuracion(8 * DURACION_DE_PARTIDA)} en automática`);
    expect(resumenDelRecorrido([con(20)])).toBe("1 escena, 20 s en automática");
    expect(resumenDelRecorrido([])).toBe("0 escenas");
  });

  it("el detalle de una escena dice su composición, sus segundos solo si los declara y si lleva nota", () => {
    const base = { clase: "portada", composicion: null, movimiento: { llegada: null, por_partes: null, segundos: null }, nota: "" } as const;
    expect(detalleDeEscena(base)).toBe("Portada");
    expect(detalleDeEscena({ ...base, movimiento: { ...base.movimiento, segundos: 12 } })).toBe("Portada, 12 s");
    expect(detalleDeEscena({ ...base, clase: null, composicion: "dos-lado", nota: " Decir la base. " })).toBe("Lado a lado, con nota");
  });

  it("las flechas del guion no pasan de la primera ni de la última escena", () => {
    expect(vecinaEnElGuion(8, 0, -1)).toBeNull();
    expect(vecinaEnElGuion(8, 0, 1)).toBe(1);
    expect(vecinaEnElGuion(8, 7, 1)).toBeNull();
    expect(vecinaEnElGuion(8, 7, -1)).toBe(6);
  });
});

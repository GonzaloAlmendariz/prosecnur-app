import { describe, expect, it } from "vitest";

import type { Bloque } from "../modelo/tipos";
import { filasQuePuedeBajar } from "./useArrastreLienzo";

const bloque = (id: string, fila: number, alto: number, col = 0): Bloque =>
  ({ id, tipo: "barras", posicion: { col, fila, ancho: 6, alto }, consulta: null, aspecto: {}, interaccion: {}, animacion: {} }) as unknown as Bloque;

// Página 1 del tablero de prueba: ocho bloques en cuatro filas de dos, el último termina en la fila 24.
const PAGINA = [bloque("edad", 0, 3), bloque("sexo", 0, 3, 6), bloque("ciclo", 3, 7), bloque("carrera", 3, 7, 6), bloque("distrito", 10, 7), bloque("vivienda", 10, 7, 6), bloque("v2", 17, 7), bloque("v3", 17, 7, 6)];

describe("hasta dónde baja un bloque que se arrastra", () => {
  it("el primero baja como mucho hasta quedar justo bajo el último de los demás", () => {
    expect(filasQuePuedeBajar(PAGINA, ["edad"])).toBe(24);
  });

  it("el último ya está al final: no baja más, aunque el lienzo siga desplazándose", () => {
    expect(filasQuePuedeBajar(PAGINA, ["v3"])).toBe(7);
    expect(filasQuePuedeBajar([bloque("solo", 4, 3)], ["solo"])).toBe(0);
  });

  it("con varios seleccionados cuenta desde el de más arriba del grupo", () => {
    expect(filasQuePuedeBajar(PAGINA, ["ciclo", "distrito"])).toBe(21);
  });
});

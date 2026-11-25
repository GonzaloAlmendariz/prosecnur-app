/**
 * Segunda prueba con un estudio real (2026-11-25): la ficha técnica como bloque salía titulada "Casos" porque su
 * consulta guardada es de conteo. Su título de partida es el de su tipo, "Ficha técnica"; el que escribe el analista
 * sigue mandando.
 */
import { expect, it } from "vitest";
import { tituloDelBloque } from "./BloqueMarco";
import { bloqueDePrueba } from "./pruebaDeBloques";

it("la ficha técnica se titula Ficha técnica aunque su consulta sea de conteo", () => {
  expect(tituloDelBloque(bloqueDePrueba("ficha_tecnica", { medida: "conteo", variables: [] }), {})).toBe("Ficha técnica");
  expect(tituloDelBloque(bloqueDePrueba("ficha_tecnica", { medida: "conteo", variables: [] }, { titulo: "Sobre el estudio" }), {})).toBe("Sobre el estudio");
  expect(tituloDelBloque(bloqueDePrueba("cifra", { medida: "conteo", variables: [] }), {})).toBe("Casos");
});

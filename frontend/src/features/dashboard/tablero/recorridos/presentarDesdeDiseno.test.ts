import { describe, expect, it } from "vitest";

import { parsearDireccionDesdeHref } from "../../../../lib/navegacion/direccion";
import type { Recorrido, Tablero } from "../modelo/tipos";
import { direccionParaPresentar, dondePresentar } from "./presentarDesdeDiseno";
import { tableroDePrueba } from "./recorridosDePrueba";

const t = tableroDePrueba();
const gerencia = t.recorridos[0];
/** Un segundo recorrido con dos escenas: la primera sin el mapa, la segunda con él. */
const otro: Recorrido = { ...gerencia, id: "r_otro", nombre: "Otro", pasos: [gerencia.pasos[2], gerencia.pasos[11]] };
const conDos: Pick<Tablero, "recorridos"> = { recorridos: [gerencia, otro] };

describe("Presentar desde Diseño", () => {
  it("con un bloque elegido empieza en la primera escena que lo muestra", () => {
    expect(dondePresentar(t, ["b_informacion"], null, {})).toEqual({ recorrido: "r_gerencia", escena: "e_dos_lado", porBloque: true });
  });

  it("busca primero en el recorrido abierto por última vez", () => {
    expect(dondePresentar(conDos, ["b_mapa"], "r_otro", {})).toEqual({ recorrido: "r_otro", escena: "e_cuatro_principal", porBloque: true });
    expect(dondePresentar(conDos, ["b_mapa"], null, {})?.escena).toBe("e_tres_fila");
  });

  it("si el bloque no está en ninguna escena, el último recorrido desde la escena que se vio", () => {
    expect(dondePresentar(conDos, ["b_nota"], "r_otro", { r_otro: "e_cuatro_principal" })).toEqual({ recorrido: "r_otro", escena: "e_cuatro_principal", porBloque: false });
    expect(dondePresentar(conDos, [], null, {})).toEqual({ recorrido: "r_gerencia", escena: "e_portada", porBloque: false });
  });

  it("sin escenas no hay nada que presentar", () => {
    expect(dondePresentar({ recorridos: [] }, ["b_sexo"], null, {})).toBeNull();
    expect(dondePresentar({ recorridos: [{ ...gerencia, pasos: [] }] }, [], null, {})).toBeNull();
  });

  it("la dirección abre la presentación de Recorridos en esa escena", () => {
    const href = direccionParaPresentar({ recorrido: "r_otro", escena: "e_dos_lado" });
    expect(href.startsWith("/tablero?")).toBe(true);
    expect(parsearDireccionDesdeHref(href)).toMatchObject({ seccion: "recorridos", panel: "presentar" });
    const q = new URLSearchParams(href.split("?")[1]);
    expect([q.get("pestana"), q.get("foco")]).toEqual(["r_otro", "e_dos_lado"]);
  });
});

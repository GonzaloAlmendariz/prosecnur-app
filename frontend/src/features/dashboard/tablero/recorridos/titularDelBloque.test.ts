import { describe, expect, it } from "vitest";

import { entradaDe, escenaEnBlanco } from "../modelo/operacionesDeEscenas";
import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { tableroVacio } from "../modelo/normalizar";
import { conTitularDePartida, titularDeLosBloques } from "./titularDelBloque";

const titulos: Record<string, string> = { b1: "Ambientes sostenibles", b2: "Satisfacción general" };
const titularDe = (bs: readonly string[]) => bs.map((b) => titulos[b] ?? "").join(" y ");
const conBloque = (id: string, bloque: string | null, titular: string) =>
  escenaEnBlanco(id, { titular, encuadre: { pagina: bloque ? "p" : null, bloques: bloque ? [entradaDe(bloque)] : [], principal: null }, clase: bloque ? null : "texto" });

describe("titular de partida al cambiar el encuadre", () => {
  it("el titular de partida pasa al del nuevo primer bloque", () => {
    const antes = conBloque("s1", "b1", "Ambientes sostenibles");
    const despues = conBloque("s1", "b2", "Ambientes sostenibles");
    expect(conTitularDePartida(antes, despues, titularDe).titular).toBe("Satisfacción general");
  });

  it("sin bloques, el titular de partida queda vacío: un cierre no hereda el de un gráfico", () => {
    const antes = conBloque("s1", "b1", "Ambientes sostenibles");
    const despues = conBloque("s1", null, "Ambientes sostenibles");
    expect(conTitularDePartida(antes, despues, titularDe).titular).toBe("");
  });

  it("un titular escrito por el analista se conserva", () => {
    const antes = conBloque("s1", "b1", "Lo que más pesa en la elección");
    const despues = conBloque("s1", "b2", "Lo que más pesa en la elección");
    expect(conTitularDePartida(antes, despues, titularDe).titular).toBe("Lo que más pesa en la elección");
  });

  it("al agregar y quitar un gráfico, el titular de partida nombra los que quedan; uno escrito no cambia", () => {
    const con = (titular: string, ...bs: string[]) => escenaEnBlanco("s1", { titular, encuadre: { pagina: "p", bloques: bs.map((b) => entradaDe(b)), principal: null } });
    expect(conTitularDePartida(con("Ambientes sostenibles", "b1"), con("Ambientes sostenibles", "b1", "b2"), titularDe).titular).toBe("Ambientes sostenibles y Satisfacción general");
    const dos = "Ambientes sostenibles y Satisfacción general";
    expect(conTitularDePartida(con(dos, "b1", "b2"), con(dos, "b1"), titularDe).titular).toBe("Ambientes sostenibles");
    expect(conTitularDePartida(con("Hallazgo", "b1"), con("Hallazgo", "b1", "b2"), titularDe).titular).toBe("Hallazgo");
    // Borrar el título de una escena no lo vuelve a poner.
    expect(conTitularDePartida(con("Ambientes sostenibles", "b1"), con("", "b1"), titularDe).titular).toBe("");
  });

  it("con dos gráficos de la página, el título los nombra a los dos; con más de tres, va el de la página", () => {
    const b = (id: string, titulo: string) => bloqueDePrueba("barras", { variables: [id] }, { titulo }, id);
    const t = { ...tableroVacio(), paginas: [{ id: "p", nombre: "Perfil", icono: "", base_datos: null, filtro: null, bloques: [b("b1", "Región"), b("b2", "Sexo"), b("b3", "Edad"), b("b4", "Nivel")] }] };
    expect(titularDeLosBloques(t)(["b1"])).toBe("Región");
    expect(titularDeLosBloques(t)(["b1", "b2"])).toBe("Región y sexo");
    expect(titularDeLosBloques(t)(["b1", "b2", "b3", "b4"])).toBe("Perfil");
    expect(titularDeLosBloques(t)(["no"])).toBe("");
  });
});

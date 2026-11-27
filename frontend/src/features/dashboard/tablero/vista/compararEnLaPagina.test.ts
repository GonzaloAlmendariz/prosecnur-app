/**
 * "Comparar por" en la página del lector: qué preguntas se ofrecen, qué bloques se comparan y cuáles se quedan, y que la
 * pregunta vive en la dirección (`comparar=`) y quitarla la borra.
 */
import { describe, expect, it } from "vitest";
import { conCompararTablero, conFiltroTablero, leerCompararTablero, leerFiltroTablero } from "../../../../lib/navegacion/direccion";
import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import type { Pagina, Tablero } from "../modelo/tipos";
import { compararAdmitido, paginaComparada, planDeComparar, preguntasDeComparar } from "./compararEnLaPagina";

const tablero = { proteccion: "aviso", cortes: { variables: ["sexo", "facultad", "consentimiento"], cruzar_dos: true, formas: {} } } as unknown as Pick<Tablero, "proteccion" | "cortes">;

const pagina: Pagina = {
  id: "p1",
  nombre: "Propuesta",
  icono: "",
  base_datos: null,
  filtro: null,
  bloques: [
    bloqueDePrueba("barras", { variables: ["P1"] }, {}, "barras"),
    bloqueDePrueba("dona", { variables: ["P2"] }, {}, "dona"),
    bloqueDePrueba("barras", { variables: ["sexo"] }, {}, "de-sexo"),
    bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, {}, "casos"),
    bloqueDePrueba("mapa_cobertura", { variables: ["distrito"] }, {}, "mapa"),
  ],
};

describe("la pregunta de comparar vive en la dirección", () => {
  it("se escribe, se lee y al quitarla desaparece sin tocar el filtro", () => {
    const conFiltro = conFiltroTablero("?seccion=diseno&vista=previa", [{ variable: "facultad", codigo: "3" }]);
    const comparada = conCompararTablero(conFiltro, "sexo");
    expect(leerCompararTablero(comparada)).toBe("sexo");
    expect(leerFiltroTablero(comparada)).toEqual([{ variable: "facultad", codigo: "3" }]);
    const quitada = conCompararTablero(comparada, null);
    expect(leerCompararTablero(quitada)).toBeNull();
    expect(quitada).not.toContain("comparar=");
    expect(leerFiltroTablero(quitada)).toEqual([{ variable: "facultad", codigo: "3" }]);
  });

  it("una pregunta que ya no se ofrece no se aplica", () => {
    const ofrecidas = [{ variable: "sexo", rotulo: "Sexo" }];
    expect(compararAdmitido("sexo", ofrecidas)).toBe("sexo");
    expect(compararAdmitido("edad", ofrecidas)).toBeNull();
  });
});

describe("qué preguntas se ofrecen", () => {
  it("los filtros declarados con al menos dos opciones con casos, en su orden", () => {
    const fuente = [
      { variable: "facultad", rotulo: "Facultad", unica: true, conCasos: 8 },
      { variable: "sexo", rotulo: "Sexo", unica: true, conCasos: 2 },
      { variable: "consentimiento", rotulo: "Consentimiento", unica: true, conCasos: 1 },
      { variable: "P1", rotulo: "Sin declarar", unica: true, conCasos: 4 },
    ];
    expect(preguntasDeComparar(tablero, fuente).map((p) => p.variable)).toEqual(["sexo", "facultad"]);
  });

  it("solo los que el analista ofrece para comparar; sin ninguno, ninguna pregunta", () => {
    const fuente = [
      { variable: "facultad", rotulo: "Facultad", unica: true, conCasos: 8 },
      { variable: "sexo", rotulo: "Sexo", unica: true, conCasos: 2 },
    ];
    const soloSexo = { cortes: { ...tablero.cortes, comparar: ["sexo"] } };
    expect(preguntasDeComparar(soloSexo, fuente).map((p) => p.variable)).toEqual(["sexo"]);
    expect(preguntasDeComparar({ cortes: { ...tablero.cortes, comparar: [] } }, fuente)).toEqual([]);
  });
});

describe("los bloques que admiten se transforman y los demás se quedan", () => {
  it("barras y dona se piden partidas por la pregunta; la cifra, el mapa y el de la misma pregunta se quedan", () => {
    const plan = planDeComparar(tablero, pagina, "sexo", []);
    const barras = plan.bloques.barras;
    expect(barras.estado).toBe("compara");
    if (barras.estado === "compara") expect(barras.pedido.consulta?.cruce).toBe("sexo");
    expect(plan.bloques.dona.estado).toBe("compara");
    expect(plan.bloques.casos).toEqual({ estado: "queda", causa: null });
    expect(plan.bloques.mapa.estado).toBe("queda");
    expect(plan.bloques["de-sexo"]).toEqual({ estado: "queda", causa: { tipo: "misma", variable: "sexo" } });
    expect(paginaComparada(pagina, plan)?.bloques.map((b) => b.id)).toEqual(["barras", "dona"]);
  });

  it("con un filtro sobre la misma pregunta nada se compara y lo dice", () => {
    const plan = planDeComparar(tablero, pagina, "sexo", [{ variable: "sexo", codigo: "1" }]);
    expect(plan.bloques.barras).toEqual({ estado: "queda", causa: { tipo: "filtro" } });
    expect(paginaComparada(pagina, plan)).toBeNull();
  });

  it("sin comparar no se pide nada partido", () => {
    expect(paginaComparada(pagina, null)).toBeNull();
  });
});

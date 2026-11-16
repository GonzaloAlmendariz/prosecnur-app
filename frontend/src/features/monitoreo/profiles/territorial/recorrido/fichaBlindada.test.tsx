import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CORTE_DE_CUOTAS } from "../avance/fixtures/corteDeCuotas";
import { construirFichaDeUmp } from "../avance/fichaUmpModel";
import { construirUmps, type FilaDeUmpAvance, type ManzanaEnUsoDeFila } from "../avance/umpsModel";
import { claseDeHora } from "../lienzo/PistaDeHorario";
import { avisoDeCoordinacion } from "./avisoDeCoordinacion";
import { FichaDelRecorrido } from "./LadoUmp";
import { resumenDeCeldasPendientes } from "./modeloRecorrido";

const nada = () => undefined;

describe("ficha de la UMP con datos a medio llegar", () => {
  const ficha = construirFichaDeUmp(CORTE_DE_CUOTAS, null, "143");
  const fila = construirUmps(CORTE_DE_CUOTAS, null).filas.find((item) => item.ump === "143") as FilaDeUmpAvance;

  it("una manzana en uso sin avisos ni acciones no rompe la ficha (antes: TypeError leyendo length)", () => {
    expect(ficha).not.toBeNull();
    const incompleta = { umpId: "u143", consulta: "Hay casos en la otra manzana" } as unknown as ManzanaEnUsoDeFila;
    const html = renderToStaticMarkup(
      <FichaDelRecorrido
        ficha={ficha!}
        fila={{ ...fila, manzanaEnUso: incompleta }}
        casos={null}
        cargandoCasos={false}
        elegido={null}
        variables={undefined as unknown as NonNullable<typeof ficha>["variables"]}
        momento=""
        onElegirCaso={nada}
        onAccion={nada}
        onSugerencia={nada}
      />,
    );
    expect(html).toContain("UMP 143");
  });

  it("el aviso de coordinación sólo sale con texto y alguna acción", () => {
    expect(avisoDeCoordinacion(null)).toBeNull();
    expect(avisoDeCoordinacion({ umpId: "u1", consulta: "Consulta" })).toBeNull();
    expect(avisoDeCoordinacion({ umpId: "u1", avisos: ["Aviso del motor"], acciones: [{ clave: "decidir", rotulo: "Decidir los casos de la otra manzana" }] }))
      .toEqual({ texto: "Aviso del motor", acciones: [{ clave: "decidir", rotulo: "Decidir los casos de la otra manzana" }], umpId: "u1" });
  });
});

describe("celdas pendientes de una UMP, en corto", () => {
  const celda = (clave: string, logrado: number, meta: number) => ({ clave, rotulo: clave, logrado, meta, falta: Math.max(0, meta - logrado) });

  it("dice logrado de meta por celda pendiente, capitalizado y sin punto y coma", () => {
    const resumen = resumenDeCeldasPendientes([
      { nombre: "Sexo", celdas: [celda("hombre", 0, 4), celda("mujer", 1, 4)] },
      { nombre: "Edad", celdas: [celda("18-29", 0, 2), celda("30-44", 3, 3)] },
    ]);
    expect(resumen.corto).toBe("Hombre 0 de 4, Mujer 1 de 4. 18 a 29 años 0 de 2");
    expect(resumen.completo).toBe("Sexo: Hombre 0 de 4, Mujer 1 de 4. Edad: 18 a 29 años 0 de 2.");
    expect(resumen.corto).not.toContain(";");
  });

  it("sin variables usa los faltantes del motor", () => {
    expect(resumenDeCeldasPendientes([], [{ texto: "mujer", falta: 2 }]).corto).toBe("Mujer, falta 2");
    expect(resumenDeCeldasPendientes([]).corto).toBe("");
  });
});

describe("pista de horario", () => {
  it("las horas de los extremos se alinean hacia adentro", () => {
    expect(claseDeHora(0)).toBe("is-inicio");
    expect(claseDeHora(100)).toBe("is-fin");
    expect(claseDeHora(50)).toBeUndefined();
  });
});

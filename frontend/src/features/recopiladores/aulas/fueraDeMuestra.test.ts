import { describe, expect, it } from "vitest";

import { avisoTrasAgregar, aulasFueraDeMuestra, esFueraDeMuestra, leerListaDeAulas } from "./fueraDeMuestra";

describe("leerListaDeAulas", () => {
  it("lee una lista pegada desde Excel con encabezado y descarta columnas desconocidas", () => {
    const r = leerListaDeAulas("Código\tCurso\tCiclo\tObservación\nACR 1\tCostos\t5\tx\nACR 2\tAuditoría\t7\t\n");
    expect(r.conEncabezado).toBe(true);
    expect(r.columnas).toEqual(["codigo", "curso", "ciclo", null]);
    expect(r.aulas).toEqual([
      { codigo: "ACR 1", curso: "Costos", ciclo: "5" },
      { codigo: "ACR 2", curso: "Auditoría", ciclo: "7" },
    ]);
  });

  it("acepta CSV con punto y coma y sinónimos del encabezado", () => {
    const r = leerListaDeAulas("Asignatura;Semestre;Profesor\nÉtica;3;Ana\n");
    expect(r.aulas).toEqual([{ curso: "Ética", ciclo: "3", docente: "Ana" }]);
  });

  it("sin encabezado, una columna es el curso y varias siguen el orden Código, Curso, Ciclo", () => {
    expect(leerListaDeAulas("Costos\nAuditoría").aulas).toEqual([{ curso: "Costos" }, { curso: "Auditoría" }]);
    expect(leerListaDeAulas("A1\tCostos\t5").aulas).toEqual([{ codigo: "A1", curso: "Costos", ciclo: "5" }]);
  });

  it("marca los códigos repetidos en la misma lista sin tomarlos dos veces", () => {
    const r = leerListaDeAulas("codigo,curso\nA 1,X\na  1,Y");
    expect(r.aulas).toHaveLength(1);
    expect(r.repetidos).toEqual(["a  1"]);
  });

  it("como Monitoreo, \"CH 1\" y \"CH1\" son el mismo código", () => {
    const r = leerListaDeAulas("codigo,curso\nCH 1,X\nch1,Y");
    expect(r.aulas).toHaveLength(1);
    expect(r.repetidos).toEqual(["ch1"]);
  });

  it("respeta las comillas del CSV: una coma dentro del nombre no parte la celda", () => {
    const r = leerListaDeAulas('codigo,curso,ciclo\nACR1,"Historia, arte",3\nACR2,"Dice ""hola""",4');
    expect(r.aulas[0]).toEqual({ codigo: "ACR1", curso: "Historia, arte", ciclo: "3" });
    expect(r.aulas[1].curso).toBe('Dice "hola"');
  });

  it("una lista vacía no produce aulas", () => {
    expect(leerListaDeAulas("  \n\n").aulas).toEqual([]);
  });
});

describe("aulas fuera de la muestra en el plan", () => {
  it("se reconocen por su rol", () => {
    const plan = { units: [
      { unit_id: "a", label: "CH 1", role: "titular" },
      { unit_id: "b", label: "ACR 1", role: "fuera_de_muestra" },
    ] };
    expect(aulasFueraDeMuestra(plan).map((u) => u.unit_id)).toEqual(["b"]);
    expect(esFueraDeMuestra({ role: "Fuera_de_Muestra" })).toBe(true);
  });

  it("el aviso dice dónde sale el enlace y el QR, con concordancia", () => {
    expect(avisoTrasAgregar(1, false)).toBe("Se agregó 1 aula. El enlace se arma en Accesos y la ficha con QR sale en Revisión.");
    expect(avisoTrasAgregar(3, true)).toMatch(/^Se agregaron 3 aulas con su enlace/);
  });
});

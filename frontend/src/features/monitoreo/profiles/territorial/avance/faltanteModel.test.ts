import { describe, expect, it } from "vitest";
import { columnasDeCuota, construirFaltante, filtrarFilas, saldoDeSubsanaciones, textoDeQuienCubre } from "./faltanteModel";
import { CORTE_DE_CUOTAS } from "./fixtures/corteDeCuotas";

describe("Avance › Faltante por UMP", () => {
  const modelo = construirFaltante(CORTE_DE_CUOTAS);

  it("una fila por UMP, con su manzana en uso, y las pendientes primero", () => {
    expect(modelo.filas.map((fila) => fila.ump)).toEqual(["143", "7", "35"]);
    expect(modelo.filas[0]).toMatchObject({ estado: "pendiente", manzana: "0590", reemplazo: false, falta: 1, aplicador: "P132, Aplicadora de Prueba" });
    expect(modelo.filas[1]).toMatchObject({ estado: "subsanada", reemplazo: true, distrito: "Ate" });
  });

  it("separa la falta de la manzana en uso de las celdas en manzanas que la UMP ya no usa", () => {
    expect(modelo.pendientes.map((fila) => fila.ump)).toEqual(["143"]);
    expect(modelo.pendientes[0].faltantes).toEqual([{ texto: "30 a 44 años", falta: 1 }]);
    expect(modelo.celdasFueraDeUso).toBe(1);
  });

  it("dice quién cubre la falta con la sugerencia del motor", () => {
    expect(textoDeQuienCubre(modelo.pendientes[0].cubre)).toBe("UMP 142, a 0.45 km");
    expect(textoDeQuienCubre(modelo.filas[2].cubre)).toBe("—");
  });

  it("conserva el signo de lo subsanado por celda y el saldo de la UMP", () => {
    const edad4559 = modelo.filas[0].celdas.find((celda) => celda.clave === "45-59");
    expect(edad4559).toMatchObject({ rotulo: "45 a 59", logrado: 3, meta: 2, delta: 1, falta: 0 });
    expect(saldoDeSubsanaciones(modelo.filas[0])).toBe("+1");
    expect(saldoDeSubsanaciones(modelo.filas[2])).toBe("—");
  });

  it("agrupa las celdas por variable de cuota, con su suma, para las sub-tarjetas", () => {
    const fila = modelo.filas[0];
    expect(fila.variables.map((variable) => variable.nombre)).toEqual(["Sexo", "Edad"]);
    for (const variable of fila.variables) {
      expect(variable.logrado).toBe(variable.celdas.reduce((suma, celda) => suma + celda.logrado, 0));
      expect(variable.meta).toBe(variable.celdas.reduce((suma, celda) => suma + celda.meta, 0));
    }
    expect(fila.variables.flatMap((variable) => variable.celdas)).toEqual(fila.celdas);
    expect(fila.variables.find((variable) => variable.nombre === "Edad")?.falta).toBe(1);
  });

  it("las otras manzanas de la UMP quedan en su detalle", () => {
    expect(modelo.filas[0].otras.map((otra) => otra.id_manzana)).toEqual(["150135063000600"]);
  });

  it("el mapa de calor rotula distritos y tramos, y declara su base", () => {
    expect(modelo.distritos.map((fila) => fila.distrito)).toEqual(["San Martín de Porres", "San Juan de Lurigancho"]);
    expect(modelo.columnas.map((columna) => columna.rotulo)).toEqual(["Hombre", "Mujer", "18 a 29", "30 a 44", "45 a 59", "60 o más"]);
    expect(modelo.casosConSexoYEdad).toBe(111 + 112 + 104 + 104);
  });

  it("filtra por estado y por manzana de reemplazo", () => {
    expect(filtrarFilas(modelo.filas, "pendientes", true).map((fila) => fila.ump)).toEqual(["143"]);
    expect(filtrarFilas(modelo.filas, "subsanadas", true).map((fila) => fila.ump)).toEqual(["7"]);
    expect(filtrarFilas(modelo.filas, "todas", false).map((fila) => fila.ump)).toEqual(["143", "35"]);
  });

  it('un corte que no calculó subsanaciones no afirma "sin excedente"', () => {
    const sinAjustes = construirFaltante({
      ...CORTE_DE_CUOTAS,
      operational_adjustments: { schema: "monitoreo_territorial_operational_adjustments_v1", reason: "scope_sin_subsanaciones", deficits: [], suggestions: [] },
    } as typeof CORTE_DE_CUOTAS);
    const pendiente = sinAjustes.filas.find((fila) => fila.ump === "143");
    expect(pendiente?.falta).toBe(1);
    expect(pendiente?.cubre).toBeNull();
  });

  it("las columnas son la unión de las celdas de todas las filas, en el orden de la cuota", () => {
    const cuota = CORTE_DE_CUOTAS.route_quota_progress!;
    // La primera fila (UMP 143, pendiente) no trae el tramo 45-59; las otras sí.
    const blocks = cuota.blocks!.map((bloque) => bloque.ump === "143" && bloque.id_manzana === "150135063000590"
      ? { ...bloque, age: (bloque.age ?? []).filter((item) => item.label !== "45-59") }
      : bloque);
    const corte = { ...CORTE_DE_CUOTAS, route_quota_progress: { ...cuota, blocks } } as typeof CORTE_DE_CUOTAS;
    const desigual = construirFaltante(corte);
    expect(desigual.filas[0].celdas.map((celda) => celda.clave)).not.toContain("45-59");
    expect(desigual.columnas.map((columna) => columna.clave)).toEqual(["Hombre", "Mujer", "18-29", "30-44", "45-59", "60+"]);
    expect(columnasDeCuota([[{ clave: "60+", rotulo: "60 o más" }, { clave: "Mujer", rotulo: "Mujer" }], [{ clave: "Hombre", rotulo: "Hombre" }, { clave: "18-29", rotulo: "18 a 29" }]]).map((c) => c.clave))
      .toEqual(["Mujer", "Hombre", "18-29", "60+"]);
  });

  it("ADR 0149 §4: con casos en las dos manzanas y sin decisión, los de la otra suman a la UMP", () => {
    const cuota = CORTE_DE_CUOTAS.route_quota_progress!;
    const conOtra = (cuentaFuera: boolean) => construirFaltante({
      ...CORTE_DE_CUOTAS,
      route_quota_progress: {
        ...cuota,
        ump_groups: cuota.ump_groups!.map((grupo) => (grupo.ump === "143" ? { ...grupo, validas: 11, cuenta_fuera: cuentaFuera } : grupo)),
      },
    } as typeof CORTE_DE_CUOTAS).filas.find((fila) => fila.ump === "143");
    expect(conOtra(true)).toMatchObject({ logrado: 11, sumanDeLaOtra: 3, falta: 1 });
    expect(conOtra(false)).toMatchObject({ logrado: 8, sumanDeLaOtra: 0 });
  });

  it("sin cuota configurada no inventa filas", () => {
    expect(construirFaltante(null).configurado).toBe(false);
  });
});

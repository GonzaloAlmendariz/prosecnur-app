import { describe, expect, it } from "vitest";
import { filasDelEfecto, frasesDelTrabajo, rehacerTrasElUniverso } from "./trabajoConservado";

const base = { reglas_propias: 3, decisiones: 7, decisiones_en_lista: 5, decisiones_al_auditar: 0, decisiones_retiradas: 2 };

describe("trabajo conservado al cambiar los archivos", () => {
  it("dice qué se conserva y qué se retira", () => {
    const texto = frasesDelTrabajo(base).join(" ");
    expect(texto).toContain("Validación conserva 3 reglas propias y 5 decisiones de limpieza.");
    expect(texto).toContain("2 decisiones de limpieza se retiraron");
  });
  it("concuerda en singular y calla si no había trabajo", () => {
    expect(frasesDelTrabajo({ ...base, reglas_propias: 0, decisiones_en_lista: 0, decisiones_al_auditar: 1, decisiones_retiradas: 0 })[0])
      .toBe("1 decisión de limpieza vuelve a la lista al auditar, si su regla sigue en el formulario.");
    expect(frasesDelTrabajo({ reglas_propias: 0, decisiones: 0, decisiones_en_lista: 0, decisiones_al_auditar: 0, decisiones_retiradas: 0 })).toEqual([]);
  });
  it("antes de aplicar el universo, las dos cifras y lo que hay que rehacer", () => {
    const efecto = { ...base, base_cerrada: true, codificacion_aplicada: true };
    expect(filasDelEfecto(efecto).map((f) => [f.rotulo, f.conserva, f.cambia])).toEqual([
      ["Reglas propias", "3", "0"], ["Decisiones de limpieza", "5", "2"],
    ]);
    expect(rehacerTrasElUniverso(efecto)).toBe("Después hay que auditar, cerrar la limpieza y aplicar la codificación otra vez.");
    expect(rehacerTrasElUniverso({ ...efecto, base_cerrada: false, codificacion_aplicada: false })).toBe("Después hay que auditar otra vez.");
  });
});

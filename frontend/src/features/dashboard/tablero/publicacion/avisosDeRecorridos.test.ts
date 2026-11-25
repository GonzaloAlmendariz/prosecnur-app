import { describe, expect, it } from "vitest";
import { normalizarResumenDelPaquete } from "../modelo/normalizar";
import { avisosDeRecorridos, falloPrevisto, textoDeLosRecorridos } from "./modeloPublicacion";

const resumen = (extra: Record<string, unknown> = {}) =>
  normalizarResumenDelPaquete({
    paginas: 2, bloques: 11, filtros: { variables: ["E2_sex"], cruzar_dos: false }, estados: 3, tope: 1000,
    pasa_tope: false, archivos_de_datos: 20, archivos_js: 22, peso_estimado_bytes: 196608, segundos_estimados: 4.4,
    efecto: { modo: "aviso", grupos: 3, umbral: 30, suprimir: null, base_pequena: 0, sin_casos: 0 },
    recorridos: { avisos: 0, total: 0, recorridos: [] }, omitidos: [],
    viaja: { recorridos: 2, pasos: 9, imagenes: 0, geo: false },
    ...extra,
  });

describe("los avisos de los recorridos en Publicación (S13)", () => {
  it("dos recorridos que viajan sin avisos no dicen cero recorridos", () => {
    const r = resumen();
    expect(avisosDeRecorridos(r)).toBe(0);
    expect(textoDeLosRecorridos(r)).toBe("2 recorridos con 9 escenas");
    expect(falloPrevisto(r)).toBeNull();
  });

  it("lee `avisos` aparte de la cuenta y los escribe", () => {
    const r = resumen({ recorridos: { avisos: 3, total: 3, recorridos: [] } });
    expect(avisosDeRecorridos(r)).toBe(3);
    expect(textoDeLosRecorridos(r)).toBe("2 recorridos con 9 escenas y 3 avisos por corregir");
    expect(falloPrevisto(r)).toBe("E_TABLERO_RECORRIDO");
  });

  it("manda `avisos` sobre `total` cuando difieren", () => {
    const r = resumen({ recorridos: { avisos: 1, total: 0, recorridos: [] } });
    expect(avisosDeRecorridos(r)).toBe(1);
    expect(textoDeLosRecorridos(r)).toBe("2 recorridos con 9 escenas y 1 aviso por corregir");
  });

  it("un motor anterior sin `avisos` sigue con `total`", () => {
    expect(avisosDeRecorridos(resumen({ recorridos: { total: 2, recorridos: [] } }))).toBe(2);
    expect(textoDeLosRecorridos(resumen({ viaja: { recorridos: 0, pasos: 0, imagenes: 0, geo: false } }))).toBe("Sin recorridos");
  });
});

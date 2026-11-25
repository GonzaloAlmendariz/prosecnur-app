import { describe, expect, it } from "vitest";
import type { Resultado } from "../modelo/tipos";
import { CLAVE_CASOS_DEL_FILTRO, casosDeLaRespuesta, consultaDeCasos } from "./useCasosDelFiltro";

const mujer = [{ variable: "E2_sex", codigo: "2" }];
const conteo = (valor: number | null, estado = "publicable") =>
  ({ medida: "conteo", variables: [], corte: mujer, avisos: [], celdas: [{ codigo: "casos", etiqueta: "Casos", valor, estado }] }) as unknown as Resultado;

describe("casos con el filtro en la cabecera de la Vista previa (D1)", () => {
  it("pide el conteo del estudio con el corte del lector, como el paquete (`casos_por_estado`)", () => {
    expect(consultaDeCasos(null)).toMatchObject({ medida: "conteo", variables: [], cortes: true, filtro: null, base_datos: null });
    expect(consultaDeCasos("b2").base_datos).toBe("b2");
  });

  it("lee la cifra publicada y no inventa una que el motor no publica", () => {
    expect(casosDeLaRespuesta({ consultas: { [CLAVE_CASOS_DEL_FILTRO]: conteo(222) } }, mujer)).toBe(222);
    expect(casosDeLaRespuesta({ consultas: { [CLAVE_CASOS_DEL_FILTRO]: conteo(3, "suprimida") } }, mujer)).toBeNull();
    expect(casosDeLaRespuesta({ consultas: { [CLAVE_CASOS_DEL_FILTRO]: conteo(null) } }, mujer)).toBeNull();
    expect(casosDeLaRespuesta({ consultas: {} }, mujer)).toBeNull();
  });
});

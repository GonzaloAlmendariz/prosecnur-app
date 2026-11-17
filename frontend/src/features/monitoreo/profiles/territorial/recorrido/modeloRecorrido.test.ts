import { describe, expect, it } from "vitest";
import {
  casosHasta,
  cuandoDeCaso,
  cuentaParaLaCuota,
  estadoEnCapa,
  focoDeNivel,
  formaDeCaso,
  grupoDeEdad,
  gruposDeEdad,
  hayCasosSinGrupoDeEdad,
  horaDeCaso,
  nivelDesdeFoco,
  fraseDeObservacion,
  rotuloDeManzana,
  textoDeMetros,
} from "./modeloRecorrido";

describe("niveles del recorrido en la dirección", () => {
  const umps = new Set(["56", "67"]);
  const ubigeos = ["150117", "150103"];

  it("sin foco es todo el campo", () => {
    expect(nivelDesdeFoco(null, umps, ubigeos)).toEqual({ tipo: "campo" });
  });

  it("foco=distrito:<ubigeo> abre el distrito y vuelve a escribirse igual", () => {
    const nivel = nivelDesdeFoco("distrito:150117", umps, ubigeos);
    expect(nivel).toEqual({ tipo: "distrito", ubigeo: "150117" });
    expect(focoDeNivel(nivel)).toBe("distrito:150117");
  });

  it("foco=<UMP> abre la UMP, también con el prefijo viejo", () => {
    expect(nivelDesdeFoco("67", umps, ubigeos)).toEqual({ tipo: "ump", ump: "67" });
    expect(nivelDesdeFoco("UMP 56", umps, ubigeos)).toEqual({ tipo: "ump", ump: "56" });
  });

  it("foco=<UMP>:<formulario> abre la UMP con ese formulario y se escribe igual", () => {
    const nivel = nivelDesdeFoco("67:9f2c-abc", umps, ubigeos);
    expect(nivel).toEqual({ tipo: "ump", ump: "67", formulario: "9f2c-abc" });
    expect(focoDeNivel(nivel)).toBe("67:9f2c-abc");
    expect(nivelDesdeFoco("999:9f2c", umps, ubigeos)).toEqual({ tipo: "campo" });
  });

  it("una UMP o un distrito que el corte no tiene vuelven al campo", () => {
    expect(nivelDesdeFoco("999", umps, ubigeos)).toEqual({ tipo: "campo" });
    expect(nivelDesdeFoco("distrito:150101", umps, ubigeos)).toEqual({ tipo: "campo" });
  });
});

describe("rótulos", () => {
  it("la titular es UMP 75 y su reemplazo R 75, como en Material", () => {
    expect(rotuloDeManzana("75", false)).toBe("UMP 75");
    expect(rotuloDeManzana("75", true)).toBe("R 75");
    expect(rotuloDeManzana("75", true, 2)).toBe("R 75.2");
  });

  it("la hora de la tarde no se pierde", () => {
    expect(horaDeCaso("04:58pm")).toBe("16:58");
    expect(horaDeCaso("12:10am")).toBe("00:10");
    expect(horaDeCaso("12:10pm")).toBe("12:10");
    expect(horaDeCaso("09:05:33")).toBe("09:05");
    expect(horaDeCaso("")).toBe("");
  });

  it("cuándo lleva día y hora completa", () => {
    expect(cuandoDeCaso({ fechaIso: "2026-06-14", hora: "04:58pm" })).toBe("14/06, 16:58");
    expect(cuandoDeCaso({ fechaIso: "", hora: "" })).toBe("Sin fecha");
  });

  it("distancias en metros o kilómetros con punto decimal", () => {
    expect(textoDeMetros(136.5)).toBe("137 m");
    expect(textoDeMetros(2412)).toBe("2.4 km");
    expect(textoDeMetros(null)).toBe("Sin GPS");
  });
});

describe("forma y color de los formularios", () => {
  it("cuadro para hombre, círculo para mujer o sin dato", () => {
    expect(formaDeCaso({ sexo: "1" })).toBe("cuadro");
    expect(formaDeCaso({ sexo: "Hombre" })).toBe("cuadro");
    expect(formaDeCaso({ sexo: "2" })).toBe("circulo");
    expect(formaDeCaso({ sexo: "" })).toBe("circulo");
  });

  it("los grupos de edad salen de las celdas de la cuota", () => {
    const grupos = gruposDeEdad([
      { clave: "60+", rotulo: "60+" },
      { clave: "18-29", rotulo: "18-29" },
      { clave: "30-44", rotulo: "30-44" },
      { clave: "45-59", rotulo: "45-59" },
    ]);
    expect(grupos.map((grupo) => grupo.rotulo)).toEqual(["18 a 29", "30 a 44", "45 a 59", "60 o más"]);
    expect(grupoDeEdad(29, grupos)).toBe(0);
    expect(grupoDeEdad(45, grupos)).toBe(2);
    expect(grupoDeEdad(81, grupos)).toBe(3);
    expect(grupoDeEdad(16, grupos)).toBe(-1);
    expect(grupoDeEdad(null, grupos)).toBe(-1);
    // La leyenda de la capa Cuota suma "Sin edad o fuera de la cuota" sólo si alguno cae en gris.
    expect(hayCasosSinGrupoDeEdad([{ edad: 20 }, { edad: 61 }], grupos)).toBe(false);
    expect(hayCasosSinGrupoDeEdad([{ edad: 20 }, { edad: 16 }], grupos)).toBe(true);
    expect(hayCasosSinGrupoDeEdad([{ edad: null }], grupos)).toBe(true);
    expect(hayCasosSinGrupoDeEdad([], grupos)).toBe(false);
  });

  it("la capa Estado junta los dos anulados", () => {
    expect(estadoEnCapa({ estado: "anulado_efectiva" })).toBe("anulado");
    expect(estadoEnCapa({ estado: "anulado_sin_consentimiento" })).toBe("anulado");
    expect(estadoEnCapa({ estado: "no_cuenta" })).toBe("no-cuenta");
    expect(estadoEnCapa({ estado: "observacion" })).toBe("observacion");
  });

  it("cuentan para la cuota los que cuentan y los que están en observación", () => {
    expect(cuentaParaLaCuota({ estado: "cuenta" })).toBe(true);
    expect(cuentaParaLaCuota({ estado: "observacion" })).toBe(true);
    expect(cuentaParaLaCuota({ estado: "no_cuenta" })).toBe(false);
    expect(cuentaParaLaCuota({ estado: "anulado_efectiva" })).toBe(false);
  });
});

describe("reproducción", () => {
  it("avanza de a un formulario y con t = 1 entrega el corte entero", () => {
    const casos = [1, 2, 3, 4];
    expect(casosHasta(casos, 0)).toEqual([]);
    expect(casosHasta(casos, 0.5)).toEqual([1, 2]);
    expect(casosHasta(casos, 1)).toEqual([1, 2, 3, 4]);
  });
});

describe("motivo de observación del caso", () => {
  it("nombra el GPS con su base y deja los demás al rótulo común", () => {
    const comun = (clave: string) => (clave === "duracion_corta" ? "Duración de 2 a 5 min" : "Otro motivo");
    expect(fraseDeObservacion(["gps_lejos"], comun)).toBe("En observación: GPS a más de 300 m de su manzana");
    expect(fraseDeObservacion(["gps_revision", "duracion_corta"], comun)).toBe("En observación: GPS de 150 a 300 m de su manzana y Duración de 2 a 5 min");
    expect(fraseDeObservacion(["gps_sin_gps"], comun)).toBe("En observación: Sin GPS");
    expect(fraseDeObservacion([], comun)).toBe("");
  });
});

describe("UMP por distrito separa en curso de sin iniciar", () => {
  it("las pendientes sin ninguna encuesta se cuentan aparte, como en el Resumen", async () => {
    const { distritosDelCampo } = await import("./modeloRecorrido");
    const { construirUmps } = await import("../avance/umpsModel");
    const { CORTE_DE_CUOTAS } = await import("../avance/fixtures/corteDeCuotas");
    const cuota = CORTE_DE_CUOTAS.route_quota_progress!;
    const corte = {
      ...CORTE_DE_CUOTAS,
      route_quota_progress: {
        ...cuota,
        ump_groups: cuota.ump_groups!.map((grupo) => (grupo.ump === "143" ? { ...grupo, status: "missing" } : grupo)),
      },
    } as typeof CORTE_DE_CUOTAS;
    const umps = construirUmps(corte);
    expect(umps.conteos.pendientes).toBe(1);
    expect(umps.pendientesPorAvance).toEqual({ enCurso: 0, sinIniciar: 1 });
    const smp = distritosDelCampo(umps.filas).find((distrito) => distrito.pendientes > 0);
    expect(smp).toMatchObject({ pendientes: 1, sinIniciar: 1 });
    const enCurso = construirUmps(CORTE_DE_CUOTAS);
    expect(enCurso.pendientesPorAvance).toEqual({ enCurso: 1, sinIniciar: 0 });
  });
});

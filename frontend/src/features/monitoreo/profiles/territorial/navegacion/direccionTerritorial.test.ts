import { describe, expect, it } from "vitest";
import { MONITOREO_PESTANAS, MONITOREO_PESTANAS_INTERNAS_TERRITORIAL } from "../../../../../lib/navegacion/catalogos/monitoreo";
import {
  ATERRIZAJE_TERRITORIAL,
  PANELES_DEL_PERFIL,
  aliasDeLectura,
  direccionDeVista,
  direccionInicial,
  direccionPedida,
  direccionesPublicas,
  esPestanaPropia,
  llevaRotuloEnLaPestana,
  pestanasDeSeccion,
  pideOtraDireccion,
  SECCIONES_TERRITORIALES,
  subvistasDePestana,
  panelesSuperpuestos,
  vistaDeDireccion,
  vistaQueAbsorbe,
} from "./direccionTerritorial";

const pedida = (seccion: string | null, pestana: string | null = null, panel: string | null = null) => ({ seccion, pestana, panel });

describe("dirección pública del modo territorial", () => {
  it("cada sección pública lleva exactamente las pestañas del catálogo, en su orden", () => {
    for (const seccion of SECCIONES_TERRITORIALES) {
      expect(pestanasDeSeccion(seccion)).toEqual(MONITOREO_PESTANAS.territorial[seccion].map((tab) => tab.key));
    }
  });

  it("declara las 19 pestañas del diseño (Recorrido por GPS une Mapa y UMP, 2026-11-16)", () => {
    const total = SECCIONES_TERRITORIALES.reduce((suma, seccion) => suma + pestanasDeSeccion(seccion).length, 0);
    expect(total).toBe(19);
  });

  it("sin dirección aterriza en Avance › Resumen", () => {
    expect(direccionInicial(pedida(null))).toEqual({ seccion: "avance", pestana: "resumen", panel: null });
    expect(direccionInicial(pedida("avance"))).toEqual(ATERRIZAJE_TERRITORIAL);
  });

  it("toda vista heredada que montaba la página se monta en alguna dirección pública o se lee como alias", () => {
    const internas = Object.entries(MONITOREO_PESTANAS_INTERNAS_TERRITORIAL)
      .flatMap(([seccion, tabs]) => tabs.map((tab) => `${seccion}/${tab.key}`));
    const montadas = new Set(direccionesPublicas().map((item) => {
      const vista = vistaQueAbsorbe(item);
      return `${vista.seccion}/${vista.pestana}`;
    }));
    const alias = aliasDeLectura();
    for (const clave of internas) {
      expect(montadas.has(clave) || clave in alias, clave).toBe(true);
    }
  });

  it("lee los alias de la arquitectura anterior y los lleva a la dirección del diseño", () => {
    expect(direccionPedida(pedida("fuentes", "form"))).toEqual({ seccion: "insumos", pestana: "conexiones", panel: null });
    expect(direccionPedida(pedida("fuentes", "reconciliation"))).toEqual({ seccion: "control", pestana: "conciliacion", panel: null });
    expect(direccionPedida(pedida("modelo", "variables"))).toEqual({ seccion: "insumos", pestana: "mapeo", panel: null });
    expect(direccionPedida(pedida("modelo", "resumen"))).toEqual({ seccion: "avance", pestana: "recorrido", panel: null });
    expect(direccionPedida(pedida("modelo", "tabla"))).toEqual({ seccion: "avance", pestana: "recorrido", panel: null });
    expect(direccionPedida(pedida("calidad", "cuotas"))).toEqual({ seccion: "avance", pestana: "faltante", panel: null });
    expect(direccionPedida(pedida("avance", "cuotas"))).toEqual({ seccion: "avance", pestana: "faltante", panel: null });
    expect(direccionPedida(pedida("avance", "ump"))).toEqual({ seccion: "avance", pestana: "recorrido", panel: null });
    // Recorrido por GPS unió Mapa y UMP: las dos se leen como alias.
    expect(direccionPedida(pedida("avance", "mapa"))).toEqual({ seccion: "avance", pestana: "recorrido", panel: null });
    expect(direccionPedida(pedida("avance", "umps"))).toEqual({ seccion: "avance", pestana: "recorrido", panel: null });
    expect(direccionPedida(pedida("avance", "ritmo"))).toEqual({ seccion: "avance", pestana: "resumen", panel: null });
    expect(direccionPedida(pedida("consultas", "gps"))).toEqual({ seccion: "control", pestana: "bandeja", panel: "gps" });
    expect(direccionPedida(pedida("ocurrencias", "alerts"))).toEqual({ seccion: "control", pestana: "reportes", panel: null });
    expect(direccionPedida(pedida("calidad"))).toEqual({ seccion: "control", pestana: "senales", panel: null });
  });

  it("una dirección pública con su sub-vista se respeta", () => {
    expect(direccionPedida(pedida("control", "senales", "duracion"))).toEqual({ seccion: "control", pestana: "senales", panel: "duracion" });
    // Un panel que no es sub-vista de esa pestaña no la cambia.
    expect(direccionPedida(pedida("control", "senales", "ficha"))).toEqual({ seccion: "control", pestana: "senales", panel: null });
  });

  it("los enlaces internos que nombran la clave vieja vuelven a la pestaña que la monta", () => {
    expect(direccionDeVista({ seccion: "calidad", pestana: "duracion" })).toEqual({ seccion: "control", pestana: "senales", panel: "duracion" });
    expect(direccionDeVista({ seccion: "calidad", pestana: "geolocalizacion" })).toEqual({ seccion: "control", pestana: "senales", panel: null });
    // Validación › Cuotas se monta en Modelo › Cuotas, pero un enlace a ella
    // va al faltante, que es lo que la reemplaza.
    expect(direccionDeVista({ seccion: "calidad", pestana: "cuotas" })).toEqual({ seccion: "avance", pestana: "faltante", panel: null });
    expect(direccionDeVista({ seccion: "modelo", pestana: "tabla" })).toEqual({ seccion: "modelo", pestana: "metas", panel: "manzanas" });
  });

  it("Faltante es propia y pide el corte de avance", () => {
    expect(esPestanaPropia({ seccion: "avance", pestana: "faltante", panel: null })).toBe(true);
    // `validation_summary` (el corte de Validación) no trae las subsanaciones.
    expect(vistaDeDireccion({ seccion: "avance", pestana: "faltante", panel: null }).seccion).toBe("avance");
    // Resumen necesita `response_audit` para los motivos de observación.
    expect(vistaDeDireccion({ seccion: "avance", pestana: "resumen", panel: null }).seccion).toBe("calidad");
    expect(esPestanaPropia({ seccion: "avance", pestana: "resumen", panel: "ritmo" })).toBe(false);
    // Recorrido por GPS es propia, pide el corte de Avance y abre la tabla de UMP
    // y el diálogo de la manzana en uso como paneles; `ump` es el de los enlaces viejos.
    expect(esPestanaPropia({ seccion: "avance", pestana: "recorrido", panel: null })).toBe(true);
    expect(vistaDeDireccion({ seccion: "avance", pestana: "recorrido", panel: null }).seccion).toBe("avance");
    expect(panelesSuperpuestos("avance", "recorrido")).toEqual(["tabla", "manzana", "ump"]);
    expect(esPestanaPropia({ seccion: "avance", pestana: "mapa", panel: null })).toBe(false);
    expect(esPestanaPropia({ seccion: "avance", pestana: "umps", panel: null })).toBe(false);
    // Control › Entrevistas: Bandeja, Señales y Equipo propias. Señales › Duración también
    // (W1, 16/11): pinta su rótulo y no lleva el bloque de calidad de campo del chrome;
    // las sub-vistas de la Bandeja (GPS, Duración) siguen montando la vista vieja.
    for (const pestana of ["bandeja", "senales", "equipo"]) {
      expect(esPestanaPropia({ seccion: "control", pestana, panel: null })).toBe(true);
    }
    expect(esPestanaPropia({ seccion: "control", pestana: "senales", panel: "duracion" })).toBe(true);
    expect(esPestanaPropia({ seccion: "control", pestana: "bandeja", panel: "duracion" })).toBe(false);
    expect(panelesSuperpuestos("control", "equipo")).toEqual(["codigo", "anular"]);
    // La ficha del caso de la Bandeja es un panel: al salir de la pestaña se cierra con su `foco` (N7c).
    expect(panelesSuperpuestos("control", "bandeja")).toEqual(["caso", "anular", "manzana"]);
    expect(PANELES_DEL_PERFIL).toContain("caso");
    // Control › Correcciones: las tres propias; Conciliación pide el corte de
    // Validación y su sub-vista espacial sigue heredada.
    for (const pestana of ["subsanaciones", "anulaciones", "conciliacion"]) {
      expect(esPestanaPropia({ seccion: "control", pestana, panel: null })).toBe(true);
    }
    expect(vistaDeDireccion({ seccion: "control", pestana: "conciliacion", panel: null }).seccion).toBe("calidad");
    expect(esPestanaPropia({ seccion: "control", pestana: "conciliacion", panel: "espacial" })).toBe(false);
    // Control › Ocurrencias y Reportes UMP propias; sus sub-vistas siguen heredadas.
    expect(esPestanaPropia({ seccion: "control", pestana: "ocurrencias", panel: null })).toBe(true);
    expect(esPestanaPropia({ seccion: "control", pestana: "reportes", panel: null })).toBe(true);
    expect(esPestanaPropia({ seccion: "control", pestana: "reportes", panel: "alertas" })).toBe(false);
    // Modelo: Metas y Cuotas propias; la sub-vista Manzanas sigue heredada.
    expect(esPestanaPropia({ seccion: "modelo", pestana: "metas", panel: null })).toBe(true);
    expect(esPestanaPropia({ seccion: "modelo", pestana: "metas", panel: "manzanas" })).toBe(false);
    expect(esPestanaPropia({ seccion: "modelo", pestana: "cuotas", panel: null })).toBe(true);
    // Insumos: las cuatro propias; lo que aún no se rehizo queda en sub-vistas heredadas.
    for (const pestana of ["conexiones", "mapeo", "padron", "historial"]) {
      expect(esPestanaPropia({ seccion: "insumos", pestana, panel: null })).toBe(true);
    }
    // Las acciones (releer la ficha, editar el mapeo, reemplazar el padrón) ya
    // tienen su botón en la vista: no se repiten como sub-vista (M10). Sólo
    // aparecen en el selector cuando están abiertas, para poder volver.
    expect(subvistasDePestana("insumos", "conexiones")).toEqual([]);
    expect(subvistasDePestana("insumos", "conexiones", "consola").map((item) => item.panel)).toEqual([null, "consola"]);
    expect(subvistasDePestana("insumos", "mapeo").map((item) => item.panel)).toEqual([null, "filtro"]);
    expect(subvistasDePestana("insumos", "mapeo", "editar").map((item) => item.panel)).toEqual([null, "editar", "filtro"]);
    expect(subvistasDePestana("insumos", "padron")).toEqual([]);
    expect(subvistasDePestana("insumos", "padron", "archivo").map((item) => item.panel)).toEqual([null, "archivo"]);
    expect(esPestanaPropia({ seccion: "insumos", pestana: "padron", panel: "archivo" })).toBe(false);
    // Los enlaces viejos vuelven a la vista principal, no a la sub-vista heredada.
    expect(direccionDeVista({ seccion: "fuentes", pestana: "form" })).toEqual({ seccion: "insumos", pestana: "conexiones", panel: null });
  });

  it("lista las sub-vistas sólo cuando hay más de una", () => {
    expect(subvistasDePestana("control", "senales").map((item) => item.panel)).toEqual([null, "duracion"]);
    expect(subvistasDePestana("control", "equipo")).toEqual([]);
  });

  it("no confunde la dirección escrita con una petición nueva", () => {
    const activa = { seccion: "control" as const, pestana: "bandeja", panel: null };
    expect(pideOtraDireccion(pedida("control", "bandeja"), activa)).toBe(false);
    expect(pideOtraDireccion(pedida("consultas", "registro"), activa)).toBe(false);
    expect(pideOtraDireccion(pedida("control", "equipo"), activa)).toBe(true);
    expect(pideOtraDireccion(pedida(null), activa)).toBe(false);
  });
});

describe("rótulo dentro de la pestaña", () => {
  it("Salidas lleva el rótulo en su tarjeta sin volverse pestaña propia (no pide cortes extra)", () => {
    const salidas = { seccion: "avance", pestana: "salidas", panel: null } as const;
    expect(llevaRotuloEnLaPestana(salidas)).toBe(true);
    expect(esPestanaPropia(salidas)).toBe(false);
    expect(llevaRotuloEnLaPestana(ATERRIZAJE_TERRITORIAL)).toBe(true);
  });

  it("Distritos y Ritmo diario pintan su selector en la tarjeta: la página no lo repite", () => {
    for (const panel of ["distritos", "ritmo"] as const) {
      expect(llevaRotuloEnLaPestana({ seccion: "avance", pestana: "resumen", panel })).toBe(true);
    }
  });

  // W5 (16 nov 2026): en Modelo › Metas el rótulo con el selector iba en la tarjeta en Cobertura y en la cabecera de
  // la página en Manzanas: saltaba 24 px en cada eje y la pastilla deslizante perdía la continuidad.
  it("Manzanas de Modelo › Metas pinta su selector en la tarjeta, como Cobertura", () => {
    expect(llevaRotuloEnLaPestana({ seccion: "modelo", pestana: "metas", panel: null })).toBe(true);
    expect(llevaRotuloEnLaPestana({ seccion: "modelo", pestana: "metas", panel: "manzanas" })).toBe(true);
    // Sigue montando la vista heredada y pidiendo su corte: no se vuelve pestaña propia.
    expect(esPestanaPropia({ seccion: "modelo", pestana: "metas", panel: "manzanas" })).toBe(false);
  });

  it("en Modelo y Avance, todas las sub-vistas de una pestaña ponen el rótulo en el mismo lugar", () => {
    for (const seccion of ["modelo", "avance"] as const) {
      for (const pestana of pestanasDeSeccion(seccion)) {
        const lugares = new Set(subvistasDePestana(seccion, pestana).map((item) => llevaRotuloEnLaPestana({ seccion, pestana, panel: item.panel })));
        expect([`${seccion}/${pestana}`, lugares.size <= 1]).toEqual([`${seccion}/${pestana}`, true]);
      }
    }
  });
});

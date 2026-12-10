// El libro de barrido (etapa 4): orden de columnas, fijas, "Ordenar por" desde los estratos, límites de la
// hoja Información, el cambio optimista y la vista previa sin datos inventados.
import { describe, expect, it } from "vitest";

import { columnasPorDefecto, normalizarConfigTelefonica, TELEFONO_DE_LA_ENCUESTA } from "../../../api/materialTelefonica";
import {
  aplicarCambioAlLibro,
  avisoDeLargo,
  columnasDelPut,
  conTelefonoDeLaEncuesta,
  filasDeVistaPrevia,
  gruposPresentes,
  incluirColumna,
  moverColumna,
  opcionesDeOrden,
} from "./modeloLibro";

const config = (extra: Record<string, unknown> = {}) => normalizarConfigTelefonica({
  campaign_id: "telefonica.principal", llave: "Código proGres", estratos: ["Región", "Sexo", "Estatus Legal"],
  sensibles: ["Estatus Legal"], telefonos: 2, reemplazo: true, responsables: ["Operador 2", "Operador 1"],
  status: [
    { codigo: "no_barrido", status: "No barrido", clase: "pendiente" },
    { codigo: "efectivo", status: "Efectivo", clase: "efectiva" },
    { codigo: "contactar_despues", status: "Contactar después", clase: "pendiente" },
  ],
  revision: 4,
  ...extra,
});

const nombres = (cs: Array<{ nombre: string }>) => cs.map((c) => c.nombre);

describe("columnas del barrido", () => {
  it("por defecto siguen el orden de R: identidad, la cola del operador y el reemplazo al final", () => {
    expect(nombres(config().columnas)).toEqual([
      "Cod pulso", "Código proGres", "Origen", "Tanda", "Nombre", "Teléfono 1", "Teléfono 2", "Región", "Sexo", "Estatus Legal",
      "Responsable", "Status", "Intentos", "Fecha", "Observación",
      "Reemplaza a", "Reemplazado por", "¿Se reemplaza con el respaldo?",
    ]);
    // "Teléfono de la encuesta" está apagada por defecto.
    expect(nombres(config().columnas)).not.toContain(TELEFONO_DE_LA_ENCUESTA);
    // Como en R: solo un teléfono o un estrato se excluye; Origen y Tanda son del reemplazo.
    expect(config().columnas.filter((c) => !c.fija).map((c) => c.nombre)).toEqual(["Teléfono 1", "Teléfono 2", "Región", "Sexo", "Estatus Legal"]);
    expect(config().columnas.find((c) => c.nombre === "Origen")?.grupo).toBe("reemplazo");
  });

  it("Cod pulso no se mueve ni cede el primer lugar", () => {
    const cs = config().columnas;
    expect(moverColumna(cs, 0, 3)).toBeNull();
    const arriba = moverColumna(cs, 4, 0);
    expect(arriba && nombres(arriba).slice(0, 3)).toEqual(["Cod pulso", "Nombre", "Código proGres"]);
    const abajo = moverColumna(cs, 1, cs.length - 1);
    expect(abajo && nombres(abajo).at(-1)).toBe("Código proGres");
    expect(moverColumna(cs, 3, 3)).toBeNull();
  });

  it("una fija no se excluye y una de la base sí", () => {
    const cs = config().columnas;
    expect(incluirColumna(cs, "Status", false)).toBeNull();
    expect(incluirColumna(cs, "Cod pulso", false)).toBeNull();
    const sinSexo = incluirColumna(cs, "Sexo", false);
    expect(sinSexo?.find((c) => c.nombre === "Sexo")?.incluida).toBe(false);
    expect(columnasDelPut(sinSexo ?? [])).toContainEqual({ nombre: "Sexo", incluida: false });
    expect(columnasDelPut(sinSexo ?? [])).toHaveLength(cs.length);
  });

  it("R manda la lista efectiva: se respeta su orden, Cod pulso sube al primer lugar y una fija nunca sale excluida", () => {
    const c = config({
      columnas: [
        { nombre: ["Nombre"], grupo: ["base"], protegida: [true], incluida: [true], fija: [false] },
        { nombre: "Cod pulso", grupo: "base", protegida: true, incluida: true, fija: true },
        { nombre: "Status", grupo: "operador", protegida: false, incluida: false, fija: true },
        { nombre: "Región", grupo: "raro", incluida: false },
        { nombre: "" },
      ],
    });
    expect(nombres(c.columnas)).toEqual(["Cod pulso", "Nombre", "Status", "Región"]);
    expect(c.columnas.find((x) => x.nombre === "Status")).toMatchObject({ incluida: true, protegida: false });
    // Sin grupo válido, el de la lista por defecto; sin `protegida`, la regla del grupo.
    expect(c.columnas.find((x) => x.nombre === "Región")).toMatchObject({ grupo: "base", protegida: true, incluida: false, fija: false });
  });

  it("Teléfono de la encuesta entra después de Status y sale sin tocar el resto", () => {
    const cs = config().columnas;
    const con = conTelefonoDeLaEncuesta(cs, true);
    expect(nombres(con).slice(nombres(con).indexOf("Status"), nombres(con).indexOf("Status") + 2)).toEqual(["Status", TELEFONO_DE_LA_ENCUESTA]);
    expect(nombres(conTelefonoDeLaEncuesta(con, false))).toEqual(nombres(cs));
    expect(nombres(columnasPorDefecto({ ...config(), telefono_encuesta: true }))).toEqual(nombres(con));
  });

  it("los grupos de la leyenda son los que tienen una columna incluida", () => {
    expect(gruposPresentes(config().columnas)).toEqual(["base", "asignacion", "operador", "reemplazo"]);
    expect(gruposPresentes(config({ reemplazo: false }).columnas)).toEqual(["base", "asignacion", "operador"]);
  });
});

describe("Ordenar por", () => {
  it("las opciones salen de los estratos del estudio, sin las sensibles ni una región fija", () => {
    expect(opcionesDeOrden(["Periodo de Llegada", "Sede", "Estatus Legal"], ["Estatus Legal"])).toEqual([
      { value: "codigo", label: "Código" },
      { value: "responsable", label: "Responsable y código" },
      { value: "Periodo de Llegada", label: "Periodo de Llegada y código" },
      { value: "Sede", label: "Sede y código" },
    ]);
    expect(opcionesDeOrden([], []).map((o) => o.value)).toEqual(["codigo", "responsable"]);
  });

  it("un orden por un estrato que ya no existe vuelve a código", () => {
    expect(config({ opciones: { ordenar_por: "Región" } }).opciones.ordenar_por).toBe("Región");
    expect(config({ opciones: { ordenar_por: ["Distrito"] } }).opciones.ordenar_por).toBe("codigo");
    expect(config().opciones).toEqual({ ordenar_por: "codigo", proteger: true, desplegable_status: true, desplegable_responsable: true, filtro: true });
  });
});

describe("hoja Información", () => {
  it("avisa cuando un texto pasa su límite", () => {
    expect(avisoDeLargo("fecha_campo", "23-11 al 05-12")).toBeNull();
    expect(avisoDeLargo("fecha_campo", "x".repeat(61))).toBe("Sobra 1 carácter: admite hasta 60.");
    expect(avisoDeLargo("speech_whatsapp", "x".repeat(1003))).toBe("Sobran 3 caracteres: admite hasta 1,000.");
    expect(avisoDeLargo("speech_whatsapp", `  ${"x".repeat(1000)}  `)).toBeNull();
  });
});

describe("cambio optimista", () => {
  it("aplica textos, opciones, columnas y el teléfono de la encuesta sin tocar lo demás", () => {
    const c = config();
    const otra = aplicarCambioAlLibro(c, {
      fecha_campo: " 23-11 al 05-12 ",
      opciones: { ...c.opciones, proteger: false },
      telefono_encuesta: true,
    });
    expect(otra.fecha_campo).toBe("23-11 al 05-12");
    expect(otra.opciones.proteger).toBe(false);
    expect(nombres(otra.columnas)).toContain(TELEFONO_DE_LA_ENCUESTA);
    expect(otra.revision).toBe(c.revision);
    const movida = moverColumna(c.columnas, 4, 1);
    const conOrden = aplicarCambioAlLibro(c, { columnas: columnasDelPut(movida ?? []) });
    expect(nombres(conOrden.columnas).slice(0, 2)).toEqual(["Cod pulso", "Nombre"]);
  });
});

describe("vista previa de la hoja Barrido", () => {
  it("usa el correlativo, el catálogo y los responsables declarados; resalta Contactar después", () => {
    const filas = filasDeVistaPrevia(config());
    expect(filas.map((f) => f.valores.Status)).toEqual(["", "Contactar después", "Efectivo", ""]);
    expect(filas.filter((f) => f.resaltada).map((f) => f.cod)).toEqual([2]);
    expect(filas.map((f) => f.valores.Responsable)).toEqual(["Operador 2", "Operador 1", "Operador 2", "Operador 1"]);
  });

  it("sin Contactar después en el catálogo no resalta nada y sin responsables no inventa nombres", () => {
    const filas = filasDeVistaPrevia(config({ status: [{ codigo: "efectivo", status: "Efectivo", clase: "efectiva" }], responsables: [] }));
    expect(filas.some((f) => f.resaltada)).toBe(false);
    expect(filas.every((f) => f.valores.Responsable === "")).toBe(true);
  });

  it("con Responsable y código, las filas se ordenan como en la hoja", () => {
    const filas = filasDeVistaPrevia(config({ opciones: { ordenar_por: "responsable" } }));
    expect(filas.map((f) => `${f.valores.Responsable} ${f.cod}`)).toEqual(["Operador 1 2", "Operador 1 4", "Operador 2 1", "Operador 2 3"]);
  });
});

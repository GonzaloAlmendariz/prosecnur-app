// La campaña telefónica (P10): normalizador de la configuración y navegación canónica.
import { describe, expect, it } from "vitest";

import { resolverSeccionTelefonica } from "../features/recopiladores/telefonica/navegacionTelefonica";
import { partirLista } from "../features/recopiladores/telefonica/modeloTelefonico";
import { normalizarConfigTelefonica, normalizarResumenBaseDeBarrido } from "./materialTelefonica";

describe("normalizarConfigTelefonica", () => {
  it("lee la configuración con escalares de R y descarta lo que no tiene forma", () => {
    const c = normalizarConfigTelefonica({
      campaign_id: ["telefonica.principal"],
      llave: "Código proGres",
      estratos: ["Periodo de Llegada"],
      telefonos: [3],
      reemplazo: [true],
      muestra: [400],
      backup: 400,
      responsables: {},
      status: [{ codigo: "efectivo", status: "Efectivo", clase: "efectiva" }, { codigo: "x", status: "", clase: "rara" }, { codigo: "y", status: "Raro", clase: "otra" }],
      status_propio: [false],
      revision: [2],
      lee_monitoreo: ["Código proGres", "Status"],
    });
    expect(c.telefonos).toBe(3);
    expect(c.observacion).toBe("Observación");
    expect(c.sensibles).toEqual([]);
    expect(normalizarConfigTelefonica({ telefonos: [4], observacion: ["Observaciones"], sensibles: ["Estatus Legal"] })).toMatchObject({
      telefonos: 4, observacion: "Observaciones", sensibles: ["Estatus Legal"],
    });
    expect(c.reemplazo).toBe(true);
    expect(c.muestra + c.backup).toBe(800);
    expect(c.responsables).toEqual([]);
    expect(c.status).toEqual([{ codigo: "efectivo", status: "Efectivo", clase: "efectiva", definicion: "" }, { codigo: "y", status: "Raro", clase: "pendiente", definicion: "" }]);
    expect(c.revision).toBe(2);
  });

  it("un payload vacío cae en valores seguros", () => {
    expect(normalizarConfigTelefonica(null)).toMatchObject({ llave: "Código", telefonos: 2, muestra: 0, revision: 0, status: [] });
  });

  it("conserva la definición de cada status y las estándar por código", () => {
    const c = normalizarConfigTelefonica({
      status: [
        { codigo: ["apagado"], status: ["Apagado"], clase: ["no_contacto"], definicion: ["  Números con el celular apagado. "] },
        { codigo: "propio", status: "Propio", clase: "pendiente", definicion: null },
      ],
      // Una lista de uno llega como objeto suelto; sin código o sin texto no sirve para emparejar.
      definiciones_estandar: [
        { codigo: ["efectivo"], status: ["Efectivo"], definicion: ["Encuestas realizadas."] },
        { codigo: "", status: "Sin código", definicion: "x" },
        { codigo: "vacia", status: "Vacía", definicion: "" },
      ],
    });
    expect(c.status.map((s) => s.definicion)).toEqual(["Números con el celular apagado.", ""]);
    expect(c.definiciones_estandar).toEqual([{ codigo: "efectivo", status: "Efectivo", definicion: "Encuestas realizadas." }]);
    expect(normalizarConfigTelefonica({ definiciones_estandar: { codigo: "apagado", status: "Apagado", definicion: "Apagado." } }).definiciones_estandar).toHaveLength(1);
    expect(normalizarConfigTelefonica(null).definiciones_estandar).toEqual([]);
  });
});

describe("normalizarConfigTelefonica, el libro de barrido (etapa 4)", () => {
  it("una configuración sin los campos del libro cae en los defectos del contrato", () => {
    const c = normalizarConfigTelefonica({ llave: "Código", telefonos: 1, estratos: ["Sede"] });
    expect(c).toMatchObject({ fecha_campo: "", enlace_encuesta: "", mas_informacion: "", speech_whatsapp: "", telefono_encuesta: false });
    expect(c.opciones).toEqual({ ordenar_por: "codigo", proteger: true, desplegable_status: true, desplegable_responsable: true, filtro: true });
    expect(c.columnas.map((x) => x.nombre)).toEqual(["Cod pulso", "Código", "Nombre", "Teléfono 1", "Sede", "Responsable", "Status", "Intentos", "Fecha", "Observación"]);
  });

  it("lee los textos, las opciones y las columnas como los serializa R", () => {
    const c = normalizarConfigTelefonica({
      estratos: ["Sede"],
      fecha_campo: ["23-11 al 05-12"], enlace_encuesta: ["https://x"], mas_informacion: [" Línea 01 "], speech_whatsapp: ["Hola,\nle escribimos."],
      telefono_encuesta: [true],
      opciones: { ordenar_por: ["Sede"], proteger: [false], filtro: "sí" },
      columnas: { nombre: ["Cod pulso"], grupo: ["base"], protegida: [true], incluida: [true], fija: [true] },
    });
    expect(c).toMatchObject({ fecha_campo: "23-11 al 05-12", mas_informacion: "Línea 01", speech_whatsapp: "Hola,\nle escribimos.", telefono_encuesta: true });
    // Un booleano que no es booleano no cambia el defecto.
    expect(c.opciones).toMatchObject({ ordenar_por: "Sede", proteger: false, filtro: true });
    // Una lista de uno llega como objeto suelto.
    expect(c.columnas).toEqual([{ nombre: "Cod pulso", grupo: "base", protegida: true, incluida: true, fija: true }]);
  });
});

describe("navegación y listas de la campaña telefónica", () => {
  it("la sección o pestaña desconocida cae en la primera de su nivel", () => {
    expect(resolverSeccionTelefonica("barrido", "status")).toEqual({ seccion: "barrido", pestana: "status" });
    expect(resolverSeccionTelefonica("barrido", "otra")).toEqual({ seccion: "barrido", pestana: "plantilla" });
    expect(resolverSeccionTelefonica("nada", null)).toEqual({ seccion: "casos", pestana: "configuracion" });
  });

  it("parte una lista por comas, sin vacíos ni repetidos", () => {
    expect(partirLista("Sede, Periodo de Llegada,, Sede\nComponente")).toEqual(["Sede", "Periodo de Llegada", "Componente"]);
  });
});

describe("normalizarResumenBaseDeBarrido", () => {
  it("lee los conteos como los serializa R", () => {
    expect(normalizarResumenBaseDeBarrido({ disponible: [true], casos: [1401], muestra: 1001, respaldo: [400], respaldo_fuera: 0, responsables: [10] }))
      .toEqual({ disponible: true, casos: 1401, muestra: 1001, respaldo: 400, respaldoFuera: 0, responsables: 10 });
  });

  it("sin selección conserva el motivo y el código que manda el backend", () => {
    expect(normalizarResumenBaseDeBarrido({ disponible: false, codigo: ["E_COLLECTION_BARRIDO_SIN_SELECCION"], motivo: ["Falta la selección"] }))
      .toEqual({ disponible: false, motivo: "Falta la selección", codigo: "E_COLLECTION_BARRIDO_SIN_SELECCION" });
    expect(normalizarResumenBaseDeBarrido(null).disponible).toBe(false);
  });
});

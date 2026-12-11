// La campaña telefónica (P10): normalizador de la configuración y navegación canónica.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resolverSeccionTelefonica } from "../features/recopiladores/telefonica/navegacionTelefonica";
import { partirLista } from "../features/recopiladores/telefonica/modeloTelefonico";
import {
  apiMaterialTelefonicaBaseCliente,
  apiMaterialTelefonicaSubirBaseCliente,
  normalizarBaseDelCliente,
  normalizarConfigTelefonica,
  normalizarResumenBaseDeBarrido,
  normalizarRondas,
  SIN_BASE_DEL_CLIENTE,
  SIN_LECTURA_DE_LA_BASE,
} from "./materialTelefonica";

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
    expect(resolverSeccionTelefonica("origen", "estados")).toEqual({ seccion: "preparacion", pestana: "estados" });
    expect(resolverSeccionTelefonica("entrega", "otra")).toEqual({ seccion: "salida", pestana: "asignacion" });
    expect(resolverSeccionTelefonica("nada", null)).toEqual({ seccion: "preparacion", pestana: "casos" });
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

// ---- Base del cliente y rondas (ADR 0156) ----------------------------------------------------------------

const RESUMEN = {
  ronda: [2],
  archivo: ["Base_clientes_llenada.xlsx"],
  huella: "a8f3",
  leida_en: "2026-12-01T10:00:00",
  filas: [1401],
  muestra: [1001],
  respaldo: [400],
  llave: ["Código de usuario"],
  telefonos: ["Teléfono 1", "Teléfono 2", "Teléfono 3"],
  estratos: ["Región", "Sexo"],
  otras_columnas: "Correo",
  problemas: [
    { tipo: "llave_repetida", filas: [9, 4, 4], detalle: "El código 1023 aparece dos veces." },
    { tipo: "estrato_faltante", filas: {}, detalle: "Falta la columna Grupo de edad." },
    { tipo: "", filas: [3], detalle: "" },
  ],
  vista_previa: [
    { "Código de usuario": "1023", Origen: "Muestra", "Teléfono 1": 987654321 },
    { "Código de usuario": "1024", Origen: "Respaldo", Región: "Lima" },
    { "Código de usuario": "1", Origen: "x" }, { "Código de usuario": "2" }, { "Código de usuario": "3" }, { "Código de usuario": "4" },
  ],
};

const respuestaJson = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("normalizarRondas", () => {
  it("sin rondas declaradas, la campaña tiene la ronda 1 en curso", () => {
    expect(normalizarRondas(undefined, undefined)).toEqual({ rondas: [{ numero: 1, estado: "en_curso", creada: "" }], ronda_actual: 1 });
    expect(normalizarConfigTelefonica({}).rondas).toHaveLength(1);
  });

  it("ordena, descarta repetidas y cae en la última si la actual no existe", () => {
    const r = normalizarRondas([{ numero: [2], estado: "en_curso" }, { numero: 1, estado: ["cerrada"], creada: "2026-11-01" }, { numero: 2 }, { numero: 0 }], [7]);
    expect(r.rondas.map((x) => [x.numero, x.estado])).toEqual([[1, "cerrada"], [2, "en_curso"]]);
    expect(r.ronda_actual).toBe(2);
    expect(normalizarRondas({ numero: 1, estado: "cerrada" }, 1).ronda_actual).toBe(1);
  });
});

describe("normalizarBaseDelCliente", () => {
  it("lee el resumen con escalares de R, problemas con sus filas y hasta cinco filas de vista previa", () => {
    const e = normalizarBaseDelCliente(RESUMEN, 2);
    if (!e.disponible) throw new Error("se esperaba una base");
    expect(e.base).toMatchObject({ ronda: 2, archivo: "Base_clientes_llenada.xlsx", filas: 1401, muestra: 1001, respaldo: 400, telefonos: 3, otras_columnas: ["Correo"] });
    expect(e.base.problemas).toEqual([
      { tipo: "llave_repetida", filas: [4, 9], detalle: "El código 1023 aparece dos veces." },
      { tipo: "estrato_faltante", filas: [], detalle: "Falta la columna Grupo de edad." },
    ]);
    expect(e.base.vista_previa.filas).toHaveLength(5);
    expect(e.base.vista_previa.columnas).toEqual(["Código de usuario", "Origen", "Teléfono 1", "Región"]);
    expect(e.base.vista_previa.filas[0]["Teléfono 1"]).toBe("987654321");
  });

  it("sin archivo ni filas, o sin respuesta, la ronda queda sin base y con su causa", () => {
    expect(normalizarBaseDelCliente(null, 3)).toEqual({ disponible: false, ronda: 3, causa: SIN_BASE_DEL_CLIENTE });
    expect(normalizarBaseDelCliente({ disponible: false, motivo: "La ronda no tiene base." }, 1)).toEqual({ disponible: false, ronda: 1, causa: "La ronda no tiene base." });
    expect(normalizarBaseDelCliente({ telefonos: 2 }, 1).disponible).toBe(false);
  });
});

const almacen = new Map<string, string>();
const simularAlmacen = () => vi.stubGlobal("localStorage", {
  getItem: (k: string) => almacen.get(k) ?? null,
  setItem: (k: string, v: string) => { almacen.set(k, v); },
  removeItem: (k: string) => { almacen.delete(k); },
});

describe("la base del cliente contra el backend", () => {
  beforeEach(simularAlmacen);
  afterEach(() => vi.unstubAllGlobals());

  it("un backend sin la ruta (404) muestra la ronda sin base, sin romper", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "404 - Resource Not Found" }), { status: 404 })));
    await expect(apiMaterialTelefonicaBaseCliente("telefonica.principal", 1)).resolves.toEqual({ disponible: false, ronda: 1, causa: SIN_LECTURA_DE_LA_BASE });
  });

  it("un error de dominio no se disfraza de base vacía", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => respuestaJson({ error: { code: "E_CAMPAIGN_NOT_FOUND", message: "No existe la campaña." } }, 404)));
    await expect(apiMaterialTelefonicaBaseCliente("x", 1)).rejects.toThrow("No existe la campaña.");
  });

  it("subir pasa por /api/files/upload con su kind y manda id, ronda y file_id", async () => {
    const fetch = vi.fn(async (url: string) => (String(url).includes("/api/files/upload")
      ? respuestaJson({ file_id: "f-1", kind: "telefonica_base_cliente", original_name: "b.xlsx", size: 10, ext: "xlsx" }, 201)
      : respuestaJson(RESUMEN)));
    vi.stubGlobal("fetch", fetch);
    const e = await apiMaterialTelefonicaSubirBaseCliente("telefonica.principal", 2, new File(["x"], "b.xlsx"));
    expect(e.disponible).toBe(true);
    expect(String(fetch.mock.calls[0][0])).toContain("/api/files/upload?kind=telefonica_base_cliente");
    const [url, init] = fetch.mock.calls[1] as unknown as [string, RequestInit];
    expect(url).toContain("/api/recopiladores/campaigns/telefonica/base-cliente");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ id: "telefonica.principal", ronda: 2, file_id: "f-1" });
  });
});

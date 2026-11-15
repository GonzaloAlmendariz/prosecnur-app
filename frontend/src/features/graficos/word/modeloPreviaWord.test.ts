import { describe, expect, it } from "vitest";
import { causaSinPrevia, cuerpoPreviaWord, MENSAJE_SIN_PAGINAS, senalDeProgreso } from "./modeloPreviaWord";

const base = { fase: "inactiva" as const, jobId: null, paginas: 0, mensaje: "", causa: null };

// P1: el cuerpo de la vista previa del Word quedaba en blanco con un motivo (panel abierto por enlace) y en el primer
// cuadro antes del job. Cada combinación tiene ahora su rama.
describe("cuerpoPreviaWord", () => {
  it("con motivo y sin job: la causa, nunca un cuerpo vacío", () => {
    expect(cuerpoPreviaWord({ ...base, causa: "sin-laminas" })).toEqual({ tipo: "sin-previa", causa: "sin-laminas", titulo: "Informe sin láminas" });
    expect(cuerpoPreviaWord({ ...base, causa: "sin-base" })).toMatchObject({ tipo: "sin-previa", titulo: "Base sin preparar" });
  });

  it("con motivo, unas páginas viejas no se muestran como si fueran del informe", () => {
    expect(cuerpoPreviaWord({ ...base, fase: "lista", paginas: 12, causa: "sin-laminas" }).tipo).toBe("sin-previa");
  });

  it("inactiva sin motivo o generando sin id: una sola señal de espera", () => {
    expect(cuerpoPreviaWord(base)).toEqual({ tipo: "esperando" });
    expect(cuerpoPreviaWord({ ...base, fase: "exportando" })).toEqual({ tipo: "esperando" });
    expect(cuerpoPreviaWord({ ...base, fase: "convirtiendo" })).toEqual({ tipo: "esperando" });
  });

  it("con id de job, la fase manda", () => {
    expect(cuerpoPreviaWord({ ...base, fase: "exportando", jobId: "j1" })).toEqual({ tipo: "generando", jobId: "j1" });
    expect(cuerpoPreviaWord({ ...base, fase: "convirtiendo", jobId: "j2" })).toEqual({ tipo: "convirtiendo", jobId: "j2" });
  });

  it("error con su causa y, sin mensaje, uno por defecto", () => {
    expect(cuerpoPreviaWord({ ...base, fase: "error", mensaje: "Falta la plantilla." })).toEqual({ tipo: "error", mensaje: "Falta la plantilla." });
    expect(cuerpoPreviaWord({ ...base, fase: "error" })).toEqual({ tipo: "error", mensaje: "No se pudo generar el Word." });
  });

  it("lista: páginas o su vacío propio", () => {
    expect(cuerpoPreviaWord({ ...base, fase: "lista", paginas: 3 })).toEqual({ tipo: "paginas" });
    expect(cuerpoPreviaWord({ ...base, fase: "lista" })).toEqual({ tipo: "sin-paginas", mensaje: MENSAJE_SIN_PAGINAS });
  });
});

describe("causaSinPrevia", () => {
  it("sin base preparada manda sobre el informe vacío", () => {
    expect(causaSinPrevia(false, 0)).toBe("sin-base");
    expect(causaSinPrevia(true, 0)).toBe("sin-laminas");
    expect(causaSinPrevia(true, 52)).toBeNull();
  });
});

// X1 (H14 del QA de la oleada 1): la espera del Word muestra una sola señal. Sin porcentaje no queda la "…" suelta, y el
// mensaje genérico del worker ("Trabajando...") no repite lo que ya dice el rótulo del progreso.
describe("senalDeProgreso", () => {
  it("sin progreso no hay porcentaje ni mensaje que mostrar", () => {
    expect(senalDeProgreso(null)).toEqual({ porcentaje: false, mensaje: false });
  });

  it("el arranque del worker es una sola señal: ni porcentaje ni mensaje", () => {
    expect(senalDeProgreso({ phase: "running", message: "Trabajando..." })).toEqual({ porcentaje: false, mensaje: false });
    expect(senalDeProgreso({ phase: "running", message: "Trabajando…" })).toEqual({ porcentaje: false, mensaje: false });
    expect(senalDeProgreso({ phase: "running", message: "  " })).toEqual({ porcentaje: false, mensaje: false });
  });

  it("con porcentaje y un mensaje propio, los dos se ven", () => {
    expect(senalDeProgreso({ phase: "render", percent: 60, message: "Renderizando documento" }))
      .toEqual({ porcentaje: true, mensaje: true });
    expect(senalDeProgreso({ phase: "render", percent: 0 })).toEqual({ porcentaje: true, mensaje: false });
  });
});

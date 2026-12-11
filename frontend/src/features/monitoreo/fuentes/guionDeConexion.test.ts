import { describe, expect, it } from "vitest";

import type { MonitoreoActorUnit, MonitoreoSource } from "../../../api/client";
import { fuentesDelPapel, guionConEstado, guionDeConexion, piezaPorLaQueSeguir, piezaSiguienteTrasConectar } from "./guionDeConexion";
import { canalesDelPublico } from "./rosterDeActores";
import { direccionParaArmarControl, piezaEnFoco, actorEnFoco } from "./abrirConectarFuente";

// El panel de conectar fuente preguntaba «Google Sheets / Kobo / SurveyMonkey»
// para cualquier estudio. Medido en `acnur_pdm` (family telefónico): ofrecía
// SurveyMonkey —que ese modo no usa— con el mismo peso que las otras dos, y
// preseleccionaba «Universo» cuando lo que ordena el estudio es el barrido.

const fuente = (over: Partial<MonitoreoSource>): MonitoreoSource => ({
  id: over.id ?? "s1",
  kind: over.kind ?? "google_sheets",
  label: over.label ?? "Fuente",
  enabled: over.enabled ?? true,
  role: over.role,
  dimensions: over.dimensions,
} as MonitoreoSource);

describe("cada modo declara sus piezas, no una lista de proveedores", () => {
  it("telefónico ordena barrido, universo, encuesta y la hoja de supervisión opcional", () => {
    // El orden es la dependencia: sin barrido el padrón es una lista de
    // teléfonos sin operación.
    expect(guionDeConexion("telefonico").piezas.map((p) => p.papel)).toEqual([
      "barrido",
      "universo",
      "respuestas",
      // Opcional: sólo la usa Control › Supervisión para publicar sus rondas.
      "supervision",
      // Opcional: el formulario de control de campo, que se arma en Formularios.
      "control",
    ]);
  });

  it("telefónico no ofrece SurveyMonkey en ninguna pieza", () => {
    const servicios = guionDeConexion("telefonico").piezas.flatMap((p) => p.servicios);
    expect(servicios).not.toContain("surveymonkey");
  });

  it("una hoja de barrido no pregunta el proveedor", () => {
    // Con un solo servicio posible no hay decisión, y el paso desaparece.
    const barrido = guionDeConexion("telefonico").piezas.find((p) => p.papel === "barrido")!;
    expect(barrido.servicios).toEqual(["google_sheets"]);
  });

  it("acreditación reparte sus piezas por actor y telefónico no", () => {
    // El formulario de control es uno para el estudio: lleva el actor como campo, no se conecta por actor.
    // La hoja de supervisión también es una: las rondas numeran entre todos los públicos.
    expect(guionDeConexion("acreditacion").piezas.filter((p) => p.papel !== "control" && p.papel !== "supervision").every((p) => p.porActor)).toBe(true);
    expect(guionDeConexion("acreditacion").piezas.find((p) => p.papel === "supervision")).toMatchObject({ porActor: false, opcional: true });
    expect(guionDeConexion("telefonico").piezas.some((p) => p.porActor)).toBe(false);
  });

  it("acreditación empieza por los instrumentos", () => {
    expect(guionDeConexion("acreditacion").piezas[0].papel).toBe("respuestas");
  });

  it("las respuestas de acreditación sí admiten elegir entre dos plataformas", () => {
    const respuestas = guionDeConexion("acreditacion").piezas[0];
    expect(respuestas.servicios).toEqual(["surveymonkey", "kobo"]);
  });

  it("una familia desconocida cae en el guion genérico en vez de romperse", () => {
    expect(guionDeConexion(undefined).familia).toBe("digital_general");
    expect(guionDeConexion("lo-que-sea").piezas.length).toBeGreaterThan(0);
  });
});

describe("el guion se lee con el estado real del estudio encima", () => {
  it("una fuente conectada pero apagada no pone lista su pieza", () => {
    const { piezas } = guionConEstado("telefonico", [
      fuente({ id: "e", kind: "kobo", role: "respuestas", enabled: false }),
    ]);
    expect(piezas.find((p) => p.papel === "respuestas")!.lista).toBe(false);
  });

  it("en telefónico el barrido cubre el universo cuando es la misma hoja", () => {
    // Regla de dominio, no atajo: muchos estudios telefónicos llevan las dos
    // cosas en una sola hoja —cada fila es una persona con su estado de llamada
    // al lado— y el motor ya lo resuelve así. Sin esto el panel pedía conectar
    // un padrón que el estudio ya tenía, contradiciendo a la pantalla de al lado.
    const { piezas } = guionConEstado("telefonico", [fuente({ id: "b", role: "barrido" })]);
    const universo = piezas.find((p) => p.papel === "universo")!;
    expect(universo.lista).toBe(true);
    expect(universo.cubiertaCon).toBe("Hoja de barrido");
  });

  it("sin barrido el universo sigue faltando", () => {
    const { piezas } = guionConEstado("telefonico", []);
    const universo = piezas.find((p) => p.papel === "universo")!;
    expect(universo.lista).toBe(false);
    expect(universo.cubiertaCon).toBe("");
  });

  it("en acreditación ninguna pieza cubre a otra", () => {
    // Un padrón no se deduce de una encuesta: son universos distintos.
    const { piezas } = guionConEstado("acreditacion", [
      fuente({ id: "e", kind: "surveymonkey", role: "respuestas", dimensions: { actor: "Docentes" } }),
    ]);
    expect(piezas.find((p) => p.papel === "universo")!.lista).toBe(false);
  });

  it("en acreditación lista los actores que ya tienen cada pieza", () => {
    const { piezas } = guionConEstado("acreditacion", [
      fuente({ id: "e1", kind: "surveymonkey", role: "respuestas", dimensions: { actor: "Docentes" } }),
      fuente({ id: "e2", kind: "surveymonkey", role: "respuestas", dimensions: { actor: "Egresados" } }),
    ]);
    expect(piezas[0].actores).toEqual(["Docentes", "Egresados"]);
  });
});

describe("piezaPorLaQueSeguir", () => {
  it("en telefónico manda al barrido antes que al padrón", () => {
    const { piezas } = guionConEstado("telefonico", []);
    expect(piezaPorLaQueSeguir(piezas)?.papel).toBe("barrido");
  });

  it("con el barrido puesto salta al universo sólo si no lo cubre", () => {
    // Con el barrido conectado el universo queda cubierto, así que lo que falta
    // de verdad es la encuesta. Mandar al padrón sería mandar a rehacer algo.
    const conBarrido = guionConEstado("telefonico", [fuente({ role: "barrido" })]);
    expect(piezaPorLaQueSeguir(conBarrido.piezas)?.papel).toBe("respuestas");

    const soloEncuesta = guionConEstado("telefonico", [fuente({ kind: "kobo", role: "respuestas" })]);
    expect(piezaPorLaQueSeguir(soloEncuesta.piezas)?.papel).toBe("barrido");
  });

  it("en acreditación con todo conectado sigue habiendo actor que sumar", () => {
    // Una pieza repartida por actor nunca está terminada: siempre puede entrar
    // otro, y ese es el caso que trae a alguien al panel.
    const { piezas } = guionConEstado("acreditacion", [
      fuente({ id: "e", kind: "surveymonkey", role: "respuestas", dimensions: { actor: "Docentes" } }),
      fuente({ id: "u", role: "universo", dimensions: { actor: "Docentes" } }),
    ]);
    expect(piezas.every((p) => p.lista)).toBe(true);
    expect(piezaPorLaQueSeguir(piezas)?.papel).toBe("respuestas");
  });
});

describe("el formulario de control de campo", () => {
  it("cada modo cierra su guion con la pieza de control, opcional y por Kobo", () => {
    for (const familia of ["telefonico", "acreditacion", "territorial", "aulas_universitarias", "digital_general"]) {
      const piezas = guionDeConexion(familia).piezas;
      const control = piezas[piezas.length - 1];
      expect(control.papel).toBe("control");
      expect(control.opcional).toBe(true);
      expect(control.servicios).toEqual(["kobo"]);
    }
  });

  it("territorial nombra el consolidado del recorrido y no pide la hoja de ruta, que llega de Hojas de ruta", () => {
    const piezas = guionDeConexion("territorial").piezas;
    expect(piezas.map((p) => p.papel)).toEqual(["respuestas", "control"]);
    expect(piezas[1].titulo).toBe("Consolidado del recorrido de la UMP");
  });

  it("cuenta como conectada la fuente de auditoría y el formulario de ocurrencias territorial", () => {
    const sources = [
      fuente({ id: "a", role: "auditoria" }),
      fuente({ id: "o", role: "ocurrencias_campo" }),
      fuente({ id: "r", role: "respuestas" }),
    ];
    expect(fuentesDelPapel(sources, "control").map((s) => s.id)).toEqual(["a", "o"]);
  });

  it("una opcional sin conectar queda lista pero no conectada: el guion no le pone el visto", () => {
    const { piezas } = guionConEstado("telefonico", []);
    const control = piezas.find((p) => p.papel === "control")!;
    expect(control.lista).toBe(true);
    expect(control.conectada).toBe(false);
  });
});

describe("la vuelta desde Formularios", () => {
  it("arma el formulario en el editor y vuelve al panel abierto en la pieza de control", () => {
    const destino = direccionParaArmarControl("/monitoreo", "?modo=telefonico&seccion=insumos");
    const url = new URL(destino, "http://x");
    expect(url.pathname).toBe("/editor-xlsform");
    expect(url.searchParams.get("panel")).toBe("nuevo-control");
    const volver = url.searchParams.get("volver")!;
    expect(volver.startsWith("/monitoreo?")).toBe(true);
    const search = volver.slice(volver.indexOf("?"));
    expect(new URLSearchParams(search).get("panel")).toBe("conectar-fuente");
    expect(piezaEnFoco(search)).toBe("control");
    // La pieza no se confunde con un actor.
    expect(actorEnFoco(search)).toBe("");
  });
});

// Gonzalo (11 dic 2026): "en Telefónica a veces lo único que hace falta es la base de barrido". En multiactor lo
// que se exige sale de los canales que cada público declara en Material, no de una lista fija.
describe("multiactor: cada público pide las bases de su canal", () => {
  const publico = (actor: string, canales: string[]): MonitoreoActorUnit => ({
    id: actor.toLowerCase(), type: "actor", actor, label: actor, segment: "", group: "", origin: "declarado",
    phone: { enabled: canales.includes("telefonico"), role: "none" },
    canales: canales.map((canal, i) => ({ ronda: i + 1, canal })),
  });
  const elenco = [publico("Docentes", ["correo"]), publico("Egresados", ["telefonico"])];
  const de = (papel: string) => (piezas: ReturnType<typeof guionConEstado>["piezas"]) => piezas.find((p) => p.papel === papel)!;

  it("al público que solo se llama no se le pide padrón y sí su barrido", () => {
    const sources = [
      fuente({ id: "u1", role: "universo", dimensions: { actor: "Docentes" } }),
      fuente({ id: "r1", role: "respuestas", kind: "surveymonkey", dimensions: { actor: "Docentes" } }),
      fuente({ id: "r2", role: "respuestas", kind: "kobo", dimensions: { actor: "Egresados" } }),
    ];
    const { piezas } = guionConEstado("acreditacion", sources, elenco);
    expect(de("universo")(piezas)).toMatchObject({ requeridos: ["Docentes"], faltan: [], lista: true, cubiertosPorOtra: ["Egresados"] });
    expect(de("barrido")(piezas)).toMatchObject({ requeridos: ["Egresados"], faltan: ["Egresados"], lista: false, opcional: false });
    expect(piezaPorLaQueSeguir(piezas)?.papel).toBe("barrido");
    // Tras la encuesta de Egresados lo siguiente es SU barrido, no un padrón.
    expect(piezaSiguienteTrasConectar(piezas, "respuestas", "Egresados")?.papel).toBe("barrido");
  });

  // Gonzalo (11 dic 2026): con "4 actores: …" y un visto por tarjeta "no queda muy claro quién tiene qué".
  it("cada pieza dice, público por público, si está conectada, si falta o si no se pide", () => {
    const sources = [
      fuente({ id: "u1", role: "universo", dimensions: { actor: "Docentes" } }),
      fuente({ id: "r2", role: "respuestas", kind: "kobo", dimensions: { actor: "Egresados" } }),
    ];
    const { piezas } = guionConEstado("acreditacion", sources, elenco);
    expect(de("universo")(piezas).porPublico).toEqual([
      { publico: "Docentes", estado: "conectada" },
      { publico: "Egresados", estado: "no-se-pide" },
    ]);
    expect(de("respuestas")(piezas).porPublico).toEqual([
      { publico: "Docentes", estado: "falta" },
      { publico: "Egresados", estado: "conectada" },
    ]);
    expect(de("barrido")(piezas).porPublico).toEqual([
      { publico: "Docentes", estado: "no-se-pide" },
      { publico: "Egresados", estado: "falta" },
    ]);
    expect(canalesDelPublico(elenco, "Egresados")).toBe("Teléfono (ronda 1)");
    expect(canalesDelPublico([publico("Docentes", ["correo", "telefonico"])], "docentes")).toBe("Correo (ronda 1), Teléfono (ronda 2)");
    expect(canalesDelPublico([], "Otro")).toBe("Correo, sin canales declarados");
  });

  it("con su barrido, el público telefónico queda completo sin padrón", () => {
    const sources = [
      fuente({ id: "u1", role: "universo", dimensions: { actor: "Docentes" } }),
      fuente({ id: "r1", role: "respuestas", dimensions: { actor: "Docentes" } }),
      fuente({ id: "r2", role: "respuestas", dimensions: { actor: "Egresados" } }),
      fuente({ id: "b2", role: "barrido", dimensions: { actor: "Egresados" } }),
    ];
    const { piezas } = guionConEstado("acreditacion", sources, elenco);
    expect(piezas.filter((p) => !p.lista).map((p) => p.papel)).toEqual([]);
  });

  it("un estudio sin rondas telefónicas no ofrece el barrido", () => {
    const { guion, piezas } = guionConEstado("acreditacion", [], [publico("Docentes", ["correo"])]);
    expect(piezas.map((p) => p.papel)).not.toContain("barrido");
    expect(guion.piezas.map((p) => p.papel)).not.toContain("barrido");
    expect(de("universo")(piezas).faltan).toEqual(["Docentes"]);
  });

  it("un padrón repartido y la encuesta que hereda el público cubren al público nuevo", () => {
    const sources = [
      { ...fuente({ id: "u1", role: "universo", dimensions: { actor: "Docentes Campus" } }), actor_var: "Modalidad", actor_map: { CENTRUM: "Docentes CENTRUM" } },
      { ...fuente({ id: "r1", role: "respuestas", kind: "surveymonkey", dimensions: { actor: "Docentes Campus" } }), actor_por_padron: true },
    ] as MonitoreoSource[];
    const { piezas } = guionConEstado("acreditacion", sources, [publico("Docentes Campus", ["correo"]), publico("Docentes CENTRUM", ["correo"])]);
    expect(de("universo")(piezas).faltan).toEqual([]);
    expect(de("respuestas")(piezas).faltan).toEqual([]);
    // Un padrón por columna, sin mapa ni público propio, trae a todos.
    const porColumna = [{ ...fuente({ id: "u2", role: "universo", dimensions: {} }), actor_var: "Público" }] as MonitoreoSource[];
    expect(de("universo")(guionConEstado("acreditacion", porColumna, [publico("Docentes", ["correo"])]).piezas).faltan).toEqual([]);
  });

  it("sin elenco declarado se mantiene el guion de siempre", () => {
    const { piezas } = guionConEstado("acreditacion", []);
    expect(de("barrido")(piezas)).toMatchObject({ opcional: true, requeridos: null });
  });
});

describe("aulas no pide un marco en hoja de cálculo", () => {
  it("el plan llega de Cálculo de muestra; el guion solo pide el formulario del aula", () => {
    const papeles = guionDeConexion("aulas_universitarias").piezas.map((p) => p.papel);
    expect(papeles).not.toContain("universo");
    expect(papeles).toContain("respuestas");
  });
});

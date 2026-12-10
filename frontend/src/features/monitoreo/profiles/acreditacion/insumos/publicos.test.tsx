import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoActorUnit, MonitoreoSource } from "../../../../../api/client";
import { canalesDeLaMatriz, celda, fuenteRepiteAlPublico, nombreVisibleDeFuente, padronesPorPublico } from "./publicosModelo";
import { Publicos } from "./Publicos";

const fuente = (id: string, role: string, kind: string, actor: string, canal = ""): MonitoreoSource =>
  ({ id, label: id, kind, role, enabled: true, dimensions: { actor, ...(canal ? { canal } : {}) } }) as unknown as MonitoreoSource;

const FUENTES = [
  fuente("Universo · Egresados", "universo", "google_sheets", "Egresados"),
  fuente("Barrido · Egresados", "barrido", "google_sheets", "Egresados"),
  fuente("SurveyMonkey · Egresados · Correo", "respuestas", "surveymonkey", "Egresados", "correo"),
  fuente("SurveyMonkey · Egresados · Teléfono", "respuestas", "surveymonkey", "Egresados", "telefono"),
  fuente("Universo · Estudiantes", "universo", "google_sheets", "Estudiantes"),
  fuente("SurveyMonkey · Estudiantes · QR", "respuestas", "surveymonkey", "Estudiantes", "qr"),
];
const CUOTAS = [
  { actor: "Egresados", universo: 270, efectivas: 178, meta: 108, variables: [{ variable: "Ciclo de egreso", categorias: 10 }] },
  { actor: "Estudiantes", universo: 180, efectivas: 173, meta: 126, variables: [] },
];

describe("Insumos › Públicos", () => {
  it("relaciona cada público con su padrón, encuestas, barrido y variables", () => {
    const filas = padronesPorPublico(["Egresados", "Estudiantes", "Docentes"], FUENTES, CUOTAS);
    expect(filas.map((fila) => [fila.publico, fila.padrones.length, fila.encuestas.length, fila.barridos.length, fila.personas])).toEqual([
      ["Egresados", 1, 2, 1, 270], ["Estudiantes", 1, 1, 0, 180], ["Docentes", 0, 0, 0, null],
    ]);
    const canales = canalesDeLaMatriz(filas);
    expect(canales[0]).toBe("Barrido");
    expect(celda(filas[0], "Barrido")).toEqual({ canal: "Barrido", fuentes: 1, servicios: ["Google Sheets"] });
  });

  it("la vista no muestra claves crudas", () => {
    const unidades = [
      { id: "egresados", type: "actor", actor: "Egresados", label: "Egresados", segment: "", group: "", origin: "declarado", phone: { enabled: true, role: "target" } },
    ] as unknown as MonitoreoActorUnit[];
    const html = renderToStaticMarkup(
      <MemoryRouter><Publicos sources={FUENTES} unidades={unidades} llave={["CodPulso", "Código PUCP"]} cuotasDePrueba={CUOTAS} /></MemoryRouter>,
    );
    expect(html).toContain("Canales de entrada por público");
    expect(html).toContain("Ciclo de egreso");
    expect(html).not.toMatch(/>[a-z0-9]+([_-][a-z0-9]+)+</);
  });

  it("los canales por ronda se leen aquí y se cambian en Material de campo (ADR 0161)", () => {
    const unidades = [
      { id: "egresados", type: "actor", actor: "Egresados", label: "Egresados", segment: "", group: "", origin: "declarado",
        canales: [{ ronda: 1, canal: "correo" }, { ronda: 2, canal: "telefonico" }] },
      { id: "estudiantes", type: "actor", actor: "Estudiantes", label: "Estudiantes", segment: "", group: "", origin: "declarado" },
    ] as unknown as MonitoreoActorUnit[];
    const html = renderToStaticMarkup(
      <MemoryRouter><Publicos sources={FUENTES} unidades={unidades} llave={["Token"]} cuotasDePrueba={CUOTAS} /></MemoryRouter>,
    );
    expect(html).toContain("Canales por ronda");
    expect(html).toContain("Ronda 2");
    expect(html).toContain('href="/material-campo?panel=canales-publicos&amp;foco=egresados"');
    expect(html).toContain("Solo correo");
    expect(html).not.toContain("Sumar ronda");
    expect(html).not.toContain('role="switch"');
  });

  it("con un solo canal no pinta la matriz de una columna, y la llave solo se nombra con enlace a Reglas", () => {
    const soloCorreo = [
      fuente("Universo · Egresados", "universo", "google_sheets", "Egresados"),
      fuente("SurveyMonkey · Egresados · Correo", "respuestas", "surveymonkey", "Egresados", "correo"),
    ];
    const html = renderToStaticMarkup(
      <MemoryRouter><Publicos sources={soloCorreo} unidades={[]} llave={["Token"]} cuotasDePrueba={CUOTAS} /></MemoryRouter>,
    );
    expect(html).not.toContain("Canales de entrada por público");
    // Mapa M4: la llave se declara en un solo lugar (Insumos › Reglas).
    expect(html).toContain("Se cruza con las respuestas por &quot;Token&quot;.");
    expect(html).toContain("pestana=reglas");
    expect(html).not.toContain("acr-in-llave");
  });
});

describe("nombre visible de una fuente", () => {
  it("quita el papel de la etiqueta guardada y reconoce cuándo repite al público", () => {
    const padron = fuente("Universo · Egresados", "universo", "google_sheets", "Egresados");
    expect(nombreVisibleDeFuente(padron)).toBe("Egresados");
    expect(fuenteRepiteAlPublico(padron, "egresados")).toBe(true);
    expect(nombreVisibleDeFuente(fuente("Acreditación 2026 - Egresados", "respuestas", "surveymonkey", "Egresados"))).toBe("Acreditación 2026 - Egresados");
    expect(nombreVisibleDeFuente(fuente("Universo · Profesores · Lima", "universo", "google_sheets", "Profesores"))).toBe("Profesores · Lima");
    expect(nombreVisibleDeFuente(fuente("Base - Docentes 2025", "universo", "google_sheets", "Docentes"))).toBe("Base - Docentes 2025");
  });
});

describe("padrón repartido entre dos públicos", () => {
  it("el padrón y la encuesta que hereda aparecen también bajo el público del mapa", () => {
    const padron = { ...fuente("Universo · Profesores", "universo", "google_sheets", "Docentes Campus"), actor_var: "Modalidad docente", actor_map: { CENTRUM: "Docentes CENTRUM" } };
    const encuesta = { ...fuente("Acreditación 2026 - Profesores", "respuestas", "surveymonkey", "Docentes Campus"), actor_por_padron: true };
    const filas = padronesPorPublico(["Docentes Campus", "Docentes CENTRUM"], [padron, encuesta], []);
    expect(filas[1].padrones.map((item) => item.label)).toEqual(["Universo · Profesores"]);
    expect(filas[1].encuestas.map((item) => item.label)).toEqual(["Acreditación 2026 - Profesores"]);
    expect(filas[0].padrones).toHaveLength(1);
  });
});

describe("padrón con columna de público y sin mapa", () => {
  it("es el padrón de cada público que trae personas, y las encuestas por padrón los alimentan", () => {
    const padron = { ...fuente("Padrón del estudio", "universo", "google_sheets", ""), actor_var: "Público", actor_map: {} };
    const encuesta = { ...fuente("Encuesta compartida", "respuestas", "kobo", "Docentes"), actor_por_padron: true };
    const cuotas = [
      { actor: "Docentes", universo: 400, efectivas: 90, meta: 120, variables: [] },
      { actor: "Administrativos", universo: 300, efectivas: 150, meta: 100, variables: [] },
    ];
    const filas = padronesPorPublico(["Docentes", "Administrativos", "Egresados"], [padron, encuesta], cuotas);
    expect(filas.map((fila) => [fila.publico, fila.padrones.length, fila.encuestas.length])).toEqual([
      ["Docentes", 1, 1], ["Administrativos", 1, 1], ["Egresados", 0, 0],
    ]);
  });
});

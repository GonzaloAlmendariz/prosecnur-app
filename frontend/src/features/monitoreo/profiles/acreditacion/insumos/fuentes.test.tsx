import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { MonitoreoInternalQueryTotal, MonitoreoSource } from "../../../../../api/client";
import type { MonitoreoActorUnit } from "../../../../../api/monitoreo";
import { canalSegunMaterial, fuentesPorPublico, publicoConPadronCompartido, TODOS_LOS_PUBLICOS, publicosParaElegir, recopiladoresDeLaFuente, rutaDeCanalesEnMaterial, tipoDeRecopilador } from "./fuentesModelo";
import { FuentesVista } from "./Fuentes";

const fuentes: MonitoreoSource[] = [
  {
    id: "sm1", kind: "surveymonkey", label: "Estudiantes web", enabled: true, role: "respuestas", survey_id: "S1",
    dimensions: { actor: "Estudiantes", canal: "correo" }, last_sync_at: "2026-10-20T10:00:00Z",
    collectors: [
      { collector_id: "c1", name: "Faltantes_presencial", type: "weblink", response_count: 70 },
      { collector_id: "c2", name: "Envío 1", type: "email", response_count: 12 },
    ],
  },
  { id: "pad1", kind: "google_sheets", label: "Padrón estudiantes", enabled: true, role: "universo", dimensions: { actor: "Estudiantes" }, sync_cursor: { fetched_count: 1200 } },
  { id: "sm2", kind: "surveymonkey", label: "Docentes web", enabled: true, role: "respuestas", survey_id: "S2", dimensions: { actor: "Docentes" }, collectors: [{ collector_id: "c9", name: "Envío 1", type: "email" }] },
];

const totales: MonitoreoInternalQueryTotal[] = [
  { collector: "Faltantes_presencial", total: 59, efectivas: 55, parciales: 2, rechazos: 1, pendientes: 0, revision: 1, salen_de_pendientes: 0 },
];

describe("Insumos › Fuentes", () => {
  it("agrupa por público con el padrón primero", () => {
    const grupos = fuentesPorPublico(fuentes);
    expect(grupos.map((grupo) => grupo.publico)).toEqual(["Docentes", "Estudiantes"]);
    expect(grupos[1].fuentes.map((item) => item.papelRotulo)).toEqual(["Padrón", "Respuestas"]);
    expect(grupos[1].fuentes[0].filas).toBe(1200);
  });

  it("un padrón de Sheets sin contador toma las personas que cuenta Públicos", () => {
    const padron: MonitoreoSource = { id: "pad2", kind: "google_sheets", label: "Administrativos", enabled: true, role: "universo", dimensions: { actor: "Administrativos" } };
    expect(fuentesPorPublico([padron])[0].fuentes[0].filas).toBeNull();
    const grupos = fuentesPorPublico([padron], [], new Map([["administrativos", 16]]));
    expect(grupos[0].fuentes[0].filas).toBe(16);
  });

  it("un padrón por columna de público va a Todos los públicos y cubre a cada público", () => {
    const universo: MonitoreoSource = { id: "uni", kind: "google_sheets", label: "Universo", enabled: true, role: "universo", actor_var: "Publico" };
    const encuesta: MonitoreoSource = { id: "enc", kind: "kobo", label: "Docentes", enabled: true, role: "respuestas", dimensions: { actor: "Docentes" } };
    const grupos = fuentesPorPublico([encuesta, universo], [], new Map([["docentes", 40], ["estudiantes", 60]]));
    expect(grupos.map((grupo) => grupo.publico)).toEqual([TODOS_LOS_PUBLICOS, "Docentes"]);
    expect(grupos[0].fuentes[0].filas).toBe(100);
    expect(publicoConPadronCompartido("Docentes", [encuesta, universo])).toBe(true);
    expect(publicoConPadronCompartido("Docentes", [encuesta, { ...universo, enabled: false }])).toBe(false);
  });

  it("un padrón repartido cubre solo a los públicos de su mapa", () => {
    const repartido: MonitoreoSource = { id: "rep", kind: "google_sheets", label: "Padrón", enabled: true, role: "universo", actor_var: "Tipo", actor_map: { D: "Docentes" }, dimensions: { actor: "Docentes" } };
    expect(publicoConPadronCompartido("Docentes", [repartido])).toBe(true);
    expect(publicoConPadronCompartido("Estudiantes", [repartido])).toBe(false);
  });

  it("toma respuestas y efectivas del cruce, no del metadato de la plataforma", () => {
    const filas = recopiladoresDeLaFuente(fuentes[0], [], totales, fuentes);
    const faltantes = filas.find((item) => item.nombre === "Faltantes_presencial");
    expect(faltantes?.respuestas).toBe(59);
    expect(faltantes?.efectivas).toBe(55);
    expect(faltantes?.tipo).toBe("Link abierto");
  });

  it("no atribuye cifras a un nombre que se repite en otra encuesta", () => {
    const envio = recopiladoresDeLaFuente(fuentes[0], [], totales, fuentes).find((item) => item.nombre === "Envío 1");
    expect(envio?.ambiguo).toBe(true);
    expect(envio?.respuestas).toBeNull();
  });

  it("sin el corte de Control no inventa ceros", () => {
    const filas = recopiladoresDeLaFuente(fuentes[0], [], null, fuentes);
    expect(filas.every((item) => item.respuestas === null && item.efectivas === null)).toBe(true);
  });

  it("nombra el tipo de recopilador sin claves técnicas", () => {
    expect(tipoDeRecopilador("email")).toBe("Envío por correo");
    expect(tipoDeRecopilador("")).toBe("Enlace");
  });

  it("dibuja maestro y detalle sin claves técnicas en pantalla", () => {
    const html = renderToStaticMarkup(
      <FuentesVista sources={fuentes} borrador={[]} totales={totales} foco="sm1" onElegir={() => {}} onIncluir={() => {}} onGuardar={() => {}} pendientes={false} guardando={false} />,
    );
    expect(html).toContain("Faltantes_presencial");
    expect(html).toContain("Padrón");
    expect(html).toContain("Incluir Faltantes_presencial");
    expect(html).not.toMatch(/surveymonkey|google_sheets|weblink|universo|respuestas"/);
  });

  it("sin fuentes avisa con el vacío del sistema, dentro de su tarjeta", () => {
    const html = renderToStaticMarkup(
      <FuentesVista sources={[]} borrador={[]} totales={null} foco={null} onElegir={() => {}} onIncluir={() => {}} onGuardar={() => {}} pendientes={false} guardando={false} />,
    );
    expect(html).toContain("pulso-estado-vacio");
    expect(html).toContain("acr-av-panel");
  });
});

it("el formulario de control de campo se rotula como tal, no como respuestas", () => {
  const auditoria = { id: "aud", label: "Verificación", kind: "kobo", enabled: true, role: "auditoria", asset_uid: "a1" } as MonitoreoSource;
  const [grupo] = fuentesPorPublico([auditoria]);
  expect(grupo.fuentes[0].papel).toBe("control");
  expect(grupo.fuentes[0].papelRotulo).toBe("Control de campo");
});

describe("Insumos › Fuentes lee el canal de Material de campo", () => {
  const unidad = (actor: string, canales?: MonitoreoActorUnit["canales"]): MonitoreoActorUnit => ({
    id: `u-${actor}`, type: "actor", actor, label: actor, segment: "", group: "", origin: "declarado", phone: { enabled: false, role: "" }, canales,
  });

  it("un público con rondas en Material muestra sus canales en orden", () => {
    const unidades = [unidad("Docentes", [{ ronda: 1, canal: "correo" }, { ronda: 2, canal: "telefonico" }])];
    expect(canalSegunMaterial("docentes", unidades)).toEqual({ texto: "Correo y Telefónico (2 rondas)", declarado: true, unidadId: "u-Docentes" });
  });

  it("sin rondas declaradas se abre solo correo y lo dice", () => {
    expect(canalSegunMaterial("Estudiantes", [unidad("Estudiantes")])).toEqual({ texto: "Correo", declarado: false, unidadId: "u-Estudiantes" });
  });

  it("el enlace abre los canales del público en Material", () => {
    expect(rutaDeCanalesEnMaterial("u-1")).toBe("/material-campo?panel=canales-publicos&foco=u-1");
    expect(rutaDeCanalesEnMaterial(null)).toBe("/material-campo?panel=canales-publicos");
  });

  it("la tarjeta de la encuesta no declara canal propio ni repite el bloque viejo", () => {
    const html = renderToStaticMarkup(
      <FuentesVista
        sources={fuentes}
        borrador={[]}
        totales={totales}
        foco="sm1"
        onElegir={() => {}}
        onIncluir={() => {}}
        onGuardar={() => {}}
        pendientes={false}
        guardando={false}
        unidades={[unidad("Estudiantes", [{ ronda: 1, canal: "presencial" }]), unidad("Docentes")]}
        onConectarPadron={() => {}}
        enlaceDeCanales={() => <a href="#canales">canales</a>}
      />,
    );
    expect(html).toContain("Presencial en aula");
    expect(html).toContain("acr-in-publico-canal");
    expect(html).toContain('href="#canales"');
    expect(html).not.toMatch(/Canal base|Encuestas en plataforma|Guardar declaración/);
  });

  it("un público sin padrón tiene su tarjeta pendiente con la acción de conectarlo", () => {
    const html = renderToStaticMarkup(
      <FuentesVista sources={fuentes} borrador={[]} totales={null} foco={null} onElegir={() => {}} onIncluir={() => {}} onGuardar={() => {}} pendientes={false} guardando={false} onConectarPadron={() => {}} />,
    );
    expect(html).toContain("Sin padrón");
    expect(html).toContain("Conectar padrón");
  });
});

it("la confirmación de recopiladores dice quién deja de contar y quién cambia de alias", async () => {
  const { textoDeCambiosDeRecopiladores } = await import("./Fuentes");
  const base = { source_id: "sm1", collector_type: "weblink", channel: "Correo", operational_use: "correo_autoaplicado" } as const;
  const guardados = [
    { ...base, collector_id: "c1", collector_name: "Faltantes", enabled: true },
    { ...base, collector_id: "c2", collector_name: "Envío 1", enabled: true },
  ];
  const borrador = [
    { ...base, collector_id: "c1", collector_name: "Faltantes", enabled: false },
    { ...base, collector_id: "c2", collector_name: "Primer envío", enabled: true },
  ];
  const texto = textoDeCambiosDeRecopiladores(guardados as never, borrador as never);
  expect(texto).toContain("Faltantes deja de contar");
  expect(texto).toContain("Cambia el alias de Primer envío");
  expect(textoDeCambiosDeRecopiladores(guardados as never, guardados as never)).toContain("tal como está");
});

describe("Insumos › Fuentes: públicos para reasignar una encuesta", () => {
  it("incluye los públicos que solo viven en fuentes conectadas", () => {
    expect(publicosParaElegir([], fuentes).sort()).toEqual(["Docentes", "Estudiantes"]);
  });

  it("con Kobo, cada formulario del público es su propia tarjeta con respuestas y llave, sin recopiladores", () => {
    const kobo: MonitoreoSource[] = [
      { id: "k1", kind: "kobo", label: "Egresados 2026", enabled: true, role: "respuestas", asset_uid: "aEg1", dimensions: { actor: "Egresados" }, last_sync_at: "2026-12-09T10:00:00Z", declared_person_code_label: "Código del egresado" },
      { id: "k2", kind: "kobo", label: "Egresados 2026 con código", enabled: true, role: "respuestas", asset_uid: "aEg2", dimensions: { actor: "Egresados" }, last_sync_at: "2026-12-09T10:00:00Z" },
    ];
    const grupos = fuentesPorPublico(kobo);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].fuentes.map((item) => item.nombre)).toEqual(["Egresados 2026", "Egresados 2026 con código"]);
    const html = renderToStaticMarkup(
      <FuentesVista sources={kobo} borrador={[]} totales={null} foco="k1" onElegir={() => undefined} onIncluir={() => undefined} onGuardar={() => undefined} pendientes={false} guardando={false} />,
    );
    expect(html).toContain("Respuestas");
    expect(html).toContain("Código del egresado");
    expect(html).not.toContain("Recopiladores");
    expect(html).not.toContain("Filas leídas");
  });
});

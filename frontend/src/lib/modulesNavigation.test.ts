import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MODULE_TONES,
  PROSECNUR_GLOBAL_NAV_ITEMS,
  PROSECNUR_MODULES,
  PROSECNUR_NAVIGATION_CONTRACT,
  type ProsecnurModuleSlug,
} from "./modules";
import {
  MONITOREO_PESTANAS,
  TOTAL_PESTANAS_MONITOREO,
  type PestanaMonitoreoCatalogo,
} from "./navegacion/catalogos/monitoreo";
import {
  CALC_MUESTRA_UNIVERSIDAD_PESTANAS,
  TOTAL_PESTANAS_CALC_MUESTRA_UNIVERSIDAD,
} from "./navegacion/catalogos/calcMuestra";
import {
  PROCESAMIENTO_PESTANAS,
  TOTAL_PESTANAS_PROCESAMIENTO,
} from "./navegacion/catalogos/procesamiento";
import { DASHBOARD_PESTANAS } from "./navegacion/catalogos/dashboard";

const EXPECTED_PRIMARY_NAVIGATION: Record<
  Exclude<ProsecnurModuleSlug, "plan-trabajo" | "diseno-estudio">,
  {
    landingKind: "section" | "entrypoint" | "overview";
    to: string;
    sections: Array<{
      id: string;
      label: string;
      to: string;
      layoutPolicy: "viewport" | "legacy-scroll";
    }>;
  }
> = {
  "calc-muestra": {
    landingKind: "section",
    to: "/calc-muestra",
    sections: [
      { id: "calc-muestra", label: "Cálculo de muestra", to: "/calc-muestra", layoutPolicy: "viewport" },
    ],
  },
  "editor-xlsform": {
    landingKind: "section",
    to: "/editor-xlsform",
    sections: [
      { id: "formularios", label: "Formularios", to: "/editor-xlsform", layoutPolicy: "viewport" },
    ],
  },
  "hojas-ruta": {
    landingKind: "entrypoint",
    to: "/hojas-ruta",
    sections: [
      { id: "territorio", label: "Territorio", to: "/hojas-ruta?seccion=territorio", layoutPolicy: "viewport" },
      { id: "poblacion", label: "Población", to: "/hojas-ruta?seccion=poblacion", layoutPolicy: "viewport" },
      { id: "muestra", label: "Muestra", to: "/hojas-ruta?seccion=muestra", layoutPolicy: "viewport" },
      { id: "manzanas", label: "Manzanas", to: "/hojas-ruta?seccion=manzanas", layoutPolicy: "viewport" },
      { id: "seleccion", label: "Selección", to: "/hojas-ruta?seccion=seleccion", layoutPolicy: "viewport" },
    ],
  },
  "material-campo": {
    landingKind: "section",
    to: "/material-campo",
    // ADR 0111: el landing es la lista de campañas; las secciones son del modo.
    sections: [
      { id: "campanas", label: "Campañas", to: "/material-campo", layoutPolicy: "viewport" },
    ],
  },
  monitoreo: {
    landingKind: "section",
    to: "/monitoreo",
    sections: [
      { id: "monitoreo", label: "Monitoreo", to: "/monitoreo", layoutPolicy: "viewport" },
    ],
  },
  procesamiento: {
    // ADR 0142, D7: `/procesamiento` muestra "Estado del estudio" y ya no redirige.
    landingKind: "overview",
    to: "/procesamiento",
    sections: [
      { id: "carga", label: "Carga", to: "/carga", layoutPolicy: "viewport" },
      { id: "validacion", label: "Validación", to: "/validacion", layoutPolicy: "viewport" },
      { id: "codificacion", label: "Codificación", to: "/codificacion", layoutPolicy: "viewport" },
      { id: "analitica", label: "Analítica", to: "/analitica", layoutPolicy: "viewport" },
      { id: "graficos", label: "Gráficos", to: "/graficos", layoutPolicy: "viewport" },
    ],
  },
  // ADR 0151: las cuatro secciones del tablero nuevo. El "Tablero anterior" salió de la navegación el
  // 2026-11-27 (ítem 13); sus direcciones aterrizan en Diseño o Datos (`tablero/navegacion/aterrizaje.ts`).
  dashboard: {
    landingKind: "entrypoint",
    to: "/tablero",
    sections: [
      { id: "datos", label: "Datos", to: "/tablero?seccion=datos", layoutPolicy: "viewport" },
      { id: "diseno", label: "Diseño", to: "/tablero?seccion=diseno", layoutPolicy: "viewport" },
      { id: "recorridos", label: "Recorridos", to: "/tablero?seccion=recorridos", layoutPolicy: "viewport" },
      { id: "publicacion", label: "Publicación", to: "/tablero?seccion=publicacion", layoutPolicy: "viewport" },
    ],
  },
};

describe("manifiesto primario de navegación", () => {
  it("declara la cobertura v3 con la gramática de direcciones nombrada", () => {
    expect(PROSECNUR_NAVIGATION_CONTRACT).toEqual({
      version: 3,
      grammar: "modulo/modo/seccion/pestana/panel",
      coverage: "primary-routes-v1",
      modosCoverage: "monitoring-profiles-v1+calc-muestra-v1+material-campo-v1",
      tabsCoverage: "all-current-tabsets-v1",
      shellCoverage: "hojas-ruta-v1",
      consumableByShell: true,
      addressable: true,
    });
  });

  // ADR 0124: el Planner salió; quedan siete.
  it("da a los siete módulos un landing y secciones primarias válidas", () => {
    expect(PROSECNUR_MODULES).toHaveLength(7);

    const navigationKeys: string[] = [];
    const publishedRoutes: string[] = [];

    for (const module of PROSECNUR_MODULES) {
      const expected =
        EXPECTED_PRIMARY_NAVIGATION[
          module.slug as keyof typeof EXPECTED_PRIMARY_NAVIGATION
        ];

      expect(expected).toBeDefined();
      expect(module.to).toBe(expected.to);
      expect(module.landingKind).toBe(expected.landingKind);
      expect(module.sections.map(({ id, label, to, layoutPolicy }) => ({
        id,
        label,
        to,
        layoutPolicy,
      }))).toEqual(expected.sections);
      expect(module.sections.length).toBeGreaterThan(0);

      if (module.landingKind === "section") {
        expect(module.sections.some((section) => section.to === module.to)).toBe(true);
      } else if (module.landingKind === "overview") {
        // Vista propia del módulo: su ruta no es la de ninguna sección.
        expect(module.slug).toBe("procesamiento");
        expect(module.to).toBe("/procesamiento");
        expect(module.sections.some((section) => section.to === module.to)).toBe(false);
      } else {
        // Entrada que resuelve su sección al abrir: Hojas de ruta por el modo, Dashboard por el documento
        // (Diseño si el tablero tiene bloques, Datos si no).
        expect(["hojas-ruta", "dashboard"]).toContain(module.slug);
      }

      for (const section of module.sections) {
        expect(section.id.trim()).not.toBe("");
        expect(section.label.trim()).not.toBe("");
        expect(section.label[0]).toBe(section.label[0].toLocaleUpperCase("es-PE"));
        expect(section.label).toMatch(/[a-záéíóúüñ]/);
        expect(section.label).not.toMatch(/^\d+[.)-]?\s*/);
        expect(section.to).toMatch(/^\//);
        expect(["viewport", "legacy-scroll"]).toContain(section.layoutPolicy);
        expect(section.icon).toBeTruthy();
        expect(section).not.toHaveProperty("lockedReason");
        navigationKeys.push(`${module.slug}/${section.id}`);
        publishedRoutes.push(section.to);
        for (const tab of section.tabs ?? []) {
          expect(tab.id.trim()).not.toBe("");
          expect(tab.label.trim()).not.toBe("");
          expect(tab.label[0]).toBe(tab.label[0].toLocaleUpperCase("es-PE"));
          expect(tab.label).toMatch(/[a-záéíóúüñ]/);
          expect(tab.to).toMatch(/^\//);
          expect(tab.layoutPolicy).toBe("viewport");
          expect(tab.icon).toBeTruthy();
          expect(tab).not.toHaveProperty("lockedReason");
          navigationKeys.push(`${module.slug}/${section.id}/${tab.id}`);
          if (tab.direccionPublicada !== false) publishedRoutes.push(tab.to);
        }
      }
    }

    expect(new Set(navigationKeys).size).toBe(navigationKeys.length);
    expect(new Set(publishedRoutes).size).toBe(publishedRoutes.length);
  });

  it("la entrada de Procesamiento monta Estado del estudio y no redirige (ADR 0142, D7)", () => {
    const aqui = path.dirname(fileURLToPath(import.meta.url));
    const entrada = fs.readFileSync(path.join(aqui, "../features/home/ProcesamientoEntry.tsx"), "utf8");
    const app = fs.readFileSync(path.join(aqui, "../app/App.tsx"), "utf8");

    expect(app).toMatch(/<Route path="\/procesamiento" element=\{<ProcesamientoEntry \/>\} \/>/);
    expect(entrada).toMatch(/export \{ default \} from "\.\.\/procesamiento\/estado\/EstadoDelEstudioPage";/);
    // El caso que lo pone rojo: volver a un `<Navigate>` en la entrada.
    expect(entrada.replace(/\/\/.*$/gm, "")).not.toMatch(/Navigate/);
  });

  it("define las cinco etapas y los cuatro destinos subordinados de Selección", () => {
    const routes = PROSECNUR_MODULES.find(
      (module) => module.slug === "hojas-ruta",
    );
    const delivery = routes?.sections.find((section) => section.id === "seleccion");

    expect(routes?.tone.accent).toBe("var(--pulso-module-routes)");
    expect(routes?.sections.map(({ id, label, to }) => ({ id, label, to }))).toEqual([
      { id: "territorio", label: "Territorio", to: "/hojas-ruta?seccion=territorio" },
      { id: "poblacion", label: "Población", to: "/hojas-ruta?seccion=poblacion" },
      { id: "muestra", label: "Muestra", to: "/hojas-ruta?seccion=muestra" },
      { id: "manzanas", label: "Manzanas", to: "/hojas-ruta?seccion=manzanas" },
      { id: "seleccion", label: "Selección", to: "/hojas-ruta?seccion=seleccion" },
    ]);
    expect(delivery?.tabs?.map(({ id, label, to }) => ({ id, label, to }))).toEqual([
      { id: "cuotas", label: "Cuotas", to: "/hojas-ruta?seccion=seleccion&pestana=cuotas" },
      { id: "titulares", label: "Titulares", to: "/hojas-ruta?seccion=seleccion&pestana=titulares" },
      { id: "reemplazos", label: "Reemplazos", to: "/hojas-ruta?seccion=seleccion&pestana=reemplazos" },
      { id: "revision", label: "Revisión", to: "/hojas-ruta?seccion=seleccion&pestana=revision" },
    ]);
  });

  it("mantiene siete acentos de módulo distintos y fuera de los estados semánticos", () => {
    const accents = PROSECNUR_MODULES.map((module) => module.tone.accent);

    expect(new Set(accents).size).toBe(7);
    for (const module of PROSECNUR_MODULES) {
      expect(module.tone).toBe(MODULE_TONES[module.slug]);
    }
  });

  it("declara los modos de Monitoreo y las secciones de cada uno", () => {
    const monitoring = PROSECNUR_MODULES.find((module) => module.slug === "monitoreo");

    expect(monitoring).toBeDefined();
    for (const modo of monitoring?.modos ?? []) {
      expect(modo.label).toMatch(/[a-záéíóúüñ]/);
      for (const section of modo.sections) {
        expect(section.icon).toBeTruthy();
        expect(section.label[0]).toBe(section.label[0].toLocaleUpperCase("es-PE"));
        expect(section.label).toMatch(/[a-záéíóúüñ]/);
        expect(section).not.toHaveProperty("lockedReason");
      }
    }

    expect(monitoring?.modos?.map((modo) => ({
      id: modo.id,
      label: modo.label,
      sections: modo.sections.map(({ id, label, to, layoutPolicy }) => ({
        id,
        label,
        to,
        layoutPolicy,
      })),
    }))).toEqual([
      {
        id: "acreditacion",
        label: "Multiactor",
        sections: [
          // Esqueleto común de cuatro secciones (revamp de acreditación, A1).
          { id: "insumos", label: "Insumos", to: "/monitoreo?seccion=insumos", layoutPolicy: "viewport" },
          { id: "modelo", label: "Modelo", to: "/monitoreo?seccion=modelo", layoutPolicy: "viewport" },
          { id: "control", label: "Control", to: "/monitoreo?seccion=control", layoutPolicy: "viewport" },
          { id: "avance", label: "Avance", to: "/monitoreo?seccion=avance", layoutPolicy: "viewport" },
        ],
      },
      {
        id: "telefonico",
        label: "Telefónico",
        sections: [
          // Esqueleto común de cuatro secciones (revamp, 2026-10-23).
          { id: "insumos", label: "Insumos", to: "/monitoreo?seccion=insumos", layoutPolicy: "viewport" },
          { id: "modelo", label: "Modelo", to: "/monitoreo?seccion=modelo", layoutPolicy: "viewport" },
          { id: "control", label: "Control", to: "/monitoreo?seccion=control", layoutPolicy: "viewport" },
          { id: "avance", label: "Avance", to: "/monitoreo?seccion=avance", layoutPolicy: "viewport" },
        ],
      },
      {
        id: "territorial",
        label: "Territorial",
        sections: [
          // Esqueleto común de cuatro secciones (revamp, 2026-10-23).
          { id: "insumos", label: "Insumos", to: "/monitoreo?seccion=insumos", layoutPolicy: "viewport" },
          { id: "modelo", label: "Modelo", to: "/monitoreo?seccion=modelo", layoutPolicy: "viewport" },
          { id: "control", label: "Control", to: "/monitoreo?seccion=control", layoutPolicy: "viewport" },
          { id: "avance", label: "Avance", to: "/monitoreo?seccion=avance", layoutPolicy: "viewport" },
        ],
      },
      {
        id: "aulas",
        label: "Aulas universitarias",
        sections: [
          // Esqueleto común desde el revamp (`docs/qa/revamp-monitoreo/aulas.md` §1).
          { id: "insumos", label: "Insumos", to: "/monitoreo?seccion=insumos", layoutPolicy: "viewport" },
          { id: "modelo", label: "Modelo", to: "/monitoreo?seccion=modelo", layoutPolicy: "viewport" },
          { id: "control", label: "Control", to: "/monitoreo?seccion=control", layoutPolicy: "viewport" },
          { id: "avance", label: "Avance", to: "/monitoreo?seccion=avance", layoutPolicy: "viewport" },
        ],
      },
    ]);
  });

  it("declara los modos de Material de campo: el tipo de la campaña abierta (ADR 0111)", () => {
    const material = PROSECNUR_MODULES.find((module) => module.slug === "material-campo");
    expect(material?.modos?.map((modo) => ({
      id: modo.id,
      sections: modo.sections.map(({ id, to, tabs }) => ({ id, to, tabs: (tabs ?? []).map((tab) => tab.to) })),
    }))).toEqual([
      {
        id: "aulas",
        sections: [
          { id: "origen", to: "/material-campo?modo=aulas&seccion=origen", tabs: ["/material-campo?modo=aulas&seccion=origen&pestana=fuente", "/material-campo?modo=aulas&seccion=origen&pestana=cursos"] },
          { id: "accesos", to: "/material-campo?modo=aulas&seccion=accesos", tabs: ["/material-campo?modo=aulas&seccion=accesos&pestana=canales", "/material-campo?modo=aulas&seccion=accesos&pestana=vinculacion"] },
          { id: "material", to: "/material-campo?modo=aulas&seccion=material", tabs: ["/material-campo?modo=aulas&seccion=material&pestana=tipos", "/material-campo?modo=aulas&seccion=material&pestana=editor"] },
          { id: "revision", to: "/material-campo?modo=aulas&seccion=revision", tabs: ["/material-campo?modo=aulas&seccion=revision&pestana=fichas", "/material-campo?modo=aulas&seccion=revision&pestana=paquetes"] },
          { id: "entrega", to: "/material-campo?modo=aulas&seccion=entrega", tabs: ["/material-campo?modo=aulas&seccion=entrega&pestana=plantillas", "/material-campo?modo=aulas&seccion=entrega&pestana=traspaso"] },
        ],
      },
      {
        // ADR 0118 §4 y ADR 0155 §1: la campaña territorial, sobre la foto que envía Hojas de ruta,
        // con las pestañas de los dos envíos (UMP y cuotas); cada envío ve las suyas.
        id: "territorial",
        sections: [
          { id: "origen", to: "/material-campo?modo=territorial&seccion=origen", tabs: ["/material-campo?modo=territorial&seccion=origen&pestana=manzanas", "/material-campo?modo=territorial&seccion=origen&pestana=zonas"] },
          { id: "material", to: "/material-campo?modo=territorial&seccion=material", tabs: ["/material-campo?modo=territorial&seccion=material&pestana=ficha", "/material-campo?modo=territorial&seccion=material&pestana=zona", "/material-campo?modo=territorial&seccion=material&pestana=ruteo", "/material-campo?modo=territorial&seccion=material&pestana=consolidados", "/material-campo?modo=territorial&seccion=material&pestana=conteo", "/material-campo?modo=territorial&seccion=material&pestana=codigos", "/material-campo?modo=territorial&seccion=material&pestana=credenciales"] },
          { id: "revision", to: "/material-campo?modo=territorial&seccion=revision", tabs: ["/material-campo?modo=territorial&seccion=revision&pestana=hojas"] },
          { id: "entrega", to: "/material-campo?modo=territorial&seccion=entrega", tabs: ["/material-campo?modo=territorial&seccion=entrega&pestana=paquetes", "/material-campo?modo=territorial&seccion=entrega&pestana=plan", "/material-campo?modo=territorial&seccion=entrega&pestana=traspaso"] },
        ],
      },
      {
        // P10 y ADR 0155 §1 y §2: la campaña telefónica con Origen, Material, Entrega y Supervisión del prototipo aprobado.
        id: "telefonica",
        sections: [
          { id: "origen", to: "/material-campo?modo=telefonica&seccion=origen", tabs: ["/material-campo?modo=telefonica&seccion=origen&pestana=casos", "/material-campo?modo=telefonica&seccion=origen&pestana=estados", "/material-campo?modo=telefonica&seccion=origen&pestana=operadores"] },
          { id: "material", to: "/material-campo?modo=telefonica&seccion=material", tabs: ["/material-campo?modo=telefonica&seccion=material&pestana=plantilla", "/material-campo?modo=telefonica&seccion=material&pestana=guion"] },
          { id: "entrega", to: "/material-campo?modo=telefonica&seccion=entrega", tabs: ["/material-campo?modo=telefonica&seccion=entrega&pestana=asignacion", "/material-campo?modo=telefonica&seccion=entrega&pestana=traspaso"] },
          { id: "supervision", to: "/material-campo?modo=telefonica&seccion=supervision", tabs: ["/material-campo?modo=telefonica&seccion=supervision&pestana=cortes", "/material-campo?modo=telefonica&seccion=supervision&pestana=columnas"] },
        ],
      },
      {
        // ADR 0125 A3: la supervisión de un lote de Monitoreo.
        id: "supervision",
        sections: [
          { id: "columnas", to: "/material-campo?modo=supervision&seccion=columnas", tabs: ["/material-campo?modo=supervision&seccion=columnas&pestana=seleccion"] },
          { id: "entrega", to: "/material-campo?modo=supervision&seccion=entrega", tabs: ["/material-campo?modo=supervision&seccion=entrega&pestana=base"] },
        ],
      },
      {
        id: "correo",
        sections: [
          { id: "origen", to: "/material-campo?modo=correo&seccion=origen", tabs: ["/material-campo?modo=correo&seccion=origen&pestana=contactos", "/material-campo?modo=correo&seccion=origen&pestana=reglas"] },
          { id: "material", to: "/material-campo?modo=correo&seccion=material", tabs: ["/material-campo?modo=correo&seccion=material&pestana=editor"] },
          { id: "revision", to: "/material-campo?modo=correo&seccion=revision", tabs: ["/material-campo?modo=correo&seccion=revision&pestana=prueba", "/material-campo?modo=correo&seccion=revision&pestana=aprobacion"] },
          { id: "entrega", to: "/material-campo?modo=correo&seccion=entrega", tabs: ["/material-campo?modo=correo&seccion=entrega&pestana=cronograma", "/material-campo?modo=correo&seccion=entrega&pestana=calendario", "/material-campo?modo=correo&seccion=entrega&pestana=mailchimp", "/material-campo?modo=correo&seccion=entrega&pestana=traspaso"] },
          // Seguimiento de todas las campañas de Mailchimp del estudio (checklist correos A/B, 11 nov 2026).
          {
            id: "seguimiento",
            to: "/material-campo?modo=correo&seccion=seguimiento",
            tabs: [
              "/material-campo?modo=correo&seccion=seguimiento&pestana=respondieron",
              "/material-campo?modo=correo&seccion=seguimiento&pestana=flujo",
              "/material-campo?modo=correo&seccion=seguimiento&pestana=horarios",
              "/material-campo?modo=correo&seccion=seguimiento&pestana=correo-personal",
            ],
          },
        ],
      },
    ]);
  });

  it("adjunta a Monitoreo las mismas pestañas del catálogo canónico", () => {
    const monitoring = PROSECNUR_MODULES.find((module) => module.slug === "monitoreo");
    const catalogos = MONITOREO_PESTANAS as unknown as Record<
      string,
      Record<string, readonly PestanaMonitoreoCatalogo[]>
    >;
    const declaradas = Object.values(catalogos)
      .flatMap((secciones) => Object.values(secciones))
      .flat();

    // El conteo se DERIVA del catálogo en vez de fijarse a mano. Estaba clavado
    // en 69 y ya iban 76: cada pestaña nueva y legítima dejaba este guard en
    // rojo, y un guard que se pone rojo por lo correcto acaba actualizándose a
    // ciegas o ignorándose. Lo que de verdad defiende son los asertos de abajo
    // —que el manifiesto y el catálogo sean el MISMO array, y que cada pestaña
    // tenga su `to` bien formado—; el número no añadía nada a eso. Comprobado
    // con un mutante: descolgar el catálogo de aulas deja el test en rojo.
    expect(declaradas.length).toBeGreaterThan(0);
    expect(TOTAL_PESTANAS_MONITOREO).toBe(declaradas.length);

    const adjuntas = monitoring?.modos?.flatMap((modo) =>
      modo.sections.flatMap((section) => section.tabs ?? []),
    ) ?? [];
    // El aserto con dientes: lo que el Shell adjunta tiene que ser exactamente
    // lo que el catálogo declara.
    expect(adjuntas).toHaveLength(declaradas.length);

    for (const modo of monitoring?.modos ?? []) {
      for (const section of modo.sections) {
        // modules.ts no clona ni traduce el catálogo: Shell y perfil reciben
        // exactamente el mismo array y, por extensión, los mismos objetos.
        expect(section.tabs).toBe(catalogos[modo.id]?.[section.id]);
        for (const tab of catalogos[modo.id]?.[section.id] ?? []) {
          expect(tab.id).toBe(tab.key);
          expect(tab.to).toBe(
            `/monitoreo?modo=${modo.id}&seccion=${section.id}&pestana=${tab.id}`,
          );
        }
      }
    }

    expect(
      declaradas
        .filter((tab) => tab.disponibilidad === "condicional")
        .map((tab) => tab.key),
      // Salvedades dejó de ser pestaña al pasar Telefónico al esqueleto común:
      // es una sub-vista de Control › Respuestas. Reserva y Reemplazos, las
      // condicionales del diseño, todavía no se declaran (P8 y P9). En
      // Territorial, Ocurrencias y Reportes UMP dependen de que el proyecto
      // declare el parte de ocurrencias de campo (territorial.md §3.9). En
      // Acreditación, el grupo Contacto de Control existe solo si el estudio
      // declara el canal (`acreditacion.md` §1). En Cursos-horario, Alumnos
      // existe solo si el estudio pide el código del alumno (`aulas.md` §1).
    ).toEqual(["correo", "barrido", "reintentos", "equipo", "ocurrencias", "reportes", "alumnos"]);
  });

  it("adjunta sin clonar los catálogos de Muestra, Procesamiento y Dashboard", () => {
    const muestra = PROSECNUR_MODULES.find((module) => module.slug === "calc-muestra");
    const universidad = muestra?.modos?.find(
      (modo) => modo.id === "opinion-universitaria",
    );
    const procesamiento = PROSECNUR_MODULES.find(
      (module) => module.slug === "procesamiento",
    );
    const dashboard = PROSECNUR_MODULES.find((module) => module.slug === "dashboard");

    // D10 (2026-08-02): Consistencia dejó de ser subpágina de Fuentes y pasó a
    // pestaña propia de Datos, inmediatamente después. 23 → 24.
    // (2026-08-05): Selección gana «Perfil de la muestra», que describe de qué
    // están hechas las aulas elegidas. 26 → 27.
    // (2026-08-07, ADR 0067): Selección gana «Relato» (`aulas-relato`), el
    // sustento narrado de la corrida persistida, junto a Sustento. 27 → 28.
    // (2026-08-20): «Cursos-horario titulares» se parte en dos y lo operativo
    // deja de cargar con el porqué: nace «Solidez de la selección»
    // (`solidez`), justo después. 29 → 30.
    // (2026-08-27): Cálculo gana «¿Alcanza?» (`calculo-certeza`), la
    // certificación por simulación, que sale de ser un panel dentro de
    // «Cursos-horario requeridos» y pasa a pestaña propia y última. 30 → 31.
    // (2026-08-27, ADR 0082): Selección gana «¿Este sorteo o otro?»
    // (`aulas-rerandomizacion`), la última: aceptar o rechazar contra un
    // criterio fijado antes de sortear. 31 → 32.
    expect(TOTAL_PESTANAS_CALC_MUESTRA_UNIVERSIDAD).toBe(32);
    expect(CALC_MUESTRA_UNIVERSIDAD_PESTANAS.aulas.map((tab) => tab.id)).toEqual([
      "objetivo",
      "metodo",
      "laboratorio",
      "seleccion",
      "solidez",
      "perfil",
      "reemplazos",
      "aulas-relato",
      "auditoria",
      "aulas-rerandomizacion",
    ]);
    expect(TOTAL_PESTANAS_PROCESAMIENTO).toBe(27); // D6 (2026-12-09): Tablas multibase y Base panel pasan a vistas de Comparativos, 29 → 27. ADR 0144: Analítica de 13 a 10 y sale Matrices, 33 → 29 (2026-11-12). Gráficos «Plantillas» 32 → 33 (2026-11-11). F6.4 «Estilo del cliente» 29 → 30; A10 W-E «Estilo del informe» 30 → 31; «Word» 31 → 32; sale «PowerPoint» 32 → 31. E4-E7 R4 «Comparativos» 31 → 32.
    expect(DASHBOARD_PESTANAS).toHaveLength(4);

    for (const [seccion, pestanas] of Object.entries(
      CALC_MUESTRA_UNIVERSIDAD_PESTANAS,
    )) {
      expect(universidad?.sections.find((item) => item.id === seccion)?.tabs).toBe(
        pestanas,
      );
    }
    for (const [seccion, pestanas] of Object.entries(PROCESAMIENTO_PESTANAS)) {
      expect(procesamiento?.sections.find((item) => item.id === seccion)?.tabs).toBe(
        pestanas,
      );
    }
    expect(dashboard?.sections.find((item) => item.id === "dashboard")).toBeUndefined();
    // Diseño y Recorridos resuelven sus pestañas contra el documento (ADR 0151 §9): ningún catálogo.
    for (const id of ["diseno", "recorridos"]) {
      const seccion = dashboard?.sections.find((item) => item.id === id);
      expect(seccion?.pestanasDelDocumento, id).toBe(true);
      expect(seccion?.tabs, id).toEqual([]);
    }
    expect(dashboard?.sections.filter((item) => item.pestanasDelDocumento).map((item) => item.id)).toEqual([
      "diseno",
      "recorridos",
    ]);
  });

  it("no tiene utilidades globales tras el retiro de Enciclopedia", () => {
    // La lista existe vacía a propósito: el contrato distingue módulo del
    // proyecto de utilidad global, y esa distinción sigue siendo cierta aunque
    // hoy no haya ninguna. El test fija que la app no volvió a colgar una
    // pantalla fuera de la jerarquía de módulos sin decidirlo.
    expect(PROSECNUR_GLOBAL_NAV_ITEMS).toEqual([]);
    expect(PROSECNUR_MODULES.some((module) => module.to === "/enciclopedia")).toBe(false);
  });
});

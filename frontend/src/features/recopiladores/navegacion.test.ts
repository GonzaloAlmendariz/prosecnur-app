import { describe, expect, test } from "vitest";
import { PROSECNUR_MODULES } from "../../lib/modules";
import { PESTANAS_DEL_CORREO } from "./correos/navegacionCorreo";
import { PESTANAS_DE_SEGUIMIENTO } from "./seguimiento/navegacionSeguimiento";
import {
  DIRECCION_INICIAL,
  PESTANAS_DEL_CORREO_LEGADAS,
  PESTANAS_POR_SECCION,
  SECCIONES,
  esDireccionCanonica,
  resolverDireccion,
} from "./navegacion";

const modoAulas = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos?.find((m) => m.id === "aulas");

describe("direcciones de Material de campo", () => {
  test("aterriza en Origen › Origen de la lista cuando la URL no dice nada", () => {
    expect(resolverDireccion()).toEqual(DIRECCION_INICIAL);
    expect(resolverDireccion(null, null)).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(resolverDireccion("", "")).toEqual({ seccion: "origen", pestana: "fuente" });
  });

  test("respeta una dirección canónica completa", () => {
    for (const seccion of SECCIONES) {
      for (const pestana of PESTANAS_POR_SECCION[seccion]) {
        expect(resolverDireccion(seccion, pestana)).toEqual({ seccion, pestana });
        expect(esDireccionCanonica(seccion, pestana)).toBe(true);
      }
    }
  });

  test("Correos ya no es pestaña de Material: el correo es una campaña (ADR 0111 §3)", () => {
    // La pestaña vieja ya no es canónica en el modo aulas; quien la lee para
    // mandar a la campaña de correo es `campanas/redirecciones.ts`.
    expect(esDireccionCanonica("catalogo", "correos")).toBe(false);
    expect(resolverDireccion("catalogo", "correos")).toEqual({ seccion: "material", pestana: "tipos" });
    expect(PESTANAS_DEL_CORREO_LEGADAS).toEqual(["correos", "correo", "mailchimp"]);
    const material = modoAulas?.sections.find((s) => s.id === "material");
    expect(material?.tabs?.map((t) => t.id)).toEqual(["tipos", "editor"]);
  });

  test("una sección sin pestaña cae en su primera pestaña", () => {
    expect(resolverDireccion("origen")).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(resolverDireccion("accesos")).toEqual({ seccion: "accesos", pestana: "canales" });
    expect(resolverDireccion("material")).toEqual({ seccion: "material", pestana: "tipos" });
    expect(resolverDireccion("revision")).toEqual({ seccion: "revision", pestana: "fichas" });
    expect(resolverDireccion("entrega")).toEqual({ seccion: "entrega", pestana: "plantillas" });
  });

  // ADR 0155 §1: Unidades, Catálogo y Paquetes pasaron a Origen, Material y Revisión.
  test("lee las direcciones de antes del ADR 0155 como alias", () => {
    const casos = [
      [["unidades", "lista"], { seccion: "origen", pestana: "cursos" }],
      [["unidades", "origen"], { seccion: "origen", pestana: "fuente" }],
      [["unidades", null], { seccion: "origen", pestana: "cursos" }],
      [["catalogo", "tipos"], { seccion: "material", pestana: "tipos" }],
      [["catalogo", "editor"], { seccion: "material", pestana: "editor" }],
      [["catalogo", null], { seccion: "material", pestana: "tipos" }],
      [["paquetes", "armado"], { seccion: "revision", pestana: "paquetes" }],
      [["paquetes", null], { seccion: "revision", pestana: "paquetes" }],
      [[null, "lista"], { seccion: "origen", pestana: "cursos" }],
      [[null, "armado"], { seccion: "revision", pestana: "paquetes" }],
      [["origen", "lista"], { seccion: "origen", pestana: "cursos" }],
      [["origen", "origen"], { seccion: "origen", pestana: "fuente" }],
    ] as const;
    for (const [[seccion, pestana], destino] of casos) {
      expect(resolverDireccion(seccion, pestana), `${seccion}/${pestana}`).toEqual(destino);
      expect(esDireccionCanonica(seccion, pestana)).toBe(false);
    }
  });

  // Tabla de redirecciones del ADR 0108 §5. El `modo` y la campaña los pone la
  // redirección de campañas (ADR 0111); aquí se resuelve sección y pestaña.
  test("lee las direcciones de Recopiladores como alias", () => {
    expect(resolverDireccion("plan-recoleccion")).toEqual({ seccion: "origen", pestana: "cursos" });
    expect(resolverDireccion("plan-recoleccion", "unidades")).toEqual({ seccion: "origen", pestana: "cursos" });
    expect(resolverDireccion("accesos", "canales")).toEqual({ seccion: "accesos", pestana: "canales" });
    expect(resolverDireccion("materiales")).toEqual({ seccion: "material", pestana: "editor" });
    expect(resolverDireccion("materiales", "vista")).toEqual({ seccion: "material", pestana: "editor" });
    expect(resolverDireccion("materiales", "paquetes")).toEqual({ seccion: "revision", pestana: "paquetes" });
    expect(resolverDireccion("entrega-campo")).toEqual({ seccion: "entrega", pestana: "traspaso" });
    expect(resolverDireccion("entrega-campo", "traspaso")).toEqual({ seccion: "entrega", pestana: "traspaso" });
  });

  test("lee las claves de Fichas QR como alias", () => {
    expect(resolverDireccion("preparacion", "agenda")).toEqual({ seccion: "origen", pestana: "cursos" });
    expect(resolverDireccion("preparacion", "enlaces")).toEqual({ seccion: "accesos", pestana: "canales" });
    expect(resolverDireccion("fichas", "vista")).toEqual({ seccion: "material", pestana: "editor" });
    // Fichas aterrizaba en el editor: el enlace guardado sigue llevando ahí.
    expect(resolverDireccion("fichas")).toEqual({ seccion: "material", pestana: "editor" });
    expect(resolverDireccion(null, "vista")).toEqual({ seccion: "material", pestana: "editor" });
    expect(resolverDireccion("paquete", "salida")).toEqual({ seccion: "revision", pestana: "paquetes" });
    expect(resolverDireccion("paquete")).toEqual({ seccion: "revision", pestana: "paquetes" });
    expect(resolverDireccion("paquete", "retorno")).toEqual({ seccion: "entrega", pestana: "traspaso" });
    // `listado` cambió de dueño: era pestaña de Fichas y hoy es vinculación.
    expect(resolverDireccion("fichas", "listado")).toEqual({ seccion: "accesos", pestana: "vinculacion" });
    // La sección única con la que el módulo se registraba antes.
    expect(resolverDireccion("recopiladores")).toEqual({ seccion: "origen", pestana: "cursos" });
    expect(resolverDireccion("plan")).toEqual({ seccion: "origen", pestana: "cursos" });
    expect(resolverDireccion(null, "monitoreo")).toEqual({ seccion: "entrega", pestana: "traspaso" });
    expect(resolverDireccion(null, "validacion")).toEqual({ seccion: "entrega", pestana: "traspaso" });
  });

  test("una sección válida no queda arrastrada por una pestaña ajena", () => {
    expect(resolverDireccion("material", "agenda")).toEqual({ seccion: "material", pestana: "tipos" });
    expect(resolverDireccion("origen", "paquetes")).toEqual({ seccion: "origen", pestana: "fuente" });
  });

  test("ignora basura sin romperse", () => {
    expect(resolverDireccion("no-existe", "tampoco")).toEqual(DIRECCION_INICIAL);
    expect(resolverDireccion("constructor", "toString")).toEqual(DIRECCION_INICIAL);
    expect(resolverDireccion("origen", "toString", "constructor")).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(resolverDireccion("  MATERIAL  ", "  EDITOR  ")).toEqual({ seccion: "material", pestana: "editor" });
  });

  test("esDireccionCanonica distingue la forma nueva de los alias", () => {
    expect(esDireccionCanonica("material", "editor")).toBe(true);
    expect(esDireccionCanonica("revision", "paquetes")).toBe(true);
    expect(esDireccionCanonica("materiales", "vista")).toBe(false);
    expect(esDireccionCanonica("material", null)).toBe(false);
  });
});

describe("contrato con el manifiesto de módulos", () => {
  const modulo = PROSECNUR_MODULES.find((m) => m.slug === "material-campo");

  test("el modo aulas declara exactamente las cinco secciones canónicas", () => {
    expect(modulo).toBeTruthy();
    // ADR 0111 §3: el módulo aterriza en la lista y el modo es el tipo de la
    // campaña abierta; `territorial` desde el ADR 0118 (F2), `telefonica` desde P10 y `supervision` desde el ADR 0125 A3.
    expect(modulo?.sections.map((s) => s.id)).toEqual(["campanas"]);
    expect(modulo?.modos?.map((m) => m.id)).toEqual(["aulas", "territorial", "telefonica", "supervision", "correo"]);
    expect(modoAulas?.sections.map((s) => s.id)).toEqual([...SECCIONES]);
  });

  test("cada sección del modo aulas declara las mismas pestañas que el resolvedor", () => {
    for (const seccion of SECCIONES) {
      const declaradas = modoAulas?.sections.find((s) => s.id === seccion)?.tabs?.map((t) => t.id) ?? [];
      expect(declaradas).toEqual([...PESTANAS_POR_SECCION[seccion]]);
    }
  });

  test("el modo correo: el correo de una campaña (ADR 0112 §4) y el seguimiento de todas", () => {
    const correo = modulo?.modos?.find((m) => m.id === "correo");
    expect(correo?.sections.map((s) => [s.id, (s.tabs ?? []).map((t) => t.id)])).toEqual([
      ["origen", ["contactos", "reglas", "cruce"]],
      ["material", ["editor"]],
      ["revision", ["prueba", "aprobacion"]],
      ["entrega", ["cronograma", "calendario", "audiencia", "traspaso"]],
      ["seguimiento", ["respondieron", "flujo", "horarios", "correo-personal"]],
    ]);
    // Los resolvedores aceptan exactamente las mismas pestañas.
    expect(correo?.sections.slice(0, 4).flatMap((s) => (s.tabs ?? []).map((t) => t.id))).toEqual([...PESTANAS_DEL_CORREO]);
    expect(correo?.sections[4]?.tabs?.map((t) => t.id)).toEqual([...PESTANAS_DE_SEGUIMIENTO]);
  });

  test("el módulo se llama Material de campo", () => {
    expect(modulo?.title).toBe("Material de campo");
    expect(modulo?.shortLabel).toBe("Material");
    expect(modulo?.to).toBe("/material-campo");
  });

  test("ninguna dirección publicada del módulo usa la ruta vieja", () => {
    const secciones = [...(modulo?.sections ?? []), ...(modulo?.modos ?? []).flatMap((m) => m.sections)];
    const hrefs = secciones.flatMap((s) => [s.to, ...(s.tabs ?? []).map((t) => t.to)]);
    for (const href of hrefs) expect(href.startsWith("/material-campo")).toBe(true);
  });
});

describe("Origen › Origen de la lista (E1e)", () => {
  test("es la primera pestaña de Origen y el aterrizaje de la campaña", () => {
    expect(PESTANAS_POR_SECCION.origen).toEqual(["fuente", "cursos"]);
    expect(resolverDireccion("origen")).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(resolverDireccion("origen", "cursos")).toEqual({ seccion: "origen", pestana: "cursos" });
  });

  test("el manifiesto publica las secciones y pestañas del prototipo, con sus rótulos (ADR 0155 §1)", () => {
    expect(modoAulas?.sections.map((s) => ({ id: s.id, label: s.label, tabs: (s.tabs ?? []).map((t) => [t.id, t.label]) }))).toEqual([
      { id: "origen", label: "Origen", tabs: [["fuente", "Origen de la lista"], ["cursos", "Cursos-horario"]] },
      { id: "accesos", label: "Accesos", tabs: [["canales", "Canales"], ["vinculacion", "Vinculación"]] },
      { id: "material", label: "Material", tabs: [["tipos", "Tipos de ficha"], ["editor", "Editor"]] },
      { id: "revision", label: "Revisión", tabs: [["fichas", "Fichas del lote"], ["paquetes", "Paquetes"]] },
      { id: "entrega", label: "Entrega", tabs: [["plantillas", "Plantillas del equipo"], ["traspaso", "Traspaso a Monitoreo"]] },
    ]);
    const fuente = modoAulas?.sections.find((s) => s.id === "origen")?.tabs?.find((t) => t.id === "fuente");
    expect(fuente?.to).toBe("/material-campo?modo=aulas&seccion=origen&pestana=fuente");
    expect(fuente?.layoutPolicy).toBe("viewport");
  });

  test("un enlace guardado al diálogo de rehacer aterriza en Origen de la lista", () => {
    expect(resolverDireccion("unidades", null, "rehacer-plan")).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(resolverDireccion("unidades", "lista", "rehacer-plan")).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(resolverDireccion("origen", "cursos", "rehacer-plan")).toEqual({ seccion: "origen", pestana: "fuente" });
    expect(esDireccionCanonica("origen", "cursos", "rehacer-plan")).toBe(false);
    expect(esDireccionCanonica("origen", "fuente", "rehacer-plan")).toBe(true);
  });

  test("el panel no arrastra a Origen desde otra sección", () => {
    expect(resolverDireccion("accesos", "canales", "rehacer-plan")).toEqual({ seccion: "accesos", pestana: "canales" });
    expect(esDireccionCanonica("accesos", "canales", "rehacer-plan")).toBe(true);
  });
});

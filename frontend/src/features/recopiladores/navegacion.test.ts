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
  test("aterriza en Preparación › Origen de la lista cuando la URL no dice nada", () => {
    expect(resolverDireccion()).toEqual(DIRECCION_INICIAL);
    expect(resolverDireccion(null, null)).toEqual({ seccion: "preparacion", pestana: "fuente" });
    expect(resolverDireccion("", "")).toEqual({ seccion: "preparacion", pestana: "fuente" });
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
    expect(esDireccionCanonica("catalogo", "correos")).toBe(false);
    expect(resolverDireccion("catalogo", "correos")).toEqual({ seccion: "preparacion", pestana: "tipos" });
    expect(PESTANAS_DEL_CORREO_LEGADAS).toEqual(["correos", "correo", "mailchimp"]);
  });

  test("una etapa sin pestaña cae en su primera pestaña", () => {
    expect(resolverDireccion("preparacion")).toEqual({ seccion: "preparacion", pestana: "fuente" });
    expect(resolverDireccion("revision")).toEqual({ seccion: "revision", pestana: "fichas" });
    expect(resolverDireccion("salida")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverDireccion("seguimiento")).toEqual({ seccion: "seguimiento", pestana: "pendientes" });
    expect(resolverDireccion("cierre")).toEqual({ seccion: "cierre", pestana: "traspaso" });
  });

  // ADR 0161: Origen, Accesos, Material, Revisión y Entrega pasaron a las cinco etapas.
  test("lee las direcciones del ADR 0155 como alias", () => {
    const casos = [
      [["origen", "fuente"], { seccion: "preparacion", pestana: "fuente" }],
      [["origen", "cursos"], { seccion: "preparacion", pestana: "cursos" }],
      [["origen", null], { seccion: "preparacion", pestana: "fuente" }],
      [["accesos", "vinculacion"], { seccion: "preparacion", pestana: "vinculacion" }],
      [["accesos", null], { seccion: "preparacion", pestana: "canales" }],
      [["material", "editor"], { seccion: "preparacion", pestana: "editor" }],
      [["material", null], { seccion: "preparacion", pestana: "tipos" }],
      [["revision", "paquetes"], { seccion: "salida", pestana: "paquetes" }],
      [["entrega", "plantillas"], { seccion: "salida", pestana: "plantillas" }],
      [["entrega", "traspaso"], { seccion: "cierre", pestana: "traspaso" }],
      [["entrega", null], { seccion: "salida", pestana: "plantillas" }],
    ] as const;
    for (const [[seccion, pestana], destino] of casos) {
      expect(resolverDireccion(seccion, pestana), `${seccion}/${pestana}`).toEqual(destino);
      expect(esDireccionCanonica(seccion, pestana)).toBe(false);
    }
  });

  test("lee las direcciones de antes del ADR 0155 como alias", () => {
    const casos = [
      [["unidades", "lista"], { seccion: "preparacion", pestana: "cursos" }],
      [["unidades", "origen"], { seccion: "preparacion", pestana: "fuente" }],
      [["unidades", null], { seccion: "preparacion", pestana: "cursos" }],
      [["catalogo", "tipos"], { seccion: "preparacion", pestana: "tipos" }],
      [["catalogo", "editor"], { seccion: "preparacion", pestana: "editor" }],
      [["catalogo", null], { seccion: "preparacion", pestana: "tipos" }],
      [["paquetes", "armado"], { seccion: "salida", pestana: "paquetes" }],
      [["paquetes", null], { seccion: "salida", pestana: "paquetes" }],
      [[null, "lista"], { seccion: "preparacion", pestana: "cursos" }],
      [[null, "armado"], { seccion: "salida", pestana: "paquetes" }],
      [["origen", "lista"], { seccion: "preparacion", pestana: "cursos" }],
      [["origen", "origen"], { seccion: "preparacion", pestana: "fuente" }],
    ] as const;
    for (const [[seccion, pestana], destino] of casos) {
      expect(resolverDireccion(seccion, pestana), `${seccion}/${pestana}`).toEqual(destino);
      expect(esDireccionCanonica(seccion, pestana)).toBe(false);
    }
  });

  test("lee las direcciones de Recopiladores como alias", () => {
    expect(resolverDireccion("plan-recoleccion")).toEqual({ seccion: "preparacion", pestana: "cursos" });
    expect(resolverDireccion("plan-recoleccion", "unidades")).toEqual({ seccion: "preparacion", pestana: "cursos" });
    expect(resolverDireccion("materiales")).toEqual({ seccion: "preparacion", pestana: "editor" });
    expect(resolverDireccion("materiales", "vista")).toEqual({ seccion: "preparacion", pestana: "editor" });
    expect(resolverDireccion("materiales", "paquetes")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverDireccion("entrega-campo")).toEqual({ seccion: "cierre", pestana: "traspaso" });
  });

  test("lee las claves de Fichas QR como alias", () => {
    expect(resolverDireccion("preparacion", "agenda")).toEqual({ seccion: "preparacion", pestana: "cursos" });
    expect(resolverDireccion("preparacion", "enlaces")).toEqual({ seccion: "preparacion", pestana: "canales" });
    expect(resolverDireccion("fichas", "vista")).toEqual({ seccion: "preparacion", pestana: "editor" });
    // Fichas aterrizaba en el editor: el enlace guardado sigue llevando ahí.
    expect(resolverDireccion("fichas")).toEqual({ seccion: "preparacion", pestana: "editor" });
    expect(resolverDireccion(null, "vista")).toEqual({ seccion: "preparacion", pestana: "editor" });
    expect(resolverDireccion("paquete", "salida")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverDireccion("paquete")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverDireccion("paquete", "retorno")).toEqual({ seccion: "cierre", pestana: "traspaso" });
    expect(resolverDireccion("fichas", "listado")).toEqual({ seccion: "preparacion", pestana: "vinculacion" });
    expect(resolverDireccion("recopiladores")).toEqual({ seccion: "preparacion", pestana: "cursos" });
    expect(resolverDireccion("plan")).toEqual({ seccion: "preparacion", pestana: "cursos" });
    expect(resolverDireccion(null, "monitoreo")).toEqual({ seccion: "cierre", pestana: "traspaso" });
    expect(resolverDireccion(null, "validacion")).toEqual({ seccion: "cierre", pestana: "traspaso" });
  });

  test("una pestaña vigente manda sobre la etapa, que cambió de contenido", () => {
    expect(resolverDireccion("revision", "paquetes")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverDireccion("cierre", "fichas")).toEqual({ seccion: "revision", pestana: "fichas" });
  });

  test("ignora basura sin romperse", () => {
    expect(resolverDireccion("no-existe", "tampoco")).toEqual(DIRECCION_INICIAL);
    expect(resolverDireccion("constructor", "toString")).toEqual(DIRECCION_INICIAL);
    expect(resolverDireccion("salida", "toString", "constructor")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverDireccion("  PREPARACION  ", "  EDITOR  ")).toEqual({ seccion: "preparacion", pestana: "editor" });
  });

  test("esDireccionCanonica distingue la forma nueva de los alias", () => {
    expect(esDireccionCanonica("preparacion", "editor")).toBe(true);
    expect(esDireccionCanonica("salida", "paquetes")).toBe(true);
    expect(esDireccionCanonica("revision", "paquetes")).toBe(false);
    expect(esDireccionCanonica("materiales", "vista")).toBe(false);
    expect(esDireccionCanonica("preparacion", null)).toBe(false);
  });
});

describe("contrato con el manifiesto de módulos", () => {
  const modulo = PROSECNUR_MODULES.find((m) => m.slug === "material-campo");

  test("el modo aulas declara exactamente las cinco etapas (ADR 0161)", () => {
    expect(modulo).toBeTruthy();
    expect(modulo?.sections.map((s) => s.id)).toEqual(["campanas"]);
    expect(modulo?.modos?.map((m) => m.id)).toEqual(["aulas", "territorial", "telefonica", "correo"]);
    expect(modoAulas?.sections.map((s) => s.id)).toEqual([...SECCIONES]);
  });

  test("cada etapa del modo aulas declara las mismas pestañas que el resolvedor", () => {
    for (const seccion of SECCIONES) {
      const declaradas = modoAulas?.sections.find((s) => s.id === seccion)?.tabs?.map((t) => t.id) ?? [];
      expect(declaradas).toEqual([...PESTANAS_POR_SECCION[seccion]]);
    }
  });

  test("el modo correo: las cinco etapas, y en la campaña solo Quién respondió (ADR 0168)", () => {
    const correo = modulo?.modos?.find((m) => m.id === "correo");
    expect(correo?.sections.map((s) => [s.id, (s.tabs ?? []).map((t) => t.id)])).toEqual([
      ["preparacion", ["contactos", "reglas", "editor", "calendario"]],
      ["revision", ["prueba", "aprobacion"]],
      ["salida", ["mailchimp"]],
      ["seguimiento", ["respondieron", "flujo", "horarios", "correo-personal"]],
      ["cierre", ["traspaso"]],
    ]);
    const delEstudio = PESTANAS_DE_SEGUIMIENTO.filter((p) => p !== "respondieron") as readonly string[];
    expect(correo?.sections.flatMap((s) => (s.tabs ?? []).map((t) => t.id)).filter((p) => !delEstudio.includes(p))).toEqual([...PESTANAS_DEL_CORREO]);
    expect(correo?.sections[3]?.tabs?.map((t) => t.id)).toEqual([...PESTANAS_DE_SEGUIMIENTO]);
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

describe("Preparación de aulas", () => {
  test("el manifiesto publica las etapas y pestañas con sus rótulos (ADR 0161)", () => {
    expect(modoAulas?.sections.map((s) => ({ id: s.id, label: s.label, tabs: (s.tabs ?? []).map((t) => [t.id, t.label]) }))).toEqual([
      { id: "preparacion", label: "Preparación", tabs: [["fuente", "Origen de la lista"], ["cursos", "Cursos-horario"], ["canales", "Formulario"], ["vinculacion", "Enlaces por aula"], ["tipos", "Tipos de ficha"], ["editor", "Editor"]] },
      { id: "revision", label: "Revisión", tabs: [["fichas", "Fichas del lote"]] },
      { id: "salida", label: "Salida a campo", tabs: [["paquetes", "Paquetes"], ["plantillas", "Plantillas del equipo"]] },
      { id: "seguimiento", label: "Seguimiento", tabs: [["pendientes", "Fichas por actualizar"], ["fuera", "Aulas fuera de la muestra"]] },
      { id: "cierre", label: "Cierre", tabs: [["traspaso", "Traspaso a Monitoreo"]] },
    ]);
    const fuente = modoAulas?.sections.find((s) => s.id === "preparacion")?.tabs?.find((t) => t.id === "fuente");
    expect(fuente?.to).toBe("/material-campo?modo=aulas&seccion=preparacion&pestana=fuente");
    expect(fuente?.layoutPolicy).toBe("viewport");
  });

  test("un enlace guardado al diálogo de rehacer aterriza en Origen de la lista", () => {
    expect(resolverDireccion("unidades", null, "rehacer-plan")).toEqual({ seccion: "preparacion", pestana: "fuente" });
    expect(resolverDireccion("unidades", "lista", "rehacer-plan")).toEqual({ seccion: "preparacion", pestana: "fuente" });
    expect(resolverDireccion("preparacion", "cursos", "rehacer-plan")).toEqual({ seccion: "preparacion", pestana: "fuente" });
    expect(esDireccionCanonica("preparacion", "cursos", "rehacer-plan")).toBe(false);
    expect(esDireccionCanonica("preparacion", "fuente", "rehacer-plan")).toBe(true);
  });

  test("el panel no arrastra a Origen de la lista desde otra pestaña", () => {
    expect(resolverDireccion("preparacion", "canales", "rehacer-plan")).toEqual({ seccion: "preparacion", pestana: "canales" });
    expect(esDireccionCanonica("preparacion", "canales", "rehacer-plan")).toBe(true);
  });
});

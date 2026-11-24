/**
 * Archivo HTML único en Publicación (contrato del HTML único, 3.4 con el cambio del 2026-11-24, 12:10): la causa del
 * peso por partes, los textos del aviso, el chip del umbral, cuándo la opción se apaga y con qué causa, y las etapas
 * y fallos propios del HTML.
 */
import { describe, expect, it } from "vitest";

import { normalizarResumenDelPaquete } from "../modelo/normalizar";
import { causaDelHtmlApagado, causaDelPeso, htmlElegible, TEXTO_HTML_MOTOR_ANTERIOR, textoDelAvisoDelResultado, textoDelAvisoDeRevision, textoDelUmbral } from "./modeloHtml";
import { causaDelFallo, estadoDeEtapa, etapaDelMensaje, etapasDelDestino, porcentajeDelArmado, siguienteAvance, TEXTO_HTML_SIN_VISOR, TEXTO_HTML_VISOR } from "./modeloPublicacion";

const MB = 1024 * 1024;
const KB = 1024;
const contenido = { paginas: 4, combinaciones: 240, imagenes: 6 };

const resumen = (extra: Record<string, unknown> = {}) =>
  normalizarResumenDelPaquete({
    paginas: 2, bloques: 11, filtros: { variables: ["sexo"], cruzar_dos: false }, estados: 4, tope: 1000, pasa_tope: false,
    archivos_de_datos: 8, archivos_js: 10, peso_estimado_bytes: 78643, segundos_estimados: 3,
    viaja: { paginas: 2, bloques: 11, recorridos: 0, pasos: 0, imagenes: 0, geo: false, visor: true },
    recorridos: { total: 0, recorridos: [] }, omitidos: [],
    html: { disponible: true, peso_estimado_bytes: 665959, partes: { visor: 641951, cifras: 24008, imagenes: 0, mapas: 0 }, imagenes: 0, umbral_aviso_bytes: 10485760, nivel: "normal", imagenes_sin_archivo: 0 },
    ...extra,
  });

describe("qué hace pesar al archivo", () => {
  it("las partes de al menos 25 %, de mayor a menor, a lo más dos, unidas por y por", () => {
    // El ejemplo del contrato: cifras 6.8 MB, imágenes 5.1 MB, visor 0.6 MB.
    const partes = { visor: 0.6 * MB, cifras: 6.8 * MB, imagenes: 5.1 * MB, mapas: 0 };
    expect(causaDelPeso(partes, contenido)).toBe("las cifras de 240 combinaciones de filtros en 4 páginas y por 6 imágenes (5.1 MB)");
    // Las imágenes pesan más que las cifras: van primero.
    expect(causaDelPeso({ visor: 0, cifras: 3 * MB, imagenes: 8 * MB, mapas: 0 }, contenido)).toBe("6 imágenes (8.0 MB) y por las cifras de 240 combinaciones de filtros en 4 páginas");
  });

  it("una parte bajo el 25 % no cuenta, y nunca van más de dos", () => {
    expect(causaDelPeso({ visor: 0, cifras: 9 * MB, imagenes: 2 * MB, mapas: 0 }, contenido)).toBe("las cifras de 240 combinaciones de filtros en 4 páginas");
    expect(causaDelPeso({ visor: 0, cifras: 4 * MB, imagenes: 3 * MB, mapas: 3 * MB }, contenido)).toBe("las cifras de 240 combinaciones de filtros en 4 páginas y por 6 imágenes (3.0 MB)");
  });

  it("la página de lectura solo si es la mayor", () => {
    expect(causaDelPeso({ visor: 641951, cifras: 24008, imagenes: 0, mapas: 0 }, contenido)).toBe("la página de lectura (626.9 kB)");
    // Segunda con más de 25 %: no se nombra.
    expect(causaDelPeso({ visor: 4 * MB, cifras: 6 * MB, imagenes: 0, mapas: 0 }, contenido)).toBe("las cifras de 240 combinaciones de filtros en 4 páginas");
  });

  it("concordancia: 1 imagen, en 1 página, 1 combinación; sin filtros, las cifras de sus páginas", () => {
    expect(causaDelPeso({ visor: 0, cifras: 0, imagenes: 900 * KB, mapas: 0 }, { paginas: 1, combinaciones: 0, imagenes: 1 })).toBe("1 imagen (900.0 kB)");
    expect(causaDelPeso({ visor: 0, cifras: MB, imagenes: 0, mapas: 0 }, { paginas: 1, combinaciones: 1, imagenes: 0 })).toBe("las cifras de 1 combinación de filtros en 1 página");
    expect(causaDelPeso({ visor: 0, cifras: MB, imagenes: 0, mapas: 0 }, { paginas: 3, combinaciones: 0, imagenes: 0 })).toBe("las cifras de 3 páginas");
    expect(causaDelPeso({ visor: 0, cifras: 0, imagenes: 0, mapas: 2 * MB }, contenido)).toBe("los contornos de los mapas (2.0 MB)");
  });

  it("sin peso no hay causa", () => {
    expect(causaDelPeso({ visor: 0, cifras: 0, imagenes: 0, mapas: 0 }, contenido)).toBeNull();
  });
});

describe("textos del aviso", () => {
  const partes = { visor: 0.6 * MB, cifras: 6.8 * MB, imagenes: 5.1 * MB, mapas: 0 };

  it("revisión, con el peso estimado y sin hablar del correo", () => {
    expect(textoDelAvisoDeRevision({ peso_estimado_bytes: 12.4 * MB, partes }, contenido)).toBe(
      "El archivo pesará unos 12.4 MB, sobre todo por las cifras de 240 combinaciones de filtros en 4 páginas y por 6 imágenes (5.1 MB). Con ese tamaño tarda más en descargarse y en abrirse; el zip pesa menos. Puedes armar el archivo HTML igual.",
    );
  });

  it("resultado, con el peso real", () => {
    expect(textoDelAvisoDelResultado(12.4 * MB, partes, contenido)).toBe(
      "El archivo pesa 12.4 MB, sobre todo por las cifras de 240 combinaciones de filtros en 4 páginas y por 6 imágenes (5.1 MB). El zip pesa menos.",
    );
  });

  it("el chip dice el umbral de R sin decimal redondo", () => {
    expect(textoDelUmbral(10485760)).toBe("Más de 10 MB");
    expect(textoDelUmbral(15.5 * MB)).toBe("Más de 15.5 MB");
  });
});

describe("cuándo se puede elegir el archivo HTML", () => {
  it("con página de lectura se elige; sin ella, su causa", () => {
    expect(causaDelHtmlApagado(resumen())).toBeNull();
    expect(htmlElegible(resumen())).toBe(true);
    const sinVisor = resumen({ html: { disponible: false, peso_estimado_bytes: 24008, partes: { visor: 0, cifras: 24008 }, nivel: "normal" } });
    expect(causaDelHtmlApagado(sinVisor)).toBe(TEXTO_HTML_SIN_VISOR);
    expect(htmlElegible(sinVisor)).toBe(false);
  });

  it("si el resumen cortó antes, la misma causa corta que apaga Publicar", () => {
    const tope = resumen({ html: null, pasa_tope: true, estados: 2000 });
    expect(causaDelHtmlApagado(tope)).toBe("El tablero supera el máximo de combinaciones de filtros");
    expect(causaDelHtmlApagado(resumen({ html: null, bases: { usadas: ["a", "b"], sin_fijar: true, faltantes: [] } }))).toBe("Falta fijar la base del tablero");
  });

  it("un motor anterior que no manda html: sin visor, su causa; con visor, que falta actualizar", () => {
    expect(causaDelHtmlApagado(resumen({ html: undefined, viaja: { visor: false } }))).toBe(TEXTO_HTML_SIN_VISOR);
    expect(causaDelHtmlApagado(resumen({ html: undefined }))).toBe(TEXTO_HTML_MOTOR_ANTERIOR);
  });
});

describe("avance y fallos del archivo HTML", () => {
  it("las fases html y html_revision son el tramo Archivo HTML, en lugar de la compresión", () => {
    expect(etapasDelDestino("html").map((e) => e.rotulo)).toEqual(["Base del estudio", "Cifras por combinación de filtros", "Revisión de lo que viaja y de datos personales", "Archivo HTML"]);
    expect(etapasDelDestino("zip").map((e) => e.id)).toEqual(["base", "cifras", "revision", "comprimir"]);
    expect(etapasDelDestino("enlace").map((e) => e.id)).not.toContain("html");
    expect(etapaDelMensaje("Armando el archivo HTML")?.etapa).toBe("html");
    // "Revisando" no la confunde con la revisión de lo que viaja.
    expect(etapaDelMensaje("Revisando el archivo HTML")?.etapa).toBe("html");
    const enHtml = siguienteAvance(siguienteAvance(null, "Revisando datos personales"), "Armando el archivo HTML");
    expect(enHtml.etapa).toBe("html");
    expect(siguienteAvance(enHtml, "Revisando el archivo HTML").etapa).toBe("html");
    expect(porcentajeDelArmado(enHtml, false, "html")).toBe(95);
    expect(estadoDeEtapa("revision", enHtml, null)).toBe("hecha");
    expect(estadoDeEtapa("html", enHtml, null)).toBe("en_curso");
  });

  it("sin visor y visor no incrustable, en llano", () => {
    expect(causaDelFallo("E_TABLERO_HTML_SIN_VISOR", "crudo", null).causa).toBe(TEXTO_HTML_SIN_VISOR);
    expect(causaDelFallo("E_TABLERO_HTML_VISOR", "crudo", null).causa).toBe(TEXTO_HTML_VISOR);
    expect(TEXTO_HTML_VISOR).toBe("La página de lectura de esta instalación no se puede incluir en un solo archivo. Publica como carpeta o zip.");
  });
});

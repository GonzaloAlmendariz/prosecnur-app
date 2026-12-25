import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const fuente = fs.readFileSync(path.join(aqui, "MaterialsSection.tsx"), "utf8");

/**
 * **La instancia cubre todas las unidades del plan, y lo que se imprime se elige aparte.**
 *
 * Crear la instancia con las titulares dejaría a un reemplazo sin ficha el día que su titular cae. El total del plan se
 * muestra con su composición: "2,616" a secas se lee como si se fueran a visitar 2,616 aulas. Es un guardián de fuente:
 * `MaterialsSection` arranca en carga y con `renderToStaticMarkup` nunca llega a dibujar las cifras.
 */
describe("las fichas del plan y las que se imprimen", () => {
  it("la instancia se crea con todas las unidades y el render recibe las elegidas", () => {
    expect(fuente).toContain("plan?.units.map((unit) => unit.unit_id)");
    expect(fuente).toContain("unit_refs: unitRefs");
  });

  it("el total va por su lugar en la muestra", () => {
    for (const rol of ["composicionDelPlan", "titulares", "reemplazos", "adicionales", "fueraDeMuestra"]) expect(fuente).toContain(rol);
  });
});

/**
 * **Un botón apagado dice por qué lo está, y en su sitio.**
 *
 * Visto en Materiales el 2026-08-23: los tres botones de render —Ver imagen,
 * Generar PDF, Generar el paquete— salían grises y el motivo vivía arriba a la
 * derecha, en otra banda, como «accesos sin preparar». Quien pulsa mira el
 * botón, no la esquina opuesta.
 *
 * Y el hueco de al lado, que ocupa dos tercios del panel, explicaba **dónde no
 * se guardan** unos archivos que todavía no se pueden generar: información
 * correcta contestando otra pregunta.
 */
describe("el panel de render explica su propio bloqueo", () => {
  it("hay un motivo único que alimenta el aviso y los dos paneles", () => {
    // Uno solo: dos textos distintos para el mismo bloqueo vuelven a separarse
    // en cuanto alguien toque uno.
    expect(fuente).toContain("const motivoBloqueo = deployment");
    expect(fuente.match(/motivoBloqueo=\{motivoBloqueo\}/g) ?? []).toHaveLength(2);
  });

  it("la ficha de prueba comparte ese motivo en vez de escribir el suyo", () => {
    // Se apaga por lo mismo que imprimir el lote.
    // Vive en su propio componente —`FichaPruebaControl`, que sí se puede
    // renderizar y mirar— pero el motivo se le PASA, no se le duplica.
    expect(fuente).toContain("<FichaPruebaControl");
    expect(fuente).toContain("motivoBloqueo={motivoBloqueo}");
    expect(fuente).toContain("apiRecopiladoresMaterialPrueba");
    // Y no pasa por crearInstancias(): no persiste nada en el plan.
    expect(fuente).not.toMatch(/renderPrueba[\s\S]{0,400}crearInstancias/);
  });

  it("el motivo dice la causa, no sólo el hecho", () => {
    // «Sin accesos» es el hecho; que la ficha no tenga enlace que codificar es
    // la causa, y es lo que deja actuar.
    expect(fuente).toContain("su ficha saldría sin QR");
    expect(fuente).toContain("Los enlaces se preparan en Preparación, Formulario.");
  });
});

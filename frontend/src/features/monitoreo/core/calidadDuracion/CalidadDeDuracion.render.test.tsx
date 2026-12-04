/**
 * Control › Calidad, la duración (checklist-calidad-duracion-2026-11-19): lo que pinta con los bloques del motor, la
 * ficha del caso al lado, el vacío propio y el umbral de 1 min de acrconta, donde "De ellas, menos de 1 min" repetía
 * la primera tarjeta.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { CalidadDeDuracion } from "./CalidadDeDuracion";
import { construirCalidadDuracion, type ModeloCalidadDuracion } from "./calidadDuracionModelo";

function modelo(cambios: Partial<ModeloCalidadDuracion> = {}): ModeloCalidadDuracion {
  return {
    ...construirCalidadDuracion([]),
    publicado: true, efectivas: 10, conDuracion: 9, sinDuracion: 1, normales: 6, cortas: 1, muyCortas: 1, menosDelUmbral: 2,
    apartadas: 1, umbralSegundos: 300, muyCortaSegundos: 120, apartarSegundos: 7200, medianaMinutos: 12.4, p25Minutos: 9, p75Minutos: 14,
    distribucion: [{ desde: 0, hasta: 1, casos: 1, clase: "muy_corta" }, { desde: 12, hasta: 13, casos: 4, clase: "normal" }],
    responsables: [{ responsable: "t08", conDuracion: 5, menosDelUmbral: 2, muyCortas: 1, porcentaje: 40, medianaMinutos: 4.3, apartadas: 0 }],
    casosCortos: [
      { caso: "TEL0825", responsable: "t08", fecha: "2026-11-09", segundos: 78, clase: "muy_corta", responseId: "r1" },
      { caso: "TEL0862", responsable: "t08", fecha: "2026-11-10", segundos: 156, clase: "corta", responseId: "r2" },
    ],
    casosApartados: [{ caso: "1042", responsable: "Sin responsable", fecha: "2026-06-04", segundos: 67500, clase: "apartada", responseId: "r9" }],
    ...cambios,
  };
}

const pintar = (m: ModeloCalidadDuracion) => renderToStaticMarkup(
  <MemoryRouter initialEntries={["/monitoreo?modo=telefonico&seccion=control&pestana=calidad"]}>
    <CalidadDeDuracion modelo={m} rotuloResponsable="Operador" />
  </MemoryRouter>,
);

describe("CalidadDeDuracion", () => {
  it("pinta las cortas con su base, la ficha del primer caso, la distribución y las apartadas", () => {
    const html = pintar(modelo());
    expect(html).toContain("Entrevistas de menos de 5 min");
    expect(html).toContain("Sobre 9 efectivas con duración, 1 sin duración");
    expect(html).toContain("De ellas, menos de 2 min");
    expect(html).toContain("Ficha del caso TEL0825");
    expect(html).toContain("Le faltan para 5 min");
    expect(html).toContain("Distribución de la duración");
    expect(html).toContain("18 h 45 min");
    expect(html).toContain('data-clic-delegado');
    expect(html).toContain("5 min, umbral");
    expect(html).toContain("Mediana 12.4 min");
  });

  it("la ficha lleva la acción que le da el perfil", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <CalidadDeDuracion modelo={modelo()} rotuloResponsable="Operador" accionDelCaso={(caso) => <button type="button">{`Marcar ${caso.caso}`}</button>} />
      </MemoryRouter>,
    );
    expect(html).toContain("Marcar TEL0825");
  });

  it("con un umbral de 1 min no repite la tarjeta de muy corta", () => {
    const html = pintar(modelo({ umbralSegundos: 60, muyCortaSegundos: 60, cortas: 0, muyCortas: 0, menosDelUmbral: 0, casosCortos: [] }));
    expect(html).toContain("Entrevistas de menos de 1 min");
    expect(html).not.toContain("De ellas, menos de");
    expect(html).toContain("Ninguna efectiva dura menos de 1 min.");
    expect(html).not.toContain("Caso por caso");
  });

  it("sin auditoría no pinta origen, secciones ni recuperadas", () => {
    const html = pintar(modelo());
    expect(html).not.toContain("Origen");
    expect(html).not.toContain("Tiempo por sección");
    expect(html).not.toContain("Recuperadas por auditoría");
    expect(html).toContain("con el formulario abierto");
  });

  it("con auditoría dice de dónde sale cada duración y pinta el tiempo por sección y las recuperadas", () => {
    const html = pintar(modelo({
      conAuditoria: 6, conAuditoriaEnEscala: 5, recuperadas: 1, auditoriaIlegible: 1,
      casosCortos: [{
        caso: "TEL0825", responsable: "t08", fecha: "2026-11-09", segundos: 234, clase: "corta", responseId: "r1",
        origen: "auditoria", inicioFinSegundos: 11034, pausasSegundos: 10800, pausas: 1,
        secciones: [{ seccion: "Datos generales", segundos: 45 }, { seccion: "Opinión", segundos: 120 }],
      }],
      secciones: [
        { seccion: "Datos generales", encuestas: 6, medianaMinutos: 1.2, p25Minutos: 0.9, p75Minutos: 1.6, porcentaje: 18 },
        { seccion: "Opinión", encuestas: 6, medianaMinutos: 4.1, p25Minutos: 3.2, p75Minutos: 5, porcentaje: 61 },
      ],
      casosRecuperados: [{
        caso: "TEL0901", responsable: "t08", fecha: "2026-11-10", segundos: 1085, clase: "normal", responseId: "r5",
        origen: "auditoria", inicioFinSegundos: 11520, pausasSegundos: 10435, pausas: 2,
      }],
    }));
    expect(html).toContain("Sobre 9 efectivas con duración: 6 por auditoría y 3 por inicio y fin, 1 sin duración");
    expect(html).toContain("<th scope=\"col\">Origen</th>");
    expect(html).toContain("Duración activa");
    expect(html).toContain("3 h 3 min");
    expect(html).toContain("1 (3 h)");
    expect(html).toContain("Por sección");
    expect(html).toContain("Tiempo por sección");
    expect(html).toContain("sobre 5 efectivas con auditoría y de hasta 2 h, sin las pausas");
    expect(html).toContain("0.9 a 1.6 min");
    expect(html).toContain("1 registro de auditoría no se pudo leer");
    expect(html).toContain("Recuperadas por auditoría");
    expect(html).toContain("1 efectiva pasaba de 2 h por inicio y fin");
    expect(html).toContain("2 (2 h 53 min)");
  });

  it("sin bloques del motor tiene su propio vacío", () => {
    const html = pintar(construirCalidadDuracion(undefined));
    expect(html).toContain("Sin efectivas en el corte");
    expect(html).toContain('data-qa-geometry-empty="legitimo"');
  });
});

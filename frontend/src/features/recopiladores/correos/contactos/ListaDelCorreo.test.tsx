import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { normalizeMailRecipients } from "../../../../api/materialMail";
import { useListaDelCorreo } from "../listaDelCorreo";
import { mensajeDeCambioDeLista } from "../modeloCorreo";
import { useCorreosStore } from "../store";
import { ImportarLaLista, ListaDelCorreo, TarjetaDeLaLista } from "./ListaDelCorreo";

const noop = () => undefined;

afterEach(() => {
  useCorreosStore.setState({ destinatarios: null });
  useListaDelCorreo.setState({ acciones: null });
});

describe("Lista importada en Contactos (ADR 0161)", () => {
  it("dice de qué archivo viene, qué filas quedan fuera, cómo se leyó y sus columnas", () => {
    const destinatarios = normalizeMailRecipients({
        loaded: true,
        file_name: "lista.csv",
        encoding: "windows-1252",
        columns: ["Correo", "Nombre"],
        mapping: { email_column: "Correo", name_column: "Nombre", name_format: "nombre", fields: {} },
        counts: { total: 4, valid: 2, without_email: 1, invalid_email: 0, duplicated: 0, rows_blank_dropped: 1 },
        sample: [],
      });
    const html = renderToStaticMarkup(
      <TarjetaDeLaLista destinatarios={destinatarios} ocupado={false} error={null} onImportar={noop} onMapear={noop} onOlvidar={noop} />,
    );
    expect(html).toContain("lista.csv: 4 filas.");
    expect(html).toContain("Leído como Windows-1252");
    expect(html).toContain("1 fila vacía descartada");
    expect(html).toContain('aria-label="Columna del correo"');
    expect(html).toContain("Cambiar la lista");
    expect(html).toContain("Olvidar la lista");
  });

  it("ofrece las hojas del libro, y dice dónde estaba el encabezado, qué celdas arregló y qué dominios rebotarán", () => {
    const destinatarios = normalizeMailRecipients({
      loaded: true, file_name: "lista.xlsx", columns: ["Correo"], mapping: { email_column: "Correo", name_column: null, name_format: "nombre", fields: {} },
      counts: { total: 3, valid: 3 }, sample: [],
      archivo: { hoja: "Pregrado", fila_encabezado: 3, avisos: ["El encabezado está en la fila 3."], hojas: [{ nombre: "Pregrado", filas: 3 }, { nombre: "Posgrado", filas: 1200 }], corregidos: 1, varios: 2 },
      dudosos: [{ fila: 7, dominio: "gmail.con", sugerido: "gmail.com" }],
    });
    const html = renderToStaticMarkup(
      <TarjetaDeLaLista destinatarios={destinatarios} ocupado={false} error={null} onImportar={noop} onHoja={noop} onMapear={noop} onOlvidar={noop} />,
    );
    expect(html).toContain("Posgrado (1,200 filas)");
    expect(html).toContain("Todas (1,203 filas)");
    expect(html).toContain("El encabezado está en la fila 3. 2 celdas traían más de un correo: queda el primero. 1 correo leído");
    expect(html).toContain("1 correo tiene el dominio mal escrito y no llegará (fila 7, gmail.con en lugar de gmail.com)");
  });

  it("al cambiar de lista dice quiénes entran y salen, y nada si es la primera", () => {
    expect(mensajeDeCambioDeLista(null)).toBeNull();
    expect(mensajeDeCambioDeLista({ entran: 12, salen: 1, cambian: 0 })).toBe("Lista cambiada: 12 personas nuevas y 1 ya no está");
    expect(mensajeDeCambioDeLista({ entran: 3, salen: 1, cambian: 2 })).toBe("Lista cambiada: 3 personas nuevas, 1 ya no está y 2 cambiaron de correo y conservan su enlace");
    expect(mensajeDeCambioDeLista({ entran: 0, salen: 0, cambian: 0 })).toBe("Lista cambiada, con las mismas personas");
  });

  it("sin lista no se dibuja la tarjeta; el vacío de Contactos importa aquí mismo", () => {
    expect(renderToStaticMarkup(<ListaDelCorreo onCambio={noop} />)).toBe("");
    const vacio = renderToStaticMarkup(<ImportarLaLista campaignId={null} onCambio={noop} />);
    expect(vacio).toContain("Esta campaña todavía no tiene contactos");
    expect(vacio).toContain("Importar la lista");
    expect(vacio).not.toContain("Personas");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import { normalizeMailRecipients } from "../../../../api/materialMail";
import { useListaDelCorreo } from "../listaDelCorreo";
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
    expect(html).toContain("lista.csv: 4 filas; quedan fuera 1 sin correo.");
    expect(html).toContain("Leído como Windows-1252");
    expect(html).toContain("1 fila vacía descartada");
    expect(html).toContain('aria-label="Columna del correo"');
    expect(html).toContain("Cambiar la lista");
    expect(html).toContain("Olvidar la lista");
  });

  it("sin lista no se dibuja la tarjeta; el vacío de Contactos importa aquí mismo", () => {
    expect(renderToStaticMarkup(<ListaDelCorreo onCambio={noop} />)).toBe("");
    const vacio = renderToStaticMarkup(<ImportarLaLista campaignId={null} onCambio={noop} />);
    expect(vacio).toContain("Esta campaña todavía no tiene contactos");
    expect(vacio).toContain("Importar la lista");
    expect(vacio).not.toContain("Personas");
  });
});

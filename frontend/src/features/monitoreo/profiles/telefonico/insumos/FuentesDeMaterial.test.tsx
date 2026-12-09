// Monitoreo telefónico › Insumos › Fuentes con el barrido que toma de Material (ADR 0155 §3, etapa 7). Lo que vigila:
// la fuente con `origen: "material"` se lee "Lo toma de Material", se abre en Drive y no se renombra ni se le cambia
// la conexión; el eslabón Barrido no pide conectarlo; una conexión manual distinta muestra el aviso del backend; la
// encuesta de la plataforma se sigue conectando igual.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { MonitoreoSource } from "../../../../../api/client";
import { materialDeFuente } from "../../../../../api/monitoreoFuenteDeMaterial";
import { buildAcreditacionPhoneSourceContract } from "../TelefonicoSourcesModel";
import { eslabonesDelContrato } from "../fuentes/eslabonesDelContrato";
import { Fuentes } from "./Fuentes";

const URL_LIBRO = "https://docs.google.com/spreadsheets/d/lib-1/edit";

// La fuente virtual como la arma monitoreo_fuente_desde_material.R (escalares de R en vectores de uno).
const virtual = {
  id: "gs_lib1_barrido", kind: "google_sheets", role: "barrido", integration_mode: "connected_read", enabled: true,
  label: "Libro de barrido", sheet_binding: { spreadsheet_id: "lib-1", sheet_name: "Barrido" },
  origen: ["material"], solo_lectura: [true], campaign_id: ["telefonica.principal"], url: [URL_LIBRO],
} as unknown as MonitoreoSource;

const manualDistinta = {
  id: "gs_otro_barrido", kind: "google_sheets", role: "barrido", enabled: true, label: "Barrido del equipo",
  sheet_binding: { spreadsheet_id: "otro-9", sheet_name: "Hoja 1" },
  origen: "manual", aviso_material: "Distinto al barrido de Material",
  barrido_material: { campaign_id: "telefonica.principal", url: URL_LIBRO, pestana: "Barrido" },
} as unknown as MonitoreoSource;

const kobo = { id: "k1", kind: "kobo", role: "respuestas", enabled: true, label: "Encuesta telefónica" } as unknown as MonitoreoSource;

const pintar = (fuentes: MonitoreoSource[]) => renderToStaticMarkup(
  <Fuentes
    state={null}
    fuentes={fuentes}
    contrato={buildAcreditacionPhoneSourceContract(fuentes)}
    acciones={null}
    cadena={null}
    onCambiar={() => undefined}
    onRenombrar={async () => undefined}
  />,
);

/** El `<li>` de una fuente, por su nombre visible. */
const filaDe = (html: string, nombre: string) => html.split("<article").find((li) => li.includes(nombre)) ?? "";

describe("materialDeFuente (normalización defensiva)", () => {
  it("lee la fuente virtual como la serializa R", () => {
    expect(materialDeFuente(virtual)).toEqual({
      origen: "material", deMaterial: true, soloLectura: true, url: URL_LIBRO, campaignId: "telefonica.principal", aviso: "", barridosDeMaterial: [],
    });
  });

  it("una fuente sin los campos de la etapa 7 es una fuente como las de antes; un enlace que no es https no se usa", () => {
    expect(materialDeFuente(kobo)).toMatchObject({ origen: null, deMaterial: false, soloLectura: false, url: "", aviso: "" });
    expect(materialDeFuente({ origen: "material", url: "javascript:alert(1)" }).url).toBe("");
    expect(materialDeFuente(undefined).deMaterial).toBe(false);
  });

  it("la conexión manual distinta trae el aviso y el barrido de Material (lista de uno como objeto suelto)", () => {
    const m = materialDeFuente(manualDistinta);
    expect(m.aviso).toBe("Distinto al barrido de Material");
    expect(m.barridosDeMaterial).toEqual([{ campaign_id: "telefonica.principal", url: URL_LIBRO, pestana: "Barrido" }]);
  });
});

describe("Insumos › Fuentes con el barrido de Material", () => {
  it("la fuente de Material es de solo lectura: Lo toma de Material, Abrir en Drive, sin renombrar ni cambiar conexión", () => {
    const html = pintar([virtual, kobo]);
    const fila = filaDe(html, "Lo toma de Material");
    expect(fila).toContain("Libro de barrido");
    expect(fila).toContain(`href="${URL_LIBRO}"`);
    expect(fila).toContain("Abrir en Drive");
    expect(fila).not.toContain("<input");
    expect(fila).not.toContain("Cambiar conexión");
    // La plataforma se sigue conectando igual.
    const encuesta = filaDe(html, "Encuesta telefónica");
    expect(encuesta).toContain("<input");
    expect(encuesta).toContain("Cambiar conexión");
  });

  it("con una conexión manual a otro documento, se muestra el aviso y se puede abrir el barrido de Material", () => {
    const html = pintar([manualDistinta, kobo]);
    const fila = filaDe(html, "Distinto al barrido de Material");
    expect(fila).toContain("Abrir el barrido de Material");
    expect(fila).toContain(`href="${URL_LIBRO}"`);
    // La manual es del analista: sigue editable.
    expect(fila).toContain("Cambiar conexión");
    expect(fila).not.toContain("Lo toma de Material");
  });

  it("el eslabón Barrido no pide conectarlo: dice de dónde viene y se abre en Drive", () => {
    const [universo, barrido, encuesta] = eslabonesDelContrato(buildAcreditacionPhoneSourceContract([virtual, kobo]), 0);
    expect(barrido.lista).toBe(true);
    expect(barrido.procedencia).toBe("Lo toma de Material");
    expect(barrido.origen).toMatchObject({ texto: "Abrir en Drive", href: URL_LIBRO });
    // Universo y barrido en la misma hoja: el universo también viene de Material.
    expect(universo.procedencia).toBe("Lo toma de Material");
    expect(encuesta.procedencia).toBeUndefined();
  });

  it("sin barrido de Material, el eslabón sigue pidiendo conectar el barrido", () => {
    const [, barrido] = eslabonesDelContrato(buildAcreditacionPhoneSourceContract([kobo]), 0);
    expect(barrido.lista).toBe(false);
    expect(barrido.accion).toBe("Conectar el barrido");
    expect(barrido.procedencia).toBeUndefined();
  });
});

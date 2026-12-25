// @vitest-environment happy-dom
// La vista del operador: campos con su valor de ejemplo, hueco rotulado si falta, mensaje de WhatsApp solo si el
// libro lo tiene y Status con su número de lista (nunca el código interno).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { normalizarConfigTelefonica } from "../../../../api/materialTelefonica";
import { VistaDelOperador } from "./VistaDelOperador";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

const borrador = { pasos: [{ id: "a", titulo: "Saludo", texto: "Hola {{Nombre}}, soy {{Operador}} de {{Estudio}}." }], objeciones: [] };

function config(speech: string) {
  return normalizarConfigTelefonica({
    campaign_id: "telefonica.principal", responsables: ["Op Uno"], speech_whatsapp: speech,
    status: [{ codigo: "no_barrido", status: "No barrido", clase: "pendiente" }, { codigo: "efectivo", status: "Efectivo", clase: "efectiva" }],
  });
}

describe("VistaDelOperador", () => {
  it("rellena los campos y numera los Status por su lugar en la lista", () => {
    act(() => root.render(<VistaDelOperador borrador={borrador} config={config("")} estudio="" activo="a" onElegirPaso={() => {}} />));
    expect(host.textContent).toContain("Hola Ana, soy Op Uno de [Estudio].");
    expect(host.textContent).toContain("2 Efectivo");
    expect(host.textContent).not.toContain("efectivo ");
    expect(host.textContent).not.toContain("WhatsApp");
  });

  it("un estrato de la campaña se lee con el valor del caso de ejemplo y, sin caso, con su nombre", () => {
    const conSede = { ...borrador, pasos: [{ id: "a", titulo: "Saludo", texto: "Por la atención en {{Sede}}." }] };
    const caso = { caso: "U-1", nombre: "Rosa", telefonos: [], responsable: "", datos: { Sede: "Sur" } };
    act(() => root.render(<VistaDelOperador borrador={conSede} config={config("")} estudio="E" activo={null} onElegirPaso={() => {}} caso={caso} />));
    expect(host.textContent).toContain("Por la atención en Sur.");
    act(() => root.render(<VistaDelOperador borrador={conSede} config={config("")} estudio="E" activo={null} onElegirPaso={() => {}} />));
    expect(host.textContent).toContain("Por la atención en [Sede].");
  });

  it("muestra el mensaje de WhatsApp cuando el libro lo tiene", () => {
    act(() => root.render(<VistaDelOperador borrador={borrador} config={config("Hola, le escribimos para coordinar.")} estudio="E" activo={null} onElegirPaso={() => {}} />));
    expect(host.textContent).toContain("Si no contesta: mensaje de WhatsApp");
    expect(host.textContent).toContain("Hola, le escribimos para coordinar.");
  });
});

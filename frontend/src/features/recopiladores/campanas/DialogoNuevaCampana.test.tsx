// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { RegistroDeCampanas } from "../../../api/materialCampanas";
import { DialogoNuevaCampana } from "./DialogoNuevaCampana";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const REGISTRO = {
  campaigns: [],
  tipos: (["aulas", "territorial", "telefonica", "correo"] as const).map((tipo) => ({ tipo, disponible: tipo !== "territorial", motivo: null, del_estudio: true })),
} as unknown as RegistroDeCampanas;

const onCrearCorreo = vi.fn(async () => ({ ok: true as const }));
let raiz: Root;
let host: HTMLDivElement;

function abrir(registro: RegistroDeCampanas) {
  const nada = async () => ({ ok: true as const });
  act(() => raiz.render(
    <MemoryRouter>
      <DialogoNuevaCampana
        panel={{ abierto: true, abrir: () => {}, cerrar: () => {}, alternar: () => {}, props: { "data-pulso-panel": "nueva-campana" } }}
        registro={registro} fuente="registro" presets={[]} miniaturas={{}} ocupado={false}
        onCrearAulas={nada} onCrearTerritorial={nada} onCrearTelefonica={nada} onCrearCorreo={onCrearCorreo} onImportar={() => {}}
      />
    </MemoryRouter>,
  ));
}

beforeEach(() => {
  onCrearCorreo.mockClear();
  host = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(host);
  abrir(REGISTRO);
});
afterEach(() => { act(() => raiz.unmount()); host.remove(); });

const boton = (texto: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.includes(texto)) as HTMLButtonElement;
const campo = (rotulo: string) => [...document.querySelectorAll("label")].find((l) => l.textContent?.startsWith(rotulo))?.querySelector("input") as HTMLInputElement;
const escribir = (el: HTMLInputElement, valor: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, valor);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
const tarjetas = () => document.querySelectorAll(".rec-nueva-tipo").length;

describe('Diálogo "Nueva campaña"', () => {
  it('elegido el tipo quedan solo sus campos, y "Otro tipo" devuelve las tarjetas', () => {
    expect(tarjetas()).toBe(4);
    act(() => boton("Correo").click());
    expect(tarjetas()).toBe(0);
    expect(document.querySelector("[role=dialog]")?.textContent).toContain("Nueva campaña: correo");
    act(() => boton("Otro tipo").click());
    expect(tarjetas()).toBe(4);
  });

  it("el nombre del correo sigue al público hasta que se escribe otro", async () => {
    act(() => boton("Correo").click());
    expect(boton("Crear campaña").disabled).toBe(true);
    escribir(campo("Público"), "Egresados");
    expect(campo("Nombre").value).toBe("Correo, Egresados");
    escribir(campo("Nombre"), "Invitación de marzo");
    escribir(campo("Público"), "Docentes");
    expect(campo("Nombre").value).toBe("Invitación de marzo");
    await act(async () => boton("Crear campaña").click());
    expect(onCrearCorreo).toHaveBeenCalledWith(expect.objectContaining({ name: "Invitación de marzo", actor: "Docentes" }));
  });

  it("si el estudio ya tiene sus campañas, lleva a la Ficha y no ofrece crear", () => {
    abrir({ ...REGISTRO, tipos: REGISTRO.tipos.map((t) => ({ ...t, disponible: false, motivo: "Ya existe.", del_estudio: t.tipo === "territorial" })) } as RegistroDeCampanas);
    expect(tarjetas()).toBe(1);
    expect(document.querySelector('a[href="/material-campo?panel=estudio"]')).not.toBeNull();
    expect(boton("Crear campaña")).toBeUndefined();
  });
});

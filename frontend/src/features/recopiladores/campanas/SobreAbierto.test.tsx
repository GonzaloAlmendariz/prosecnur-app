// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const pedida = vi.fn((_id?: string | null) => new Promise<never>(() => {}));
vi.mock("../../../api/materialMail", () => ({ apiMailTemplate: (id?: string | null) => pedida(id) }));

import { SobreAbierto } from "./SobreAbierto";
import type { SobreDeEnvio } from "./modeloEnviosPorCampana";

const SOBRE: SobreDeEnvio = {
  clave: "docentes/invitacion", publico: "Docentes", campanaId: "correo.invitacion-docentes", campana: "Invitación Docentes",
  sendId: "invitacion", ronda: 0, posterior: false, nombre: "Invitación", tono: "previsto", dia: "", hora: "",
  enviados: null, entregados: null, grupos: 0, destinatarios: "Todos", titulos: [],
};

afterEach(() => { document.body.innerHTML = ""; });

describe("la carta del sobre abierto", () => {
  it("pide la plantilla con el id de la campaña de correo, sin el prefijo del registro", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const raiz = document.createElement("div");
    document.body.append(raiz);
    await act(async () => { createRoot(raiz).render(<SobreAbierto sobre={SOBRE} onAbrirCampana={() => {}} onAnterior={null} onSiguiente={null} />); });
    expect(pedida).toHaveBeenCalledWith("invitacion-docentes");
  });
});

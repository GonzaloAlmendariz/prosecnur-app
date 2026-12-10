// Mata: un `volver` que manda fuera de la app, un panel desconocido que crea un formulario y perder `volver` al abrir.
import { describe, expect, test } from "vitest";
import { direccionDeVuelta, moduloDeVuelta, searchTrasCrear, usoPedido } from "./formularioPorUsoDireccion";

describe("formulario por uso desde la dirección", () => {
  test("lee el uso del panel", () => {
    expect(usoPedido("?panel=nuevo-control")).toBe("control");
    expect(usoPedido("?panel=nuevo-registro")).toBe("registro");
    expect(usoPedido("?panel=otra")).toBeNull();
  });
  test("solo vuelve a rutas de la app", () => {
    const m = encodeURIComponent("/monitoreo?seccion=insumos&panel=conectar&pieza=control");
    expect(direccionDeVuelta(`?volver=${m}`)).toBe("/monitoreo?seccion=insumos&panel=conectar&pieza=control");
    expect(direccionDeVuelta("?volver=https://otro.sitio")).toBeNull();
    expect(direccionDeVuelta(`?volver=${encodeURIComponent("//otro.sitio")}`)).toBeNull();
    expect(moduloDeVuelta("/monitoreo?seccion=insumos")).toBe("Monitoreo");
  });
  test("al abrir el formulario quita el panel y deja la vuelta", () => {
    const s = searchTrasCrear(`?panel=nuevo-control&volver=${encodeURIComponent("/monitoreo")}`, "f9");
    const p = new URLSearchParams(s);
    expect(p.get("panel")).toBeNull();
    expect(p.get("form_id")).toBe("f9");
    expect(p.get("volver")).toBe("/monitoreo");
  });
});

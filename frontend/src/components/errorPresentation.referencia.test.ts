import { expect, it } from "vitest";
import { identificadorDelError, splitErrorDetail } from "./errorPresentation";

it("la referencia de un error interno no se lee en el mensaje y sigue disponible aparte", () => {
  const texto = "La app no pudo completar esta acción (ref. 7F3A21C4). Reintenta. · E_BACKEND";
  expect(splitErrorDetail(texto)).toEqual({ message: "La app no pudo completar esta acción. Reintenta.", code: "E_BACKEND" });
  expect(identificadorDelError(texto)).toBe("7F3A21C4");
});

import { describe, expect, it } from "vitest";

import { laAppLoHace, nombreDeCapacidad, plataformaAdmite } from "./capacidadDelCanal";

describe("capacidad del canal en palabras del analista", () => {
  it("nombra cada capacidad sin la clave interna", () => {
    expect(nombreDeCapacidad("local_generation")).toBe("Enlace y QR de cada aula");
    expect(nombreDeCapacidad("algo_nuevo")).toBe("algo nuevo");
  });

  it("la política manda cuando restringe; si no, lo dice la implementación", () => {
    expect(laAppLoHace({ implementation: "available", policy: "allowed_v1" })).toBe("La app lo hace");
    expect(laAppLoHace({ implementation: "unavailable", policy: "allowed_explicit" })).toBe("La app no lo hace");
    expect(laAppLoHace({ implementation: "available", policy: "allowed_explicit" })).toBe("La app lo hace, con autorización expresa");
    expect(laAppLoHace({ implementation: "available", policy: "disabled_v1" })).toBe("Esta versión de la app no lo hace");
    expect(laAppLoHace({ implementation: "partial" })).toBe("La app lo hace en parte");
    expect(plataformaAdmite({})).toBe("Sin comprobar en la plataforma");
  });
});

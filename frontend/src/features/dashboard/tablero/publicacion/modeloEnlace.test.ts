import { describe, expect, it } from "vitest";

import {
  avisoDeLaFila,
  enLineaDesde,
  falloDelEnlace,
  motivoLocal,
  parteLegible,
  textoDeRetiro,
  urlDelEnlace,
} from "./modeloEnlace";
import {
  detalleDeEtapa,
  etapaDelMensaje,
  etapasDelDestino,
  porcentajeDelArmado,
  sePuedeCancelar,
  siguienteAvance,
} from "./modeloPublicacion";

describe("nombre del enlace", () => {
  it("parte legible igual que en R: minúsculas, sin tildes, guiones entre palabras", () => {
    expect(parteLegible("  Resultados Año 2026! ")).toBe("resultados-ano-2026");
    expect(parteLegible("--Ñandú__Perú--")).toBe("nandu-peru");
  });

  it("adelanta la causa de un texto corto o largo; vacío no tiene causa", () => {
    expect(motivoLocal("")).toBeNull();
    expect(motivoLocal("ab")).toBe('Al menos 3 letras o números, por ejemplo "resultados-2026".');
    expect(motivoLocal("a".repeat(41))).toBe("El nombre tiene 41 caracteres y el máximo es 40.");
    expect(motivoLocal("resultados-2026")).toBeNull();
  });

  it("arma la dirección con el subdominio que devuelve la cuenta, sin suponer ninguno", () => {
    expect(urlDelEnlace("resultados-2026-k3f9qa", "equipo")).toBe("https://resultados-2026-k3f9qa.equipo.workers.dev");
    expect(urlDelEnlace("resultados-2026-k3f9qa", null)).toBeNull();
  });
});

describe("etapas con enlace público", () => {
  it("el zip recorre cuatro etapas y el enlace suma Subida y Activación del enlace", () => {
    expect(etapasDelDestino("zip").map((e) => e.rotulo)).toEqual(["Base del estudio", "Cifras por combinación de filtros", "Revisión del contenido y de datos personales", "Compresión"]);
    expect(etapasDelDestino("enlace").map((e) => e.id)).toEqual(["base", "cifras", "revision", "comprimir", "subir", "activar"]);
    expect(etapasDelDestino("enlace").slice(-2).map((e) => e.rotulo)).toEqual(["Subida", "Activación del enlace"]);
  });

  it("lee los mensajes nuevos del motor, con el separador de miles", () => {
    expect(etapaDelMensaje("Subida: 312 de 1,024 archivos")).toEqual({ etapa: "subir", hechos: 312, total: 1024 });
    expect(etapaDelMensaje("Preparando los archivos para la subida")).toEqual({ etapa: "subir", hechos: null, total: null });
    expect(etapaDelMensaje("Activación del enlace")?.etapa).toBe("activar");
    expect(etapaDelMensaje("Comprobando el enlace")?.etapa).toBe("activar");
    // El arranque comprueba la cuenta antes de armar: no es la subida.
    expect(etapaDelMensaje("Comprobando la cuenta de Cloudflare")).toBeNull();
    expect(etapaDelMensaje("Calculando estados: 1,200 de 2,400")).toEqual({ etapa: "cifras", hechos: 1200, total: 2400 });
  });

  it("detalle y porcentaje de la subida", () => {
    const subida = siguienteAvance({ etapa: "comprimir", hechos: null, total: null }, "Subida: 312 de 1,024 archivos");
    expect(detalleDeEtapa("subir", subida)).toBe("312 de 1,024 archivos");
    expect(porcentajeDelArmado(subida, false, "enlace")).toBe(66);
    expect(porcentajeDelArmado({ etapa: "subir", hechos: 1024, total: 1024 }, false, "enlace")).toBe(90);
    expect(porcentajeDelArmado({ etapa: "activar", hechos: null, total: null }, false, "enlace")).toBe(90);
    // Con enlace el armado termina antes: la compresión está en el 52 % y no en el 95 %.
    expect(porcentajeDelArmado({ etapa: "comprimir", hechos: null, total: null }, false, "enlace")).toBe(52);
    expect(porcentajeDelArmado({ etapa: "comprimir", hechos: null, total: null }, false, "zip")).toBe(95);
    expect(porcentajeDelArmado({ etapa: "cifras", hechos: 10, total: 20 }, false, "enlace")).toBe(25);
  });

  it("no retrocede a la subida desde la activación y no deja cancelar al activar", () => {
    const activando = siguienteAvance(null, "Activación del enlace");
    expect(siguienteAvance(activando, "Subida: 1 de 2 archivos")).toBe(activando);
    expect(sePuedeCancelar(activando)).toBe(false);
    expect(sePuedeCancelar({ etapa: "subir", hechos: 1, total: 2 })).toBe(true);
  });
});

describe("tabla de fallos de la publicación con enlace", () => {
  const filas: [string | null, string, string, string | null][] = [
    ["E_TABLERO_PAQUETE_PII", "", "Un texto del tablero parece un dato personal (un correo, un teléfono o un documento de identidad). Revisa los títulos, rótulos y notas antes de publicar.", "Volver a la revisión"],
    ["E_CLOUDFLARE_SIN_CREDENCIAL", "", "Falta conectar Cloudflare en Ajustes, Cuentas conectadas.", "Abrir Cuentas conectadas"],
    ["E_CLOUDFLARE_TOKEN", "", "Cloudflare rechazó el token: revisa que siga activo y que tenga el permiso Workers Scripts: Edit sobre la cuenta.", "Abrir Cuentas conectadas"],
    ["E_CLOUDFLARE_CUENTA", "", "El identificador de cuenta no corresponde a una cuenta que este token pueda usar.", "Abrir Cuentas conectadas"],
    ["E_CLOUDFLARE_SIN_SUBDOMINIO", "", "La cuenta de Cloudflare todavía no tiene subdominio: elígelo en Workers y Pages antes de publicar.", "Abrir Cuentas conectadas"],
    ["E_CLOUDFLARE_NOMBRE_OCUPADO", "Ya hay un Worker llamado \"x-k3f9qa\" en la cuenta y no es de este tablero: pide otro nombre.", "Ya hay un Worker llamado \"x-k3f9qa\" en la cuenta y no es de este tablero: pide otro nombre.", "Corregir el nombre"],
    ["E_CLOUDFLARE_SUBIDA", "", "No se pudo subir el tablero; el enlace anterior sigue igual.", "Reintentar"],
    ["E_CLOUDFLARE_ACTIVACION", "", "El tablero se subió pero el enlace no quedó activo.", "Reintentar activación"],
    ["E_CLOUDFLARE_RED", "No hubo respuesta de Cloudflare: revisa la conexión a internet y vuelve a intentarlo.", "No hubo respuesta de Cloudflare: revisa la conexión a internet y vuelve a intentarlo.", "Reintentar"],
  ];
  it.each(filas)("%s dice su causa y su acción", (codigo, motor, causa, accion) => {
    const f = falloDelEnlace(codigo, motor, null);
    expect(f.causa).toBe(causa);
    expect(f.accion?.rotulo ?? null).toBe(accion);
  });
});

describe("Publicados", () => {
  it("En línea desde en días de calendario", () => {
    const ahora = new Date(2026, 10, 23, 12, 0);
    expect(enLineaDesde(new Date(2026, 10, 23, 8, 0).toISOString(), ahora)).toBe("hoy");
    expect(enLineaDesde(new Date(2026, 10, 22, 23, 0).toISOString(), ahora)).toBe("hace 1 día");
    expect(enLineaDesde(new Date(2026, 9, 7, 10, 0).toISOString(), ahora)).toBe("hace 47 días");
    expect(enLineaDesde(null, ahora)).toBe("");
  });

  it("confirmación de retiro con la dirección que se borra", () => {
    expect(textoDeRetiro("https://resultados-2026-k3f9qa.equipo.workers.dev", "resultados-2026-k3f9qa"))
      .toBe("Se borrará resultados-2026-k3f9qa.equipo.workers.dev de Cloudflare. Quien tenga el enlace dejará de ver el tablero. No se puede deshacer.");
  });

  it("aviso de cada fila", () => {
    expect(avisoDeLaFila({ enLaCuenta: true, enEsteProyecto: true, desactualizado: true })).toBe("El tablero cambió después de publicarse");
    expect(avisoDeLaFila({ enLaCuenta: false, enEsteProyecto: true, desactualizado: true })).toBe("Ya no está en la cuenta de Cloudflare");
    expect(avisoDeLaFila({ enLaCuenta: true, enEsteProyecto: false, desactualizado: false })).toBe("Publicado desde otro proyecto");
    expect(avisoDeLaFila({ enLaCuenta: null, enEsteProyecto: true, desactualizado: false })).toBeNull();
  });
});

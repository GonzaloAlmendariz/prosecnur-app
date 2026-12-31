/**
 * Modelos puros de las piezas del prototipo v42 en aulas: el árbol del paquete por facultad (regla del motor),
 * el enlace de un aula (espejo de `.collection_access_url()`), la galería paginada y el Excel de accesos.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { CollectionAccessBinding, CollectionDeployment, CollectionUnit } from "../../../api/recopiladores";
import { filasDeVinculacion, filtrarVinculacion, hojaDeAccesos, nombreDelExcelDeAccesos } from "./accesosDeVinculacion";
import { TODAS } from "./modeloImpresion";
import { codificarComoR, enlaceDeAcceso } from "./enlaceDeAcceso";
import { conteoPorFiltro, fichasDelLote, notaDeLaPagina, paginaDeFichas } from "./modeloFichasDelLote";
import { crc32, libroXlsx } from "./libroXlsx";
import { carpetaDeRol, paquetePorFacultad } from "./modeloPaquete";
import { HOJAS_DE_LA_APP, HOJAS_DEL_EQUIPO } from "./SheetsDelEstudio";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const motor = (archivo: string) => fs.readFileSync(path.join(aqui, "../../../../../api/R", archivo), "utf8");

const u = (id: string, role: string, dims: Record<string, unknown> = {}): CollectionUnit => ({
  unit_id: id, label: id, role, dimensions: dims,
});

describe("paquetePorFacultad", () => {
  it("nombra las carpetas de rol como el motor", () => {
    expect(carpetaDeRol(u("a", "titular"))).toBe("Titulares");
    expect(carpetaDeRol(u("b", "chain_reserve", { replacement_order: 2 }))).toBe("Reemplazo 02");
    expect(carpetaDeRol(u("c", "chain_reserve"))).toBe("Reemplazos");
    expect(carpetaDeRol(u("d", "extra_reserve_pool"))).toBe("Adicionales");
    expect(carpetaDeRol(u("e", "raro"))).toBe("Otros");
  });

  it("separa por facultad solo con más de una y ordena las carpetas por rol", () => {
    const p = paquetePorFacultad([
      u("1", "titular", { faculty: "Letras" }),
      u("2", "chain_reserve", { faculty: "Letras", replacement_order: 1 }),
      u("3", "titular", { faculty: "Ciencias" }),
      u("4", "extra_reserve_pool", { faculty: "Ciencias" }),
      u("5", "chain_reserve", { faculty: "Ciencias", replacement_order: 10 }),
      u("6", "chain_reserve", { faculty: "Ciencias", replacement_order: 2 }),
    ]);
    expect(p.separaPorFacultad).toBe(true);
    expect(p.fichas).toBe(6);
    expect(p.facultades.map((f) => f.nombre)).toEqual(["Ciencias", "Letras"]);
    expect(p.facultades[0].carpetas.map((c) => c.nombre)).toEqual(["Titulares", "Reemplazo 02", "Reemplazo 10", "Adicionales"]);
    expect(paquetePorFacultad([u("1", "titular", { faculty: "Letras" })]).separaPorFacultad).toBe(false);
  });

  it("cuenta la facultad vacía como una más, igual que el motor", () => {
    expect(paquetePorFacultad([u("1", "titular", { faculty: "Letras" }), u("2", "titular")]).separaPorFacultad).toBe(true);
    expect(motor("collection_materials_job.R")).toContain('.cmj_path_segment(pg$unit$faculty, "Sin facultad")');
  });
});

const binding = (prefill: Record<string, string> | null, ref = "https://ee.kobotoolbox.org/x/Ab3k"): CollectionAccessBinding => ({
  access_id: "acc-1", logical_collector_id: "col-1", unit_id: "u1", access_kind: "parameterized_link",
  access_ref: ref, prefill, status: "ready",
});
const despliegue = (provider: string, extra: Partial<CollectionDeployment["target"]> = {}, sens = "operational") =>
  ({ target: { provider, ...extra }, sensitivity: { access_urls: sens } }) as Pick<CollectionDeployment, "target" | "sensitivity">;

describe("enlaceDeAcceso", () => {
  it("arma el enlace de Kobo con d[campo] escapado y el returnUrl codificado", () => {
    const e = enlaceDeAcceso(binding({ collectorID: "au 0142" }), despliegue("kobo", { return_url: "https://pulso.pe/fin" }));
    expect(e.url).toBe("https://ee.kobotoolbox.org/x/Ab3k?d%5BcollectorID%5D=au%200142&returnUrl=https%3A%2F%2Fpulso.pe%2Ffin");
    expect(e.codigo).toBe("au 0142");
    expect(e.campo).toBe("collectorID");
  });

  it("en SurveyMonkey usa el nombre del campo tal cual y respeta un ? que ya existe", () => {
    const e = enlaceDeAcceso(binding({ aula: "au0142" }, "https://es.surveymonkey.com/r/ENC?x=1"), despliegue("surveymonkey"));
    expect(e.url).toBe("https://es.surveymonkey.com/r/ENC?x=1&aula=au0142");
  });

  it("sin enlace dice la causa: sin dirección, reservado o código vacío", () => {
    expect(enlaceDeAcceso(binding({ c: "1" }, ""), despliegue("kobo")).causa).toMatch(/dirección del formulario/);
    expect(enlaceDeAcceso(binding({ c: "1" }), despliegue("kobo", {}, "restricted")).causa).toMatch(/reservados/);
    expect(enlaceDeAcceso(binding({ c: "  " }), despliegue("kobo")).causa).toMatch(/Falta el código/);
  });

  it("usa la url del motor, su causa cuando es null, y arma solo si el backend no trae los campos", () => {
    const b = binding({ c: "1" });
    const d = despliegue("kobo");
    expect(enlaceDeAcceso({ ...b, url: "https://ee.kobotoolbox.org/x/Z?d%5Bc%5D=9" }, d).url).toBe("https://ee.kobotoolbox.org/x/Z?d%5Bc%5D=9");
    const sin = enlaceDeAcceso({ ...b, url: null, url_causa: "Falta el código del aula." }, d);
    expect(sin.url).toBeNull();
    expect(sin.causa).toBe("Falta el código del aula.");
    expect(enlaceDeAcceso(b, d).url).toMatch(/^https:\/\/ee\.kobotoolbox\.org/);
  });

  it("codifica como URLencode(reserved = TRUE)", () => {
    expect(codificarComoR("a!b'(c)*")).toBe("a%21b%27%28c%29%2A");
  });

  it("la regla del motor sigue siendo la que espeja", () => {
    const r = motor("collection_engine.R");
    expect(r).toContain('sprintf("d[%s]", as.character(key))');
    expect(r).toContain('"returnUrl=", utils::URLencode(return_url, reserved = TRUE)');
    expect(r).toContain('!tolower(sensitivity) %in% c("public", "operational")');
  });
});

describe("Vinculación y Excel de accesos", () => {
  const plan = { units: [u("u1", "titular", { legacy_ref: "CH 1", course_name: "Estática" })] };
  const dep = {
    ...despliegue("kobo"),
    bindings: [binding({ collectorID: "au0142" })],
  } as unknown as CollectionDeployment;

  it("una fila por acceso con curso-horario, código y enlace", () => {
    const [f] = filasDeVinculacion(plan, dep);
    expect(f).toMatchObject({ cursoHorario: "CH 1", curso: "Estática", codigo: "au0142", estado: "ready" });
    expect(f.url).toContain("d%5BcollectorID%5D=au0142");
    expect(filasDeVinculacion(plan, null)).toEqual([]);
  });

  it("se filtra por el lugar en la muestra y por texto sin tildes", () => {
    const p = { units: [u("u1", "titular", { legacy_ref: "CH 1", course_name: "Estática" }), u("u2", "chain_reserve", { legacy_ref: "R1.1", course_name: "Química", replacement_order: 1 })] };
    const d = { ...dep, bindings: [binding({ collectorID: "a1" }), { ...binding({ collectorID: "a2" }), unit_id: "u2", access_id: "acc2" }] } as unknown as CollectionDeployment;
    const filas = filasDeVinculacion(p, d);
    expect(filas.map((f) => f.muestra)).toEqual(["Titular", "Reemplazo 1"]);
    expect(filtrarVinculacion(filas, "Reemplazo 1", "").map((f) => f.cursoHorario)).toEqual(["R1.1"]);
    expect(filtrarVinculacion(filas, TODAS, "estatica").map((f) => f.cursoHorario)).toEqual(["CH 1"]);
    expect(filtrarVinculacion(filas, "Titular", "quimica")).toEqual([]);
  });

  it("el Excel es un ZIP válido con la hoja Accesos y el conteo en el nombre", () => {
    const hoja = hojaDeAccesos(filasDeVinculacion(plan, dep));
    expect(hoja.columnas).toEqual(["Curso-horario", "Curso", "Facultad", "Muestra", "Código", "Enlace"]);
    const bytes = libroXlsx(hoja);
    const texto = new TextDecoder().decode(bytes);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    expect(texto).toContain('<sheet name="Accesos"');
    expect(texto).toContain("d%5BcollectorID%5D=au0142");
    expect(texto).toContain("xl/worksheets/sheet1.xml");
    expect(nombreDelExcelDeAccesos(1)).toBe("accesos-1-aula.xlsx");
    expect(nombreDelExcelDeAccesos(193)).toBe("accesos-193-aulas.xlsx");
  });

  it("crc32 da el valor de referencia", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});

describe("fichasDelLote", () => {
  const unidades = [
    u("r1", "chain_reserve", { legacy_ref: "R 1.1" }),
    ...Array.from({ length: 9 }, (_, i) => u(`t${i + 1}`, "titular", { legacy_ref: `CH ${i + 1}` })),
    u("x1", "extra_reserve_pool", { legacy_ref: "EXTRA 1" }),
  ];

  it("titulares primero, luego reemplazos y banco, y pagina de 8", () => {
    const todas = fichasDelLote(unidades);
    expect(todas.map((f) => f.codigo).slice(0, 2)).toEqual(["CH 1", "CH 2"]);
    expect(todas.at(-2)?.rol).toBe("Reemplazo");
    expect(todas.at(-1)?.rol).toBe("Adicional");
    const p1 = paginaDeFichas(todas, 1);
    expect(p1.fichas).toHaveLength(8);
    expect(p1.paginas).toBe(2);
    expect(notaDeLaPagina(p1)).toBe("Mostrando 8 de 11");
    expect(paginaDeFichas(todas, 99).pagina).toBe(2);
  });

  it("filtra por rol y cuenta cada filtro", () => {
    expect(fichasDelLote(unidades, "reemplazos").map((f) => f.unitId)).toEqual(["r1"]);
    expect(conteoPorFiltro(unidades)).toEqual({ todas: 11, titulares: 9, reemplazos: 1, adicionales: 1 });
  });

  it("trae facultad, docente y la titular a la que reemplaza, por id o por referencia", () => {
    const conDatos = [
      u("t1", "titular", { legacy_ref: "CH 1", faculty: "Derecho", teacher: "Ana Ruiz", course_name: "Penal I", replacement_for: "CH 1" }),
      u("r1", "chain_reserve", { legacy_ref: "R 1.1", replacement_for: "CH 1" }),
      u("r2", "chain_reserve", { legacy_ref: "R 1.2", replacement_for: "t1" }),
      u("r3", "chain_reserve", { legacy_ref: "R 9.1", replacement_for: "AULA-9" }),
    ];
    const [t, r1, r2, r3] = fichasDelLote(conDatos);
    expect(t).toMatchObject({ facultad: "Derecho", docente: "Ana Ruiz", curso: "Penal I", reemplazaA: "" });
    expect(r1.reemplazaA).toBe("CH 1");
    expect(r2.reemplazaA).toBe("CH 1");
    expect(r3.reemplazaA).toBe("AULA-9");
  });
});

describe("Sheets del estudio", () => {
  it("las hojas del equipo y de la app son las del publicador", () => {
    const r = motor("monitoreo_aulas_publicar_libro.R");
    expect(r).toContain('.malp_hojas_equipo <- function() c("Aulas Agendadas", "Aulas Aplicadas (Campo)")');
    expect(HOJAS_DEL_EQUIPO).toEqual(["Aulas Agendadas", "Aulas Aplicadas (Campo)"]);
    expect(r).toContain('.malp_hoja_agendacion <- function() "Avance de agendación"');
    expect(HOJAS_DE_LA_APP).toHaveLength(4);
  });
});

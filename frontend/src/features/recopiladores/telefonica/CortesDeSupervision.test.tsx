// @vitest-environment happy-dom
// Supervisión › Cortes de supervisión contra un fetch simulado según el contrato (ADR 0155 §2). Lo que vigila:
// crear un corte manda el PUT con la revisión leída; un cruce muestra el aviso y no manda nada; el detalle lista
// los casos con su motivo; sin la ruta, la vista dice por qué está vacía y no rompe.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SupervisionTelefonica } from "./SupervisionTelefonica";

const HOY = "2026-12-01";

// La forma que devuelve el backend de la etapa 6 (router_telefonica_supervision.R).
const corte = (n: string, desde: string, hasta: string, estado: string, estadoTexto: string, extra: Record<string, unknown> = {}) => ({
  id: `corte-${desde}`, nombre: n, fechas: `del ${desde.slice(8)}-${desde.slice(5, 7)} al ${hasta.slice(8)}-${hasta.slice(5, 7)}`, desde, hasta,
  creado_en: "2026-11-20T10:00:00", estado, estado_texto: estadoTexto, casos: null, por_motivo: null, lote_id: null, generada: null, ...extra,
});
const LECTURA = {
  ok: true,
  campaign_id: "telefonica.principal",
  revision: 7,
  hoy: HOY,
  cortes: [
    corte("Corte I", "2026-11-23", "2026-11-25", "generada", "Generada", { casos: 23, por_motivo: { sorteo: 18, sospecha: 3, marcado: 2 }, lote_id: "ronda-1", generada: { file_id: "f-0", en: "2026-11-26" } }),
    corte("Corte II", "2026-11-26", "2026-11-28", "lista", "Lista para generar", { casos: 3, por_motivo: { sorteo: 1, sospecha: 1, marcado: 1 }, lote_id: "ronda-2" }),
    corte("Corte III", "2026-11-30", "2026-12-02", "en_curso", "Encuestas en curso"),
  ],
  libro: "aparte",
  formulario: null,
  encuesta: null,
  spreadsheet_id: null,
  estados: { proximo: "Próximo", en_curso: "Encuestas en curso", esperando_monitoreo: "Esperando la selección de Monitoreo", lista: "Lista para generar", generada: "Generada" },
  avisos: null,
};

const CASOS = {
  nombre: "Corte II",
  fechas: "del 26 al 28 nov",
  seleccionado: true,
  lote_id: "ronda-2",
  por_motivo: { sorteo: 1, sospecha: 1, marcado: 1 },
  casos: [
    { llave: "U-0142", responsable: "Operador 3", fecha: "2026-11-27", motivo: "sorteo", detalle: "" },
    { llave: "U-0188", responsable: "Operador 7", fecha: "2026-11-28", motivo: "sospecha", detalle: "entrevista de 4 min" },
    { llave: "U-0203", responsable: "Operador 1", fecha: "2026-11-26", motivo: "marcado", detalle: "" },
  ],
};

type Llamada = { url: string; metodo: string; cuerpo: unknown };
let llamadas: Llamada[];
let contenedor: HTMLDivElement;
let raiz: Root;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const almacen = new Map<string, string>();

function simularBackend(get: (url: string) => Response) {
  llamadas = [];
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => almacen.get(k) ?? null,
    setItem: (k: string, v: string) => { almacen.set(k, v); },
    removeItem: (k: string) => { almacen.delete(k); },
  });
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const metodo = String(init?.method ?? "GET");
    const cuerpo = typeof init?.body === "string" ? JSON.parse(init.body) : null;
    llamadas.push({ url: String(url), metodo, cuerpo });
    if (metodo === "PUT") {
      // El backend deriva id y nombre de las fechas; un corte nuevo sale "Próximo".
      const b = cuerpo as { cortes?: { desde: string; hasta: string }[]; libro?: string };
      const cortes = b.cortes
        ? b.cortes.map((k, i) => LECTURA.cortes.find((x) => x.desde === k.desde) ?? corte(`Corte ${["I", "II", "III", "IV", "V"][i]}`, k.desde, k.hasta, "proximo", "Próximo"))
        : LECTURA.cortes;
      return json({ ...LECTURA, cortes, libro: b.libro ?? LECTURA.libro, revision: 8 });
    }
    return get(String(url));
  }));
}

const lecturaNormal = (url: string) => (
  url.includes("/supervision/casos") ? json(CASOS)
    : url.includes("/supervision/columnas") ? json({ error: { code: "E_COLLECTION_CAMPAIGN_NOT_FOUND", message: "La campaña no existe en este proyecto." } }, 404)
    : json(LECTURA)
);

const esperar = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await new Promise((r) => setTimeout(r, 0)); }); };

const boton = (nombre: string): HTMLButtonElement => {
  const b = [...document.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent?.trim() === nombre);
  if (!b) throw new Error(`Sin botón "${nombre}"`);
  return b;
};

// Las fechas van por el CampoFecha del kit: se abre el calendario, se navega al mes y se elige el día. Se
// busca solo en el calendario abierto: el de otro campo puede seguir montado mientras sale.
const calendario = () => [...document.querySelectorAll<HTMLElement>('.pulso-campo-fecha-panel[data-state="open"], [data-state="open"] .pulso-campo-fecha-panel')].pop() ?? null;
const escribir = async (etiqueta: string, valor: string) => {
  const boton = contenedor.querySelector<HTMLButtonElement>(`button[aria-label^="${etiqueta}:"]`);
  if (!boton) throw new Error(`Sin campo "${etiqueta}"`);
  await act(async () => { boton.click(); });
  for (let vueltas = 0; vueltas < 24 && !calendario()?.querySelector(`[data-iso="${valor}"]`); vueltas += 1) {
    const visible = calendario()?.querySelector<HTMLElement>("[data-iso]")?.dataset.iso ?? "";
    const paso = valor < visible ? "Mes anterior" : "Mes siguiente";
    await act(async () => { calendario()?.querySelector<HTMLButtonElement>(`button[aria-label="${paso}"]`)?.click(); });
  }
  const dia = calendario()?.querySelector<HTMLButtonElement>(`[data-iso="${valor}"]`);
  if (!dia) throw new Error(`Sin el día ${valor} en el calendario de "${etiqueta}"`);
  await act(async () => { dia.click(); });
};

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const montar = async (pestana = "cortes", foco: string | null = null) => {
  await act(async () => {
    raiz.render(
      <MemoryRouter>
        <SupervisionTelefonica campaignId="telefonica.principal" pestana={pestana} config={null} onListo={() => undefined} hoy={HOY} foco={foco} />
      </MemoryRouter>,
    );
  });
  await esperar();
};

describe("Supervisión › Cortes de supervisión", () => {
  it("dibuja una fila-botón por corte con su nombre por orden y abre el que espera la base, con sus casos y motivos", async () => {
    simularBackend(lecturaNormal);
    await montar();
    const filas = [...contenedor.querySelectorAll<HTMLButtonElement>(".rec-sup-crono-fila")];
    expect(filas.map((f) => f.querySelector("b")?.textContent)).toEqual(["Corte I", "Corte II", "Corte III"]);
    expect(filas.map((f) => f.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    expect(filas[2].textContent).toContain("sin casos aún");
    expect(contenedor.querySelector(".rec-sup-crono-cabeza .is-hoy")?.textContent).toBe("Hoymar1 dic");

    const texto = contenedor.textContent ?? "";
    expect(texto).toContain("Corte II, encuestas del 26 al 28 nov");
    expect(texto).toContain("Lista para generar");
    expect(texto).toContain("Por selección aleatoria");
    expect(llamadas.some((l) => l.url.includes("/supervision/casos?id=telefonica.principal&corte=corte-2026-11-26"))).toBe(true);
    expect(texto).toContain("U-0188");
    expect(texto).toContain("Operador 71 casoEntrevista de 4 min");
    expect(texto).toContain("Selección aleatoria");
    expect(texto).toContain("Marcados en Monitoreo1 caso");
    expect(texto).not.toMatch(/sorteo|Ronda \d/i);

    // Con sus casos ya elegidos, el paso 2 lleva a verlos en Monitoreo.
    const enlace = [...contenedor.querySelectorAll("a")].find((a) => a.textContent?.includes("Ver en Monitoreo"));
    expect(enlace?.getAttribute("href")).toBe("/monitoreo?modo=telefonico&seccion=control&pestana=supervision");
    const pasos = [...contenedor.querySelectorAll(".rec-sup-paso")].map((p) => p.className.replace("rec-sup-paso ", ""));
    expect(pasos).toEqual(["is-hecho", "is-hecho", "is-ahora", "is-despues"]);
  });

  it("un sospechoso se deja fuera de la base y la cifra de casos a supervisar baja", async () => {
    simularBackend((url) => (url.includes("/supervision/seleccion")
      ? json({ ...CASOS, casos: CASOS.casos.map((c) => ({ ...c, supervisar: c.motivo !== "sospecha" })) })
      : lecturaNormal(url)));
    await montar();
    expect(contenedor.querySelector(".rec-sup-kv")?.textContent).toContain("Casos a supervisar3");
    await act(async () => { boton("Quitar selección").click(); });
    await esperar();
    const pedido = llamadas.find((l) => l.url.includes("/supervision/seleccion"));
    expect(pedido?.cuerpo).toEqual({ id: "telefonica.principal", corte: "corte-2026-11-26", llaves: ["U-0188"], supervisar: false });
    const resumen = contenedor.querySelector(".rec-sup-kv")?.textContent ?? "";
    expect(resumen).toContain("Casos a supervisar2");
    expect(resumen).toContain("Sospechosos0 de 1");
  });

  it("crear un corte manda el PUT con la revisión leída y la lista entera", async () => {
    simularBackend(lecturaNormal);
    await montar();
    await act(async () => { boton("Nuevo corte").click(); });
    await escribir("Fecha inicial del corte", "2026-12-03");
    await escribir("Fecha final del corte", "2026-12-05");
    await act(async () => { boton("Crear corte").click(); });
    await esperar();

    const put = llamadas.find((l) => l.metodo === "PUT");
    expect(put?.cuerpo).toEqual({
      id: "telefonica.principal",
      expected_revision: 7,
      cortes: [
        { desde: "2026-11-23", hasta: "2026-11-25" },
        { desde: "2026-11-26", hasta: "2026-11-28" },
        { desde: "2026-11-30", hasta: "2026-12-02" },
        { desde: "2026-12-03", hasta: "2026-12-05" },
      ],
    });
    const filas = [...contenedor.querySelectorAll<HTMLButtonElement>(".rec-sup-crono-fila")];
    expect(filas.map((f) => f.querySelector("b")?.textContent)).toEqual(["Corte I", "Corte II", "Corte III", "Corte IV"]);
    expect(filas[3].getAttribute("aria-pressed")).toBe("true");
  });

  it("la dirección elige el corte por su id o por el lote de Monitoreo (supervisión de antes)", async () => {
    // Decisión de Gonzalo (2026-12-11): una supervisión por lote de antes abre el corte de su lote.
    simularBackend((url) => (url.includes("/supervision/casos") ? json(CASOS) : json(LECTURA)));
    await montar("cortes", "lote-ronda-1");
    const elegido = () => contenedor.querySelector(".rec-sup-crono-fila[aria-pressed='true'] b")?.textContent;
    expect(elegido()).toBe("Corte I");
    await montar("cortes", "corte-2026-11-30");
    expect(elegido()).toBe("Corte III");
    // Un foco que no está: el de siempre (el que espera la base).
    await montar("cortes", "lote-ronda-9");
    expect(elegido()).toBe("Corte II");
  });

  it("un corte que mandó Monitoreo se lista pero no viaja en el PUT de los cortes de Material", async () => {
    // Decisión de Gonzalo (2026-12-09): Monitoreo manda cortes por su cuenta (id lote-<lote_id>); se guardan allá.
    const conLote = {
      ...LECTURA,
      cortes: [LECTURA.cortes[0], { ...LECTURA.cortes[1], id: "lote-ronda-2", origen: "monitoreo" }, LECTURA.cortes[2]],
    };
    simularBackend((url) => (url.includes("/supervision/casos") ? json(CASOS)
      : url.includes("/supervision/columnas") ? json({ error: { code: "E_COLLECTION_CAMPAIGN_NOT_FOUND", message: "No." } }, 404)
      : json(conLote)));
    await montar();
    await act(async () => { boton("Nuevo corte").click(); });
    await escribir("Fecha inicial del corte", "2026-12-03");
    await escribir("Fecha final del corte", "2026-12-05");
    await act(async () => { boton("Crear corte").click(); });
    await esperar();
    const put = llamadas.find((l) => l.metodo === "PUT");
    expect((put?.cuerpo as { cortes: unknown[] }).cortes).toEqual([
      { desde: "2026-11-23", hasta: "2026-11-25" },
      { desde: "2026-11-30", hasta: "2026-12-02" },
      { desde: "2026-12-03", hasta: "2026-12-05" },
    ]);
  });

  it("un cruce muestra el aviso y no manda nada; al revés también", async () => {
    simularBackend(lecturaNormal);
    await montar();
    await act(async () => { boton("Nuevo corte").click(); });
    await escribir("Fecha inicial del corte", "2026-11-28");
    await escribir("Fecha final del corte", "2026-11-29");
    await act(async () => { boton("Crear corte").click(); });
    await esperar();
    expect(contenedor.querySelector('[role="alert"]')?.textContent).toBe("Esas fechas se cruzan con el Corte II: cada encuesta va en un solo corte");

    await escribir("Fecha inicial del corte", "2026-12-06");
    await escribir("Fecha final del corte", "2026-12-04");
    await act(async () => { boton("Crear corte").click(); });
    expect(contenedor.querySelector('[role="alert"]')?.textContent).toBe("La fecha final va después de la inicial");
    expect(llamadas.some((l) => l.metodo === "PUT")).toBe(false);
  });

  it("un corte sin casos ni base cambia de fechas o se quita; uno ya elegido por Monitoreo no ofrece nada", async () => {
    simularBackend(lecturaNormal);
    await montar();
    // Abre el Corte II, lista para generar: no se toca.
    expect([...document.querySelectorAll("button")].some((b) => b.textContent?.trim() === "Cambiar fechas")).toBe(false);

    await act(async () => { contenedor.querySelectorAll<HTMLButtonElement>(".rec-sup-crono-fila")[2].click(); });
    await esperar();
    await act(async () => { boton("Cambiar fechas").click(); });
    expect(contenedor.querySelector('button[aria-label^="Fecha inicial del corte:"]')?.getAttribute("aria-label")).toContain("30 nov");
    await escribir("Fecha final del corte", "2026-12-03");
    await act(async () => { boton("Guardar fechas").click(); });
    await esperar();
    const put = llamadas.filter((l) => l.metodo === "PUT").at(-1);
    expect((put?.cuerpo as { cortes: unknown[] }).cortes).toEqual([
      { desde: "2026-11-23", hasta: "2026-11-25" },
      { desde: "2026-11-26", hasta: "2026-11-28" },
      { desde: "2026-11-30", hasta: "2026-12-03" },
    ]);

    await act(async () => { contenedor.querySelectorAll<HTMLButtonElement>(".rec-sup-crono-fila")[2].click(); });
    await esperar();
    await act(async () => { boton("Quitar el corte").click(); });
    await act(async () => { boton("Quitar").click(); });
    await esperar();
    const quitar = llamadas.filter((l) => l.metodo === "PUT").at(-1);
    expect((quitar?.cuerpo as { cortes: unknown[] }).cortes).toEqual([
      { desde: "2026-11-23", hasta: "2026-11-25" },
      { desde: "2026-11-26", hasta: "2026-11-28" },
    ]);
  });

  it("elegir otra fila abre su detalle; sin casos dice qué hará Monitoreo", async () => {
    simularBackend(lecturaNormal);
    await montar();
    await act(async () => { contenedor.querySelectorAll<HTMLButtonElement>(".rec-sup-crono-fila")[2].click(); });
    await esperar();
    const texto = contenedor.textContent ?? "";
    expect(texto).toContain("Corte III, encuestas del 30 nov al 2 dic");
    expect(texto).toContain("Encuestas en curso");
    expect(texto).toContain("Monitoreo los elige al cerrar el corte");
    // Sin casos, el paso 2 abre "Nueva ronda" en Monitoreo sobre este corte.
    const elegir = [...contenedor.querySelectorAll("a")].find((a) => a.textContent?.includes("Elegir los casos en Monitoreo"));
    expect(elegir?.getAttribute("href")).toContain("panel=nueva-ronda");
    expect(decodeURIComponent(elegir?.getAttribute("href") ?? "")).toContain("foco=corte:telefonica.principal:");
    // Sin casos, la base del supervisor espera: el paso 3 todavía no ofrece generarla.
    expect([...contenedor.querySelectorAll("button")].some((b) => b.textContent?.includes("Generar y subir a Drive"))).toBe(false);
    expect([...contenedor.querySelectorAll(".rec-sup-paso")].map((p) => p.className.replace("rec-sup-paso ", ""))).toEqual(["is-hecho", "is-despues", "is-despues", "is-despues"]);
  });

  it("Generar y subir a Drive manda el corte, muestra la carpeta y pasa a Abrir en Drive (etapa 7)", async () => {
    simularBackend((url) => (
      url.includes("/supervision/sheets/drive")
        ? json({
          ok: true, campaign_id: "telefonica.principal", corte: "corte-2026-11-26", libro: "aparte", spreadsheet_id: "sup-1",
          url: "https://docs.google.com/spreadsheets/d/sup-1/edit", pestana: "Corte II", hojas: [{ hoja: "Corte II", accion: "sembrada", filas: 3 }],
          creado: true, carpeta: { id: "car-1", nombre: "Estudio Demo", url: "https://drive.google.com/drive/folders/car-1" }, avisos: [],
        })
        : lecturaNormal(url)
    ));
    await montar();
    expect(boton("Generar y subir a Drive").disabled).toBe(false);
    await act(async () => { boton("Generar y subir a Drive").click(); });
    await esperar();
    const post = llamadas.find((l) => l.url.includes("/supervision/sheets/drive"));
    expect(post?.metodo).toBe("POST");
    expect(post?.cuerpo).toEqual({ id: "telefonica.principal", corte: "corte-2026-11-26" });
    const enlaces = [...contenedor.querySelectorAll("a")];
    expect(enlaces.find((x) => x.textContent?.includes("Abrir en Drive"))?.getAttribute("href")).toBe("https://docs.google.com/spreadsheets/d/sup-1/edit");
    expect(enlaces.find((x) => x.textContent?.includes('Carpeta "Estudio Demo" en Drive'))?.getAttribute("href")).toBe("https://drive.google.com/drive/folders/car-1");
    expect(contenedor.textContent).toContain("Corte II: creada (3 filas)");
    expect([...contenedor.querySelectorAll("button")].some((x) => x.textContent?.includes("Generar y subir a Drive"))).toBe(false);
  });

  it("un token sin permiso de Drive dice la causa y ofrece reconectar Google", async () => {
    simularBackend((url) => (
      url.includes("/supervision/sheets/drive")
        ? json({ error: { code: "E_DRIVE_SCOPE", message: "La conexión con Google no tiene permiso de Drive: reconecta Google para autorizar la subida de archivos." } }, 409)
        : lecturaNormal(url)
    ));
    await montar();
    await act(async () => { boton("Generar y subir a Drive").click(); });
    await esperar();
    expect(contenedor.querySelector('[role="alert"]')?.textContent).toContain("no tiene permiso de Drive");
    expect(contenedor.querySelector('[role="alert"]')?.textContent).not.toContain("E_DRIVE_SCOPE");
    expect(boton("Reconectar Google")).toBeTruthy();
  });

  it("la base que ya está en un Sheets se abre en Drive", async () => {
    simularBackend((url) => (
      url.includes("/supervision/casos") ? json(CASOS) : json({
        ...LECTURA,
        cortes: [corte("Corte II", "2026-11-26", "2026-11-28", "generada", "Generada", {
          casos: 3, por_motivo: { sorteo: 1, sospecha: 1, marcado: 1 }, lote_id: "ronda-2",
          generada: { tipo: "sheets", spreadsheet_id: "sup-9", pestana: "Corte II", en: "2026-11-29" },
        })],
      })
    ));
    await montar();
    const enlace = [...contenedor.querySelectorAll("a")].find((x) => x.textContent?.includes("Abrir en Drive"));
    expect(enlace?.getAttribute("href")).toBe("https://docs.google.com/spreadsheets/d/sup-9/edit");
  });

  it("sin la ruta en el backend, la vista queda vacía con su causa y no deja crear cortes", async () => {
    simularBackend(() => new Response(JSON.stringify({ error: "404 - Resource Not Found" }), { status: 404 }));
    await montar();
    expect(contenedor.textContent).toContain("Sin cortes de supervisión");
    expect(contenedor.textContent).toContain("Esta versión del backend todavía no guarda los cortes de supervisión.");
    expect(boton("Nuevo corte").disabled).toBe(true);
  });
});

describe("Supervisión › Base del supervisor", () => {
  it("dibuja la hoja con las siete columnas del supervisor al final y guarda dónde va la base con la revisión", async () => {
    simularBackend(lecturaNormal);
    await montar("columnas");
    const cabezas = [...contenedor.querySelectorAll(".rec-tel-libro-cabeza")].map((c) => c.textContent);
    expect(cabezas.slice(-7)).toEqual([
      "¿Entra en supervisión?", "Responsable de la supervisión", "Status de la supervisión", "Intentos de supervisión",
      "Fecha de supervisión", "Observaciones de supervisión", "Status final",
    ]);
    expect(contenedor.textContent).toContain("La campaña no existe en este proyecto.");
    const dentro = [...contenedor.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) => b.textContent?.includes("Dentro del libro de la ronda"));
    await act(async () => { dentro?.click(); });
    await esperar();
    expect(llamadas.find((l) => l.metodo === "PUT")?.cuerpo).toEqual({ id: "telefonica.principal", expected_revision: 7, libro: "dentro" });
  });
});

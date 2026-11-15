/**
 * D12 del plan de maquetas: en Barridos por grupo, las secciones sin pestañas
 * (Actores, Meta y Contexto) llevan la cabecera de sección de la maqueta, con
 * antetítulo "Barridos por grupo", el nombre de la sección y un chip de estado
 * que sale del contenido. Nada de "Listo" sobre una sección vacía (C5).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { CalcMuestraComponente, CalcMuestraEstudio, CalcMuestraWorkspace } from "../../../../api/calcMuestra";
import { defaultComponente } from "../../sharedCore";
import { MesaAcreditacion } from "../MesaAcreditacion";
import { contenidoDeBarridos, estadoDeSeccionBarridos, type ContenidoDeBarridos } from "../modeloPestanas";

type Resultado = NonNullable<CalcMuestraComponente["resultado"]>;

function actor(id: string, patch: Partial<CalcMuestraComponente> = {}): CalcMuestraComponente {
  return { ...defaultComponente({ id, actor: `Actor ${id}` }), canal_recojo: "online_email", ...patch };
}

const conN = (id: string, N: number, patch: Partial<CalcMuestraComponente> = {}) =>
  actor(id, { marco: { ...defaultComponente().marco, marco_validado: N }, ...patch });

const calculado = (id: string, N: number) =>
  conN(id, N, { resultado: { n_objetivo: 300, n_operativo: 400 } as unknown as Resultado });

const VACIO: ContenidoDeBarridos = { actores: 0, conCanal: 0, conN: 0, calculados: 0, requisitos: 6, requisitosListos: 0 };

describe("estado de cada sección sin pestañas según su contenido", () => {
  it("sin actores ni datos, ninguna dice estado", () => {
    for (const seccion of ["actores", "meta", "contexto"]) {
      expect(estadoDeSeccionBarridos(seccion, VACIO), seccion).toBeNull();
    }
  });

  it("Actores: listo con todos los canales definidos, parcial si falta alguno", () => {
    expect(estadoDeSeccionBarridos("actores", { ...VACIO, actores: 3, conCanal: 3 })).toBe("listo");
    expect(estadoDeSeccionBarridos("actores", { ...VACIO, actores: 3, conCanal: 2 })).toBe("parcial");
  });

  it("Meta: listo con todos los actores calculados, parcial a medias, sin estado sin N", () => {
    expect(estadoDeSeccionBarridos("meta", { ...VACIO, actores: 2, conN: 2, calculados: 2 })).toBe("listo");
    expect(estadoDeSeccionBarridos("meta", { ...VACIO, actores: 2, conN: 2, calculados: 1 })).toBe("parcial");
    expect(estadoDeSeccionBarridos("meta", { ...VACIO, actores: 2, conN: 1, calculados: 0 })).toBe("parcial");
    expect(estadoDeSeccionBarridos("meta", { ...VACIO, actores: 2 })).toBeNull();
  });

  it("Contexto: sale de los requisitos del reporte", () => {
    expect(estadoDeSeccionBarridos("contexto", { ...VACIO, requisitosListos: 6 })).toBe("listo");
    expect(estadoDeSeccionBarridos("contexto", { ...VACIO, requisitosListos: 3 })).toBe("parcial");
  });

  it("el contenido se lee con las mismas definiciones que los requisitos del reporte", () => {
    const c = contenidoDeBarridos({
      componentes: [calculado("a", 640), conN("b", 200), actor("c", { canal_recojo: "sin_definir" })],
      titulo: "Acreditación 2026", institucion: "Universidad", fuente: "", alcance: "",
    });
    expect(c).toEqual({ actores: 3, conCanal: 2, conN: 2, calculados: 1, requisitos: 6, requisitosListos: 2 });
  });
});

describe("la cabecera de sección se pinta en Actores, Meta y Contexto", () => {
  const workspace = {
    notas_diseno: "", fuente_marco: "", marco_disponible: "", unidad_observacion: "", unidad_muestreo: "",
    variables_control: [], escenarios: [],
  } as unknown as CalcMuestraWorkspace;
  const noop = () => {};

  function mesa(seccion: string, componentes: CalcMuestraComponente[], titulo = "Estudio") {
    const estudio = {
      titulo, modo_trabajo: "estimacion_preliminar",
      contexto: { cliente: "", tipo_cliente: "", descripcion_libre: "" },
      componentes,
    } as unknown as CalcMuestraEstudio;
    return renderToStaticMarkup(
      <MemoryRouter initialEntries={[`/calc-muestra?modo=acreditacion&seccion=${seccion}`]}>
        <MesaAcreditacion
          estudio={estudio} workspace={workspace} activeSection={seccion}
          onTitulo={noop} onContexto={noop} onWorkspace={noop} onComponente={noop} onCalcular={noop} calculando={false}
          reporte={{ resultados: 0, disponible: false, estado: { fase: "inactiva" }, onCerrar: noop, onGenerar: noop }}
          onCambiarTipo={noop}
        />
      </MemoryRouter>,
    );
  }

  const cabecera = (html: string) => html.match(/<header class="pulso-tab-heading[\s\S]*?<\/header>/)?.[0] ?? "";
  const chip = (html: string) => cabecera(html).match(/class="pulso-tab-heading-estado" data-estado="([a-z]+)">([^<]+)</);

  it.each([
    ["actores", "Actores"],
    ["meta", "Meta"],
    ["contexto", "Contexto"],
  ])("%s lleva antetítulo y título", (seccion, titulo) => {
    const html = cabecera(mesa(seccion, [calculado("a", 640)]));
    expect(html).toContain(">Barridos por grupo</span>");
    expect(html).toContain(`<h2 id="cmg-seccion-${seccion}-titulo">${titulo}</h2>`);
  });

  it("sin actores ni datos del estudio ninguna sección dice estado", () => {
    for (const seccion of ["actores", "meta", "contexto"]) {
      const html = mesa(seccion, [], "Estudio sin título");
      expect(cabecera(html), seccion).not.toBe("");
      expect(chip(html), seccion).toBeNull();
    }
  });

  it("Meta dice Listo con todos los actores calculados y Parcial a medias", () => {
    expect(chip(mesa("meta", [calculado("a", 640)]))?.slice(1)).toEqual(["listo", "Listo"]);
    expect(chip(mesa("meta", [calculado("a", 640), conN("b", 200)]))?.slice(1)).toEqual(["parcial", "Parcial"]);
  });

  it("Contexto con requisitos a medias dice Parcial, no Listo", () => {
    expect(chip(mesa("contexto", [calculado("a", 640)]))?.slice(1)).toEqual(["parcial", "Parcial"]);
  });

  it.each([
    ["actores", "Actores"],
    ["meta", "Meta"],
    ["contexto", "Contexto"],
  ])("%s tiene un solo encabezado con su nombre y la región se nombra con él", (seccion, titulo) => {
    const html = mesa(seccion, [calculado("a", 640)]);
    const encabezados = [...html.matchAll(/<h([1-6])[^>]*>([^<]*)<\/h\1>/g)].filter((m) => m[2] === titulo);
    expect(encabezados).toHaveLength(1);
    const id = encabezados[0][0].match(/id="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toMatch(new RegExp(`<section[^>]*id="cmv2-section-acreditacion-${seccion}"[^>]*aria-labelledby="${id}"`));
    // Encabezados sin saltos de nivel.
    const niveles = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    expect(niveles.every((n, i) => i === 0 || n <= niveles[i - 1] + 1)).toBe(true);
  });

  it("Selección y Resultados conservan el encabezado oculto que nombra su región", () => {
    for (const seccion of ["seleccion", "resultados"]) {
      expect(mesa(seccion, [calculado("a", 640)]), seccion).toContain('id="cmg-seccion-titulo"');
    }
  });

  it("la cabecera queda fuera del grupo de geometría de la sección (C1)", () => {
    const html = mesa("meta", [calculado("a", 640)]);
    const grupo = html.indexOf('data-qa-geometry-group="calc-muestra/acreditacion-meta"');
    const encabezado = html.indexOf('<header class="pulso-tab-heading');
    expect(grupo).toBeGreaterThan(-1);
    expect(encabezado).toBeGreaterThan(-1);
    expect(encabezado).toBeLessThan(grupo);
  });
});

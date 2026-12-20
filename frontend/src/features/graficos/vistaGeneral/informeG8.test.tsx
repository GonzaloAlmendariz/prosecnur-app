// G8 de la segunda pasada (2026-11-14), hallazgo 19 del informe de Gráficos. Mata: una buena noticia repetida en cada
// tarjeta ("Lista" en las 52), la línea de afordancia del ratón en la barra (va en Atajos), un select nativo o botones
// crudos en la barra de selección y comillas curvas en los anuncios de mover.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { Slide, SlideType } from "../../../api/graficos";
import { construirEstructura } from "../laminas/modeloEstructura";
import { BarraSeleccion } from "./BarraSeleccion";
import { BarraVistaGeneral } from "./BarraVistaGeneral";
import { TarjetaLamina, type ManejadoresTarjeta } from "./TarjetaLamina";
import { construirFilas, moverAlCapitulo, opcionesDestinoMover, type FilaVistaGeneral, type TarjetaVistaGeneral } from "./modeloVistaGeneral";
import type { EstadoTarjeta } from "./estadoTarjetas";

const nada = () => undefined;
const manejadores: ManejadoresTarjeta = {
  onClic: nada, onAbrir: nada, onTecla: nada, onArrastrar: nada, onSobre: nada, onSoltar: nada, onFinArrastre: nada, onFoco: nada,
};
const tarjeta = {
  lamina: { id: "l1", posicion: 4, titulo: "Satisfacción general", tipo: "p_slide_1_grafico", tipoLabel: "Un gráfico", ranuras: 1, ranurasLlenas: 1 },
  rol: "lamina",
  numero: null,
  graficos: ["p_barras_apiladas"],
} as unknown as TarjetaVistaGeneral;

const pintarTarjeta = (estado: EstadoTarjeta) => renderToStaticMarkup(createElement(TarjetaLamina, {
  tarjeta, estado, fuera: false, slide: undefined, nombresGraficos: ["Barras apiladas"], seleccionada: false,
  itinerante: true, arrastrada: false, soltar: null, reciente: false, manejadores,
}));

describe("Informe G8: estado de la tarjeta", () => {
  it("una lámina lista no lleva estado; el estado aparece sólo cuando falta algo", () => {
    const lista = pintarTarjeta({ clave: "lista", texto: "Lista" });
    expect(lista).not.toContain("pulso-f6-vg-pill");
    expect(lista).not.toContain(">Lista<");
    const conAviso = pintarTarjeta({ clave: "aviso", texto: "2 avisos" });
    expect(conAviso).toContain("pulso-f6-vg-pill is-aviso");
    expect(conAviso).toContain("2 avisos");
  });
});

describe("Informe G8: barra del Informe", () => {
  it("sin láminas elegidas no explica cómo elegir con el ratón", () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(BarraVistaGeneral, {
      cobertura: { laminas: 3, conGrafico: 1, incompletas: 0, capitulos: 1 },
      conteos: { todas: 3, aviso: 0, colores: 0, vacia: 0 },
      filtro: "todas", onFiltro: nada, seleccionadas: 0, tamano: "medio", onTamano: nada,
    })));
    expect(html).not.toContain("Clic para elegir");
    expect(html).not.toContain("pulso-f6-vg-seleccion");
    // R1 (2026-12-09): el nombre de la pestaña va en la cabecera del módulo, no en la barra del Informe.
    expect(html).not.toContain("<h2");
    // GI3 (19-12): arriba a la izquierda, «Lista | Mosaico» en vez de «Maquetas | Word».
    expect(html).toContain("Cómo ver la estructura");
    expect(html).not.toContain("Cómo ver el informe");
  });
});

const filasMenu = [{ id: "ap", rotulo: "Apertura" }, { id: "c1", rotulo: "1. Satisfacción" }] as unknown as FilaVistaGeneral[];

describe("Informe G8: barra de selección con el kit", () => {
  it("el destino es el select del kit y las acciones son botones del kit", () => {
    const html = renderToStaticMarkup(createElement(BarraSeleccion, {
      filas: filasMenu, seleccionadas: 2, destinosHabilitados: new Set(["c1"]),
      onMoverA: nada, onDuplicar: nada, onEliminar: nada, onVaciar: nada,
    }));
    // Radix deja un <select> oculto (aria-hidden) para formularios; lo que se ve y se usa es su disparador.
    expect(html).not.toMatch(/<select(?![^>]*aria-hidden="true")/);
    expect(html).toContain("pulso-select-trigger");
    expect(html).toContain('aria-label="Capítulo de destino"');
    // El primer destino habilitado queda elegido y se ve en el disparador.
    expect(html).toContain("1. Satisfacción");
    expect(html.match(/class="pulso-button /g)?.length).toBe(4);
    expect(html).toContain("pulso-button--danger");
  });

  // Con todo el informe elegido viajan todos los capítulos y no queda destino: el select lo dice, no queda en blanco.
  it("sin destino posible el select lo dice y Mover queda deshabilitado", () => {
    const html = renderToStaticMarkup(createElement(BarraSeleccion, {
      filas: filasMenu, seleccionadas: 2, destinosHabilitados: new Set<string>(),
      onMoverA: nada, onDuplicar: nada, onEliminar: nada, onVaciar: nada,
    }));
    expect(html).toContain("Sin destino");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*class="pulso-button pulso-button--secondary[^"]*"><svg[^>]*lucide-list-tree/);
  });

  it("los destinos no habilitados quedan en el menú, deshabilitados", () => {
    expect(opcionesDestinoMover(filasMenu, new Set(["c1"]))).toEqual([
      { value: "ap", label: "Apertura", disabled: true },
      { value: "c1", label: "1. Satisfacción", disabled: false },
    ]);
  });
});

describe("Informe G8: comillas rectas en los anuncios", () => {
  const s = (id: string, tipo: SlideType, payload: Record<string, unknown> = {}): Slide => ({ id, tipo, payload });
  const graf = { graficador: "p_barras_apiladas", args: { var: "P1" } };
  const plan: Slide[] = [
    s("a", "p_slide_portada", { titulo: "Estudio" }),
    s("c1", "p_slide_seccion", { titulo: "Perfil" }),
    s("e", "p_slide_1_grafico", { titulo: "Edad", graficos: [graf] }),
    s("c2", "p_slide_seccion", { titulo: "Docentes" }),
    s("h", "p_slide_1_grafico", { titulo: "Trato", graficos: [graf] }),
  ];
  const ids = plan.map((x) => x.id);
  const filas = construirFilas(construirEstructura(plan), plan);

  it("ningún anuncio de mover usa comillas curvas", () => {
    const anuncios = [
      moverAlCapitulo(ids, filas, ["c1"], "cap-c2").anuncio,
      moverAlCapitulo(ids, filas, ["h"], "bloque-apertura").anuncio,
      moverAlCapitulo(ids, filas, ["c1"], "cap-c1").anuncio,
      moverAlCapitulo(ids, filas, ["h"], "cap-c2").anuncio,
    ];
    for (const a of anuncios) expect(a).not.toMatch(/[“”«»]/);
    expect(anuncios[0]).toBe('Movido el capítulo "Perfil" detrás de "Docentes".');
  });
});

// @vitest-environment happy-dom
/** Láminas de los recorridos (etapa E7): las trece maquetas en los tres estilos, con bloques reales. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { basePredeterminada } from "../modelo/bases";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { formatoPorcentaje } from "../modelo/formato";
import type { PiezaDeLamina } from "../modelo/maquetas";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { ESTILOS_RECORRIDO, MAQUETAS, type EstiloRecorrido, type Paso, type Recorrido, type Resultado } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { Lamina, vigilarLamina, type ModoDeLamina } from "./Lamina";
import { datoDelMapa } from "./maquetas/Mapa";
import { itemsConCifra } from "./maquetas/TresCifras";

const t = tableroDePrueba();
const NOTA = "Nota privada del expositor";

const barras = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Nada", 0.1, 128, "publicable"],
  ["2", "Poco", 0.2, 257, "publicable"],
  ["3", "Algo", 0.3, 385, "publicable"],
  ["4", "Mucho", 0.25, 321, "publicable"],
  ["5", "Totalmente", 0.15, 192, "publicable"],
]);

const FOCO: Partial<Record<Paso["maqueta"], Partial<Paso>>> = {
  cifra: { foco: "b_confianza" },
  "tres-cifras": { foco: "b_cifras" },
  cita: { foco: "b_confianza" },
  grafico: { foco: "b_confianza" },
  "grafico-texto": { foco: "b_confianza", apoyo: "La confianza es baja." },
  comparacion: { foco: "b_confianza", comparar: "filtros", filtro_a: [{ variable: "E2_sex", codigo: "1" }], filtro_b: [] },
  mapa: { foco: "b_mapa" },
  separador: { titular: "Confianza" },
  texto: { titular: "Hallazgos", puntos: ["Uno", "Dos"] },
};

const pasos: Paso[] = MAQUETAS.map((m, i) => pasoNuevo(`s${i}`, m, { pagina: "p_panorama", titular: `Lámina ${m}`, nota: NOTA, ...FOCO[m] }));
const recorrido: Recorrido = { id: "r1", nombre: "Resumen ejecutivo", estilo: "editorial", patron: { logo: "arriba", estudio: true, fecha: false, numero: true, margen: "normal" }, publicar: true, graficos: [], pasos };
const CARGAS: Record<string, CargaDeBloque> = { a: { estado: "listo", resultado: barras }, b: { estado: "listo", resultado: barras }, ficha: { estado: "cargando" } };
const ESTUDIO = { casos: 1283, ambito: "6 distritos", periodo: null };
const categorias = { E2_sex: { "1": "Hombre", "2": "Mujer" } };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const pintar = (paso: Paso, estilo?: EstiloRecorrido, modo: ModoDeLamina = "presentar", cargas = CARGAS) =>
  act(() =>
    root.render(
      <Lamina tablero={{ ...t, rotulos: { [basePredeterminada(t)]: { E2_sex: "Sexo" } } }} recorrido={recorrido} paso={paso} indice={pasos.indexOf(paso)} cargas={cargas} estudio={ESTUDIO} modo={modo} estilo={estilo} movimientoReducido categorias={categorias} />,
    ),
  );
const lam = () => host.querySelector<HTMLElement>(".tb-lam")!;

describe("maquetas de lámina", () => {
  it("las trece maquetas se dibujan en los tres estilos, sin la nota del expositor", () => {
    for (const paso of pasos) {
      for (const estilo of ESTILOS_RECORRIDO) {
        pintar(paso, estilo);
        expect(lam().dataset.maqueta).toBe(paso.maqueta);
        expect(lam().dataset.estilo).toBe(estilo);
        expect(host.textContent).not.toContain(NOTA);
      }
    }
  });

  it("el estilo oscuro de sala activa el tema oscuro de los bloques", () => {
    pintar(pasos[0], "sala");
    expect(lam().dataset.tbTema).toBe("oscuro");
    pintar(pasos[0], "editorial");
    expect(lam().dataset.tbTema).toBeUndefined();
  });

  it("la portada lleva el nombre del recorrido, quién la elaboró y la fecha, sin casos ni pie", () => {
    pintar(pasos[MAQUETAS.indexOf("portada")]);
    expect(host.textContent).toContain("Resumen ejecutivo");
    expect(host.textContent).toContain("Elaborado por");
    expect(host.textContent).toContain("PULSO PUCP");
    // Los casos y el ámbito van en la ficha técnica y al pie de los gráficos (Gonzalo, 2026-12-18).
    expect(host.textContent).not.toContain("1,283");
    expect(host.textContent).not.toContain("6 distritos");
    expect(host.querySelector(".tb-lam-pie")).toBeNull();
  });

  it("la portada sin titular usa el título del tablero y, si tampoco lo hay, el nombre del recorrido, a tamaño de titular", () => {
    const portada = { ...pasos[MAQUETAS.indexOf("portada")], titular: "" };
    const sinTitulo = { ...t, identidad: { ...t.identidad, titulo: "" } };
    act(() => root.render(<Lamina tablero={sinTitulo} recorrido={recorrido} paso={portada} indice={0} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" movimientoReducido categorias={categorias} />));
    // El nombre del recorrido es el titular: no va además encima, como ceja.
    expect(host.querySelector(".tb-lam-titular.is-portada")?.textContent).toBe("Resumen ejecutivo");
    expect(host.querySelector(".tb-lam-ceja")).toBeNull();
    // Con título del tablero, ese es el titular y el nombre del recorrido vuelve a ser la ceja.
    act(() => root.render(<Lamina tablero={{ ...t, identidad: { ...t.identidad, titulo: "Encuesta territorial" } }} recorrido={recorrido} paso={portada} indice={0} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" movimientoReducido categorias={categorias} />));
    expect(host.querySelector(".tb-lam-titular.is-portada")?.textContent).toBe("Encuesta territorial");
    expect(host.querySelector(".tb-lam-ceja")?.textContent).toBe("Resumen ejecutivo");
  });

  it("el pie numera la lámina sobre el total, con dos cifras", () => {
    const paso = pasos[MAQUETAS.indexOf("grafico")];
    pintar(paso);
    const n = MAQUETAS.indexOf("grafico") + 1;
    expect(host.querySelector(".tb-lam-num")?.textContent).toBe(`${String(n).padStart(2, "0")}/ ${pasos.length}`);
  });

  it("la comparación nombra el filtro de cada lado, o el total del estudio", () => {
    pintar(pasos[MAQUETAS.indexOf("comparacion")]);
    const rotulos = [...host.querySelectorAll(".tb-lam-par-rot")].map((e) => e.textContent);
    expect(rotulos).toEqual(["Sexo: Hombre", "Total del estudio"]);
  });

  it("una lámina cuyo bloque ya no está lo dice en su lugar", () => {
    pintar({ ...pasos[MAQUETAS.indexOf("grafico")], foco: "b_borrado" });
    expect(host.textContent).toContain("La escena no tiene bloque");
  });

  it("un gráfico de pocas filas va con su cifra principal al lado (X2)", () => {
    const corto = resultadoDePrueba("frecuencia", 1283, [
      ["1", "Sí", 0.436, 559, "publicable"],
      ["2", "No", 0.564, 724, "publicable"],
    ]);
    pintar(pasos[MAQUETAS.indexOf("grafico")], undefined, "presentar", { a: { estado: "listo", resultado: corto } });
    expect(host.querySelector(".tb-lam-cuerpo.is-corto")).not.toBeNull();
    expect(host.querySelector(".tb-lam-slot.is-cifra.is-chica")).not.toBeNull();
    pintar(pasos[MAQUETAS.indexOf("grafico")]);
    expect(host.querySelector(".tb-lam-cuerpo.is-corto")).toBeNull();
  });

  it("una miniatura no recibe foco ni clics", () => {
    pintar(pasos[0], undefined, "mini");
    const marco = host.querySelector<HTMLElement>(".tb-lam-marco")!;
    expect(marco.hasAttribute("inert")).toBe(true);
    expect(marco.getAttribute("aria-hidden")).toBe("true");
  });

  it("el lugar del logo solo se marca en el escenario del editor", () => {
    pintar(pasos[MAQUETAS.indexOf("grafico")], undefined, "escenario");
    expect(host.querySelector(".tb-lam-logo.is-lugar")).not.toBeNull();
    pintar(pasos[MAQUETAS.indexOf("grafico")], undefined, "presentar");
    expect(host.querySelector(".tb-lam-logo")).toBeNull();
  });
});

describe("cifras que la lámina elige (no calcula)", () => {
  const conTerritorio = (areas: { codigo: string; etiqueta: string; valor: number | null; estado: "publicable" | "suprimida" }[]): Resultado => ({
    ...barras,
    territorio: {
      variable: "M5_district",
      nivel: "distrito",
      cifra: { tipo: "cobertura" },
      areas: areas.map((a) => ({ ...a, ubigeo: "150101", n: null, base: 100, base_pequena: false, centro: null })),
      sin_area: [],
    },
  });

  it("el dato del mapa es el área publicada con la cifra más alta", () => {
    const r = conTerritorio([
      { codigo: "ate", etiqueta: "Ate", valor: 0.16, estado: "publicable" },
      { codigo: "sjm", etiqueta: "San Juan de Miraflores", valor: 0.175, estado: "publicable" },
      { codigo: "x", etiqueta: "Oculta", valor: 0.9, estado: "suprimida" },
    ]);
    expect(datoDelMapa(r, true)).toEqual({ cifra: formatoPorcentaje(0.175), texto: "de los casos está en San Juan de Miraflores, el distrito con más casos" });
    expect(datoDelMapa(conTerritorio([]), true)).toBeNull();
  });

  it("al presentar, Tres cifras deja fuera las que no se publican con el filtro (X4)", () => {
    const b = t.paginas[0].bloques[0];
    const pieza: PiezaDeLamina = { clave: "a", original: b, vista: b, pagina: t.paginas[0], filtro: [], lado: null };
    const parte = (valor: number | null, estado: string) => resultadoDePrueba("frecuencia", 100, [["1", "Sí", valor, null, estado]]);
    const r: Resultado = { ...barras, partes: [{ clave: "i_casos", resultado: parte(1, "publicable") }, { clave: "i_mujeres", resultado: parte(null, "suprimida") }, { clave: "i_confianza", resultado: parte(0.4, "publicable") }] };
    expect(itemsConCifra(pieza, r)).toEqual(["i_casos", "i_confianza"]);
  });
});

// La lista de áreas de un mapa aparece cuando llegan sus contornos: medida una sola vez, antes, la nota decía "y 3 más"
// con las filas a la vista.
describe("la lámina vuelve a medirse", () => {
  const cuadro = () => new Promise((r) => requestAnimationFrame(() => r(null)));
  const asentar = async () => {
    await Promise.resolve();
    await cuadro();
    await cuadro();
  };

  it("cuando llega contenido después de dibujarla, y deja de hacerlo al soltarla", async () => {
    const el = document.createElement("div");
    el.innerHTML = '<div class="tb-lam-slot"><div class="tb-bloque-cuerpo"><div class="tb-mapa"></div></div></div>';
    document.body.appendChild(el);
    const ajustar = vi.fn();
    const soltar = vigilarLamina(el, ajustar);
    await asentar();
    expect(ajustar).not.toHaveBeenCalled();
    // Llegan los contornos: el mapa dibuja su lista.
    const lista = document.createElement("ol");
    lista.className = "tb-mapa-numeros";
    lista.innerHTML = "<li>Uno</li><li>Dos</li>";
    el.querySelector(".tb-mapa")?.appendChild(lista);
    await asentar();
    expect(ajustar).toHaveBeenCalledTimes(1);
    // Lo que `ajustar` escribe (atributos, estilos) no la vuelve a llamar.
    lista.setAttribute("data-quedan", "3");
    lista.style.setProperty("--lam-zoom", "0.9");
    await asentar();
    expect(ajustar).toHaveBeenCalledTimes(1);
    // Varias llegadas en el mismo cuadro miden una vez.
    lista.appendChild(document.createElement("li"));
    lista.appendChild(document.createElement("li"));
    await asentar();
    expect(ajustar).toHaveBeenCalledTimes(2);
    soltar();
    lista.appendChild(document.createElement("li"));
    await asentar();
    expect(ajustar).toHaveBeenCalledTimes(2);
    el.remove();
  });
});

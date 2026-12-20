// @vitest-environment happy-dom
/**
 * Una escena con clase (portada, separador, cierre, metodología, texto, imagen) se dibuja con la lámina de su clase, sin encuadre. Su
 * imagen con caja y sus formas también se dibujan: el paquete las lleva y el lector las espera (QA desde el disco,
 * 2026-11-24, defecto 5: la imagen libre de la escena de cierre no salía).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { CargaDeBloque } from "../modelo/contratoVista";
import { indiceDeEscenas, pasoDeEscena } from "../modelo/escenas";
import type { Escena, Recorrido } from "../modelo/tipos";

type ClaseDeEscena = NonNullable<Escena["clase"]>;
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { Lamina } from "../vista/Lamina";

const t = tableroDePrueba();
const IMAGEN = "a775b036";
const SRC = "data:image/png;base64,iVBORw0KGgo=";

function escenaDeClase(clase: ClaseDeEscena): Escena {
  return {
    id: `e-${clase}`,
    clase,
    encuadre: { pagina: null, bloques: [], principal: null },
    composicion: null,
    division: null,
    antetitulo: "",
    titular: "Gracias",
    subtitulo: "",
    apoyo: "",
    puntos: [],
    alinear: null,
    lectura: "",
    elementos: [
      { id: "img-libre", tipo: "imagen", imagen: IMAGEN, alt: "Foto del equipo", caja: { x: 0.35, y: 0.55, ancho: 0.3, alto: 0.3 } },
      { id: "flecha", tipo: "forma", figura: "flecha", color: "acento", caja: { x: 0.3, y: 0.45, ancho: 0.12, alto: 0.04 } },
    ],
    estado: { filtro: [], resaltada: null, comparar: null, diferencias: null },
    movimiento: { llegada: "fundido", por_partes: false, segundos: null },
    saltar_sin_cifra: false,
    nota: "",
  };
}

const CARGAS: Record<string, CargaDeBloque> = { ficha: { estado: "cargando" } };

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

describe("elementos libres de una escena con clase", () => {
  for (const clase of ["portada", "separador", "cierre", "metodologia", "texto"] as const) {
    it(`la escena de ${clase} dibuja su imagen con caja y su forma`, () => {
      const escena = escenaDeClase(clase);
      const recorrido: Recorrido = { id: "r1", nombre: "Recorrido", estilo: "editorial", patron: { logo: "ninguno", estudio: true, fecha: false, numero: true, margen: "normal" }, publicar: true, graficos: [], pasos: [] };
      const paso = pasoDeEscena(escena, indiceDeEscenas(t.paginas, [recorrido]));
      act(() =>
        root.render(
          <Lamina tablero={t} recorrido={{ ...recorrido, pasos: [paso] }} paso={paso} indice={0} cargas={CARGAS} estudio={{ casos: 1283, ambito: null, periodo: null }} modo="presentar" movimientoReducido imagenes={{ [IMAGEN]: SRC }} />,
        ),
      );
      const img = host.querySelector<HTMLImageElement>('.tb-lam img[data-elemento="img-libre"]');
      expect(img).not.toBeNull();
      expect(img?.getAttribute("src")).toBe(SRC);
      expect(img?.getAttribute("alt")).toBe("Foto del equipo");
      // En el área segura de la escena de 1280 x 720: x = 72 + 0.35 * 1136.
      expect(parseFloat(img?.style.left ?? "")).toBeCloseTo(72 + 0.35 * 1136, 3);
      expect(host.querySelector('.tb-lam [data-elemento="flecha"][data-figura="flecha"]')).not.toBeNull();
    });
  }

  it("en la escena de clase imagen, la primera imagen es la de la maqueta y no se repite en la capa libre", () => {
    const base = escenaDeClase("imagen");
    const otra = { id: "img-otra", tipo: "imagen" as const, imagen: IMAGEN, alt: "Otra", caja: { x: 0.1, y: 0.1, ancho: 0.2, alto: 0.2 } };
    const escena: Escena = { ...base, elementos: [...base.elementos, otra] };
    const recorrido: Recorrido = { id: "r1", nombre: "Recorrido", estilo: "editorial", patron: { logo: "ninguno", estudio: true, fecha: false, numero: true, margen: "normal" }, publicar: true, graficos: [], pasos: [] };
    const paso = pasoDeEscena(escena, indiceDeEscenas(t.paginas, [recorrido]));
    act(() => root.render(<Lamina tablero={t} recorrido={recorrido} paso={paso} indice={0} cargas={CARGAS} estudio={{ casos: 1283, ambito: null, periodo: null }} modo="presentar" movimientoReducido imagenes={{ [IMAGEN]: SRC }} />));
    expect(host.querySelector('img[data-elemento="img-libre"]')).toBeNull();
    expect(host.querySelector('img[data-elemento="img-otra"]')).not.toBeNull();
  });

  it("una imagen libre sin su archivo en el paquete no se dibuja rota", () => {
    const escena = escenaDeClase("cierre");
    const recorrido: Recorrido = { id: "r1", nombre: "Recorrido", estilo: "editorial", patron: { logo: "ninguno", estudio: true, fecha: false, numero: true, margen: "normal" }, publicar: true, graficos: [], pasos: [] };
    const paso = pasoDeEscena(escena, indiceDeEscenas(t.paginas, [recorrido]));
    act(() => root.render(<Lamina tablero={t} recorrido={recorrido} paso={paso} indice={0} cargas={CARGAS} estudio={{ casos: 1283, ambito: null, periodo: null }} modo="presentar" movimientoReducido imagenes={{}} />));
    expect(host.querySelector('img[data-elemento="img-libre"]')).toBeNull();
  });
});

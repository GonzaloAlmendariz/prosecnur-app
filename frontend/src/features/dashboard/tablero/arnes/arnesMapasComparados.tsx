/**
 * Arnés de los mapas comparados en paneles (solo desarrollo; tercera pasada de los mapas, 2026-11-25): el mapa por
 * grupo con contornos reales (`mapasReales.ts`), 2 o 3 grupos con nombres largos, en la lámina entera de una escena y en
 * una celda de página, con las hojas reales y sin backend.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/mapas.html`. Dirección: `?geo=peru` (o `metropoli`),
 * `?grupos=3`, `?cobertura=si` y `?tema=oscuro`.
 */

import { StrictMode, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import "../../../../app/tokens.css";
import "../../../../app/tokens-datos.css";
import "../../../../app/movimiento.css";
import "../../../../app/tipografia.css";
import "../bloques/bloques.css";
import "../bloques/animacion/animacion.css";
import "../lector/publicado/lector.css";
import "../lector/publicado/tema.css";
import "../tablero.css";
import "../vista/laminas.css";
import "./arnes.css";
import { MapasPorGrupo } from "../bloques/comparado/MapasPorGrupo";
import type { ListoPorPartes } from "../bloques/comparado/formaPorPartes";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { contextoDelArnes } from "./datosDelArnes";
import { mapaReal } from "./mapasReales";

declare global {
  interface Window {
    __arnesMapas?: { listo: boolean };
  }
}

const q = new URLSearchParams(window.location.search);
const geo = q.get("geo") === "metropoli" ? "metropoli" : "peru";
const nGrupos = q.get("grupos") === "2" ? 2 : 3;
const cobertura = q.get("cobertura") === "si";
const tema = q.get("tema") === "oscuro" ? "oscuro" : "claro";

const GRUPOS: readonly [string, string, number][] = [
  ["1", "Primaria o menos", 0.31],
  ["2", "Secundaria completa o incompleta", 0.42],
  ["3", "Educación superior universitaria o técnica", 0.27],
];

type AreaCruda = { valor: number | null; base: number | null; n: number | null; estado: string; base_pequena: boolean };

/** El resultado de un grupo: el mapa real con su parte de los casos y una cifra que se mueve por grupo. */
function resultadoDe(parte: number, j: number): Resultado {
  const real = mapaReal(geo, cobertura, true);
  const t = JSON.parse(JSON.stringify(real.territorio)) as { areas: AreaCruda[] };
  t.areas.forEach((a, i) => {
    if (a.base !== null && !cobertura) {
      a.base = Math.round(a.base * parte);
      a.base_pequena = a.base > 0 && a.base < 30;
      if (a.base === 0) {
        a.valor = null;
        a.estado = "sin_casos";
      }
    }
    if (a.valor !== null) a.valor = Math.max(0, Math.min(1, a.valor + (((i * 7 + j * 11) % 13) - 6) / (cobertura ? 400 : 60)));
  });
  const r = normalizarResultado({ corte: [], ponderado: false, avisos: [], medida: cobertura ? "conteo" : "cruce", variables: cobertura ? [] : ["P1"], cruce: real.variable, escala: cobertura ? "conteo" : "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: Math.round(real.base * parte), celdas: [], territorio: t });
  if (!r) throw new Error("resultado vacío");
  return r;
}

const real = mapaReal(geo, cobertura, true);
const total = (() => {
  const r = normalizarResultado({ corte: [], ponderado: false, avisos: [], medida: cobertura ? "conteo" : "cruce", variables: cobertura ? [] : ["P1"], cruce: real.variable, escala: cobertura ? "conteo" : "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: real.base, celdas: [], territorio: real.territorio });
  if (!r) throw new Error("resultado vacío");
  return r;
})();
const grupos = GRUPOS.slice(0, nGrupos).map(([codigo, etiqueta, parte], j) => {
  const r = resultadoDe(parte, j);
  return { codigo, etiqueta, base: r.base, chica: (r.base ?? 0) < 30, r };
});
const listo: ListoPorPartes = {
  pedido: { via: "mapas", comparar: "EDU", partes: [], sinCasos: [], fuera: 0, conCasos: nGrupos },
  junta: total,
  grupos,
  sinCasos: [],
  total,
};
const bloque: Bloque = {
  id: "m",
  tipo: cobertura ? "mapa_cobertura" : "mapa_resultado",
  posicion: { col: 0, fila: 0, ancho: 12, alto: 12 },
  consulta: { medida: cobertura ? "conteo" : "frecuencia", variables: cobertura ? [] : ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null },
  aspecto: { titulo: cobertura ? "Distribución de la muestra, por nivel educativo" : "Satisfecho con la atención, por nivel educativo", codigo: "1" },
  interaccion: {},
  animacion: {},
};
const contexto = contextoDelArnes("lector", { geo: real.geo, territorio: { variable: real.variable, nivel: real.geo.nivel, ambitos: [] }, rotulos: { P1: "Satisfacción", EDU: "Nivel educativo" } });

function Caso() {
  const lugares = [
    { clave: "lamina", nombre: "Lámina entera de una escena, 1120 por 460", ancho: 1120, alto: 460 },
    { clave: "pagina", nombre: "Celda de página, 12 por 12", ancho: 1340, alto: 564 },
  ];
  return (
    <div className="arnes-escenas">
      {lugares.map((l) => (
        <figure key={l.clave} className="arnes-escena" style={{ width: l.ancho }}>
          <figcaption>{l.nombre}</figcaption>
          {l.clave === "lamina" ? (
            <div className="tb-tablero tb-lam arnes-lam" data-estilo={tema === "oscuro" ? "sala" : "editorial"}>
              <div className="tb-lam-slot" style={{ width: l.ancho, height: l.alto }} data-arnes-clave={`mapas|${geo}|${nGrupos}|lamina`}>
                <div className="tb-lam-bloque" data-tipo={bloque.tipo} data-zoom={1.25} style={{ "--lam-zoom": 1.25 } as CSSProperties}>
                  <MapasPorGrupo bloque={bloque} carga={{ estado: "listo", resultado: total }} contexto={{ ...contexto, modo: "lamina" }} resaltado={null} listo={listo} ancho={l.ancho} alto={l.alto} />
                </div>
              </div>
            </div>
          ) : (
            <div className="tb-pagina" data-modo="lector" data-movimiento="reducido" style={{ width: l.ancho }}>
              <div className="tb-celda" style={{ width: l.ancho, height: l.alto, "--tb-alto-px": `${l.alto}px`, "--tb-alto-min": `${l.alto}px`, display: "flex" } as CSSProperties} data-arnes-clave={`mapas|${geo}|${nGrupos}|pagina`}>
                <MapasPorGrupo bloque={bloque} carga={{ estado: "listo", resultado: total }} contexto={contexto} resaltado={null} listo={listo} ancho={l.ancho} alto={l.alto} />
              </div>
            </div>
          )}
        </figure>
      ))}
    </div>
  );
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <main className="arnes" data-tb-tema={tema}>
        <Caso />
      </main>
    </StrictMode>,
  );
  window.setTimeout(() => {
    window.__arnesMapas = { listo: true };
    document.documentElement.dataset.arnesListo = "si";
  }, 400);
}

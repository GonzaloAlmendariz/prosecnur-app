/**
 * Arnés del reparto entre gráfico y tabla (solo desarrollo): puntos y lista comparados con 2, 6 y 7 grupos y nombres
 * largos, y el radar con cifras bajas, dibujados con las hojas reales y sin backend.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/reparto.html`. Dirección: `?caso=puntos2` (o
 * `puntos7`, `lista2`, `lista6`, `lista7`, `radar`), `?reparto=grafico` (o `ambos`, `tabla`; sin él, el bloque lo
 * guarda él mismo), `?ancho=1100&alto=520` (la celda), `?escena=si` (con el ritmo de Presentar) y `?movimiento=si`
 * (con movimiento; por defecto, quieto).
 */

import { StrictMode, useState, type CSSProperties, type ReactNode } from "react";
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
import "./arnes.css";
import { armarComparado } from "../bloques/comparado/comparado";
import { cifrasPorGrupo } from "../bloques/comparado/cifras";
import { CifrasPorGrupo } from "../bloques/comparado/CifrasPorGrupo";
import { PuntosPorGrupo } from "../bloques/comparado/PuntosPorGrupo";
import { ControlDeReparto } from "../bloques/comparado/reparto/ControlDeReparto";
import { esReparto, type Reparto } from "../bloques/comparado/reparto/reparto";
import { Radar } from "../bloques/Radar";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { contextoDelArnes } from "./datosDelArnes";

declare global {
  interface Window {
    __arnesReparto?: { listo: boolean };
  }
}

const q = new URLSearchParams(window.location.search);
const caso = q.get("caso") ?? "puntos7";
const pedidoInicial = esReparto(q.get("reparto")) ? (q.get("reparto") as Reparto) : null;
const ancho = Math.max(320, Number(q.get("ancho")) || 1100);
const alto = Math.max(240, Number(q.get("alto")) || 520);
const enEscena = q.get("escena") === "si";
const conMovimiento = q.get("movimiento") === "si";

const bloque = (id: string, tipo: Bloque["tipo"], consulta: Partial<NonNullable<Bloque["consulta"]>>, aspecto: Record<string, unknown>): Bloque =>
  ({
    id,
    tipo,
    posicion: { col: 0, fila: 0, ancho: 12, alto: 8 },
    consulta: { medida: "frecuencia", variables: ["P1"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...consulta },
    aspecto,
    interaccion: {},
    animacion: {},
  }) as Bloque;

const celda = (codigo: string | null, etiqueta: string, valor: number, base: number, seg: [string, string] | null = null) => ({
  codigo,
  etiqueta,
  segmento_codigo: seg?.[0] ?? null,
  segmento_etiqueta: seg?.[1] ?? null,
  valor,
  n: Math.round(valor * base),
  denominador: base,
  estado: "publicable",
});
const comun = { corte: [], ponderado: false, avisos: [], grupos: [] };
const norm = (x: unknown): Resultado => {
  const r = normalizarResultado(x);
  if (!r) throw new Error("resultado vacío");
  return r;
};

type Grupo = [codigo: string, etiqueta: string, base: number];
const MEDIOS = ["Televisión", "Redes sociales", "Radio", "Conversaciones con vecinos", "Grupos de mensajería", "Portales de noticias", "Periódicos impresos", "Carteles en el barrio", "Reuniones vecinales"];
const TOTAL = [0.67, 0.451, 0.356, 0.345, 0.322, 0.216, 0.133, 0.087, 0.058];
const SEXO: Grupo[] = [["1", "Hombre", 640], ["2", "Mujer", 643]];
const ZONAS: Grupo[] = [
  ["1", "Lima Norte", 312],
  ["2", "Lima Sur", 268],
  ["3", "Lima Este", 241],
  ["4", "Lima Centro", 199],
  ["5", "Callao", 24],
  ["6", "Lima Metropolitana y Lima provincias", 151],
  ["7", "Resto del país", 88],
];
const EDADES: Grupo[] = [["1", "18 a 24", 210], ["2", "25 a 34", 260], ["3", "35 a 44", 240], ["4", "45 a 54", 220], ["5", "55 a 64", 190], ["6", "65 y más", 163]];
/** Una cifra de grupo cerca del Total, distinta por fila y grupo, sin salir de 0 a 1. */
const cerca = (v: number, i: number, j: number) => Math.max(0.01, Math.min(0.99, v + (((i * 7 + j * 5) % 11) - 5) / 100));

function medios(grupos: Grupo[]) {
  const r = norm({
    ...comun, medida: "cruce", variables: ["P1"], cruce: "SEG", escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283,
    celdas: grupos.flatMap(([sc, se, base], j) => MEDIOS.map((o, i) => celda(String(i + 1), o, cerca(TOTAL[i], i, j), base, [sc, se]))),
  });
  const total = norm({ ...comun, medida: "frecuencia", variables: ["P1"], cruce: null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: false, base: 1283, celdas: MEDIOS.map((o, i) => celda(String(i + 1), o, TOTAL[i], 1283)) });
  const original = bloque("medios", "multiple", { variables: ["P1"], cruce: "SEG" }, { titulo: "Medios de información" });
  return { r, total, original, datos: armarComparado(r, total, original, { insuficiente: 30 }) };
}

function unaCifra(grupos: Grupo[]) {
  const r = norm({
    ...comun, medida: "cruce", variables: ["P2"], cruce: "SEG", escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283,
    celdas: grupos.flatMap(([sc, se, base], j) => [celda("1", "Sí", 0.62 + ((j * 7) % 9) / 50, base, [sc, se]), celda("2", "No", 0.38 - ((j * 7) % 9) / 50, base, [sc, se])]),
  });
  const total = norm({ ...comun, medida: "frecuencia", variables: ["P2"], cruce: null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, celdas: [celda("1", "Sí", 0.684, 1283), celda("2", "No", 0.316, 1283)] });
  const original = bloque("internet", "cifra", { variables: ["P2"], cruce: "SEG" }, { titulo: "Usa internet a diario", codigo: "1" });
  const datos = armarComparado(r, total, original, { insuficiente: 30 });
  return { r, total, original, datos, cifras: cifrasPorGrupo(r, total, datos.grupos, { tipo: "codigo", codigo: "1" }) };
}

const PREGUNTAS = ["Policía nacional", "Municipalidad de su distrito", "Poder judicial", "Juntas vecinales", "Medios de comunicación locales"];
const BAJAS = [0.32, 0.18, 0.06, 0.21, 0.12];
function radar(conCruce: boolean) {
  const grupos: Grupo[] = [["1", "Primaria o menos", 308], ["2", "Secundaria", 588], ["3", "Superior", 387]];
  const partes = PREGUNTAS.map((e, k) => ({
    clave: `A${k + 1}`,
    etiqueta: `¿Cuánta confianza tiene usted en ${e.toLowerCase()}?`,
    resultado: {
      ...comun, medida: conCruce ? "cruce" : "frecuencia", variables: [`A${k + 1}`], cruce: conCruce ? "SEG" : null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: !conCruce, base: 1283,
      celdas: conCruce
        ? grupos.flatMap(([sc, se, base], j) => [celda("4", "Bastante", Math.max(0.02, BAJAS[k] + (j - 1) * 0.04), base, [sc, se]), celda("1", "Nada", 0.3, base, [sc, se])])
        : [celda("4", "Bastante", BAJAS[k], 1283), celda("1", "Nada", 0.3, 1283)],
    },
  }));
  const r = norm({ ...comun, medida: conCruce ? "cruce" : "frecuencia", variables: partes.map((p) => p.clave), cruce: conCruce ? "SEG" : null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283, celdas: [], partes });
  const b = bloque("radar", "radar", { medida: conCruce ? "cruce" : "frecuencia", variables: partes.map((p) => p.clave), cruce: conCruce ? "SEG" : null }, { titulo: conCruce ? "Bastante confianza, por nivel educativo" : "Bastante confianza en las instituciones", codigo: "4" });
  return { r, b };
}

function Celda({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="arnes-caso">
      <h2>{titulo}</h2>
      <div className={`tb-pagina${enEscena ? " tb-esc" : ""}`} data-modo="lector" data-movimiento={conMovimiento ? undefined : "reducido"} style={{ width: ancho }}>
        <div className="tb-celda" style={{ width: ancho, height: alto, "--tb-alto-px": `${alto}px`, "--tb-alto-min": `${alto}px`, display: "flex" } as CSSProperties}>
          {children}
        </div>
      </div>
    </section>
  );
}

function ConControl({ hay, children }: { hay: boolean; children: (pedido: Reparto | null, poner: (r: Reparto) => void) => ReactNode }) {
  const [pedido, setPedido] = useState<Reparto | null>(pedidoInicial);
  return (
    <>
      {hay ? (
        <div className="tb-pagina arnes-reparto-control" data-modo="lector">
          <ControlDeReparto pedido={pedido ?? "ambos"} alElegir={setPedido} />
        </div>
      ) : null}
      {children(pedido, setPedido)}
    </>
  );
}

function Caso() {
  const contexto = { ...contextoDelArnes("lector", {}), movimientoReducido: !conMovimiento };
  if (caso.startsWith("puntos")) {
    const grupos = caso === "puntos2" ? SEXO : caso === "puntos4" ? ZONAS.slice(0, 4) : ZONAS;
    const m = medios(grupos);
    return (
      <ConControl hay>
        {(pedido, poner) => (
          <Celda titulo={`Puntos con ${grupos.length} grupos`}>
            <PuntosPorGrupo bloque={m.original} carga={{ estado: "listo", resultado: m.r }} contexto={contexto} resaltado={null} datos={{ ...m.datos, resultadoTotal: m.total }} reparto={pedido} alReparto={poner} />
          </Celda>
        )}
      </ConControl>
    );
  }
  if (caso.startsWith("lista")) {
    const grupos = caso === "lista2" ? SEXO : caso === "lista6" ? EDADES : ZONAS;
    const c = unaCifra(grupos);
    return (
      <ConControl hay>
        {(pedido, poner) => (
          <Celda titulo={`Lista con ${grupos.length} grupos`}>
            <CifrasPorGrupo bloque={c.original} carga={{ estado: "listo", resultado: c.r }} contexto={contexto} resaltado={null} datos={{ ...c.datos, resultadoTotal: c.total }} cifras={c.cifras} original={c.original} forma="lista" reparto={pedido} alReparto={poner} />
          </Celda>
        )}
      </ConControl>
    );
  }
  const uno = radar(false);
  const tres = radar(true);
  return (
    <div className="arnes-escenas">
      <Celda titulo="Radar con cifras entre 6 y 32 %">
        <Radar bloque={uno.b} carga={{ estado: "listo", resultado: uno.r }} contexto={contexto} resaltado={null} />
      </Celda>
      <Celda titulo="Radar por nivel educativo">
        <Radar bloque={tres.b} carga={{ estado: "listo", resultado: tres.r }} contexto={contexto} resaltado={null} />
      </Celda>
    </div>
  );
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <main className="arnes arnes-reparto">
        <Caso />
      </main>
    </StrictMode>,
  );
  window.setTimeout(() => {
    window.__arnesReparto = { listo: true };
  }, 300);
}

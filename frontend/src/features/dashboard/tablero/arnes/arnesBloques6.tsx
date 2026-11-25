/**
 * Arnés de los pendientes de bloques tras los recorridos (solo desarrollo): celdas sin cifra en cada forma del
 * comparado, mapa de calor con trama, apiladas que cambian de grupos sin volver a montarse, radar comparado con cifras
 * bajas, tabla de siete grupos con nombres largos y orden de dona, tabla y barras. Con las hojas reales y sin backend.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/bloques6.html`. Dirección: `?caso=celdas` (o `celdas7`,
 * `calor`, `tramos`, `radar`, `tabla7`, `orden`), `?ancho=1100&alto=440` (la celda) y `?movimiento=si`.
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
import { armarBateria } from "../bloques/comparado/bateria";
import { armarComparado } from "../bloques/comparado/comparado";
import { CruceComparado, type FormaDibujada } from "../bloques/comparado/CruceComparado";
import { PuntosPorGrupo } from "../bloques/comparado/PuntosPorGrupo";
import { RadarPaneles } from "../bloques/comparado/RadarPaneles";
import { RadarSuperpuesto } from "../bloques/comparado/RadarSuperpuesto";
import { TablaComparada } from "../bloques/comparado/TablaComparada";
import { componenteDe } from "../bloques/registro";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { contextoDelArnes } from "./datosDelArnes";

const q = new URLSearchParams(window.location.search);
const caso = q.get("caso") ?? "celdas";
const ancho = Math.max(320, Number(q.get("ancho")) || 1100);
const alto = Math.max(240, Number(q.get("alto")) || 440);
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

const norm = (x: unknown): Resultado => {
  const r = normalizarResultado(x);
  if (!r) throw new Error("resultado vacío");
  return r;
};
const comun = { corte: [], ponderado: false, avisos: [], grupos: [] };

type Grupo = [codigo: string, etiqueta: string, base: number];
const TRES: Grupo[] = [["n", "Norte", 400], ["s", "Sur", 380], ["i", "Islas", 20]];
const SIETE: Grupo[] = [
  ["1", "Lima Norte", 312],
  ["2", "Lima Sur", 268],
  ["3", "Lima Este", 241],
  ["4", "Lima Centro", 199],
  ["5", "Callao", 24],
  ["6", "Lima Metropolitana y Lima provincias", 151],
  ["7", "Resto del país", 20],
];
const OPCIONES = ["Mucho", "Algo", "Poco", "Nada"];
const TOTAL = [0.312, 0.401, 0.226, 0.061];
const cerca = (v: number, i: number, j: number) => Math.max(0.01, Math.min(0.97, v + (((i * 7 + j * 5) % 11) - 5) / 100));

/**
 * Un cruce de cuatro respuestas: los grupos de menos de 30 casos llegan con base insuficiente (sus casos por respuesta)
 * salvo con `avisoChico` (modo aviso: publicables y con trama); el segundo grupo trae "Nada" suprimida y el Total con
 * filtro, "Nada" suprimida.
 */
function cruce(grupos: Grupo[], avisoChico = false, valores: (i: number, j: number) => number = (i, j) => cerca(TOTAL[i], i, j)) {
  const r = norm({
    ...comun, medida: "cruce", variables: ["P1"], cruce: "ZONA", corte: [{ variable: "SEXO", codigo: "2" }], escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null,
    base: grupos.reduce((a, g) => a + g[2], 0),
    celdas: grupos.flatMap(([sc, se, base], j) => OPCIONES.map((o, i) => {
      const id = { codigo: String(i + 1), etiqueta: o, segmento_codigo: sc, segmento_etiqueta: se };
      if (base < 30 && !avisoChico) return { ...id, valor: null, n: [12, 6, 2, 0][i], denominador: base, estado: "base_insuficiente" };
      if (j === 1 && i === 3) return { ...id, valor: null, n: null, denominador: null, estado: "suprimida" };
      return { ...id, valor: valores(i, j), n: null, denominador: base, estado: "publicable" };
    })),
  }); // prettier-ignore
  const base = grupos.reduce((a, g) => a + g[2], 0) + 9;
  const total = norm({
    ...comun, medida: "frecuencia", variables: ["P1"], cruce: null, corte: [{ variable: "SEXO", codigo: "2" }], escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base,
    celdas: OPCIONES.map((o, i) => (i === 3
      ? { codigo: "4", etiqueta: o, segmento_codigo: null, segmento_etiqueta: null, valor: null, n: null, denominador: null, estado: "suprimida" }
      : { codigo: String(i + 1), etiqueta: o, segmento_codigo: null, segmento_etiqueta: null, valor: TOTAL[i], n: null, denominador: base, estado: "publicable" })),
  }); // prettier-ignore
  return { r, total };
}

function Celda({ titulo, children, alto: propio }: { titulo: string; children: ReactNode; alto?: number }) {
  const h = propio ?? alto;
  return (
    <section className="arnes-caso">
      <h2>{titulo}</h2>
      <div className="tb-pagina" data-modo="lector" data-movimiento={conMovimiento ? undefined : "reducido"} style={{ width: ancho }}>
        <div className="tb-celda" style={{ width: ancho, height: h, "--tb-alto-px": `${h}px`, "--tb-alto-min": `${h}px`, display: "flex" } as CSSProperties}>
          {children}
        </div>
      </div>
    </section>
  );
}

const contexto = { ...contextoDelArnes("lector", {}), movimientoReducido: !conMovimiento };

function Comparado({ grupos, forma, avisoChico = false, pedidos = null, valores }: { grupos: Grupo[]; forma: FormaDibujada | "tabla" | "puntos"; avisoChico?: boolean; pedidos?: readonly string[] | null; valores?: (i: number, j: number) => number }) {
  const { r, total } = cruce(grupos, avisoChico, valores);
  const original = bloque(`cmp-${forma}`, forma === "tabla" ? "tabla" : "barras", { cruce: "ZONA" }, { titulo: "Confianza en la municipalidad, por zona" });
  const datos = armarComparado(r, total, original, { insuficiente: 30 }, pedidos);
  const props = { bloque: original, carga: { estado: "listo" as const, resultado: r }, contexto, resaltado: null, datos };
  if (forma === "tabla") return <TablaComparada {...props} />;
  if (forma === "puntos") return <PuntosPorGrupo {...props} reparto="ambos" />;
  return <CruceComparado {...props} forma={forma} />;
}

/** Apiladas de tres grupos; el botón deja dos sin volver a montar el gráfico (la medida de cada tramo se rehace). */
function TramosQueCambian() {
  const [dos, setDos] = useState(q.get("inicio") === "dos");
  const grupos: Grupo[] = [["a", "Primaria o menos", 308], ["b", "Secundaria", 588], ["c", "Superior", 387]];
  const valores = (i: number, j: number) => [[0.33, 0.39, 0.177, 0.103], [0.41, 0.36, 0.125, 0.105], [0.27, 0.44, 0.172, 0.118]][j][i];
  return (
    <>
      <button type="button" className="arnes-boton" data-arnes="dos-grupos" onClick={() => setDos((x) => !x)}>
        {dos ? "Tres grupos" : "Dos grupos"}
      </button>
      <Celda titulo={dos ? "Apiladas, dos de tres grupos" : "Apiladas, tres grupos"}>
        <Comparado grupos={grupos} forma="apiladas" pedidos={dos ? (q.get("quedan") ?? "a,c").split(",") : null} valores={valores} />
      </Celda>
    </>
  );
}

const PREGUNTAS = ["Policía nacional", "Municipalidad de su distrito", "Poder judicial", "Juntas vecinales", "Medios de comunicación locales"];
const BAJAS = [0.32, 0.18, 0.06, 0.21, 0.12];
function Radares() {
  const grupos4: Grupo[] = [["1", "Primaria o menos", 308], ["2", "Secundaria", 588], ["3", "Superior técnica", 247], ["4", "Superior universitaria", 140]];
  const armar = (grupos: Grupo[]) => {
    const parte = (k: number, conCruce: boolean) => ({
      clave: `A${k + 1}`,
      etiqueta: `¿Cuánta confianza tiene usted en ${PREGUNTAS[k].toLowerCase()}?`,
      resultado: {
        ...comun, medida: conCruce ? "cruce" : "frecuencia", variables: [`A${k + 1}`], cruce: conCruce ? "SEG" : null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: !conCruce, base: 1283,
        celdas: conCruce
          ? grupos.flatMap(([sc, se, base], j) => [{ codigo: "4", etiqueta: "Bastante", segmento_codigo: sc, segmento_etiqueta: se, valor: Math.max(0.02, BAJAS[k] + (j - 1) * 0.04), n: null, denominador: base, estado: "publicable" }, { codigo: "1", etiqueta: "Nada", segmento_codigo: sc, segmento_etiqueta: se, valor: 0.3, n: null, denominador: base, estado: "publicable" }])
          : [{ codigo: "4", etiqueta: "Bastante", segmento_codigo: null, segmento_etiqueta: null, valor: BAJAS[k], n: null, denominador: 1283, estado: "publicable" }, { codigo: "1", etiqueta: "Nada", segmento_codigo: null, segmento_etiqueta: null, valor: 0.3, n: null, denominador: 1283, estado: "publicable" }],
      },
    }); // prettier-ignore
    const vars = PREGUNTAS.map((_p, k) => `A${k + 1}`);
    const r = norm({ ...comun, medida: "cruce", variables: vars, cruce: "SEG", escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283, celdas: [], partes: PREGUNTAS.map((_p, k) => parte(k, true)) });
    const total = norm({ ...comun, medida: "frecuencia", variables: vars, cruce: null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 1283, celdas: [], partes: PREGUNTAS.map((_p, k) => parte(k, false)) });
    const original = bloque("radar", "radar", { variables: vars, cruce: "SEG" }, { titulo: "Bastante confianza, por nivel educativo", codigo: "4" });
    const bateria = armarBateria(r, total, original, { insuficiente: 30 }, {});
    return { r, original, bateria };
  };
  const tres = armar(grupos4.slice(0, 3));
  const cuatro = armar(grupos4);
  return (
    <div className="arnes-escenas">
      <Celda titulo="Radar superpuesto, tres grupos con cifras entre 2 y 36 %">
        {tres.bateria ? <RadarSuperpuesto bloque={tres.original} carga={{ estado: "listo", resultado: tres.r }} contexto={contexto} resaltado={null} bateria={tres.bateria} /> : null}
      </Celda>
      <Celda titulo="Radar en paneles, cuatro grupos">
        {cuatro.bateria ? <RadarPaneles bloque={cuatro.original} carga={{ estado: "listo", resultado: cuatro.r }} contexto={contexto} resaltado={null} bateria={cuatro.bateria} ancho={ancho} /> : null}
      </Celda>
    </div>
  );
}

/** Barras, dona y tabla con el orden "de mayor a menor"; el botón lo vuelve al del cuestionario sin volver a montar. */
function Orden() {
  const [mayor, setMayor] = useState(true);
  const valores = [0.12, 0.31, 0.08, 0.27, 0.22];
  const nombres = ["Televisión", "Redes sociales", "Radio", "Conversaciones con vecinos", "Grupos de mensajería"];
  const r = norm({
    ...comun, medida: "frecuencia", variables: ["P1"], cruce: null, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283,
    celdas: nombres.map((e, i) => ({ codigo: String(i + 1), etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: valores[i], n: null, denominador: 1283, estado: "publicable" })),
  }); // prettier-ignore
  const aspecto = (titulo: string) => (mayor ? { titulo, orden: "mayor" } : { titulo });
  const tipos: Bloque["tipo"][] = ["barras", "dona", "tabla"];
  return (
    <>
      <button type="button" className="arnes-boton" data-arnes="orden" onClick={() => setMayor((x) => !x)}>
        {mayor ? "Orden del cuestionario" : "De mayor a menor"}
      </button>
      <div className="arnes-escenas">
        {tipos.map((t) => {
          const B = componenteDe(t);
          return (
            <Celda key={t} titulo={`${t}, ${mayor ? "de mayor a menor" : "orden del cuestionario"}`} alto={360}>
              <B bloque={bloque(`orden-${t}`, t, {}, aspecto("Medio por el que se informa"))} carga={{ estado: "listo", resultado: r }} contexto={contexto} resaltado={null} />
            </Celda>
          );
        })}
      </div>
    </>
  );
}

function Caso() {
  if (caso === "celdas" || caso === "celdas7") {
    const grupos = caso === "celdas" ? TRES : SIETE;
    return (
      <div className="arnes-escenas">
        {(["pegadas", "apiladas", "calor", "calorGirado", "tabla", "puntos"] as const).map((forma) => (
          <Celda key={forma} titulo={`${forma}, ${grupos.length} grupos`}>
            <Comparado grupos={grupos} forma={forma} />
          </Celda>
        ))}
      </div>
    );
  }
  if (caso === "calor") {
    // Modo aviso: los grupos chicos se publican con trama; las cifras altas caen en celdas oscuras.
    const altos = (i: number, j: number) => [0.571, 0.62, 0.48, 0.31][(i + j) % 4];
    return (
      <div className="arnes-escenas">
        <Celda titulo="Mapa de calor, grupos chicos con trama">
          <Comparado grupos={SIETE} forma="calor" avisoChico valores={altos} />
        </Celda>
        <Celda titulo="Mapa de calor girado, grupos chicos con trama">
          <Comparado grupos={SIETE} forma="calorGirado" avisoChico valores={altos} />
        </Celda>
      </div>
    );
  }
  if (caso === "tramos") return <TramosQueCambian />;
  if (caso === "radar") return <Radares />;
  if (caso === "tabla7") {
    return (
      <Celda titulo="Tabla comparada, siete grupos">
        <Comparado grupos={SIETE} forma="tabla" />
      </Celda>
    );
  }
  return <Orden />;
}

const raiz = document.getElementById("arnes");
if (raiz) {
  createRoot(raiz).render(
    <StrictMode>
      <main className="arnes">
        <Caso />
      </main>
    </StrictMode>,
  );
}

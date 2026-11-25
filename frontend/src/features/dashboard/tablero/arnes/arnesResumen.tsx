/**
 * Arnés de los gráficos de resumen (solo desarrollo): Brecha entre grupos con 2, 4 y 5 grupos y Pregunta filtro y
 * subpregunta sin grupos y con 2, en todo el ancho y en un tercio, dibujados con las hojas reales, el registro de
 * bloques y resultados con la forma del motor (`bloques/resumen/ejemplosDeResumen.ts`), sin backend.
 *
 * Se abre con `vite` en `/src/features/dashboard/tablero/arnes/resumen.html`. Dirección: `?caso=brecha2` (o `brecha4`,
 * `brecha5`, `salto`, `salto2`), `?reparto=grafico` (o `ambos`, `tabla`) y `?modo=editor`.
 */

import { StrictMode, type CSSProperties, type ReactNode } from "react";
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
import { esReparto } from "../bloques/comparado/reparto/reparto";
import { BrechaEntreGrupos } from "../bloques/resumen/BrechaEntreGrupos";
import { brechaCruda, CINCO_GRUPOS, CUATRO_GRUPOS, DOS_GRUPOS, PREGUNTAS, saltoCrudo } from "../bloques/resumen/ejemplosDeResumen";
import { componenteDe } from "../bloques/registro";
import { CATALOGO_DE_RESUMENES } from "../modelo/catalogo";
import type { ModoDeVista } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Consulta, Resultado } from "../modelo/tipos";
import { contextoDelArnes } from "./datosDelArnes";

const q = new URLSearchParams(window.location.search);
const caso = q.get("caso") ?? "brecha2";
const pedido = q.get("reparto");
const reparto = esReparto(pedido) ? pedido : null;
const modo: ModoDeVista = q.get("modo") === "editor" ? "editor" : "lector";

const norm = (x: unknown): Resultado => {
  const r = normalizarResultado(x);
  if (!r) throw new Error("resultado vacío");
  return r;
};

function bloque(id: string, resumen: "brecha" | "salto", consulta: Partial<Consulta>, titulo: string): Bloque {
  const e = CATALOGO_DE_RESUMENES[resumen];
  return {
    id,
    tipo: e.tipo,
    posicion: { col: 0, fila: 0, ancho: e.ancho, alto: e.alto },
    consulta: { medida: e.medida, variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...consulta },
    aspecto: { titulo },
    interaccion: {},
    animacion: {},
  };
}

const contexto = contextoDelArnes(modo, {});

function Celda({ titulo, ancho, alto, children }: { titulo: string; ancho: number; alto: number; children: ReactNode }) {
  return (
    <figure className="arnes-escena">
      <figcaption>{titulo}</figcaption>
      <div className="tb-pagina" data-modo={modo} data-movimiento="reducido" style={{ width: ancho }}>
        <div className="tb-celda" style={{ width: ancho, height: alto, "--tb-alto-px": `${alto}px`, "--tb-alto-min": `${alto}px`, display: "flex" } as CSSProperties}>
          {children}
        </div>
      </div>
    </figure>
  );
}

function Dibujo({ b, r }: { b: Bloque; r: Resultado }) {
  const C = componenteDe(b.tipo);
  return <C bloque={b} carga={{ estado: "listo", resultado: r }} contexto={contexto} resaltado={null} />;
}

function Brecha({ grupos, nombre }: { grupos: typeof DOS_GRUPOS; nombre: string }) {
  const b = bloque(`brecha-${grupos.length}`, "brecha", { variables: PREGUNTAS.map((p) => p[0]), cruce: "SEG", brecha: true }, `Satisfacción con los servicios, por ${nombre}`);
  const r = norm(brechaCruda(grupos));
  const conReparto = (ancho: number, alto: number, titulo: string) => (
    <Celda titulo={titulo} ancho={ancho} alto={alto}>
      {reparto ? <BrechaEntreGrupos bloque={b} carga={{ estado: "listo", resultado: r }} contexto={contexto} resaltado={null} reparto={reparto} /> : <Dibujo b={b} r={r} />}
    </Celda>
  );
  return (
    <div className="arnes-escenas">
      {conReparto(1140, 600, `Todo el ancho, ${grupos.length} grupos`)}
      {conReparto(380, 760, `Un tercio, ${grupos.length} grupos`)}
      {conReparto(740, 600, `Dos tercios, ${grupos.length} grupos`)}
    </div>
  );
}

function Salto({ conGrupos }: { conGrupos: boolean }) {
  const b = bloque("salto", "salto", { medida: conGrupos ? "cruce" : "frecuencia", variables: ["P20"], cruce: conGrupos ? "SEXO" : null, salto: { subpregunta: "P21", habilita: ["1"] } }, `Uso de la posta médica y motivo de la visita${conGrupos ? ", por sexo" : ""}`);
  const r = norm(saltoCrudo(conGrupos ? DOS_GRUPOS : null));
  return (
    <div className="arnes-escenas">
      <Celda titulo={`Todo el ancho${conGrupos ? ", 2 grupos" : ""}`} ancho={1140} alto={conGrupos ? 560 : 470}>
        <Dibujo b={b} r={r} />
      </Celda>
      <Celda titulo={`Un tercio${conGrupos ? ", 2 grupos" : ""}`} ancho={380} alto={conGrupos ? 820 : 640}>
        <Dibujo b={b} r={r} />
      </Celda>
    </div>
  );
}

function Caso() {
  if (caso === "brecha4") return <Brecha grupos={CUATRO_GRUPOS} nombre="zona" />;
  if (caso === "brecha5") return <Brecha grupos={CINCO_GRUPOS} nombre="zona" />;
  if (caso === "salto") return <Salto conGrupos={false} />;
  if (caso === "salto2") return <Salto conGrupos />;
  return <Brecha grupos={DOS_GRUPOS} nombre="sexo" />;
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

// Piezas con marco propio (port de `bloqueC()` y de las ramas `casos`, `lista` y `eqv` de `pieza()`).
// "Se cumple alguna/todas" entrega una condición: hexágono grande con sus condiciones adentro. "Según el caso", la
// suma o el promedio de varios valores y las equivalencias entregan un valor: marco redondeado con un panel por fila.
import type { ReactNode } from "react";
import type { Nodo, Ruta } from "../tipos";
import { useLienzo } from "./contexto";
import { Cifra } from "./Controles";
import { Lista, Multiple } from "./Desplegable";
import { opcionesCampo, opcionesDeNodo, opcionesPreguntas } from "./opciones";
import { Asa, Forma, Quitar, Slot, useClases } from "./Pieza";
import { faltanOpciones, unaPorOpcion } from "./equivalencias";

const Vacio = () => <span className="req__con req__con--vacio" aria-hidden="true" />;

export function Grupo({ nodo: n, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const { clave, extra } = useClases(n, ruta);
  const items = n.items ?? [];
  const todas = n.k === "y";
  return (
    <div className={`pz pz--grupo c-unir ${extra}`.trim()} data-silueta="grupo" data-camino={clave} role="group" aria-label={todas ? "Se cumplen todas" : "Se cumple alguna"}>
      <Forma />
      <div className="grupo__cab">
        <Asa ruta={ruta} />
        <span>Se {todas ? "cumplen" : "cumple"}</span>
        <span className="segm segm--mini segm--c" role="group" aria-label="Cuántas condiciones deben cumplirse">
          <button type="button" aria-pressed={!todas} onClick={() => L.acciones.poner([...ruta, "k"], "o")}>alguna</button>
          <button type="button" aria-pressed={todas} onClick={() => L.acciones.poner([...ruta, "k"], "y")}>todas</button>
        </span>
        <Quitar ruta={ruta} />
      </div>
      {items.map((it, i) => (
        <div className="grupo__fila" key={i}>
          {i ? <span className="req__con req__con--texto">{n.k}</span> : <Vacio />}
          <Slot nodo={it} ruta={[...ruta, "items", i]} forma="condicion" rot="condición" />
        </div>
      ))}
      <div className="grupo__fila">
        <Vacio />
        <button type="button" className="hueco hueco--bool grupo__mas" data-silueta="hueco-condicion" data-mas={clave}
          onClick={() => L.acciones.agregarFila(ruta, "items", null, true)}>
          <Forma /><span>+ condición</span>
        </button>
      </div>
    </div>
  );
}

function MarcoValor({ nodo, ruta, clase, etiqueta, cabecera, pie, children }: {
  nodo: Nodo; ruta: Ruta; clase: string; etiqueta: string; cabecera: ReactNode; pie: ReactNode; children: ReactNode;
}) {
  const L = useLienzo();
  const { clave, extra } = useClases(nodo, ruta);
  const cat = L.modelo.PIEZAS[nodo.k]?.categoria ?? "decidir";
  return (
    <div className={`pz pz--c pz--casos ${clase} c-${cat} ${extra}`.trim()} data-silueta="marco-valor" data-camino={clave} role="group" aria-label={etiqueta}>
      <Forma />
      <div className="c__cab"><Asa ruta={ruta} />{cabecera}<Quitar ruta={ruta} /></div>
      <div className="c__boca">{children}</div>
      <div className="c__pie">{pie}</div>
    </div>
  );
}

function Fantasma({ texto, onClick, atributos }: { texto: string; onClick: () => void; atributos?: Record<string, string> }) {
  return (
    <button type="button" className="requisito fantasma fantasma--panel" data-silueta="fantasma-panel" onClick={onClick} {...atributos}>
      <Forma /><span>{texto}</span>
    </button>
  );
}

export function Casos({ nodo: n, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const casos = n.casos ?? [];
  return (
    <MarcoValor nodo={n} ruta={ruta} clase="" etiqueta="Según el caso" cabecera={<span>Según el caso</span>}
      pie={<><span>en otro caso, el resultado es</span><Slot nodo={n.sino} ruta={[...ruta, "sino"]} forma="valor" /></>}>
      {casos.map((cs, i) => (
        <div className="requisito requisito--caso" data-silueta="panel" key={i}>
          <Forma />
          <span className="req__con">{i ? "si no, si" : "si"}</span>
          <Slot nodo={cs.c} ruta={[...ruta, "casos", i, "c"]} forma="condicion" />
          <span className="caso__vale"><span>el resultado es</span><Slot nodo={cs.v} ruta={[...ruta, "casos", i, "v"]} forma="valor" /></span>
          {casos.length > 1 && <Quitar clase="pz__x req__x" etiqueta={`Quitar el caso ${i + 1}`} onQuitar={() => L.acciones.quitarFila(ruta, "casos", i)} />}
        </div>
      ))}
      <Fantasma texto="+ Agregar otro caso" atributos={{ "data-caso": "" }} onClick={() => L.acciones.agregarFila(ruta, "casos", { c: null, v: null })} />
    </MarcoValor>
  );
}

export function ListaValores({ nodo: n, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const items = n.items ?? [];
  const sp = L.modelo.PIEZAS[n.k];
  const frase = sp.frase ?? { cabecera: sp.nombre, con: "y" };
  return (
    <MarcoValor nodo={n} ruta={ruta} clase="pz--lista" etiqueta={L.modelo.PIEZAS[n.k].nombre}
      cabecera={<span>{frase.cabecera}</span>} pie={null}>
      {items.map((it, i) => (
        <div className="requisito requisito--caso" data-silueta="panel" key={i}>
          <Forma />
          <span className="req__con">{i ? frase.con : ""}</span>
          <Slot nodo={it} ruta={[...ruta, "items", i]} forma="valor" rot="valor" />
          {items.length > 2 && <Quitar clase="pz__x req__x" etiqueta={`Quitar el valor ${i + 1}`} onQuitar={() => L.acciones.quitarFila(ruta, "items", i)} />}
        </div>
      ))}
      <Fantasma texto="+ Agregar valor" onClick={() => L.acciones.agregarFila(ruta, "items", null, true)} />
      {frase.pie ? (
        <div className="requisito requisito--caso" data-silueta="panel">
          <Forma />
          <span className="req__con">{frase.pie}</span>
          <Slot nodo={n.a} ruta={[...ruta, "a"]} forma="valor" rot="valor" />
        </div>
      ) : null}
    </MarcoValor>
  );
}

export function Equivalencias({ nodo: n, ruta }: { nodo: Nodo; ruta: Ruta }) {
  const L = useLienzo();
  const { ctx } = L;
  const eq = n.eq ?? [];
  const opciones = opcionesDeNodo(n, ctx);
  const cabecera = n.k === "equivale"
    ? <><span>el puntaje de</span><Lista ruta={ruta} campo="p1" opciones={opcionesCampo("p1", n, ctx)} valor={n.p1} etiqueta="Pregunta" /></>
    : <><span>{n.k === "promedio" ? "el promedio de" : "la suma de"}</span><Multiple ruta={ruta} campo="ps" opciones={opcionesPreguntas(n, ctx)} valores={n.ps ?? []} etiqueta="Preguntas" union=", " /></>;
  const pie = (
    <>
      <span>las demás respuestas</span>
      <span className="segm segm--mini" role="group" aria-label="Las demás respuestas">
        <button type="button" aria-pressed={n.resto === "no"} onClick={() => L.acciones.poner([...ruta, "resto"], "no")}>no cuentan</button>
        <button type="button" aria-pressed={n.resto === "cero"} onClick={() => L.acciones.poner([...ruta, "resto"], "cero")}>valen 0</button>
      </span>
    </>
  );
  return (
    <MarcoValor nodo={n} ruta={ruta} clase="pz--eqv" etiqueta={L.modelo.PIEZAS[n.k].nombre} cabecera={cabecera} pie={pie}>
      {eq.map((e, i) => (
        <div className="requisito requisito--caso eqv__fila" data-silueta="panel" key={i}>
          <Forma />
          <span className="req__con">si la respuesta es</span>
          <Multiple ruta={[...ruta, "eq", i]} campo="ops" opciones={opciones} valores={e.ops} etiqueta={`Categorías de la equivalencia ${i + 1}`} union=" o " />
          <span className="caso__vale"><span>equivale a</span><Cifra ruta={[...ruta, "eq", i, "v"]} valor={e.v} etiqueta={`Valor de la equivalencia ${i + 1}`} /></span>
          {eq.length > 1 && <Quitar clase="pz__x req__x" etiqueta={`Quitar la equivalencia ${i + 1}`} onQuitar={() => L.acciones.quitarFila(ruta, "eq", i)} />}
        </div>
      ))}
      <div className="eqv__acciones">
        <Fantasma texto="+ Agregar equivalencia" onClick={() => L.acciones.agregarFila(ruta, "eq", { ops: [], v: 0 })} />
        {/* H27: una escala de 5 puntos no se arma de a una; cada opción entra con su código como valor. */}
        {faltanOpciones(opciones, eq) ? (
          <Fantasma texto="+ Una por cada opción" atributos={{ "data-una-por-opcion": "", "aria-label": "Agregar una equivalencia por cada opción" }}
            onClick={() => L.acciones.poner([...ruta, "eq"], unaPorOpcion(opciones, eq))} />
        ) : null}
      </div>
    </MarcoValor>
  );
}

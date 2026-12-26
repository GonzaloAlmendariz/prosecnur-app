// Pila de requisitos (port de `requisitos()`, `pilaRaiz()` y de los lienzos de `renderFicha()` del prototipo).
// Un requisito es un bloque con muesca arriba y lengüeta abajo: lo único que se apila. "+ Agregar requisito" tiene la
// misma silueta (muesca, sin lengüeta). Los requisitos se unen con "y", de solo lectura.
import type { ReactNode } from "react";
import { X } from "../../../../../vendor/lucide-react";
import type { Nodo, Ruta } from "../tipos";
import { claveDe } from "./arbol";
import { useLienzo } from "./contexto";
import { Grupo } from "./Marcos";
import { Forma, Pieza, Slot } from "./Pieza";

function Requisitos({ nodo, ruta, raiz }: { nodo: Nodo | null | undefined; ruta: Ruta; raiz: boolean }) {
  const L = useLienzo();
  const esLista = !!nodo && nodo.k === "y";
  const filas: [Nodo | null, Ruta][] = esLista ? (nodo.items ?? []).map((it, i) => [it, [...ruta, "items", i]]) : [[nodo ?? null, ruta]];
  const total = filas.length;
  const ins = (lado: "arriba" | "abajo", i: number) => {
    let accion: (() => void) | null = null;
    if (esLista) accion = () => L.acciones.insertarFila(ruta, "items", lado === "arriba" ? i : i + 1);
    else if (raiz && nodo) accion = lado === "arriba" ? L.acciones.requisitoAntes : L.acciones.agregarRequisito;
    if (!accion) return null;
    return (
      <button type="button" className={`ins ins--${lado}`} aria-label={`Insertar un requisito ${lado === "arriba" ? "antes" : "después"} del ${i + 1}`} onClick={accion}>+</button>
    );
  };
  return (
    <>
      {filas.map(([it, p], i) => (
        <div className="req-fila" key={i}>
          {ins("arriba", i)}
          <div className="requisito" data-silueta="bloque" data-camino-req={claveDe(p)} tabIndex={-1} role="group"
            aria-label={`Requisito ${i + 1}${esLista ? ` de ${total}` : ""}`}>
            <Forma />
            {i ? <span className="req__con req__con--texto">y</span> : <span className="req__con req__con--vacio" aria-hidden="true" />}
            {it && (it.k === "y" || it.k === "o") ? <Grupo nodo={it} ruta={p} /> : <Slot nodo={it} ruta={p} forma="condicion" rot="condición" />}
          </div>
          {ins("abajo", i)}
        </div>
      ))}
      {nodo && (esLista || raiz) && (
        <button type="button" className="requisito fantasma" data-silueta="fantasma" {...(esLista ? { "data-mas": claveDe(ruta) } : { "data-franja": "despues" })}
          onClick={() => (esLista ? L.acciones.agregarFila(ruta, "items", null, true) : L.acciones.agregarRequisito())}>
          <Forma /><span>+ Agregar requisito</span>
        </button>
      )}
    </>
  );
}

function PilaRaiz({ clave, rotulo, nodo, extra }: { clave: "regla" | "cuando"; rotulo: string; nodo: Nodo | null | undefined; extra?: ReactNode }) {
  return (
    <div className="pila-bloques">
      <div className="sombrero" data-silueta="sombrero"><Forma /><span>{rotulo}</span>{extra}</div>
      <Requisitos nodo={nodo} ruta={[clave]} raiz={clave === "regla"} />
    </div>
  );
}

export function LienzoRestriccion({ exigir, onExigir }: { exigir: boolean; onExigir: (si: boolean) => void }) {
  const { raices } = useLienzo();
  const regla = raices.regla ?? null;
  const cond = !!regla && (exigir || !!raices.cuando);
  return (
    <>
      <PilaRaiz clave="regla" rotulo="Se acepta la respuesta si" nodo={regla} />
      {!regla && <p className="vacio-guia">Arrastrar una condición de la paleta al espacio, o elegir el espacio y luego el bloque.</p>}
      {regla && (cond ? (
        <div className="pila-cuando">
          {/* La × va dentro de la cabecera, en su misma fila: a 20 px del borde, como el rótulo del otro lado. */}
          <PilaRaiz clave="cuando" rotulo="Se exige solo cuando" nodo={raices.cuando} extra={
            <button type="button" className="pila-cuando__x" aria-label="Quitar la condición de cuándo se exige" onClick={() => onExigir(false)}>
              <X aria-hidden="true" />
            </button>
          } />
        </div>
      ) : (
        <button type="button" className="sombrero sombrero--fantasma" data-silueta="sombrero-fantasma" data-exigir="" onClick={() => onExigir(true)}>
          <Forma /><span>+ Exigir con condición</span>
        </button>
      ))}
    </>
  );
}

export function LienzoCalculo({ nombre }: { nombre: string }) {
  const { raices, modelo } = useLienzo();
  const expr = raices.expr ?? null;
  const sp = expr ? modelo.PIEZAS[expr.k] : null;
  return (
    <div className="pila-bloques pila-calc">
      <div className="sombrero sombrero--pestana" data-silueta="sombrero-plano"><Forma /><span>Resultado de {nombre}</span></div>
      <div className="req-fila">
        {expr && sp && (sp.casos || sp.eqv || sp.lista) ? (
          <Pieza nodo={expr} ruta={["expr"]} />
        ) : (
          <div className="requisito requisito--valor" data-silueta="marco-valor">
            <Forma />
            <Slot nodo={expr} ruta={["expr"]} forma="valor" rot="valor" />
          </div>
        )}
      </div>
    </div>
  );
}

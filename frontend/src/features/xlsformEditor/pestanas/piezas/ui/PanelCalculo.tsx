// Una pieza de pregunta que apunta a un cálculo lo dice ("fx cálculo") y abre un panel anclado con su nombre, su
// fórmula leída y la expresión XLSForm, más "Abrir en Cálculos" (2026-12-04, punto 2 de Gonzalo: "la respuesta es menor
// o igual que [fx total]" tiene que dejar ver de qué está hecho el total y dónde vive).
//
// No usa `usePanelDireccionable`: el panel es una capa efímera anclada a una pieza del lienzo, y el lienzo a medio
// armar no tiene dirección propia (una URL no puede reabrirlo sobre la misma pieza). El destino que sí es una dirección,
// el cálculo en su pestaña, se alcanza con "Abrir en Cálculos", que navega con `pestana=calculos&foco=<nombre>`.
// La capa es la primitiva `Popover` del kit (no modal, anclada, con clic fuera): un rol de diálogo escrito a mano
// rompía el ratchet de `components/dialogsDelKit.contract.test.ts`.
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Popover } from "../../../../../components/Popover";
import { ArrowRight, X } from "../../../../../vendor/lucide-react";
import type { BuilderStructure } from "../../../types";
import { contextoDesdeFormulario, type CatalogoOpciones } from "../contextoFormulario";
import type { ApiModelo } from "../tipos";
import { situar, TipoIcono } from "./Desplegable";
import { tonoTipo } from "./opciones";

/** Lo que el panel necesita del formulario y adónde lleva "Abrir en Cálculos". Sin este contexto la marca no abre nada. */
export type AccesoCalculos = {
  structure: BuilderStructure | null;
  catalogs: CatalogoOpciones;
  raiz?: string | null;
  abrir: (nombre: string) => void;
};

export const CalculosContexto = createContext<AccesoCalculos | null>(null);

export const esCalculo = (tipo: string | undefined): boolean => tipo === "calculate" || tipo === "calc";

/** Datos del panel: nombre, enunciado, fórmula y su lectura con el lector de piezas. */
export type FichaCalculo = { nombre: string; enunciado: string; formula: string; lectura: string | null };

export function fichaCalculo(acceso: Pick<AccesoCalculos, "structure" | "catalogs" | "raiz">, modelo: ApiModelo, nombre: string): FichaCalculo | null {
  const fila = acceso.structure?.outline.find((n) => n.name === nombre);
  if (!fila) return null;
  const ctx = contextoDesdeFormulario(acceso.structure, fila, acceso.catalogs, "calculo", acceso.raiz);
  const formula = (fila.calculation ?? "").trim();
  const nodo = formula ? modelo.deXlsform(formula, ctx) : null;
  const lectura = nodo ? modelo.leer(nodo, ctx) : null;
  return { nombre, enunciado: ctx.actual.enunciado, formula, lectura: lectura?.trim() ? lectura : null };
}

/** La marca "fx cálculo" de la pieza. Con el contexto del formulario es un botón que abre el panel. */
export function MarcaCalculo({ nombre, modelo, inerte }: { nombre: string; modelo: ApiModelo; inerte: boolean }) {
  const acceso = useContext(CalculosContexto);
  const btn = useRef<HTMLButtonElement | null>(null);
  const [abierto, setAbierto] = useState(false);
  // La ficha se lee al abrir y se conserva durante la salida animada del Popover.
  const [ficha, setFicha] = useState<FichaCalculo | null>(null);
  const contenido = <><TipoIcono tipo="calculate" /><span>cálculo</span></>;
  if (!acceso || inerte) return <span className="marca-calculo" style={{ "--t": tonoTipo("calculate") } as CSSProperties}>{contenido}</span>;
  const cerrar = (volver: boolean) => { setAbierto(false); if (volver) btn.current?.focus(); };
  return (
    // El Popover pone `aria-expanded`, `aria-haspopup` y el clic que abre y cierra; el clic fuera lo cierra.
    <Popover
      open={abierto}
      onOpenChange={(v) => { if (v) setFicha(fichaCalculo(acceso, modelo, nombre)); setAbierto(v); }}
      className="armador-ambito"
      maxWidth={388}
      ariaLabel={`Cálculo ${ficha?.enunciado ?? nombre}`}
      posicionar={(panel, disparador) => { situar(panel, disparador); }}
      trigger={
        <button ref={(n) => { btn.current = n; }} type="button" className="marca-calculo marca-calculo--btn"
          style={{ "--t": tonoTipo("calculate") } as CSSProperties} aria-label={`Ver el cálculo ${nombre}`} data-marca-calculo={nombre}>
          {contenido}
        </button>
      }
    >
      <PanelCalculo ficha={ficha} acceso={acceso} nombre={nombre} onCerrar={cerrar} />
    </Popover>
  );
}

type PropsPanel = { ficha: FichaCalculo | null; acceso: AccesoCalculos; nombre: string; onCerrar: (volver: boolean) => void };

/** Contenido del panel. El foco entra en "Abrir en Cálculos" al abrir. */
export function PanelCalculo({ ficha, acceso, nombre, onCerrar }: PropsPanel) {
  const capa = useRef<HTMLDivElement>(null);
  useEffect(() => { capa.current?.querySelector<HTMLElement>("[data-abrir-calculo]")?.focus(); }, []);
  // Escape cierra y devuelve el foco a la marca; Tab da la vuelta dentro del panel. Teclas y clics no siguen al lienzo
  // (el portal los propaga por el árbol de React): con Escape soltaría la pieza elegida y un clic la elegiría.
  const teclado = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); onCerrar(true); return; }
    if (e.key !== "Tab") return;
    const focos = Array.from(capa.current?.querySelectorAll<HTMLElement>("button") ?? []);
    if (!focos.length) return;
    const i = focos.indexOf(document.activeElement as HTMLElement);
    const j = e.shiftKey ? (i <= 0 ? focos.length - 1 : i - 1) : (i === focos.length - 1 ? 0 : i + 1);
    e.preventDefault();
    focos[j]?.focus();
  };
  const titulo = ficha ? ficha.enunciado : nombre;
  return (
    // El marco (borde, sombra, relleno) es del Popover: el panel no suma el suyo.
    <div ref={capa} className="panel-calculo" style={{ padding: 0 }} onKeyDown={teclado} onClick={(e) => e.stopPropagation()} data-panel-calculo={nombre}>
      <div className="panel-calculo__cab">
        <TipoIcono tipo="calculate" />
        <div className="panel-calculo__nombre">
          <span className="panel-calculo__rot">Cálculo</span>
          <strong>{titulo}</strong>
          {ficha && ficha.enunciado !== nombre ? <code>{nombre}</code> : null}
        </div>
        <button type="button" className="panel-calculo__x" aria-label="Cerrar" onClick={() => onCerrar(true)}><X aria-hidden="true" /></button>
      </div>
      {ficha ? (
        <>
          <p className="panel-calculo__lectura">
            {!ficha.formula ? "Sin fórmula: quedará vacío" : ficha.lectura ?? "Fórmula que el editor no traduce"}
          </p>
          {ficha.formula ? (
            <div className="xfp-codigo-xls panel-calculo__codigo">
              <span className="xfp-codigo-xls__rot">Expresión en XLSForm</span>
              <code>{ficha.formula}</code>
            </div>
          ) : null}
        </>
      ) : <p className="panel-calculo__lectura">No hay un cálculo llamado {nombre} en el formulario.</p>}
      <div className="panel-calculo__pie">
        <button type="button" className="btn btn--listo" data-abrir-calculo="" onClick={() => { onCerrar(false); acceso.abrir(nombre); }}>
          Abrir en Cálculos<ArrowRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

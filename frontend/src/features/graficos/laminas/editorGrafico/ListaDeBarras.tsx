// La lista de variables de un gráfico, en el orden de la lámina: el enunciado como encabezado y una fila por barra, con
// su público, su pregunta y sus casos. Señalar una fila señala su barra en la lámina, y al revés. Un gráfico que cruza
// temas con públicos o ejes usa la tabla (TablaVariables.tsx).

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, MoreHorizontal, Plus, X } from "../../../../vendor/lucide-react";
import { Popover } from "../../../../components/Popover";
import { PulsoButton } from "../../../../components/PulsoButton";
import { textoPlano } from "../../textoPlano";
import { parseVarRef, type VarWithSource } from "../../useVariables";
import { CeldaDeBarra, casosDe } from "./CeldaDeBarra";
import { DistribucionDeBarra } from "./DistribucionDeBarra";
import type { BarraDibujada } from "./graficoEnEdicion";
import "./listaDeBarras.css";

export function ListaDeBarras({ etiqueta, ordenLamina, children, pie }: {
  etiqueta: string;
  /** Cómo ordena la lámina las filas cuando no es el orden de la lista: se dice encima y no se ofrece moverlas. */
  ordenLamina?: string | null;
  children: ReactNode;
  pie?: ReactNode;
}) {
  return (
    <div className="pulso-lb">
      {ordenLamina && <p className="pulso-tv-orden">{`Orden en la lámina: ${ordenLamina}`}</p>}
      <ul className="pulso-lb-lista" aria-label={etiqueta}>{children}</ul>
      {pie && <div className="pulso-lb-pie">{pie}</div>}
    </div>
  );
}

/** Un enunciado con una barra por público. */
export function EnunciadoConBarras({ titulo, acciones, children, pie }: { titulo: ReactNode; acciones: ReactNode; children: ReactNode; pie?: ReactNode }) {
  return (
    <li className="pulso-lb-enunciado">
      <div className="pulso-lb-cabeza">{titulo}{acciones}</div>
      <ul className="pulso-lb-barras">{children}</ul>
      {pie && <div className="pulso-lb-enunciado-pie">{pie}</div>}
    </li>
  );
}

/** Una fila: `clave` la une con su barra en la lámina. `is-sola` es la que lleva su propio enunciado. */
export function FilaDeBarra({ clave, sola = false, aviso = false, acciones, debajo, children }: {
  clave: string | null; sola?: boolean; aviso?: boolean; acciones?: ReactNode; debajo?: ReactNode; children: ReactNode;
}) {
  return (
    <li className={`pulso-lb-fila${sola ? " is-sola" : ""}`}>
      <CeldaDeBarra clave={clave} aviso={aviso} className="pulso-lb-celda">{children}</CeldaDeBarra>
      {acciones}
      {debajo}
    </li>
  );
}

type Leida = { refPregunta: string; variable: VarWithSource | undefined; barra?: BarraDibujada };

const casosDeLaBarra = ({ variable, barra }: Leida) => barra?.fila.n ?? variable?.n_non_empty;

/** Lo que se lee en la fila de un público: el público, su pregunta y sus casos. `conTexto` muestra además el enunciado de
    la pregunta: hace falta cuando no es el mismo en todos los públicos. */
export function BarraDePublico({ publico, conTexto = false, nota, ...leida }: Leida & { publico: string; conTexto?: boolean; nota?: ReactNode }) {
  const { variable, refPregunta } = leida;
  const propio = variable ? textoPlano(variable.label || variable.name) : "";
  const n = casosDeLaBarra(leida);
  return (
    <span className="pulso-lb-publico" title={propio || undefined}>
      <span className="pulso-lb-nombre">{publico}</span>
      <span className="pulso-lb-codigo">{variable ? parseVarRef(refPregunta).name : `${parseVarRef(refPregunta).name}, no está en la base`}</span>
      {typeof n === "number" && <span className="pulso-lb-casos" aria-label={casosDe(n)}>{casosDe(n)}</span>}
      {propio && conTexto && <span className="pulso-lb-otro">{propio}</span>}
      <DistribucionDeBarra barra={leida.barra} />
      {nota}
    </span>
  );
}

/** Lo que se lee en la fila de una pregunta que es una barra: su enunciado y, debajo, código, público y casos. */
export function BarraDePregunta({ texto, codigo, publico, casos, barra, nota }: { texto: string; codigo?: string; publico?: string; casos?: string; barra?: BarraDibujada; nota?: ReactNode }) {
  return (
    <span className="pulso-lb-pregunta">
      <span className="pulso-lb-texto">{texto}</span>
      {(codigo || publico || casos) && (
        <span className="pulso-lb-datos">
          {codigo && <span className="pulso-lb-codigo">{codigo}</span>}
          {publico && <span>{publico}</span>}
          {casos && <span className="pulso-lb-casos">{casos}</span>}
        </span>
      )}
      <DistribucionDeBarra barra={barra} />
      {nota}
    </span>
  );
}

export type AccionDeFila = { rotulo: string; icono: ReactNode; onElegir: () => void; deshabilitada?: boolean };

/** Las acciones de una fila, un enunciado o un bloque, en un menú. */
export function MenuDeFila({ nombre, acciones }: { nombre: string; acciones: readonly AccionDeFila[] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <Popover open={abierto} onOpenChange={setAbierto} align="end" ariaLabel={`Acciones de ${nombre}`} enfocarPanel
      trigger={(
        <PulsoButton variant="icon" tone="quiet" size="sm" className="pulso-lb-acciones" aria-haspopup="menu" aria-expanded={abierto} aria-label={`Acciones de ${nombre}`}>
          <MoreHorizontal aria-hidden="true" />
        </PulsoButton>
      )}>
      <div role="menu" className="pulso-lb-menu">
        {acciones.map((a) => (
          <button key={a.rotulo} type="button" role="menuitem" disabled={a.deshabilitada} onClick={() => { setAbierto(false); a.onElegir(); }}>
            {a.icono}{a.rotulo}
          </button>
        ))}
      </div>
    </Popover>
  );
}

/** Suma a la tabla la columna de un público que todavía no se usa. */
export function AgregarPublico({ publicos, onAgregar }: { publicos: readonly { id: string; nombre: string }[]; onAgregar: (id: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  if (!publicos.length) return null;
  return (
    <Popover open={abierto} onOpenChange={setAbierto} align="start" ariaLabel="Agregar público" enfocarPanel
      trigger={<PulsoButton variant="secondary" size="sm" aria-haspopup="menu" aria-expanded={abierto}><Plus aria-hidden="true" /> Agregar público</PulsoButton>}>
      <div role="menu" className="pulso-lb-menu">
        {publicos.map((p) => <button key={p.id} type="button" role="menuitem" onClick={() => { setAbierto(false); onAgregar(p.id); }}>{p.nombre}</button>)}
      </div>
    </Popover>
  );
}

/** Subir, bajar y quitar. Con un solo elemento, o si la lámina los ordena sola, no hay orden que cambiar. */
export function accionesDeOrden({ i, total, onMover, onQuitar, quitar = "Quitar" }: { i: number; total: number; onMover?: (d: -1 | 1) => void; onQuitar: () => void; quitar?: string }): AccionDeFila[] {
  return [
    ...(total > 1 && onMover ? [
      { rotulo: "Subir", icono: <ArrowUp size={14} aria-hidden="true" />, onElegir: () => onMover(-1), deshabilitada: i === 0 },
      { rotulo: "Bajar", icono: <ArrowDown size={14} aria-hidden="true" />, onElegir: () => onMover(1), deshabilitada: i === total - 1 },
    ] : []),
    { rotulo: quitar, icono: <X size={14} aria-hidden="true" />, onElegir: onQuitar },
  ];
}

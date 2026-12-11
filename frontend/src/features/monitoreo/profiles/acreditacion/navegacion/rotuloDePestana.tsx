import { createContext, useContext, type ReactNode } from "react";

/**
 * El rótulo «SECCIÓN · GRUPO · Pestaña» ya no ocupa una fila propia (estándar
 * §2a-bis, Gonzalo: «esta sección ocupa toda una fila de forma innecesaria y se
 * ve fuera»). Va en el encabezado de la primera tarjeta de la pestaña, con los
 * chips de contexto y el selector de sub-vistas a la derecha. La página lo
 * publica por contexto; solo la tarjeta marcada `primera` lo lee.
 */
export type RotuloDePestana = {
  antetitulo: string;
  /** El nombre de la pestaña, como título debajo del antetítulo (N1, 09-12). */
  titulo?: string;
  /** Una línea con lo que se resuelve en la pestaña, cuando su nombre no basta (M11 del mapa). */
  bajada?: string;
  chips: readonly string[];
  control?: ReactNode;
};

export const RotuloDePestanaContexto = createContext<RotuloDePestana | null>(null);

/**
 * Antetítulo pequeño y el nombre de la pestaña como título, la misma forma que
 * Telefónico y Territorial (N1, 09-12). Antes era una miga en versalitas rojas
 * ("INSUMOS › PÚBLICOS") sin título.
 */
function CopiaDelRotulo({ rotulo }: { rotulo: RotuloDePestana }) {
  if (!rotulo.titulo) return <span className="acr-av-antetitulo acr-enc-rotulo">{rotulo.antetitulo}</span>;
  return (
    <span className="acr-enc-rotulo-copia">
      <small>{rotulo.antetitulo}</small>
      <h2>{rotulo.titulo}</h2>
      {rotulo.bajada ? <p className="acr-enc-bajada">{rotulo.bajada}</p> : null}
    </span>
  );
}

/** Para una barra de herramientas que ya es la primera fila: el rótulo a su izquierda. */
export function RotuloEnBarra() {
  const rotulo = useContext(RotuloDePestanaContexto);
  if (!rotulo) return null;
  return (
    <span className="acr-enc-barra">
      <CopiaDelRotulo rotulo={rotulo} />
      {rotulo.control}
      {rotulo.chips.map((chip) => <span key={chip} className="acr-enc-chip">{chip}</span>)}
    </span>
  );
}

/**
 * La cabecera de una tarjeta que, si es la primera de la pestaña, lleva arriba
 * la línea del rótulo (antetítulo, chips y selector) y debajo su propio título
 * y acciones, sin cambiarlos.
 */
export function CabeceraDeTarjeta({
  primera = false,
  className,
  children,
}: {
  primera?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const contexto = useContext(RotuloDePestanaContexto);
  const rotulo = primera ? contexto : null;
  return (
    <header className={`acr-av-panel-cabecera${rotulo ? " is-con-rotulo" : ""}${className ? ` ${className}` : ""}`}>
      {rotulo ? (
        <div className="acr-enc-linea">
          <CopiaDelRotulo rotulo={rotulo} />
          {rotulo.control || rotulo.chips.length ? (
            <span className="acr-enc-derecha">
              {rotulo.control}
              {rotulo.chips.map((chip) => <span key={chip} className="acr-enc-chip">{chip}</span>)}
            </span>
          ) : null}
        </div>
      ) : null}
      {children}
    </header>
  );
}

import { EstadoChip } from "../../../../../components/EstadoChip";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { useIrA } from "../../../core/useIrA";
import { rotuloDeTemas, type TemaDelCorte } from "./temasModelo";
import type { EstadoDeTemas } from "./useTemasDelCorte";
import "./temasDelCorte.css";

/** La lectura del corte en la cabecera de Entregas: completo, y cuántos temas quedan por revisar. */
export function LecturaDeTemas({ estado }: { estado: EstadoDeTemas }) {
  const abiertos = abiertosDe(estado);
  if (abiertos == null) return <><EstadoChip label="Corte completo" tone="success" /> {estado.error ? "Sin contar los temas por revisar." : "Contando los temas por revisar."}</>;
  return abiertos.length
    ? <EstadoChip label={`Corte completo, ${rotuloDeTemas(abiertos.length)}`} tone="warn" />
    : <><EstadoChip label="Corte completo" tone="success" /> Sin temas por revisar.</>;
}

function abiertosDe({ temas, revisados }: EstadoDeTemas): TemaDelCorte[] | null {
  return temas?.filter((tema) => !revisados.includes(tema.clave)) ?? null;
}

/**
 * Los temas que el corte deja abiertos, con su número y el acceso a la vista donde se revisan. No impide generar: quien
 * entrega decide. Un tema marcado como revisado no vuelve a salir en ese corte, y desde aquí se puede reabrir.
 */
export function TemasDelCorte({ estado }: { estado: EstadoDeTemas }) {
  const irA = useIrA();
  const abiertos = abiertosDe(estado);
  if (estado.error) {
    return (
      <div className="mon-temas-error" role="alert">
        <span>{estado.error}</span>
        <PulsoButton variant="secondary" size="sm" onClick={estado.reintentar}>Reintentar</PulsoButton>
      </div>
    );
  }
  const revisados = (estado.temas ?? []).filter((tema) => estado.revisados.includes(tema.clave));
  if (!abiertos?.length && !revisados.length) return null;
  return (
    <div className="mon-temas">
      {abiertos?.length ? (
        <ul className="mon-temas-lista" aria-label="Temas por revisar">
          {abiertos.map((tema) => (
            <li key={tema.clave}>
              {tema.destino
                ? <PulsoButton variant="link" size="sm" onClick={() => tema.destino && irA(tema.destino.seccion, tema.destino.pestana)}>{tema.rotulo}</PulsoButton>
                : <span>{tema.rotulo}</span>}
              <b>{tema.cifra}</b>
              <PulsoButton variant="ghost" size="sm" aria-label={`Marcar como revisado: ${tema.rotulo}`} onClick={() => { void estado.marcar(tema.clave, true); }}>Marcar revisado</PulsoButton>
            </li>
          ))}
        </ul>
      ) : null}
      {revisados.length ? (
        <p className="mon-temas-revisados">
          <span>Revisados en este corte</span>
          {revisados.map((tema) => (
            <PulsoButton key={tema.clave} variant="link" size="sm" title="Volver a la lista de temas por revisar" onClick={() => { void estado.marcar(tema.clave, false); }}>{`${tema.rotulo} (${tema.cifra})`}</PulsoButton>
          ))}
        </p>
      ) : null}
    </div>
  );
}

import { useState } from "react";
import { Check, Loader2, Plus } from "../../../../../vendor/lucide-react";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { claveDeCodigo, NOTA_MAXIMA } from "./rondasModel";
import { marcadoDe, rondaDe, useMarcadosDeSupervisionStore } from "./marcadosDeSupervision";
import "./supervision.css";

/**
 * "Marcar para supervisar" / "Quitar de la supervisión" de un caso. La ronda
 * siguiente incluye a los marcados (decisión de Gonzalo, 2026-11-17). Lee el
 * store sin cargarlo: la vista que lo monta llama una vez a
 * `useMarcadosDeSupervision`.
 *
 * `compacto`: en una fila de tabla, el botón dice "Marcar" o "Marcado" y el
 * nombre completo de la acción va en su `aria-label`. En la ficha se puede
 * dejar una nota.
 */
export function MarcarParaSupervisar({ codigo, compacto = false }: { codigo: string; compacto?: boolean }) {
  const marcados = useMarcadosDeSupervisionStore((s) => s.marcados);
  const supervisados = useMarcadosDeSupervisionStore((s) => s.supervisados);
  const enCurso = useMarcadosDeSupervisionStore((s) => s.enCurso);
  const error = useMarcadosDeSupervisionStore((s) => s.error);
  const alternar = useMarcadosDeSupervisionStore((s) => s.alternar);
  const [nota, setNota] = useState({ codigo: "", texto: "" });
  const marcado = marcadoDe(marcados, codigo);
  const ocupado = enCurso.includes(claveDeCodigo(codigo));
  const accion = marcado ? "Quitar de la supervisión" : "Marcar para supervisar";
  const errorPropio = error && claveDeCodigo(error.codigo) === claveDeCodigo(codigo) ? error.texto : "";
  const notaActual = nota.codigo === codigo ? nota.texto : "";
  const pulsar = () => {
    void alternar(codigo, marcado || compacto ? undefined : notaActual.trim() || undefined).then(() => setNota({ codigo: "", texto: "" }));
  };
  const icono = ocupado ? <Loader2 size={13} className="pulso-spin" /> : marcado ? <Check size={13} /> : <Plus size={13} />;
  // Un caso que ya salió en una ronda no se vuelve a marcar: nunca se repite.
  const ronda = rondaDe(supervisados, codigo);
  if (ronda != null) {
    return compacto
      ? <span className="mon-sup-marcar-ronda" title={`Ya salió en la Ronda ${ronda}`}>Ronda {ronda}</span>
      : <p className="mon-sup-marcar-nota">En la Ronda {ronda}</p>;
  }

  if (compacto) {
    return (
      <button
        type="button"
        className={`mon-sup-marcar is-compacto${marcado ? " is-marcado" : ""}`}
        aria-pressed={Boolean(marcado)}
        aria-label={`${accion}: ${codigo}`}
        title={errorPropio || (marcado?.nota ? `${accion}. Nota: ${marcado.nota}` : accion)}
        disabled={ocupado}
        onClick={pulsar}
      >
        {icono}
        <span>{marcado ? "Marcado" : "Marcar"}</span>
      </button>
    );
  }

  return (
    <div className="mon-sup-marcar-ficha">
      {marcado ? (
        marcado.nota ? <p className="mon-sup-marcar-nota">"{marcado.nota}"</p> : null
      ) : (
        <label className="mon-sup-marcar-campo">
          <span>Nota</span>
          <input
            value={notaActual}
            maxLength={NOTA_MAXIMA}
            placeholder="Motivo de la sospecha (opcional)"
            onChange={(event) => setNota({ codigo, texto: event.currentTarget.value })}
          />
        </label>
      )}
      <button
        type="button"
        className={`mon-insumos-boton${marcado ? "" : " is-primario"}`}
        // N44: la principal de la ficha del caso, igual en Calidad y en Discrepancias (sin la caja genérica del panel).
        data-estilo-propio=""
        aria-pressed={Boolean(marcado)}
        disabled={ocupado}
        onClick={pulsar}
      >
        {icono}
        <span>{accion}</span>
      </button>
      {errorPropio ? <NotaDelModo tono="error" estado>{errorPropio}</NotaDelModo> : null}
    </div>
  );
}

import { useEffect, useId, useRef, useState } from "react";
import type { PreguntaAbierta } from "../../api/codificacion";
import { Dialog } from "../../components/Dialog";
import { FichaPregunta } from "../../components/procesamiento/FichaPregunta";
import { PulsoButton } from "../../components/PulsoButton";
import { textoPlano } from "../../lib/textoPlano";
import { Link2 } from "../../vendor/lucide-react";
import { esCerrada, recibePorDefecto, tipoDeFicha } from "./preguntas/modeloUnidades";

// Emparejar dos preguntas cuando no se sabe cuál recibe los códigos.
//
// Un texto con una pregunta cerrada no pasa por aquí: se empareja de inmediato, al soltarlo o al
// elegirlo en el selector. Este diálogo queda para las combinaciones ambiguas (una cerrada sobre un
// texto, dos del mismo tipo, una numérica sobre una cerrada) y pregunta una sola cosa: cuál de las dos
// recibe los códigos. La otra aporta las respuestas que se codifican.
//
// Lo demás se decide después en el inspector de la pareja: el modo de una pregunta de opción única
// (aquí se guarda el de siempre, codificar la pregunta original) y la opción "Otros" de una múltiple.
//
// Es el Dialog del kit (A10): se apila sobre el lateral de la ventana angosta, con su cabecera, Escape y foco de
// vuelta, sin capa ni z-index propios.

type Sentido = "recibe-destino" | "recibe-origen";

export type RelationResult = {
  parent: string;      // la pregunta que recibe los códigos
  child_col: string;   // la columna de la que aporta las respuestas
  modo_so?: "padre" | "hijo";
  dummy_col?: string;
};

function ficha(p: PreguntaAbierta) {
  const etiqueta = textoPlano(p.parent_label);
  return <FichaPregunta tipo={tipoDeFicha(p.tipo)} codigo={etiqueta ? p.parent : undefined} etiqueta={etiqueta || p.parent} />;
}

export function RelationDialog({
  source, target, onConfirm, onCancel,
}: {
  source: PreguntaAbierta;
  target: PreguntaAbierta;
  onConfirm: (result: RelationResult) => void;
  onCancel: () => void;
}) {
  // Por defecto recibe la cerrada si solo una lo es, se haya arrastrado en el sentido que sea; si no,
  // la pregunta sobre la que se soltó (o la que se eligió). Que reciba una de texto es posible, pero
  // entonces el motor le lee a esa pregunta la columna de la otra.
  const porDefecto: Sentido = recibePorDefecto(source, target) === "origen" ? "recibe-origen" : "recibe-destino";
  const [sentido, setSentido] = useState<Sentido>(porDefecto);
  const grupo = useId();
  // El foco vuelve a quien abrió el diálogo; se toma al montar, por si al cerrar ya no lo recuerda.
  const [retorno] = useState(() => ({
    current: typeof document !== "undefined" && document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : null,
  }));

  // Al abrir, el foco va a la opción elegida, no a la X: es lo que se decide aquí. En el cuadro siguiente, porque
  // abierto desde el lateral el foco que se pide antes lo retiene el lateral.
  const elegida = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const cuadro = requestAnimationFrame(() => elegida.current?.focus());
    return () => cancelAnimationFrame(cuadro);
  }, []);

  const recibe = sentido === "recibe-destino" ? target : source;
  const aporta = sentido === "recibe-destino" ? source : target;
  const columna = aporta.col_efectiva || aporta.parent;
  const listo = Boolean(recibe.parent && columna);

  function emparejar() {
    if (!listo) return;
    const resultado: RelationResult = { parent: recibe.parent, child_col: columna };
    if (recibe.tipo === "select_one") resultado.modo_so = "padre";
    onConfirm(resultado);
  }

  const recibeDestino = { valor: "recibe-destino" as Sentido, recibe: target, aporta: source };
  const recibeOrigen = { valor: "recibe-origen" as Sentido, recibe: source, aporta: target };
  // La opción por defecto va primero.
  const opciones = porDefecto === "recibe-origen" ? [recibeOrigen, recibeDestino] : [recibeDestino, recibeOrigen];

  return (
    <Dialog
      open
      onOpenChange={(abierto) => {
        if (!abierto) onCancel();
      }}
      title="Emparejar preguntas"
      subtitle="Elige cuál de las dos recibe los códigos. La otra aporta las respuestas que se codifican."
      icon={<Link2 size={18} />}
      size="md"
      flush
      cambiosSinGuardar={{ cantidad: sentido === porDefecto ? 0 : 1, guardar: emparejar, etiqueta: "Emparejar", puedeGuardar: listo }}
      returnFocusTo={retorno}
      className="pulso-preg-dialogo-sentido"
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={onCancel}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" disabled={!listo} onClick={emparejar}>
            Emparejar
          </PulsoButton>
        </>
      )}
    >
      <div className="pulso-preg-sentidos" role="radiogroup" aria-label="Pregunta que recibe los códigos">
        {opciones.map((opcion) => (
          <label key={opcion.valor} className="pulso-preg-sentido" data-elegido={sentido === opcion.valor ? "" : undefined}>
            <input
              type="radio"
              name={grupo}
              ref={sentido === opcion.valor ? elegida : undefined}
              checked={sentido === opcion.valor}
              onChange={() => setSentido(opcion.valor)}
            />
            <span className="pulso-preg-sentido-texto">
              <span className="pulso-preg-sentido-rotulo">Recibe los códigos</span>
              <span>{ficha(opcion.recibe)}</span>
              <span className="pulso-preg-sentido-rotulo">Aporta las respuestas</span>
              <span>{ficha(opcion.aporta)}</span>
            </span>
          </label>
        ))}
      </div>

      {/* La consecuencia que no se ve: qué columna lee el motor para la pregunta que recibe. */}
      {recibe.tipo === "text" ? (
        <p className="pulso-preg-sentido-nota" role="note">
          {recibe.parent} es una pregunta de texto: si recibe los códigos, se codifica con las respuestas de{" "}
          {aporta.parent} y deja de leerse su propio texto.
        </p>
      ) : esCerrada(recibe) ? null : (
        <p className="pulso-preg-sentido-nota" role="note">
          {recibe.parent} no es una pregunta cerrada: la pareja se guarda, pero {recibe.parent} se sigue codificando
          con sus propios valores.
        </p>
      )}
    </Dialog>
  );
}

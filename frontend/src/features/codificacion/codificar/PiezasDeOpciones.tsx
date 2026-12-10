// Piezas de las opciones de la pregunta en el panel de códigos de Codificar. Recodificar el texto de un "Otro" a las opciones
// que la pregunta ya tiene es lo primero que se hace con él, y no se descubría solo: las opciones iban mezcladas con
// los códigos nuevos y, si el texto no estaba unido a su pregunta, no aparecían. Aquí viven:
//
// - `UnirConSuPregunta`: un texto de "Otro" suelto dice de qué pregunta es, muestra sus opciones y se une a ella;
// - `CabeceraDeTramo`: separa "Opciones de la pregunta" de "Códigos nuevos", con la ayuda de la primera visita y la
//   sugerencia de pasar a su opción las respuestas que coinciden;
// - `CoincidenciaConOpcion`: la misma sugerencia junto a cada respuesta.

import { useId, useState } from "react";
import type { Grupo, PreguntaAbierta } from "../../../api/codificacion";
import { Alert } from "../../../components/Alert";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { formatoConteo } from "../../../lib/formatoNumero";
import { textoPlano } from "../../../lib/textoPlano";
import { ArrowRight, Link2, Plus } from "../../../vendor/lucide-react";
import { sinMarcadores } from "../sugerenciasModulo";
import { rotulosDeOpciones, type MadreDelOtro, type TramoDeCodigos } from "./opcionesDeLaPregunta";

/** Cuántas opciones se nombran antes de "y N más". */
const OPCIONES_A_LA_VISTA = 8;

function rotuloDePregunta(p: PreguntaAbierta): string {
  return sinMarcadores(textoPlano(p.parent_label ?? "")) || p.parent;
}

export type UnirConSuPreguntaProps = {
  madre: MadreDelOtro;
  /** Une el texto con la pregunta elegida; rechaza con el error del motor. */
  onUnir: (madre: PreguntaAbierta) => Promise<void>;
};

/**
 * El texto de un "Otro" que todavía no está unido a su pregunta cerrada. Sin unirlo, sus respuestas solo pueden ir a
 * códigos nuevos; unido, la pregunta trae sus opciones y cada respuesta que encaja en una vuelve a ella.
 */
export function UnirConSuPregunta({ madre, onUnir }: UnirConSuPreguntaProps) {
  const [elegida, setElegida] = useState(madre.sugerida?.parent ?? "");
  const [estado, setEstado] = useState<{ uniendo: boolean; error: string }>({ uniendo: false, error: "" });
  const idTitulo = useId();
  const pregunta = madre.opciones.find((p) => p.parent === elegida) ?? null;
  const rotulos = pregunta ? rotulosDeOpciones(pregunta) : [];
  const aLaVista = rotulos.slice(0, OPCIONES_A_LA_VISTA);
  const resto = rotulos.length - aLaVista.length;

  async function unir() {
    if (!pregunta) return;
    setEstado({ uniendo: true, error: "" });
    try {
      await onUnir(pregunta);
    } catch (e) {
      setEstado({ uniendo: false, error: (e as Error).message });
    }
  }

  return (
    <section className="pulso-cc-unir" aria-labelledby={idTitulo} data-audit-region="codificacion/unir-otro">
      <h3 id={idTitulo} className="pulso-cc-tramo-titulo">Opciones de la pregunta</h3>
      <p className="pulso-cc-unir-texto">
        {madre.sugerida
          ? <>Este texto es el "Otro" de <strong>{rotuloDePregunta(madre.sugerida)}</strong>. </>
          : <>Este texto es el "Otro" de una pregunta cerrada. </>}
        Únelo a esa pregunta para pasar cada respuesta a la opción que ya tiene; lo que no encaje en ninguna va a un código nuevo.
      </p>
      {aLaVista.length ? (
        <ul className="pulso-cc-unir-opciones" aria-label="Opciones de la pregunta elegida">
          {aLaVista.map((r, i) => (
            <li key={`${i}-${r}`}>{r}</li>
          ))}
          {resto > 0 ? <li className="pulso-cc-unir-mas">y {formatoConteo(resto)} más</li> : null}
        </ul>
      ) : null}
      <div className="pulso-cc-unir-acciones">
        <PulsoSelect
          size="sm"
          className="pulso-cc-unir-pregunta"
          value={elegida || undefined}
          onValueChange={setElegida}
          placeholder="Elegir la pregunta"
          ariaLabel='Pregunta de la que es el "Otro"'
          options={madre.opciones.map((p) => ({ value: p.parent, label: rotuloDePregunta(p), textValue: rotuloDePregunta(p) }))}
        />
        <PulsoButton variant="primary" size="sm" disabled={!pregunta || estado.uniendo} onClick={() => void unir()}>
          <Link2 size={14} aria-hidden="true" />
          {estado.uniendo ? "Uniendo" : "Unir y usar sus opciones"}
        </PulsoButton>
      </div>
      {estado.error ? (
        <p className="pulso-cc-unir-error" role="alert">No se pudo unir: {estado.error}</p>
      ) : null}
    </section>
  );
}

const CLAVE_AYUDA = "pulso.codificar.ayuda-opciones";

function ayudaVista(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_AYUDA) === "1";
  } catch {
    return false;
  }
}

export type CabeceraDeTramoProps = {
  tramo: TramoDeCodigos;
  /** Respuestas sin código que coinciden con una opción (solo en el tramo de opciones). */
  coincidencias?: number;
  onPasarCoincidencias?: () => void;
};

/**
 * El rótulo de un tramo del panel de códigos. El de opciones lleva, la primera vez, qué pasa al llevar una respuesta
 * a una opción (no se ve en la tarjeta) y, si hay, cuántas respuestas coinciden con una opción.
 */
export function CabeceraDeTramo({ tramo, coincidencias = 0, onPasarCoincidencias }: CabeceraDeTramoProps) {
  const [vista, setVista] = useState(ayudaVista);
  const cerrarAyuda = () => {
    setVista(true);
    try {
      window.localStorage.setItem(CLAVE_AYUDA, "1");
    } catch {
      // Sin almacenamiento la ayuda vuelve a salir en la próxima visita; no es un error.
    }
  };
  if (tramo === "nuevos") {
    return (
      <div className="pulso-cc-tramo" data-tramo="nuevos">
        <h3 className="pulso-cc-tramo-titulo">Códigos nuevos</h3>
        <p className="pulso-cc-tramo-nota">Para lo que no encaja en ninguna opción</p>
      </div>
    );
  }
  return (
    <div className="pulso-cc-tramo" data-tramo="opciones">
      <h3 className="pulso-cc-tramo-titulo">Opciones de la pregunta</h3>
      {vista ? null : (
        <Alert kind="info" acciones={<PulsoButton variant="ghost" size="sm" onClick={cerrarAyuda}>Entendido</PulsoButton>}>
          Una respuesta que encaja en una opción se pasa a ella: cuenta en esa opción y deja de contar como "Otro".
          Elígela y pulsa el número de la opción, o arrástrala hasta ella.
        </Alert>
      )}
      {coincidencias > 0 && onPasarCoincidencias ? (
        <Alert
          kind="info"
          icon={false}
          acciones={(
            <PulsoButton variant="secondary" size="sm" onClick={onPasarCoincidencias}>
              <ArrowRight size={14} aria-hidden="true" />
              {coincidencias === 1 ? "Pasarla a su opción" : "Pasarlas a su opción"}
            </PulsoButton>
          )}
        >
          {coincidencias === 1 ? "1 respuesta coincide con una opción" : `${formatoConteo(coincidencias)} respuestas coinciden con una opción`}
        </Alert>
      ) : null}
    </div>
  );
}

export type CoincidenciaConOpcionProps = {
  opcion: Grupo;
  onPasar: () => void;
};

/** Junto a una respuesta sin código: la opción de la pregunta con la que coincide, para pasarla de un clic. */
export function CoincidenciaConOpcion({ opcion, onPasar }: CoincidenciaConOpcionProps) {
  const rotulo = `${opcion.codigo}. ${opcion.etiqueta}`;
  return (
    <span className="pulso-cv2-modsug pulso-cc-coincide" role="group" aria-label="Opción que coincide">
      <span className="pulso-cv2-modsug-eyebrow" aria-hidden="true">Coincide con</span>
      <span className="pulso-cv2-modsug-item">
        <button
          type="button"
          className="pulso-cv2-modsug-chip"
          aria-label={`Pasar esta respuesta a la opción ${rotulo}`}
          title={`Pasar a la opción ${rotulo}`}
          onClick={onPasar}
        >
          <Plus size={11} aria-hidden="true" />
          <span className="pulso-cv2-modsug-chip-texto">{rotulo}</span>
        </button>
      </span>
    </span>
  );
}

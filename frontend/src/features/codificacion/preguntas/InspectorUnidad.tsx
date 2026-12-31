import { useState, type ReactNode } from "react";
import { Alert } from "../../../components/Alert";
import { leerAvisoOtro } from "../../../api/codificacionAvisoOtro";
import { AvisoOpcionOtros } from "../AvisoOpcionOtros";
import { ConfirmarDesemparejar } from "./ConfirmarDesemparejar";
import type { PreguntaAbierta } from "../../../api/codificacion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { useAlternaAlCambiar } from "../../../components/useAlternaAlCambiar";
import "../../../components/cambio-de-seleccion.css";
import { FichaPregunta } from "../../../components/procesamiento/FichaPregunta";
import { PulsoButton } from "../../../components/PulsoButton";
import { textoPlano } from "../../../lib/textoPlano";
import { tipoEnPalabras } from "../../../components/procesamiento/BloquePregunta";
import { Check, Link2, Link2Off, MousePointer2 } from "../../../vendor/lucide-react";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ModoSoControl } from "./ModoSoControl";
import {
  admiteCambiarTexto,
  columnaOtros,
  ejemplosDeUnidad,
  encabezadoDeUnidad,
  fuenteDeRespuestas,
  pareceIdentificador,
  faltaModo,
  papelesDePareja,
  selectorDeEmparejar,
  tipoDeFicha,
  type ModoSo,
  type Unidad,
  resultanteDeUnidad,
  cifrasDeUnidad,
  unidadDeTabla,
} from "./modeloUnidades";
import { SmDummyPicker } from "./SmDummyPicker";

export type InspectorUnidadProps = {
  unidad: Unidad | null;
  ocupada: boolean;
  /** El interruptor de incluir en codificación con su salida de no categorizar, o nada si no aplica. */
  incluir: ReactNode;
  onEmparejar: (unidad: Unidad) => void;
  onCambiar: (unidad: Unidad) => void;
  onDesemparejar: (unidad: Unidad) => void;
  onElegirModo: (padre: PreguntaAbierta, modo: ModoSo) => void;
  /** `confirmar`: deja como elección propia la que ya está puesta (el motor la corrigió o pidió revisarla). */
  onElegirOtros: (padre: PreguntaAbierta, columna: string, confirmar?: boolean) => void;
  /** Registrar en un clic que la unidad no se codifica, con su motivo. */
  onNoCodificar: (unidad: Unidad, motivo: string) => void;
  /**
   * Dentro del lateral (ventana angosta): sin el marco del panel ni su cabecera, que pone el lateral.
   * El cuerpo sigue siendo el único que se desplaza y el pie queda a la vista.
   */
  enLateral?: boolean;
};

/** El motivo que queda registrado al decidir en un clic que un identificador no se codifica. */
export const MOTIVO_IDENTIFICADOR = "Identificador: cada respuesta es distinta";

type Identidad = { clave: string; tipo: string; codigo: string; etiqueta: string; notas: string[] };

function identidades(unidad: Unidad): Identidad[] {
  const p = unidad.principal;
  if (unidad.clase === "pareja") {
    const papeles = papelesDePareja(p);
    const aporta = unidad.aporta;
    return [
      { clave: p.parent, tipo: p.tipo, codigo: p.parent, etiqueta: textoPlano(p.parent_label), notas: [papeles.recibe] },
      {
        clave: `aporta:${unidad.columnaTexto}`,
        tipo: aporta?.tipo ?? "text",
        codigo: aporta?.parent ?? unidad.columnaTexto,
        etiqueta: aporta ? textoPlano(aporta.parent_label) : "",
        notas: [papeles.aporta],
      },
    ];
  }
  const notas: string[] = [];
  if (p.col_efectiva && p.col_efectiva !== p.parent) notas.push(`Texto leído desde ${p.col_efectiva}`);
  if (unidad.arquetipo === "auto") notas.push("Autocodifica con su diccionario");
  return [{ clave: p.parent, tipo: p.tipo, codigo: p.parent, etiqueta: textoPlano(p.parent_label), notas }];
}

/**
 * El inspector de la unidad seleccionada: quiénes son sus preguntas, qué se respondió y los controles
 * que deciden su codificación. Llega hasta el borde inferior de la superficie; su cuerpo es el único que
 * se desplaza y el pie con las acciones queda siempre a la vista.
 */
export function InspectorUnidad({
  unidad, ocupada, incluir, onEmparejar, onCambiar, onDesemparejar, onElegirModo, onElegirOtros, onNoCodificar, enLateral = false,
}: InspectorUnidadProps) {
  const [confirmando, setConfirmando] = useState(false);
  // Al cambiar la unidad elegida el cuerpo hace un fundido (sin remontar el panel); en el lateral lo anima el kit.
  const cambio = useAlternaAlCambiar(unidad?.id);
  if (!unidad) {
    // Sin filas en la vista no hay qué inspeccionar: el vacío va dentro del panel, sin caja propia.
    return (
      <Panel noPadding className="pulso-preg-inspector" aria-label="Pregunta seleccionada">
        <div className="pulso-preg-insp-cuerpo" data-vacio="">
          <EstadoVacio
            tamano="normal"
            icono={<MousePointer2 size={18} />}
            titulo="Sin pregunta seleccionada"
            descripcion="Selecciona una fila de la lista para emparejarla o decidir si se codifica."
          />
        </div>
      </Panel>
    );
  }

  const p = unidad.principal;
  const esPareja = unidad.clase === "pareja";
  const fichas = identidades(unidad);
  const muestras = ejemplosDeUnidad(unidad);
  const selector = selectorDeEmparejar(unidad);
  const otros = columnaOtros(p);
  const opciones = p.opciones_sm ?? [];
  const conOpciones = esPareja && opciones.length > 0;
  // Lo que decide cómo se codifica la pareja: el modo de una de opción única, la opción "Otros" de una múltiple.
  const modo =
    esPareja && p.tipo === "select_one" ? (
      <section className="pulso-preg-insp-seccion">
        <h4 className="pulso-preg-insp-rotulo">Modo de codificación</h4>
        <ModoSoControl
          parent={p.parent}
          childCol={unidad.columnaTexto}
          current={p.modo_so === "padre" || p.modo_so === "hijo" ? p.modo_so : null}
          busy={ocupada}
          onChange={(elegido) => onElegirModo(p, elegido)}
        />
      </section>
    ) : null;
  const avisoOtros = conOpciones && otros !== "" ? leerAvisoOtro((p.pareja as { aviso_otro?: unknown } | null)?.aviso_otro) : null;
  const opcionOtros = conOpciones ? (
    <>
      {avisoOtros ? <AvisoOpcionOtros aviso={avisoOtros} ocupada={ocupada} onConfirmar={() => onElegirOtros(p, otros, true)} /> : null}
      <SmDummyPicker key={p.parent} padre={p} opciones={opciones} busy={ocupada} selectedCol={otros} onSelect={(col) => onElegirOtros(p, col)} />
    </>
  ) : null;
  const decision = (
    <>
      {modo}
      {opcionOtros}
    </>
  );
  const pendiente = faltaModo(unidad) || (conOpciones && (otros === "" || avisoOtros !== null));
  const resultante = resultanteDeUnidad(unidad);
  const encabezado = encabezadoDeUnidad(unidad);
  const identificador = pareceIdentificador(unidad);
  const n = fuenteDeRespuestas(unidad)?.n_respuestas ?? 0;

  const cuerpo = (
    <>
      {/* C1: las secciones del inspector son independientes y miden lo suyo. */}
      <div className="pulso-preg-insp-cuerpo" data-cambio={enLateral ? undefined : (cambio ?? undefined)} data-qa-geometry-group="codificacion/preguntas-inspector" data-qa-geometry-contract="intrinsic">
        {/* Lo primero es la decisión: si parece un identificador, se dice y se cierra en un clic. */}
        {identificador ? (
          <Alert
            kind="info"
            icon={false}
            acciones={(
              <PulsoButton variant="secondary" size="sm" disabled={ocupada} onClick={() => onNoCodificar(unidad, MOTIVO_IDENTIFICADOR)}>
                No se codifica
              </PulsoButton>
            )}
          >
            <strong>Parece un identificador</strong>
            <span className="pulso-preg-insp-aviso-detalle">{formatoConteo(n)} respuestas, todas distintas</span>
          </Alert>
        ) : null}

        {incluir ? (
          <section className="pulso-preg-insp-seccion">
            <h4 className="pulso-preg-insp-rotulo">Se codifica</h4>
            {incluir}
          </section>
        ) : null}

        {/* Lo que falta declarar va antes de los ejemplos: la opción "Otros" de una múltiple o el modo de
            una única. Ya declarado, baja después de los ejemplos. */}
        {pendiente ? decision : null}

        {muestras.length > 0 ? (
          <section className="pulso-preg-insp-seccion">
            <h4 className="pulso-preg-insp-rotulo">Lo que escribieron</h4>
            <ul className="pulso-preg-ejemplos">
              {muestras.map((texto, i) => (
                <li key={`${i}:${texto}`}>{texto}</li>
              ))}
            </ul>
            {/* Cuántas respuestas y textos distintos hay detrás de los ejemplos (prototipo). */}
            {cifrasDeUnidad(unidad) ? <p className="pulso-preg-insp-ayuda">{cifrasDeUnidad(unidad)}</p> : null}
          </section>
        ) : null}

        {/* ADR 0157: una pregunta de un grupo que se repite declara su unidad; sus cifras cuentan registros. */}
        {unidadDeTabla(unidad) ? <p className="pulso-preg-insp-ayuda">{unidadDeTabla(unidad)}</p> : null}

        {pendiente ? null : decision}

        <section className="pulso-preg-insp-seccion" aria-label={esPareja ? "Preguntas de la pareja" : "Pregunta"}>
          <ul className="pulso-preg-identidad">
            {fichas.map((f) => (
              <li key={f.clave}>
                <FichaPregunta
                  tipo={tipoDeFicha(f.tipo)}
                  codigo={f.etiqueta ? f.codigo : undefined}
                  etiqueta={f.etiqueta || f.codigo}
                  className="pulso-preg-ficha"
                />
                <span className="pulso-preg-lado-pie">
                  <span>{tipoEnPalabras(tipoDeFicha(f.tipo))}</span>
                  {f.notas.map((nota) => (
                    <span key={nota}>{nota}</span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Sin la lista de opciones no hay selector: se muestra la columna que ya está puesta. */}
        {esPareja && opciones.length === 0 && otros ? (
          <section className="pulso-preg-insp-seccion">
            <h4 className="pulso-preg-insp-rotulo">Opción "Otros, especifique"</h4>
            <p className="pulso-preg-otros-fija">
              <Check size={14} aria-hidden="true" />
              <code>{otros}</code>
            </p>
          </section>
        ) : null}

        {resultante ? (
          <section className="pulso-preg-insp-seccion">
            <h4 className="pulso-preg-insp-rotulo">Tipo resultante</h4>
            <p className="pulso-preg-insp-tipo">
              {resultante.tipo ? (
                <FichaPregunta tipo={resultante.tipo} etiqueta={resultante.rotulo} className="pulso-preg-ficha" />
              ) : (
                <span className="pulso-cc-por-definir">{resultante.rotulo}</span>
              )}
              {resultante.leyenda ? <span>{resultante.leyenda}</span> : null}
            </p>
          </section>
        ) : null}

      </div>

      {esPareja ? (
        <footer className="pulso-preg-insp-pie">
          {/* El selector de columna de texto es de una pregunta cerrada: sin ella, la pareja solo se deshace. */}
          {admiteCambiarTexto(unidad) ? (
            <PulsoButton variant="secondary" size="lg" disabled={ocupada} onClick={() => onCambiar(unidad)}>
              Cambiar texto
            </PulsoButton>
          ) : null}
          <PulsoButton variant="secondary" size="lg" disabled={ocupada} onClick={() => setConfirmando(true)}>
            <Link2Off size={14} aria-hidden="true" />
            Desemparejar
          </PulsoButton>
          <ConfirmarDesemparejar
            pregunta={p.parent}
            abierto={confirmando}
            onCancelar={() => setConfirmando(false)}
            onConfirmar={() => {
              setConfirmando(false);
              onDesemparejar(unidad);
            }}
          />
        </footer>
      ) : selector ? (
        <footer className="pulso-preg-insp-pie">
          <PulsoButton
            variant={p.candidatos_texto?.length ? "primary" : "secondary"}
            size="lg"
            disabled={ocupada}
            onClick={() => onEmparejar(unidad)}
          >
            <Link2 size={14} aria-hidden="true" />
            Emparejar con
          </PulsoButton>
        </footer>
      ) : null}
    </>
  );

  if (enLateral) {
    return (
      <div className="pulso-preg-inspector" data-lateral="" aria-busy={ocupada || undefined}>
        {cuerpo}
      </div>
    );
  }
  return (
    <Panel noPadding className="pulso-preg-inspector" aria-label="Pregunta seleccionada" aria-busy={ocupada || undefined} data-entra="lado">
      <header className="pulso-preg-insp-cab">
        {/* El título es la pregunta, como en el prototipo; debajo, qué clase de unidad es. */}
        <h3 className="pulso-preg-insp-titulo">{encabezado.titulo}</h3>
        <span className="pulso-preg-insp-clase">{encabezado.clase}</span>
      </header>
      {cuerpo}
    </Panel>
  );
}

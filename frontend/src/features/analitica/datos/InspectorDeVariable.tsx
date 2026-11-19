// El inspector de Analítica › Variables (prototipo, panel de la variable elegida):
// la etiqueta de la variable de título con su código debajo, la etiqueta editable
// con la del formulario debajo, las etiquetas de sus opciones con su conteo, su
// sección, con cuánto dato llegó y su distribución. Al pie, "Restaurar" y
// "Confirmar etiquetas", que confirma todo el borrador y no solo esta variable.
// La variable llega por `?foco=`: el inspector no guarda selección.
//
// Con ventana angosta (bajo 1100 px) la mesa deja solo la lista y el detalle se
// abre en el Sideover del kit al elegir una fila, como en Codificación ›
// Preguntas: la lista es el único dueño del desplazamiento.

import { useState, type ReactNode } from "react";

import type { DataReviewVariable } from "../../../api/analitica";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { BotonCerrar } from "../../../components/BotonCerrar";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Sideover } from "../../../components/Sideover";
import { useAlternaAlCambiar } from "../../../components/useAlternaAlCambiar";
import "../../../components/cambio-de-seleccion.css";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { textoPlano } from "../../../lib/textoPlano";
import { Check, RotateCcw, Tags } from "../../../vendor/lucide-react";
import { describirCobertura } from "../coberturaVariable";
import { AvisosEtiqueta } from "../panes/revisionEtiquetas/AvisosEtiqueta";
import { opcionesEquivalentes, problemasDeEtiqueta, type ProblemaEtiqueta } from "../panes/revisionEtiquetas/detectorEtiquetas";
import { CampoDeEtiqueta } from "./CampoDeEtiqueta";
import { distribucionDeVariable, formatoPorcentaje, tituloDelInspector } from "./distribucionDeVariable";
import { casosDeLaVariable } from "./modeloDeVariables";

export type SeccionElegible = { id: string; nombre: string };

export type InspectorDeVariableProps = {
  variable: DataReviewVariable | null;
  etiqueta: string;
  etiquetaDeOpcion: (code: string) => string;
  editables: boolean;
  incluida: boolean;
  /** Su sección está oculta. */
  bloqueada: boolean;
  repartida: boolean;
  /** La sección de la variable y las que el formulario declara; sin declaradas no se puede cambiar. */
  seccion: SeccionElegible | null;
  secciones: readonly SeccionElegible[];
  hayCambios: boolean;
  pendientes: number;
  onEtiqueta: (name: string, label: string) => void;
  onEtiquetaDeOpcion: (name: string, code: string, label: string) => void;
  onSeccion: (name: string, seccionId: string) => void;
  onRestaurar: (name: string) => void;
  onConfirmar: () => void;
  onCerrar: () => void;
};

function Pie({ variable, hayCambios, pendientes, onRestaurar, onConfirmar }: Pick<InspectorDeVariableProps, "variable" | "hayCambios" | "pendientes" | "onRestaurar" | "onConfirmar">) {
  return (
    <>
      <PulsoButton
        variant="secondary"
        size="lg"
        disabled={!variable || !hayCambios}
        onClick={() => variable && onRestaurar(variable.name)}
        title="Vuelve a las etiquetas del formulario en esta variable"
      >
        <RotateCcw size={14} aria-hidden="true" />
        Restaurar
      </PulsoButton>
      <PulsoButton
        variant="primary"
        size="lg"
        className="datos-confirmar"
        disabled={pendientes === 0}
        onClick={onConfirmar}
        title={pendientes === 0 ? "No hay etiquetas por confirmar. Incluir o excluir variables se guarda solo." : undefined}
      >
        <Check size={14} aria-hidden="true" />
        Confirmar etiquetas
      </PulsoButton>
    </>
  );
}

/** La distribución de la variable: las categorías más frecuentes con su porcentaje y la base. */
function Distribucion({ variable, etiquetaDeOpcion }: { variable: DataReviewVariable; etiquetaDeOpcion: (code: string) => string }) {
  const distribucion = distribucionDeVariable(variable, etiquetaDeOpcion);
  // Sin opciones con conteo (texto, numérica, fecha) el motor no publica la distribución: no se dibuja nada.
  if (distribucion.tipo !== "lista") return null;
  const { categorias, base, restantes, multiple } = distribucion;
  return (
    <section className="datos-bloque" aria-labelledby="datos-distribucion-titulo">
      <h3 className="datos-rotulo" id="datos-distribucion-titulo">
        {restantes === 0 ? "Distribución" : "Categorías más frecuentes"}
      </h3>
      {/* C1: cada categoría mide lo que su etiqueta; no son marcos pares. */}
      <ol className="datos-distribucion" data-qa-geometry-group="analitica/datos-distribucion" data-qa-geometry-contract="intrinsic">
        {categorias.map((c) => (
          <li key={c.code} className="datos-distribucion-fila">
            <span className="datos-distribucion-etiqueta" title={c.etiqueta}>{c.etiqueta}</span>
            <span className="datos-distribucion-cifra">
              {formatoConteo(c.casos)} ({formatoPorcentaje(c.porcentaje)})
            </span>
            <span className="datos-distribucion-barra" aria-hidden="true">
              <i style={{ inlineSize: `${Math.min(100, c.porcentaje)}%` }} />
            </span>
          </li>
        ))}
      </ol>
      <span className="datos-mas">
        Porcentaje sobre {formatoConteoDe(base, "caso con dato", "casos con dato")}
        {multiple ? "; un caso puede marcar varias opciones." : "."}
        {restantes > 0 ? ` Hay ${formatoConteoDe(restantes, "opción", "opciones")} más con casos.` : ""}
      </span>
    </section>
  );
}

/** El cuerpo del inspector: lo mismo en la columna de la mesa y en el lateral. */
function CuerpoDelInspector(props: InspectorDeVariableProps & { variable: DataReviewVariable; cambio?: "a" | "b" | null }) {
  const { variable } = props;
  const cobertura = describirCobertura(variable, props.repartida);
  const opciones = variable.opciones.map((o) => ({ ...o, etiqueta: props.etiquetaDeOpcion(o.code) }));
  const equivalentes = props.editables
    ? opcionesEquivalentes(opciones.map((o) => ({ code: o.code, label: o.etiqueta })))
    : new Map<string, ProblemaEtiqueta>();
  const original = variable.label_original?.trim();
  const padre = variable.dummy_parent?.trim();
  const casos = casosDeLaVariable(variable);
  const conDato = Math.max(0, variable.n_non_missing ?? 0);

  return (
    <div className="datos-inspector" data-cambio={props.cambio ?? undefined} data-qa-geometry-group="analitica/datos-inspector" data-qa-geometry-contract="intrinsic">
      <div className="datos-bloque">
        <label className="datos-rotulo" htmlFor="datos-etiqueta-variable">Etiqueta de la variable</label>
        <CampoDeEtiqueta
          id="datos-etiqueta-variable"
          value={props.etiqueta}
          invalid={!props.etiqueta.trim()}
          onValor={(valor) => props.onEtiqueta(variable.name, valor)}
        />
        {original && original !== props.etiqueta.trim() ? (
          <span className="datos-mas">En el formulario: "{textoPlano(original)}"</span>
        ) : null}
        <AvisosEtiqueta problemas={problemasDeEtiqueta(props.etiqueta)} onAplicar={(t) => props.onEtiqueta(variable.name, t)} />
        {padre ? (
          <span className="datos-mas">
            Opción de <code>{padre}</code>{variable.dummy_parent_label?.trim() ? `, ${textoPlano(variable.dummy_parent_label)}` : ""}
          </span>
        ) : null}
      </div>

      <div className="datos-bloque">
        <h3 className="datos-rotulo">Etiquetas de las opciones</h3>
        {props.editables ? (
          // C1: una opción con avisos de redacción crece de alto.
          <ul className="datos-opciones" data-qa-geometry-group="analitica/datos-opciones" data-qa-geometry-contract="intrinsic">
            {opciones.map((o) => {
              const avisos = [
                ...problemasDeEtiqueta(o.etiqueta, { esOpcion: true }),
                ...(equivalentes.get(o.code) ? [equivalentes.get(o.code) as ProblemaEtiqueta] : []),
              ];
              return (
                <li key={o.code} className="datos-opcion">
                  <code>{o.code}</code>
                  <CampoDeEtiqueta
                    value={o.etiqueta}
                    invalid={!o.etiqueta.trim()}
                    aria-label={`Etiqueta de la opción ${o.code} de ${variable.name}`}
                    onValor={(valor) => props.onEtiquetaDeOpcion(variable.name, o.code, valor)}
                  />
                  <em title={`${formatoConteo(o.count)} ${o.count === 1 ? "caso eligió" : "casos eligieron"} esta opción`}>{formatoConteo(o.count)}</em>
                  {avisos.length > 0 ? (
                    <div className="datos-opcion-avisos">
                      <AvisosEtiqueta problemas={avisos} onAplicar={(t) => props.onEtiquetaDeOpcion(variable.name, o.code, t)} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <span className="datos-mas">Esta variable no tiene opciones que etiquetar.</span>
        )}
      </div>

      <div className="datos-bloque">
        <span className="datos-rotulo">Sección</span>
        {props.seccion && props.secciones.some((s) => s.id === props.seccion?.id) ? (
          <PulsoSelect
            ariaLabel="Sección de la variable"
            value={props.seccion.id}
            onValueChange={(id) => props.onSeccion(variable.name, id)}
            options={props.secciones.map((s) => ({ value: s.id, label: textoPlano(s.nombre) }))}
          />
        ) : (
          <span className="datos-mas">
            {props.seccion ? textoPlano(props.seccion.nombre) : "Sin sección"}. Detecta las secciones del formulario para poder cambiarla.
          </span>
        )}
        {props.bloqueada ? <span className="datos-mas">La sección está oculta: sus variables no entran a los entregables.</span> : null}
        {!props.bloqueada && !props.incluida ? <span className="datos-mas">Excluida: no sale en los entregables.</span> : null}
      </div>

      <div className="datos-impacto" data-tono={cobertura.aviso ? "aviso" : undefined}>
        {cobertura.estado === "normal" || cobertura.estado === "vacia" ? (
          <>
            <b>{formatoConteo(conDato)}</b>
            <span>de {formatoConteo(casos)} casos {conDato === 1 ? "tiene" : "tienen"} dato.{cobertura.aviso ? ` ${cobertura.aviso.detalle}` : ""}</span>
          </>
        ) : (
          <span>{cobertura.aviso ? `${cobertura.aviso.detalle}` : "Su columna no está en la base: el dato llega en una columna por opción."}</span>
        )}
      </div>

      <Distribucion variable={variable} etiquetaDeOpcion={props.etiquetaDeOpcion} />
    </div>
  );
}

/** El título del inspector: la etiqueta de la variable y su código debajo (H22). */
function TituloDelInspector({ variable, etiqueta }: { variable: DataReviewVariable; etiqueta: string }) {
  const { titulo, codigo } = tituloDelInspector(variable.name, etiqueta);
  return (
    <span className="datos-inspector-titulo">
      <span className="datos-inspector-titulo-texto" title={titulo}>{titulo}</span>
      {codigo ? <code>{codigo}</code> : null}
    </span>
  );
}

export function InspectorDeVariable(props: InspectorDeVariableProps) {
  const { variable } = props;
  // Al cambiar la variable elegida el cuerpo hace un fundido, sin remontar el panel (ni perder su scroll).
  const cambio = useAlternaAlCambiar(variable?.name);
  // El gesto de entrada se decide una vez, al montar: cambiarlo al pasar de "con selección" a vacío (y al revés)
  // cambia el nombre de la animación del panel y la reinicia, que se veía como un parpadeo.
  const [entra] = useState<"lado" | "sube">(() => (variable ? "lado" : "sube"));
  const pie = <Pie {...props} />;
  if (!variable) {
    return (
      <PanelDeMesa zona="inspector" titulo="Etiquetas de la variable" pie={pie} entra={entra}>
        <div className="datos-inspector" data-cambio={cambio ?? undefined}>
          <EstadoVacio
            icono={<Tags size={16} />}
            titulo="Elige una variable"
            descripcion="Aquí se editan su etiqueta y las de sus opciones."
          />
        </div>
      </PanelDeMesa>
    );
  }
  return (
    <PanelDeMesa
      zona="inspector"
      titulo={<TituloDelInspector variable={variable} etiqueta={props.etiqueta} />}
      etiquetaCuerpo={`Etiquetas de ${variable.name}`}
      entra={entra}
      acciones={<BotonCerrar onClick={props.onCerrar} aria-label="Cerrar el inspector" />}
      pie={pie}
    >
      <CuerpoDelInspector {...props} variable={variable} cambio={cambio} />
    </PanelDeMesa>
  );
}

/**
 * El detalle de la variable elegida. Con ancho, el inspector ocupa su columna
 * de la mesa. Con ventana angosta la mesa deja solo la lista, que es la única
 * que se desplaza, y el detalle se abre en el lateral del kit al elegir una
 * fila; cerrarlo quita el `?foco=`.
 */
export function DetalleDeVariable({ angosta, ...inspector }: InspectorDeVariableProps & { angosta: boolean }): ReactNode {
  if (!angosta) return <InspectorDeVariable {...inspector} />;
  const { variable } = inspector;
  if (!variable) return null;
  const { titulo, codigo } = tituloDelInspector(variable.name, inspector.etiqueta);
  return (
    <Sideover
      open
      onOpenChange={(abierto) => {
        if (!abierto) inspector.onCerrar();
      }}
      title={titulo}
      subtitle={codigo ? <code className="datos-lateral-codigo">{codigo}</code> : undefined}
      closeLabel="Cerrar el detalle de la variable"
      className="datos-lateral"
      // C2: el alto de la ventana, no el de la variable (H7 de la oleada 5): el contenido cambia con
      // cada fila elegida y el marco no salta; el cuerpo desplaza lo que no cabe y el pie queda abajo.
      alto="ventana"
      footer={<Pie {...inspector} />}
      footerHint={null}
    >
      <CuerpoDelInspector {...inspector} variable={variable} />
    </Sideover>
  );
}

// "Datos del informe" (`?panel=datos-informe`; decisiones G8, G12 y G13 del revamp de Gráficos): los públicos que
// compara el informe, la medición anterior escrita y las ediciones por actor. Lo declarado vive en la config de
// Gráficos del proyecto (router_graficos_informe.R); "Guardar" lo envía entero y el motor lo vuelve a validar.

import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, ClipboardList, Plus, Trash2 } from "../../../../vendor/lucide-react";
import type { PreguntaCandidata, VariableCandidata } from "../../../../api/graficosDatosInforme";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { Dialog } from "../../../../components/Dialog";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { toast } from "../../../../components/toasterStore";
import { contarCambios } from "../../../../lib/contarCambios";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { PANEL_DATOS_INFORME } from "../../panelesGraficos";
import { RadioSegmentado } from "../../subpestanas/RadioSegmentado";
import { CajaDiferencias } from "../diferencias/CajaDiferencias";
import { CodigoError } from "../diferencias/CodigoError";
import {
  borradorDesdeInforme,
  claveVariable,
  leerFilasCifras,
  nuevaFilaCifra,
  nuevaFilaEdicion,
  validarBorrador,
  variablesParaEdiciones,
  type BorradorInforme,
  type ErroresBorrador,
  type ErroresCifra,
  type FilaCifra,
  type FilaEdicion,
  type OrigenPublicos,
  type VariableEdicion,
} from "./modeloDatosInforme";
import { useDatosInformeUi } from "./store";
import "../diferencias/diferencias.css";
import "./datosInforme.css";

const OPCIONES_ORIGEN = [
  { clave: "bases", rotulo: "Cada base" },
  { clave: "variable", rotulo: "Categorías de una variable" },
] as const satisfies readonly { clave: OrigenPublicos; rotulo: string }[];

export function DatosInformeDialog() {
  const panel = usePanelDireccionable(PANEL_DATOS_INFORME);
  const abierto = panel.abierto;
  const carga = useDatosInformeUi((s) => s.carga);
  const borrador = useDatosInformeUi((s) => s.borrador);
  const guardando = useDatosInformeUi((s) => s.guardando);
  const errorGuardar = useDatosInformeUi((s) => s.errorGuardar);
  const intentado = useDatosInformeUi((s) => s.intentado);
  const setBorrador = useDatosInformeUi((s) => s.setBorrador);

  // Al abrir: lo guardado siembra el borrador. Al cerrar se descarta lo no guardado.
  useEffect(() => {
    const ui = useDatosInformeUi.getState();
    if (!abierto) {
      ui.descartar();
      return;
    }
    void ui.cargar({ sembrar: true });
  }, [abierto]);

  const datos = carga?.estado === "listo" ? carga.datos : null;
  const variables = datos?.variables ?? [];
  const validacion = useMemo(() => (borrador ? validarBorrador(borrador, variables) : null), [borrador, variables]);
  const guardado = useMemo(() => (datos ? borradorDesdeInforme(datos.informe, datos.variables) : null), [datos]);
  const cargando = abierto && (carga === null || (carga.estado === "cargando" && !borrador));

  const guardar = () => {
    void useDatosInformeUi.getState().guardar().then((ok) => {
      if (!ok) return;
      toast.exito("Datos del informe guardados");
      panel.cerrar();
    });
  };

  return (
    <Dialog
      panel={PANEL_DATOS_INFORME}
      size="lg"
      alto="fijo"
      title="Datos del informe"
      icon={<ClipboardList size={16} aria-hidden="true" />}
      dismissible={!guardando}
      cambiosSinGuardar={{ cantidad: guardado && borrador ? contarCambios(guardado, borrador) : 0, guardar }}
      bodyClassName="pulso-sig-regla-cuerpo"
      footerStatus={errorGuardar
        ? <span className="pulso-sig-error-pie" role="alert"><AlertCircle size={12} aria-hidden="true" /> {errorGuardar}</span>
        : undefined}
      footer={(
        <>
          <PulsoButton variant="secondary" onClick={panel.cerrar} disabled={guardando}>Cancelar</PulsoButton>
          <PulsoButton variant="primary" onClick={guardar} disabled={!borrador || !datos || guardando}>
            {guardando ? "Guardando" : "Guardar"}
          </PulsoButton>
        </>
      )}
    >
      <div
        className="pulso-datos-informe"
        data-audit-ready={cargando ? "false" : "graficos-datos-informe"}
        data-qa-surface="graficos/datos-informe"
        data-qa-geometry-group="graficos/datos-informe"
        data-qa-geometry-contract="intrinsic"
      >
        {carga?.estado === "error" ? (
          <CajaDiferencias tono="peligro" role="alert" data-qa-geometry-member="">
            <strong className="pulso-sig-titulo">No se pudieron leer los datos del informe</strong>
            <p className="pulso-sig-texto">{carga.message}<CodigoError code={carga.code} errorId={carga.error_id} /></p>
          </CajaDiferencias>
        ) : !borrador || !datos || !validacion ? (
          <div data-qa-geometry-member=""><CargaDeBloque label="Leyendo los datos del informe" /></div>
        ) : (
          <FormularioInforme
            borrador={borrador}
            variables={variables}
            preguntas={datos.preguntas}
            errores={validacion.errores}
            mostrarFaltantes={intentado}
            onCambiar={(patch) => setBorrador({ ...borrador, ...patch })}
          />
        )}
      </div>
    </Dialog>
  );
}

function FormularioInforme({ borrador, variables, preguntas, errores, mostrarFaltantes, onCambiar }: {
  borrador: BorradorInforme;
  variables: readonly VariableCandidata[];
  preguntas: readonly PreguntaCandidata[];
  errores: ErroresBorrador;
  mostrarFaltantes: boolean;
  onCambiar: (patch: Partial<BorradorInforme>) => void;
}) {
  const id = useId();
  const paraEdiciones = useMemo(() => variablesParaEdiciones(variables), [variables]);
  const sinVariables = variables.length === 0;
  const [conAnterior] = useState(() => borrador.anteriorCifras.length > 0 || !!borrador.anteriorRotulo);
  // Las cifras se validan mientras se escriben; lo que falta, recién al intentar guardar.
  const erroresCifras = mostrarFaltantes ? errores.cifras : leerFilasCifras(borrador.anteriorCifras, false).errores;
  const errorAnterior = mostrarFaltantes ? errores.anterior : undefined;
  const cambiarCifra = (clave: string, patch: Partial<FilaCifra>) =>
    onCambiar({ anteriorCifras: borrador.anteriorCifras.map((f) => (f.clave === clave ? { ...f, ...patch } : f)) });

  const cambiarFila = (clave: string, patch: Partial<FilaEdicion>) =>
    onCambiar({ ediciones: borrador.ediciones.map((f) => (f.clave === clave ? { ...f, ...patch } : f)) });

  return (
    <div className="pulso-datos-informe-rejilla" data-qa-geometry-member="">
      <section className="pulso-sig-grupo" aria-labelledby={`${id}-publicos`}>
        <h3 id={`${id}-publicos`} className="pulso-sig-eyebrow">Públicos</h3>
        <RadioSegmentado<OrigenPublicos> etiqueta="Origen de los públicos" valor={borrador.origen} opciones={OPCIONES_ORIGEN} ancho
          onCambiar={(origen) => onCambiar({ origen })} />
        {borrador.origen === "variable" && (
          sinVariables ? (
            <p className="pulso-sig-texto" role="status">Las bases no tienen variables de una sola opción con dos categorías o más.</p>
          ) : (
            <PulsoField label="Variable" id={`${id}-pub-var`} error={mostrarFaltantes ? errores.publicos : undefined}>
              <PulsoSelect id={`${id}-pub-var`} size="sm" value={borrador.publicos || undefined} placeholder="Elegir variable"
                options={variables.map((v) => ({ value: claveVariable(v.base, v.variable), label: rotuloVariable(v), textValue: rotuloVariable(v) }))}
                onValueChange={(publicos) => onCambiar({ publicos })} />
            </PulsoField>
          )
        )}
      </section>

      {/* ADR 0171: las mediciones se agregan en Informe, Mediciones anteriores. Esta sección queda para las cifras ya escritas. */}
      {conAnterior && <section className="pulso-sig-grupo" aria-labelledby={`${id}-anterior`}>
        <h3 id={`${id}-anterior`} className="pulso-sig-eyebrow">Medición anterior</h3>
        <PulsoFieldRow geometryGroup="graficos/datos-informe/anterior" className="pulso-datos-informe-columna">
          <PulsoField label="Nombre de la medición" id={`${id}-ant-rotulo`}>
            <PulsoInput size="sm" value={borrador.anteriorRotulo} placeholder="p. ej. 2024" maxLength={40}
              onChange={(e) => onCambiar({ anteriorRotulo: e.target.value })} />
          </PulsoField>
        </PulsoFieldRow>
        {borrador.anteriorCifras.length > 0 && (
          <div className="pulso-datos-informe-filas" role="list" aria-label="Cifras de la medición anterior"
            data-qa-geometry-group="graficos/datos-informe/cifras" data-qa-geometry-contract="intrinsic">
            <div className="pulso-datos-informe-fila is-cifra is-cabecera" aria-hidden="true">
              <span className="pulso-sig-fila-rotulo">Pregunta</span>
              <span className="pulso-sig-fila-rotulo">Cifra (%)</span>
            </div>
            {borrador.anteriorCifras.map((fila, i) => (
              <FilaCifraInforme key={fila.clave} fila={fila} numero={i + 1} preguntas={preguntas}
                otras={borrador.anteriorCifras.filter((f) => f.clave !== fila.clave).map((f) => f.pregunta)}
                errores={erroresCifras[fila.clave]}
                onCambiar={(patch) => cambiarCifra(fila.clave, patch)}
                onQuitar={() => onCambiar({ anteriorCifras: borrador.anteriorCifras.filter((f) => f.clave !== fila.clave) })} />
            ))}
          </div>
        )}
        {errorAnterior && (
          <span className="pulso-field-error" role="alert"><AlertCircle size={12} aria-hidden="true" />{errorAnterior}</span>
        )}
        <div>
          <PulsoButton variant="secondary" size="sm" disabled={preguntas.length === 0}
            onClick={() => onCambiar({ anteriorCifras: [...borrador.anteriorCifras, nuevaFilaCifra()] })}>
            <Plus size={14} aria-hidden="true" /> Agregar pregunta
          </PulsoButton>
        </div>
      </section>}

      <section className="pulso-sig-grupo pulso-datos-informe-ediciones" aria-labelledby={`${id}-ediciones`}>
        <div className="pulso-datos-informe-cabeza">
          <h3 id={`${id}-ediciones`} className="pulso-sig-eyebrow">Ediciones</h3>
          <PulsoButton variant="secondary" size="sm" disabled={sinVariables}
            onClick={() => onCambiar({ ediciones: [...borrador.ediciones, nuevaFilaEdicion()] })}>
            <Plus size={14} aria-hidden="true" /> Agregar edición
          </PulsoButton>
        </div>
        {borrador.ediciones.length === 0 ? (
          <p className="pulso-sig-texto">
            {sinVariables ? "Las bases no tienen variables de una sola opción con dos categorías o más." : "Sin ediciones."}
          </p>
        ) : (
          <div className="pulso-datos-informe-filas" role="list" aria-labelledby={`${id}-ediciones`}
            data-qa-geometry-group="graficos/datos-informe/ediciones" data-qa-geometry-contract="intrinsic">
            <div className="pulso-datos-informe-fila is-cabecera" aria-hidden="true">
              <span className="pulso-sig-fila-rotulo">Rótulo</span>
              <span className="pulso-sig-fila-rotulo">Variable</span>
              <span className="pulso-sig-fila-rotulo">Categoría</span>
            </div>
            {borrador.ediciones.map((fila, i) => (
              <FilaEdicionInforme key={fila.clave} fila={fila} numero={i + 1} variables={paraEdiciones}
                errores={mostrarFaltantes ? errores.ediciones[fila.clave] : undefined}
                onCambiar={(patch) => cambiarFila(fila.clave, patch)}
                onQuitar={() => onCambiar({ ediciones: borrador.ediciones.filter((f) => f.clave !== fila.clave) })} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function FilaCifraInforme({ fila, numero, preguntas, otras, errores, onCambiar, onQuitar }: {
  fila: FilaCifra;
  numero: number;
  preguntas: readonly PreguntaCandidata[];
  /** Preguntas ya elegidas en otras filas: no se ofrecen de nuevo. */
  otras: readonly string[];
  errores: ErroresCifra | undefined;
  onCambiar: (patch: Partial<FilaCifra>) => void;
  onQuitar: () => void;
}) {
  const id = useId();
  const conocida = preguntas.find((p) => p.variable === fila.pregunta);
  // Una pregunta guardada que ya no está en las bases se ve y se puede cambiar.
  const opciones = [
    ...(fila.pregunta && !conocida ? [{ value: fila.pregunta, label: fila.pregunta }] : []),
    ...preguntas
      .filter((p) => p.variable === fila.pregunta || !otras.includes(p.variable))
      .map((p) => ({ value: p.variable, label: p.rotulo || p.variable })),
  ];
  const nombre = conocida?.rotulo ?? (fila.pregunta || `${numero}`);
  return (
    <div className="pulso-datos-informe-fila is-cifra" role="listitem" data-qa-geometry-member="">
      <Celda error={errores?.pregunta} id={`${id}-pregunta`}>
        <PulsoSelect size="sm" value={fila.pregunta || undefined} placeholder="Elegir pregunta" ariaLabel={`Pregunta ${numero} de la medición anterior`}
          invalid={!!errores?.pregunta} describedBy={errores?.pregunta ? `${id}-pregunta` : undefined}
          options={opciones} onValueChange={(pregunta) => onCambiar({ pregunta })} />
      </Celda>
      <Celda error={errores?.cifra} id={`${id}-cifra`}>
        <PulsoInput size="sm" value={fila.cifra} inputMode="decimal" placeholder="52" maxLength={8}
          className="pulso-datos-informe-cifras" aria-label={`Cifra anterior de ${nombre}`} invalid={!!errores?.cifra}
          aria-describedby={errores?.cifra ? `${id}-cifra` : undefined}
          onChange={(e) => onCambiar({ cifra: e.target.value })} />
      </Celda>
      <PulsoButton variant="icon" intent="remove" size="sm" className="pulso-datos-informe-quitar"
        aria-label={`Quitar la cifra de ${nombre}`} onClick={onQuitar}>
        <Trash2 size={14} aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}

function FilaEdicionInforme({ fila, numero, variables, errores, onCambiar, onQuitar }: {
  fila: FilaEdicion;
  numero: number;
  variables: readonly VariableEdicion[];
  errores: { rotulo?: string; variable?: string; codigo?: string } | undefined;
  onCambiar: (patch: Partial<FilaEdicion>) => void;
  onQuitar: () => void;
}) {
  const id = useId();
  const variable = variables.find((v) => v.variable === fila.variable);
  // Una variable guardada que ya no está en las bases se ve y se puede cambiar.
  const opcionesVariable = [
    ...(fila.variable && !variable ? [{ value: fila.variable, label: fila.variable }] : []),
    ...variables.map((v) => ({ value: v.variable, label: v.rotulo || v.variable })),
  ];
  const categorias = variable?.categorias ?? [];
  const opcionesCategoria = [
    ...(fila.codigo && !categorias.some((c) => c.codigo === fila.codigo) ? [{ value: fila.codigo, label: fila.codigo }] : []),
    ...categorias.map((c) => ({ value: c.codigo, label: c.rotulo || c.codigo })),
  ];
  const extras = fila.extras.map((k) => categorias.find((c) => c.codigo === k)?.rotulo ?? k);
  const nombre = fila.rotulo.trim() || `${numero}`;
  return (
    <div className="pulso-datos-informe-fila" role="listitem" data-qa-geometry-member="">
      <Celda error={errores?.rotulo} id={`${id}-rotulo`}>
        <PulsoInput size="sm" value={fila.rotulo} maxLength={80}
          aria-label={`Rótulo de la edición ${numero}`} invalid={!!errores?.rotulo}
          aria-describedby={errores?.rotulo ? `${id}-rotulo` : undefined}
          onChange={(e) => onCambiar({ rotulo: e.target.value })} />
      </Celda>
      <Celda error={errores?.variable} id={`${id}-variable`}>
        <PulsoSelect size="sm" value={fila.variable || undefined} placeholder="Elegir variable" ariaLabel={`Variable de la edición ${nombre}`}
          invalid={!!errores?.variable} describedBy={errores?.variable ? `${id}-variable` : undefined}
          options={opcionesVariable} onValueChange={(v) => onCambiar({ variable: v, codigo: "", extras: [] })} />
      </Celda>
      <Celda error={errores?.codigo} id={`${id}-codigo`} nota={extras.length ? `También: ${extras.join(", ")}` : undefined}>
        <PulsoSelect size="sm" value={fila.codigo || undefined} placeholder="Elegir categoría" ariaLabel={`Categoría de la edición ${nombre}`}
          invalid={!!errores?.codigo} describedBy={errores?.codigo || extras.length ? `${id}-codigo` : undefined}
          disabled={!fila.variable} options={opcionesCategoria} onValueChange={(codigo) => onCambiar({ codigo, extras: [] })} />
      </Celda>
      <PulsoButton variant="icon" intent="remove" size="sm" className="pulso-datos-informe-quitar"
        aria-label={`Quitar la edición ${nombre}`} onClick={onQuitar}>
        <Trash2 size={14} aria-hidden="true" />
      </PulsoButton>
    </div>
  );
}

/** Una celda de la fila: el control y, debajo, su error o su nota (con el id al que apunta `aria-describedby`). */
function Celda({ id, error, nota, children }: { id: string; error?: string; nota?: string; children: ReactNode }) {
  return (
    <div className="pulso-datos-informe-celda">
      {children}
      {error
        ? <span id={id} className="pulso-field-error"><AlertCircle size={12} aria-hidden="true" />{error}</span>
        : nota ? <span id={id} className="pulso-field-hint">{nota}</span> : null}
    </div>
  );
}

function rotuloVariable(v: VariableCandidata): string {
  const n = v.categorias.length;
  return `${v.rotulo} (${v.base}, ${n === 1 ? "1 categoría" : `${n} categorías`})`;
}

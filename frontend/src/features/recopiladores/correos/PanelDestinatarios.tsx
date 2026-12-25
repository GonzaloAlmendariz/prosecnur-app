import { useId, useRef, useState, type ChangeEvent } from "react";

import { Link } from "react-router-dom";

import { formatoConteoDe } from "../../../lib/formatoNumero";

import type { MailField, MailGreetingBlock, MailPlatform, MailProblem, MailRecipients, MailRecipientsMapping, MailTemplate } from "../../../api/materialMail";
import { PulsoButton } from "../../../components/PulsoButton";
import { ArrowRight, FileUp, Plus, ShieldCheck, Sparkles, Trash2, Users } from "../../../vendor/lucide-react";
import { Segmented } from "../../xlsformEditor/kit";
import { NOMBRE_DE_PLATAFORMA } from "./dialectos";
import { useConsumirLlegada } from "./llegada";
import { notasDeLectura, nuevoCampo, problemaDeCampo, CUERPO_DEL_INSPECTOR } from "./modeloCorreo";
import type { OfertaDelTrato } from "./modeloTrato";
import { TratoDeLaCampana } from "./TratoDeLaCampana";
import { DatosDeLaCampana } from "./DatosDeLaCampana";
import { DestinatariosEnSurveyMonkey, MapeoSurveyMonkey } from "./PanelSurveyMonkey";
import { SaludoSegunLaPersona } from "./SaludoSegunLaPersona";
import "./correosPersonas.css";

type Props = {
  template: MailTemplate;
  destinatarios: MailRecipients | null;
  persona: number | null;
  ocupado: boolean;
  onEditar: (update: (t: MailTemplate) => MailTemplate) => void;
  /** Columna de cada variable de la plantilla (el correo y el nombre se eligen en Contactos). */
  onMapear: (mapping: MailRecipientsMapping) => void;
  /** La lista se importa y se ajusta en Preparación › Contactos (ADR 0161): Personas enlaza ahí. */
  hrefContactos?: string;
  onVerComo: (index: number) => void;
  /** La plataforma de la campaña: Personas habla su dialecto (F5). */
  dialecto?: MailPlatform;
  /** El saludo por sexo, ofrecido donde se carga la lista (F2). */
  oferta?: OfertaDelTrato;
  onUsarColumnaDeSexo?: (columna: string) => void;
  onVerSaludo?: () => void;
  /** El bloque Saludo de la plantilla: su trato se edita aquí, en «Variables de cada persona». */
  saludo?: MailGreetingBlock | null;
  problemasDelSaludo?: readonly MailProblem[];
  onEditarSaludo?: (update: (b: MailGreetingBlock) => MailGreetingBlock, grupo?: string) => void;
};

/** Sin lista no hay columnas: la fila lo dice en vez de esconder el selector. */
const SIN_LISTA_COLUMNA = "Elige la columna al importar la lista";

const SIN_COLUMNA = "";

/** Lo que Personas dice según la plataforma: dónde viajan los correos y qué falta sin lista. */
const TEXTO_DE_PERSONAS: Record<MailPlatform, { nota: string; sinLista: string }> = {
  mailchimp: {
    nota: "Los correos se ven solo en la audiencia exportada para Mailchimp; aquí se muestran nombre y campos.",
    sinLista: "Sin destinatarios, la vista previa usa una persona de ejemplo y la audiencia no se puede exportar.",
  },
  surveymonkey: {
    nota: "Los correos solo van en contactos_surveymonkey.csv, dentro del paquete; aquí se muestran nombre y campos.",
    sinLista: "Sin lista, la vista previa usa una persona de ejemplo y el paquete sale sin el archivo de contactos.",
  },
};

/** Lo que identifica a la persona en la muestra: sus campos, sin enlaces. */
/** Lo que cambia de una persona a otra en el correo: la palabra del saludo por sexo y los campos con dato (sin
 *  enlaces). Vacío si la plantilla no usa más que el nombre y el enlace: entonces la fila no lleva segunda línea. */
export function datosDePersona(template: MailTemplate, fields: Record<string, string>, trato?: string): string {
  const campos = template.fields
    .map((f) => fields[f.key] ?? "")
    .filter((v) => v && !/^(https?:|mailto:)/i.test(v));
  return [trato ? `"${trato}"` : "", ...campos].filter(Boolean).join(", ");
}

export function SelectorDeColumna({
  label,
  value,
  columnas,
  disabled,
  onChange,
}: {
  label: string;
  value: string | null;
  columnas: readonly string[];
  disabled: boolean;
  onChange: (columna: string | null) => void;
}) {
  return (
    <select
      className="rec-mail-select"
      aria-label={label}
      value={value ?? SIN_COLUMNA}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value || null)}
    >
      <option value={SIN_COLUMNA}>Sin columna</option>
      {columnas.map((c) => <option key={c} value={c}>{c}</option>)}
    </select>
  );
}

export function ImportarArchivo({ etiqueta, disabled, onArchivo, primario }: { etiqueta: string; disabled: boolean; onArchivo: (f: File) => void; primario?: boolean }) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  // "Importar la lista" desde Contactos o desde Envío por Mailchimp llega aquí pidiendo el selector: se abre apenas
  // el panel deja de estar ocupado. Si el navegador lo bloquea por falta de gesto, el botón queda enfocado y a la vista.
  useConsumirLlegada("abrirSelectorDeLista", !disabled, () => {
    const input = entrada.current;
    if (!input) return;
    input.parentElement?.scrollIntoView({ block: "nearest" });
    input.focus({ preventScroll: true });
    input.click();
  });
  const alElegir = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onArchivo(file);
  };
  return (
    <span className={`rec-mail-subir${disabled ? " is-disabled" : ""}`}>
      <input
        id={id}
        ref={entrada}
        type="file"
        accept=".csv,.txt,.tsv,.xlsx,.xlsm,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="pulso-sr-only"
        disabled={disabled}
        onChange={alElegir}
      />
      <label htmlFor={id} className={`pulso-button pulso-button--${primario ? "primary" : "secondary"} pulso-button--sm`}>
        <FileUp size={14} aria-hidden /> {etiqueta}
      </label>
    </span>
  );
}

function FilaDeCampo({
  field,
  otros,
  columna,
  columnas,
  cargados,
  ocupado,
  dialecto,
  onCambiar,
  onQuitar,
  onColumna,
}: {
  dialecto: MailPlatform;
  field: MailField;
  otros: readonly MailField[];
  columna: string | null;
  columnas: readonly string[];
  cargados: boolean;
  ocupado: boolean;
  onCambiar: (field: MailField) => void;
  onQuitar: () => void;
  onColumna: (columna: string | null) => void;
}) {
  const problema = problemaDeCampo(field, otros);
  return (
    <li className="rec-mail-def-campo">
      <span className="rec-mail-def-campo-tags">
        <span className="rec-mail-def-campo-nombre" title={`${field.label || field.key}: cambia con cada persona`}>{field.label || field.key}</span>
        {dialecto === "mailchimp" ? (
          <>
            <span className="rec-mail-def-campo-plataforma" aria-hidden>en Mailchimp</span>
            <input
              className="rec-mail-input rec-mail-input--sm is-mono rec-mail-input--tag"
              aria-label={`Etiqueta de Mailchimp de ${field.label}`}
              value={field.tag}
              maxLength={10}
              onChange={(e) => onCambiar({ ...field, tag: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, "") })}
            />
          </>
        ) : (
          // En SurveyMonkey la etiqueta se elige abajo, en «Para SurveyMonkey».
          <span className="rec-mail-def-campo-sm xfk-mono">{field.sm ? `[${field.sm}]` : "sin etiqueta"}</span>
        )}
        <PulsoButton variant="icon" size="sm" aria-label={`Quitar el campo ${field.label}`} title="Quitar" onClick={onQuitar}>
          <Trash2 size={13} aria-hidden />
        </PulsoButton>
      </span>
      <span className="rec-mail-def-campo-datos">
        <input
          className="rec-mail-input rec-mail-input--sm"
          aria-label={`Nombre del campo ${field.label || field.key}`}
          value={field.label}
          onChange={(e) => onCambiar({ ...field, label: e.target.value })}
        />
        <span className="rec-variables-linea">
          <span className="rec-variables-linea-rotulo" aria-hidden>Columna</span>
          {cargados ? (
            <SelectorDeColumna
              label={`Columna de ${field.label}`}
              value={columna}
              columnas={columnas}
              disabled={ocupado}
              onChange={onColumna}
            />
          ) : (
            <span className="rec-variables-sin-columna">{SIN_LISTA_COLUMNA}</span>
          )}
        </span>
        <span className="rec-variables-linea">
          <span className="rec-variables-linea-rotulo" aria-hidden>Si falta</span>
          <input
            className="rec-mail-input rec-mail-input--sm"
            aria-label={`Si falta el dato de ${field.label}`}
            placeholder="Texto de respaldo (opcional)"
            value={field.fallback ?? ""}
            onChange={(e) => {
              const { fallback: _f, ...resto } = field;
              void _f;
              onCambiar(e.target.value ? { ...resto, fallback: e.target.value } : resto);
            }}
          />
        </span>
      </span>
      {problema ? <span className="rec-mail-problema-linea" role="status">{problema}</span> : null}
    </li>
  );
}

/** Pestaña «Destinatarios»: los campos de cada persona y la lista que los llena. */
export function PanelDestinatarios({
  template,
  destinatarios,
  persona,
  ocupado,
  onEditar,
  onMapear,
  hrefContactos,
  onVerComo,
  dialecto = "mailchimp",
  oferta = null,
  onUsarColumnaDeSexo,
  onVerSaludo,
  saludo = null,
  problemasDelSaludo = [],
  onEditarSaludo,
}: Props) {
  const [nuevo, setNuevo] = useState("");
  const idVariables = useId();
  const texto = TEXTO_DE_PERSONAS[dialecto];
  const cargados = Boolean(destinatarios?.loaded);
  const mapping = destinatarios?.mapping ?? null;
  const columnas = destinatarios?.columns ?? [];
  const counts = destinatarios?.counts ?? null;
  const enlaceAContactos = hrefContactos ? (
    <Link className="rec-mail-link" to={hrefContactos}>
      {cargados ? "Cambiar la lista en Contactos" : "Importar la lista en Contactos"} <ArrowRight size={12} aria-hidden />
    </Link>
  ) : null;

  const agregarCampo = () => {
    if (!nuevo.trim()) return;
    const field = nuevoCampo(nuevo, template.fields);
    onEditar((t) => ({ ...t, fields: [...t.fields, field] }));
    setNuevo("");
  };

  return (
    <div {...CUERPO_DEL_INSPECTOR} className="rec-mail-insp-cuerpo">
      {dialecto === "surveymonkey" && !cargados ? <DestinatariosEnSurveyMonkey /> : null}
      <div className="rec-mail-insp-cabeza">
        <h3>{cargados && counts ? formatoConteoDe(counts.valid, "destinatario") : "Destinatarios"}</h3>
        <p>
          {cargados && destinatarios?.file_name
            ? `de ${destinatarios.file_name}`
            : "La lista con el correo y los datos de cada persona, en CSV o XLSX."}
        </p>
      </div>

      {cargados && counts ? (
        <>
          {oferta?.tipo === "ofrecer" && onUsarColumnaDeSexo ? (
            <div className="rec-personas-trato" role="group" aria-label="Saludo según el sexo">
              <Sparkles size={14} aria-hidden />
              <span>La lista trae "{oferta.columna}": el saludo puede decir Estimado o Estimada según cada persona.</span>
              <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => onUsarColumnaDeSexo(oferta.columna)}>
                Usar "{oferta.columna}" para el saludo
              </PulsoButton>
            </div>
          ) : null}
          {oferta?.tipo === "en-uso" ? (
            <p className="rec-personas-trato is-en-uso" role="status">
              <span>El saludo cambia según "{oferta.columna}".</span>
              {onVerSaludo ? (
                <button type="button" className="rec-mail-link" onClick={onVerSaludo}>
                  Ver el saludo <ArrowRight size={12} aria-hidden />
                </button>
              ) : null}
            </p>
          ) : null}
          <ul
            className="rec-mail-personas"
            aria-label="Muestra de destinatarios"
            data-qa-geometry-group="material-campo/correo/personas"
            data-qa-geometry-contract="equal"
          >
            {destinatarios!.sample.map((p) => (
              <li key={p.index}>
                <button
                  type="button"
                  className={`rec-mail-persona${persona === p.index ? " is-active" : ""}`}
                  aria-pressed={persona === p.index}
                  onClick={() => onVerComo(p.index)}
                >
                  <span className="rec-mail-persona-nombre">
                    <b>{p.nombre || "Sin nombre"}</b>
                    {datosDePersona(template, p.fields, p.trato) ? <span>{datosDePersona(template, p.fields, p.trato)}</span> : null}
                  </span>
                  <span className="rec-mail-persona-n">{p.index}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="rec-mail-nota">
            <ShieldCheck size={13} aria-hidden /> {texto.nota}
          </p>
          {enlaceAContactos}
        </>
      ) : (
        <div className="rec-mail-sin-lista" data-qa-geometry-capacity="owned">
          <Users size={18} aria-hidden />
          <p>{texto.sinLista}</p>
          {enlaceAContactos}
        </div>
      )}

      <section
        className="rec-mail-definiciones rec-variables"
        aria-labelledby={`${idVariables}-titulo`}
        data-qa-geometry-group="material-campo/correo/variables"
        data-qa-geometry-contract="intrinsic"
      >
        <h3 id={`${idVariables}-titulo`} className="rec-variables-titulo">Variables de cada persona</h3>
        <p className="rec-variables-intro">Lo que cambia en cada correo. Cada valor sale de una columna de la lista.</p>
        <div className="rec-variables-bloque" data-qa-geometry-member>
          <span className="xfk-over">Campos</span>
          <ul
            className="rec-mail-def-campos"
            data-qa-geometry-group="material-campo/correo/campos"
            data-qa-geometry-contract="intrinsic"
          >
            <li className="rec-mail-def-campo rec-mail-def-campo--fijo">
              <span className="rec-mail-def-campo-tags">
                <span className="rec-mail-def-campo-nombre" title="Nombre: cambia con cada persona">Nombre</span>
                {dialecto === "mailchimp" ? (
                  <>
                    <span className="rec-mail-def-campo-plataforma" aria-hidden>en Mailchimp</span>
                    <span className="rec-variables-tag-fija xfk-mono" title="Etiqueta fija de Mailchimp para el nombre">FNAME</span>
                  </>
                ) : null}
              </span>
              {/* #12: solo con lista hay una columna de nombre, elegida en Contactos. */}
              <span className="rec-variables-linea">
                <span className="rec-variables-linea-rotulo" aria-hidden>Columna</span>
                {cargados ? (
                  <span className="rec-mail-ayuda">
                    {mapping?.name_column ? <>"{mapping.name_column}", elegida en Contactos.</> : "Elígela en Contactos, en Nombre."}
                  </span>
                ) : (
                  <span className="rec-variables-sin-columna">{SIN_LISTA_COLUMNA}</span>
                )}
              </span>
              {saludo?.fallback ? (
                <span className="rec-variables-linea">
                  <span className="rec-variables-linea-rotulo" aria-hidden>Si falta</span>
                  <span className="rec-mail-ayuda">El saludo dice "{saludo.fallback}".</span>
                </span>
              ) : null}
            </li>
            {template.fields.map((field, i) => (
              <FilaDeCampo
                key={`${field.key}-${i}`}
                field={field}
                otros={template.fields.filter((_, j) => j !== i)}
                columna={mapping?.fields[field.key] ?? null}
                columnas={columnas}
                cargados={cargados}
                ocupado={ocupado}
                dialecto={dialecto}
                onCambiar={(next) => onEditar((t) => ({ ...t, fields: t.fields.map((f, j) => (j === i ? next : f)) }))}
                onQuitar={() => onEditar((t) => ({ ...t, fields: t.fields.filter((_, j) => j !== i) }))}
                onColumna={(columna) => {
                  if (!mapping) return;
                  const fields = { ...mapping.fields };
                  if (columna) fields[field.key] = columna;
                  else delete fields[field.key];
                  onMapear({ ...mapping, fields });
                }}
              />
            ))}
          </ul>
          {dialecto === "surveymonkey" ? (
            <div className="rec-personas-sm">
              <span className="xfk-over">Para {NOMBRE_DE_PLATAFORMA.surveymonkey}</span>
              <span className="rec-mail-ayuda">Cada campo va en una etiqueta del recopilador.</span>
              <MapeoSurveyMonkey template={template} onEditar={onEditar} />
            </div>
          ) : null}
          <form
            className="rec-mail-nuevo-campo"
            onSubmit={(e) => { e.preventDefault(); agregarCampo(); }}
          >
            <input
              className="rec-mail-input rec-mail-input--sm"
              aria-label="Rótulo del campo nuevo"
              placeholder="Campo nuevo (p. ej. Aula)"
              value={nuevo}
              onChange={(e) => setNuevo(e.target.value)}
            />
            <PulsoButton variant="secondary" size="sm" type="submit" disabled={!nuevo.trim()}>
              <Plus size={14} aria-hidden /> Agregar
            </PulsoButton>
          </form>
        </div>
        <div className="rec-variables-bloque" data-qa-geometry-member>
          {saludo && onEditarSaludo ? (
            <SaludoSegunLaPersona
              block={saludo}
              destinatarios={destinatarios}
              plataforma={dialecto}
              problemas={problemasDelSaludo}
              onEditar={onEditarSaludo}
            />
          ) : (
            <section className="rec-trato" aria-label="Saludo según la persona">
              <h4 className="rec-trato-titulo">Saludo según la persona</h4>
              <p className="rec-trato-sin-lista">El correo no tiene bloque Saludo: agrégalo para decir Estimado o Estimada según cada persona.</p>
            </section>
          )}
        </div>
      </section>
      <DatosDeLaCampana template={template} onEditar={onEditar} />
      <TratoDeLaCampana template={template} onEditar={onEditar} />
    </div>
  );
}

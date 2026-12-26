// Enlace personal a la encuesta (ADR 0112 §2, ADR 0150): la encuesta está en
// SurveyMonkey o en Kobo, y la app arma un enlace propio para cada contacto
// efectivo. Generar de nuevo conserva el de quien ya lo tenía.
//
// Lo que identifica a cada persona viaja en la encuesta: en SurveyMonkey, en una
// variable personalizada (se guarda solo si se llama igual que la declarada allí;
// `t` por defecto, hay encuestas con `id`); en Kobo, en un campo oculto del
// formulario que el enlace llena. Por eso el nombre se escribe aquí.
// La pantalla no usa jerga (ContactosVista.test.tsx › «sin jerga en pantalla»).

import { useEffect, useState, type FormEvent } from "react";

import {
  apiMailContactosFormulariosKobo,
  type PerfilDeKobo,
  type PlataformaDelEnlace,
} from "../../../../api/mailContactos";
import { mensajeDeError } from "../../../../components/errorPresentation";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { CheckCircle2, Link2, Loader2 } from "../../../../vendor/lucide-react";
import { opcionesDeFormularios } from "./modeloEnlaceKobo";
import { textoDelResultado } from "./modeloContactos";
import { useContactosStore } from "./store";
import { useRevisionDelFormularioKobo } from "./useRevisionDelFormularioKobo";
import { useAbrirConfiguracion } from "../../../home/useAbrirConfiguracion";
import { ConectarKobo } from "../ruta/ConectarKobo";
import { RecorridoDelCodigo } from "./RecorridoDelCodigo";

type Props = {
  /** `null` mientras se lee la lista. */
  efectivos: number | null;
  conEnlace: number;
  onGenerar: () => void;
};

const PLATAFORMAS: readonly (readonly [PlataformaDelEnlace, string])[] = [
  ["surveymonkey", "SurveyMonkey"],
  ["kobo", "Kobo"],
];

type FormulariosDeKobo = { estado: "cargando" } | { estado: "error"; mensaje: string } | { estado: "listo"; perfiles: PerfilDeKobo[] };

/** Los formularios publicados de Kobo, leídos solo cuando la encuesta está en Kobo. */
function useFormulariosDeKobo(activo: boolean, vuelta: number): FormulariosDeKobo | null {
  const [formularios, setFormularios] = useState<FormulariosDeKobo | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    setFormularios({ estado: "cargando" });
    apiMailContactosFormulariosKobo()
      .then((perfiles) => { if (vigente) setFormularios({ estado: "listo", perfiles }); })
      .catch((causa: unknown) => {
        if (vigente) setFormularios({ estado: "error", mensaje: mensajeDeError(causa, "No se pudieron leer los formularios de Kobo.") });
      });
    return () => { vigente = false; };
  }, [activo, vuelta]);
  return activo ? formularios : null;
}

export function EnlaceDeEncuesta({ efectivos, conEnlace, onGenerar }: Props) {
  const enlace = useContactosStore((s) => s.enlace);
  const setUrl = useContactosStore((s) => s.setUrlDelEnlace);
  const setVariable = useContactosStore((s) => s.setVariableDelEnlace);
  const setPlataforma = useContactosStore((s) => s.setPlataformaDelEnlace);
  const setFormulario = useContactosStore((s) => s.setFormularioDelEnlace);
  // Un código real de la página de la lista, para que el recorrido muestre uno de verdad.
  const ejemplo = useContactosStore((s) => s.lista?.rows.find((f) => f.codigo)?.codigo ?? null);
  const kobo = enlace.plataforma === "kobo";
  const abrirConfiguracion = useAbrirConfiguracion();
  // Conectar Kobo aquí mismo (antes remitía a Ajustes, Cuentas conectadas) vuelve a leer los formularios.
  const [vuelta, setVuelta] = useState(0);
  const formularios = useFormulariosDeKobo(kobo, vuelta);
  const sinCuentaDeKobo = formularios?.estado === "listo" && !formularios.perfiles.some((p) => p.connected);
  const opciones = formularios?.estado === "listo" ? opcionesDeFormularios(formularios.perfiles, enlace.formulario) : null;
  const revision = useRevisionDelFormularioKobo(kobo, enlace.formulario, enlace.perfil, enlace.variable);
  const sinEfectivos = efectivos === 0;
  const enviar = (event: FormEvent) => {
    event.preventDefault();
    onGenerar();
  };
  const describeVariable = enlace.errorEn === "variable" ? "rec-contactos-enlace-error rec-contactos-enlace-ayuda" : "rec-contactos-enlace-ayuda";
  return (
    <section
      className="rec-contactos-enlace"
      aria-labelledby="rec-contactos-enlace-titulo"
      data-testid="contactos-enlace"
    >
      <h2 id="rec-contactos-enlace-titulo" className="rec-contactos-titulo">
        <Link2 size={16} aria-hidden />
        Enlace personal a la encuesta
      </h2>
      <p className="rec-contactos-nota">Cada persona recibe su propio enlace, con su código personal al final; así se sabe quién respondió.</p>
      <form className="rec-contactos-enlace-form" onSubmit={enviar}>
        <div className="rec-contactos-enlace-plataforma">
          <span id="rec-contactos-enlace-plataforma" className="rec-contactos-etiqueta">Encuesta en</span>
          <GlidingRadioGroup
            value={enlace.plataforma}
            options={PLATAFORMAS}
            getOptionValue={(o) => o[0]}
            onValueChange={setPlataforma}
            className="rec-contactos-plataforma"
            aria-labelledby="rec-contactos-enlace-plataforma"
            getOptionProps={() => ({ disabled: enlace.generando })}
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
        </div>
        <div className="rec-contactos-enlace-fila">
          {kobo ? (
            <div className="rec-contactos-enlace-campo rec-contactos-enlace-campo--url">
              <span id="rec-contactos-enlace-formulario" className="rec-contactos-etiqueta">Formulario de Kobo</span>
              <PulsoSelect
                id="rec-contactos-enlace-formulario-select"
                size="sm"
                value={enlace.formulario || undefined}
                placeholder={formularios?.estado === "cargando" ? "Leyendo los formularios de Kobo" : "Elige el formulario"}
                disabled={enlace.generando || !opciones?.opciones.length}
                invalid={enlace.errorEn === "formulario"}
                describedBy={enlace.errorEn === "formulario" ? "rec-contactos-enlace-error" : undefined}
                ariaLabel="Formulario de Kobo"
                options={(opciones?.opciones ?? []).map((o) => ({ value: o.uid, label: o.rotulo }))}
                onValueChange={(uid) => setFormulario(uid, opciones?.opciones.find((o) => o.uid === uid)?.perfil ?? "")}
              />
            </div>
          ) : (
            <label className="rec-contactos-enlace-campo rec-contactos-enlace-campo--url">
              <span className="rec-contactos-etiqueta">Enlace del recopilador de SurveyMonkey</span>
              <input
                id="rec-contactos-enlace-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://es.surveymonkey.com/r/…"
                value={enlace.url}
                aria-invalid={enlace.errorEn === "url" ? true : undefined}
                aria-describedby={enlace.errorEn === "url" ? "rec-contactos-enlace-error" : undefined}
                onChange={(event) => setUrl(event.target.value)}
              />
            </label>
          )}
          <label className="rec-contactos-enlace-campo rec-contactos-enlace-campo--variable">
            <span className="rec-contactos-etiqueta">{kobo ? "Campo del código" : "Variable del código"}</span>
            <input
              id="rec-contactos-enlace-variable"
              type="text"
              autoComplete="off"
              spellCheck={false}
              maxLength={30}
              placeholder="t"
              value={enlace.variable}
              aria-invalid={enlace.errorEn === "variable" ? true : undefined}
              aria-describedby={describeVariable}
              onChange={(event) => setVariable(event.target.value)}
            />
          </label>
          <PulsoButton type="submit" variant={efectivos && conEnlace >= efectivos ? "secondary" : "primary"} size="sm" disabled={enlace.generando || !efectivos}>
            {enlace.generando ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
            {enlace.generando ? "Generando" : "Generar enlaces"}
          </PulsoButton>
        </div>
        {/* Con el formulario elegido, lo que dice Kobo reemplaza al requisito escrito. */}
        {revision?.estado === "listo" ? (
          <p id="rec-contactos-enlace-ayuda" className="rec-contactos-listo" role="status" data-testid="contactos-revision-kobo">
            <CheckCircle2 size={14} aria-hidden />
            <span>{revision.mensaje}</span>
          </p>
        ) : revision?.estado === "falta" || revision?.estado === "error" ? (
          <p id="rec-contactos-enlace-ayuda" className="rec-contactos-aviso" role="status" data-testid="contactos-revision-kobo">
            {revision.mensaje}
          </p>
        ) : (
          <p id="rec-contactos-enlace-ayuda" className="rec-contactos-enlace-ayuda" role={revision ? "status" : undefined}>
            {revision?.estado === "revisando" ? <Loader2 size={12} className="pulso-spin" aria-hidden /> : null}
            {revision?.estado === "revisando"
              ? " Revisando el formulario en Kobo"
              : kobo
                ? `El formulario necesita un campo oculto (hidden) llamado "${enlace.variable.trim() || "t"}", fuera de grupos, y aceptar respuestas sin iniciar sesión.`
                : 'Se llama igual que la variable de la encuesta de SurveyMonkey que guarda el código ("t" si no se cambió).'}
          </p>
        )}
        {kobo && opciones?.aviso && !sinCuentaDeKobo ? <p className="rec-contactos-aviso" role="status">
          {opciones.aviso}
          {opciones.sinRespuesta ? <>{" "}<PulsoButton variant="link" size="sm" onClick={() => abrirConfiguracion("connections")}>Abrir Cuentas conectadas</PulsoButton></> : null}
        </p> : null}
        {kobo && formularios?.estado === "error" ? <p className="rec-contactos-error" role="alert">{formularios.mensaje}</p> : null}
      </form>
      {kobo && sinCuentaDeKobo ? (
        <div className="rec-contactos-conectar-kobo">
          <p className="rec-contactos-aviso" role="status">Falta conectar la cuenta de Kobo donde está el formulario.</p>
          <ConectarKobo onConectado={() => setVuelta((v) => v + 1)} />
        </div>
      ) : null}
      {enlace.error ? (
        <p id="rec-contactos-enlace-error" className="rec-contactos-error" role="alert">{enlace.error}</p>
      ) : enlace.resultado ? (
        <p className="rec-contactos-listo" role="status">
          <CheckCircle2 size={14} aria-hidden />
          <span>
            {textoDelResultado(enlace.resultado)}
          </span>
        </p>
      ) : null}
      {!enlace.error && enlace.resultado?.aviso && !(kobo && revision && revision.estado !== "revisando") ? (
        <p className="rec-contactos-aviso" role="status">{enlace.resultado.aviso}</p>
      ) : null}
      {enlace.error || enlace.resultado ? null : sinEfectivos ? (
        <p className="rec-contactos-enlace-estado">Ningún contacto tiene un correo válido.</p>
      ) : conEnlace > 0 ? (
        <p className="rec-contactos-enlace-estado" role="status">
          {formatoConteoDe(conEnlace, "contacto ya tiene", "contactos ya tienen")} su enlace. Generar de nuevo los conserva.
        </p>
      ) : null}
      <RecorridoDelCodigo plataforma={enlace.plataforma} variable={enlace.variable} ejemplo={ejemplo} />
    </section>
  );
}

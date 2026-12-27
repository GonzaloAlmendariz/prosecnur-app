// Formularios › Uso y Kobo de un formulario.
//
// Decisión de Gonzalo (9 dic 2026): el uso se declara en el formulario. Un formulario es la encuesta del estudio
// o un formulario de control de campo (el consolidado del recorrido de la UMP, la verificación de una llamada).
// El de control exige los campos con los que Monitoreo lo cruza, y cuáles son depende del tipo de estudio: el
// diálogo los lista con su estado y no deja publicar en Kobo mientras falte uno.
//
// Publicar cambios pasa antes por la comparación con lo que Kobo tiene (CambiosEnKobo.tsx), y un formulario con
// errores no se publica.
//
// Kobo: publicar desde aquí (la app sube el mismo XLSForm de "Exportar .xlsx" y lo despliega), vincular un
// proyecto que ya existe pegando su dirección, o seguir exportando el .xlsx y subirlo a mano, como siempre.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog } from "../../components/Dialog";
import { GlidingTabList } from "../../components/GlidingTabList";
import { PulsoButton, PulsoButtonEnlace } from "../../components/PulsoButton";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  ExternalLink,
  Link2,
  Loader2,
  UploadCloud,
  ClipboardCheck,
} from "../../vendor/lucide-react";
import {
  apiCompararConKobo,
  apiConexionDeFormulario,
  apiDeclararUso,
  apiDesvincularKobo,
  apiPublicarEnKobo,
  apiVincularKobo,
  type CampoDeControl,
  type ComparacionConKobo,
  type ConexionDeFormulario,
  type UsoDeFormulario,
} from "../../api/formulariosConexion";
import { apiXlsformFormGet } from "../../api/xlsformEditor";
import { fechaConHora } from "../../lib/formatoFecha";
import type { CorreccionParaKobo } from "../xlsformEditor/opciones/conservarEnKobo";
import { erroresDelFormulario } from "../xlsformEditor/shell/avisosDelFormulario";
import { CambiosEnKobo } from "./CambiosEnKobo";
import { enElEstudio } from "./nombresDeFamilia";
import "./usoYKobo.css";

const USOS: Array<{ clave: UsoDeFormulario; rotulo: string }> = [
  { clave: "encuesta", rotulo: "Encuesta del estudio" },
  { clave: "control", rotulo: "Control de campo" },
  { clave: "registro", rotulo: "Registro de datos" },
];

const NOMBRE_DE_TIPO: Record<string, string> = {
  select_one: "selección única",
  text: "texto",
  integer: "número entero",
  date: "fecha",
};

function tiposEsperados(campo: CampoDeControl) {
  return campo.tipos.map((tipo) => NOMBRE_DE_TIPO[tipo] ?? tipo).join(" o ");
}

function Campo({ campo }: { campo: CampoDeControl }) {
  const Icono = campo.estado === "ok" ? CheckCircle2 : campo.estado === "tipo" ? AlertTriangle : CircleDot;
  return (
    <li className={`fcx-campo is-${campo.estado}`}>
      <Icono size={15} aria-hidden="true" />
      <div>
        <strong>{campo.rotulo}</strong>
        <span className="fcx-campo-nombre"><code>{campo.nombre}</code>, {tiposEsperados(campo)}</span>
        <span className="fcx-campo-para">
          {campo.estado === "ok"
            ? campo.encontrado && campo.encontrado !== campo.nombre ? `Lo cubre ${campo.encontrado}. ${campo.para}.` : `${campo.para}.`
            : campo.estado === "tipo"
              ? `${campo.encontrado ?? campo.nombre} es de tipo ${campo.tipo}: tiene que ser ${tiposEsperados(campo)}.`
              : `Falta. ${campo.para}.`}
        </span>
      </div>
    </li>
  );
}

export function UsoYKoboDialog({ formId, abierto, onCerrar, onCambio, onCorregir }: {
  formId: string;
  abierto: boolean;
  onCerrar: () => void;
  /** Cambió el uso o el vínculo: la biblioteca relee. */
  onCambio?: () => void;
  /** Con el formulario abierto en el editor: escribe la corrección, la guarda y dice si se pudo. */
  onCorregir?: (correccion: CorreccionParaKobo) => Promise<boolean>;
}) {
  const [conexion, setConexion] = useState<ConexionDeFormulario | null>(null);
  const [ocupado, setOcupado] = useState<"" | "leyendo" | "uso" | "comparando" | "corrigiendo" | "publicando" | "vinculando" | "quitando">("");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [direccion, setDireccion] = useState("");
  const [cambiando, setCambiando] = useState(false);
  const [comparacion, setComparacion] = useState<ComparacionConKobo | null>(null);
  // Títulos de los errores del formulario guardado, que es el que se publica.
  const [errores, setErrores] = useState<string[]>([]);

  useEffect(() => {
    if (!abierto) return undefined;
    let vigente = true;
    setOcupado("leyendo");
    setError("");
    setAviso("");
    setComparacion(null);
    setErrores([]);
    Promise.all([apiConexionDeFormulario(formId), apiXlsformFormGet(formId)])
      .then(([c, f]) => {
        if (!vigente) return;
        setConexion(c);
        setErrores(erroresDelFormulario(f.form?.workbook).map((e) => e.title));
      })
      .catch((e: Error) => { if (vigente) setError(e.message); })
      .finally(() => { if (vigente) setOcupado(""); });
    return () => { vigente = false; };
  }, [abierto, formId]);

  async function hacer(tipo: typeof ocupado, accion: () => Promise<string | void>) {
    setOcupado(tipo);
    setError("");
    setAviso("");
    try {
      const mensaje = await accion();
      setConexion(await apiConexionDeFormulario(formId));
      if (mensaje) setAviso(mensaje);
      onCambio?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado("");
    }
  }

  async function comparar() {
    setOcupado("comparando");
    setError("");
    setAviso("");
    try {
      setComparacion(await apiCompararConKobo(formId));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado("");
    }
  }

  async function corregir(correccion: CorreccionParaKobo) {
    if (!onCorregir) return;
    setOcupado("corrigiendo");
    setError("");
    try {
      if (!(await onCorregir(correccion))) throw new Error("El formulario cambió y esta corrección ya no aplica.");
      setComparacion(await apiCompararConKobo(formId));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado("");
    }
  }

  const uso = conexion?.uso ?? "encuesta";
  // Un registro se revisa contra su propio contrato (unidad, fecha y quién registra), no contra el de control.
  const control = uso === "registro" ? conexion?.contrato_uso ?? null : conexion?.control ?? null;
  const esControl = uso === "control";
  const kobo = conexion?.kobo ?? null;
  const faltanCampos = uso !== "encuesta" && control !== null && !control.cumple;
  const bloqueado = faltanCampos || errores.length > 0;
  const motivoBloqueo = faltanCampos
    ? "Primero agrega los campos obligatorios."
    : errores.length ? `Corrige ${errores.length === 1 ? "el error" : `los ${errores.length} errores`} del formulario: ${errores.slice(0, 3).join(". ")}${errores.length > 3 ? `. Y ${errores.length - 3} más` : ""}.` : "";
  const nFaltan = control?.obligatorios.filter((c) => c.estado !== "ok").length ?? 0;

  return (
    <Dialog
      size="md"
      open={abierto}
      onOpenChange={(v) => { if (!v) onCerrar(); }}
      icon={<ClipboardCheck size={16} aria-hidden="true" />}
      title="Uso y Kobo"
      subtitle={conexion?.nombre ?? ""}
      footer={<PulsoButton variant="secondary" size="sm" onClick={onCerrar}>Listo</PulsoButton>}
      className="fcx-dialogo"
    >
      <div className="fcx" data-audit-ready={ocupado === "leyendo" ? "cargando" : "true"} aria-busy={ocupado === "leyendo" || undefined}>
        {error ? <p className="fcx-nota is-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {error}</p> : null}
        {aviso ? <p className="fcx-nota is-ok" role="status"><CheckCircle2 size={14} aria-hidden="true" /> {aviso}</p> : null}

        <section className="fcx-bloque" aria-labelledby="fcx-uso">
          <h3 id="fcx-uso">Uso del formulario</h3>
          <GlidingTabList
            activeKey={uso}
            mode="tabs"
            role="radiogroup"
            aria-label="Uso del formulario"
            className="pulso-segmentado is-compacto"
            onRovingKeyChange={(clave) => {
              if (clave !== uso && USOS.some((u) => u.clave === clave)) void hacer("uso", () => apiDeclararUso(formId, clave as UsoDeFormulario).then(() => undefined));
            }}
          >
            {USOS.map((opcion) => (
              <button
                key={opcion.clave}
                type="button"
                role="radio"
                data-gliding-key={opcion.clave}
                aria-checked={uso === opcion.clave}
                disabled={!conexion || Boolean(ocupado)}
                onClick={() => { if (opcion.clave !== uso) void hacer("uso", () => apiDeclararUso(formId, opcion.clave).then(() => undefined)); }}
              >
                {opcion.rotulo}
              </button>
            ))}
          </GlidingTabList>
          {uso === "encuesta" ? (
            <p className="fcx-ayuda">Sus respuestas son las que cuentan en el avance de Monitoreo y se procesan en Procesamiento.</p>
          ) : control ? (
            <>
              <p className="fcx-ayuda">
                {control.titulo}. {control.descripcion}{esControl ? " No cuenta en el avance: Monitoreo lo lee aparte para auditar el campo." : ""}
              </p>
              <div className="fcx-contrato">
                <h4>
                  Campos obligatorios {enElEstudio(conexion?.familia ?? "")}
                  <em className={control.cumple ? "is-ok" : "is-falta"}>
                    {control.cumple ? "Completos" : `Falta${nFaltan === 1 ? "" : "n"} ${nFaltan}`}
                  </em>
                </h4>
                <ul>{control.obligatorios.map((campo) => <Campo key={campo.nombre} campo={campo} />)}</ul>
                {control.opcionales.length ? (
                  <details className="fcx-opcionales">
                    <summary>
                      Campos opcionales{esControl ? " que Monitoreo aprovecha" : ""} ({control.opcionales.filter((c) => c.estado === "ok").length} de {control.opcionales.length})
                    </summary>
                    <ul>{control.opcionales.map((campo) => <Campo key={campo.nombre} campo={campo} />)}</ul>
                  </details>
                ) : null}
                <p className="fcx-ayuda">Cada campo se reconoce por el código de la pregunta, no por su texto. El formulario puede llevar más preguntas.</p>
              </div>
              {esControl ? <div className="fcx-campanas">
                <h4>Campañas de Material de campo</h4>
                {conexion?.campanas.length ? (
                  <ul>{conexion.campanas.map((c) => <li key={c.id}>{c.nombre}</li>)}</ul>
                ) : (
                  <p className="fcx-ayuda">Todavía no va en ninguna campaña.</p>
                )}
                <Link className="fcx-enlace" to="/material-campo?panel=formularios-control" onClick={onCerrar}>Asignar en Material de campo</Link>
              </div> : null}
            </>
          ) : null}
        </section>

        <section className="fcx-bloque" aria-labelledby="fcx-kobo">
          <h3 id="fcx-kobo">Proyecto en Kobo</h3>
          {kobo && !cambiando ? (
            <div className="fcx-kobo">
              <div className="fcx-kobo-ficha">
                <strong>{kobo.nombre || kobo.asset_uid}</strong>
                <span>
                  {kobo.origen === "publicado"
                    ? `Publicado desde la app el ${fechaConHora(kobo.publicado_en)}`
                    : `Vinculado el ${fechaConHora(kobo.vinculado_en)}`}
                  , código {kobo.asset_uid}
                </span>
              </div>
              <div className="fcx-acciones">
                <PulsoButtonEnlace variant="ghost" size="sm" href={kobo.url} target="_blank" rel="noreferrer">
                  Abrir en Kobo <ExternalLink size={13} aria-hidden="true" />
                </PulsoButtonEnlace>
                {comparacion ? null : (
                  <PulsoButton variant="secondary" size="sm" disabled={!conexion || Boolean(ocupado) || bloqueado} onClick={() => void comparar()}>
                    {ocupado === "comparando" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <UploadCloud size={14} aria-hidden="true" />}
                    {ocupado === "comparando" ? "Comparando con Kobo" : "Publicar los cambios"}
                  </PulsoButton>
                )}
                <PulsoButton variant="ghost" size="sm" disabled={Boolean(ocupado)} onClick={() => { setCambiando(true); setDireccion(""); setComparacion(null); }}>
                  Cambiar de proyecto
                </PulsoButton>
                <PulsoButton
                  variant="ghost"
                  size="sm"
                  disabled={Boolean(ocupado)}
                  onClick={() => void hacer("quitando", async () => {
                    await apiDesvincularKobo(formId);
                    setComparacion(null);
                    return "Se quitó el vínculo. El proyecto sigue en Kobo y las fuentes de Monitoreo no cambian.";
                  })}
                >
                  Quitar vínculo
                </PulsoButton>
              </div>
              {bloqueado ? <span className="fcx-camino-bloqueo">{motivoBloqueo}</span> : null}
              {comparacion && !bloqueado ? (
                <CambiosEnKobo
                  comparacion={comparacion}
                  ocupado={Boolean(ocupado)}
                  publicando={ocupado === "publicando"}
                  onCorregir={onCorregir ? (c) => void corregir(c) : undefined}
                  onCancelar={() => setComparacion(null)}
                  onPublicar={() => void hacer("publicando", async () => {
                    await apiPublicarEnKobo(formId);
                    setComparacion(null);
                    return "Kobo tiene la versión actual del formulario.";
                  })}
                />
              ) : null}
            </div>
          ) : (
            <div className="fcx-caminos">
              <div className="fcx-camino">
                <strong>Publicar en Kobo</strong>
                <span>La app sube este formulario a la cuenta de Kobo conectada y lo despliega. Monitoreo lo ofrece para conectarlo con un clic.</span>
                <PulsoButton
                  variant="primary"
                  size="sm"
                  disabled={!conexion || Boolean(ocupado) || bloqueado}
                  onClick={() => void hacer("publicando", async () => {
                    await apiPublicarEnKobo(formId);
                    setCambiando(false);
                    return "Publicado y desplegado en Kobo.";
                  })}
                >
                  {ocupado === "publicando" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <UploadCloud size={14} aria-hidden="true" />}
                  {ocupado === "publicando" ? "Publicando" : "Publicar en Kobo"}
                </PulsoButton>
                {bloqueado ? <span className="fcx-camino-bloqueo">{motivoBloqueo}</span> : null}
              </div>
              <div className="fcx-camino">
                <strong>Vincular un proyecto que ya existe</strong>
                <span>Si ya lo subiste a Kobo, pega la dirección del proyecto.</span>
                <div className="fcx-vincular">
                  <input
                    value={direccion}
                    onChange={(e) => setDireccion(e.currentTarget.value)}
                    placeholder="https://kf.kobotoolbox.org/#/forms/aBcD123"
                    aria-label="Dirección del proyecto en Kobo"
                  />
                  <PulsoButton
                    variant="secondary"
                    size="sm"
                    disabled={!direccion.trim() || Boolean(ocupado)}
                    onClick={() => void hacer("vinculando", async () => {
                      const r = await apiVincularKobo(formId, direccion.trim());
                      setCambiando(false);
                      return r.nombre_leido ? "Vinculado." : "Vinculado. La cuenta de Kobo conectada no pudo leer el nombre del proyecto; Monitoreo avisará si no tiene acceso.";
                    })}
                  >
                    <Link2 size={14} aria-hidden="true" /> Vincular
                  </PulsoButton>
                </div>
              </div>
              <div className="fcx-camino is-manual">
                <strong>Subirlo a mano</strong>
                <span>Exportar .xlsx, en la barra del editor, da el XLSForm para subirlo a Kobo u ODK como siempre.</span>
                {cambiando ? <PulsoButton variant="ghost" size="sm" onClick={() => setCambiando(false)}>Cancelar el cambio</PulsoButton> : null}
              </div>
            </div>
          )}
        </section>
      </div>
    </Dialog>
  );
}

// «Nueva campaña» (ADR 0111 §2): primero el tipo, después lo que ese tipo pide.
//
// Panel direccionable `?panel=nueva-campana` (clase «dialogo»). Se ven los tipos
// que el estudio declara en el Planner (todos si no declaró perfiles, ADR 0122 P2);
// el que no se puede crear dice por qué (aulas y territorial
// si el proyecto ya tiene la suya; territorial sin muestra enviada desde Hojas
// de ruta). La territorial pide la fase cuando piloto y campo real tienen envío. Un correo nace de una plantilla real, en
// blanco o de un correo existente (abre «Importar un correo existente»).
//
// Contrato de Superficie:
// - C1: `material-campo/campanas/nueva-tipos` y `…/nueva-origenes` (equal),
//   una opción por miembro.
// - C2/C4: ancho fijo por viewport, alto tope de la ventana y un único dueño de
//   scroll (`.rec-nueva-cuerpo`); título y pie quedan fijos.

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import type { RegistroDeCampanas, RondaLibre, TipoDeCampana } from "../../../api/materialCampanas";
import type { FaseTerritorial } from "../../../api/materialTerritorial";
import { MAIL_PLATFORMS, type MailPlatform, type MailPreset } from "../../../api/materialMail";
import { PistaDeCierre } from "../../../components/Dialog";
import { PulsoButton, PulsoButtonEnlace } from "../../../components/PulsoButton";
import type { ControlPanel } from "../../../lib/navegacion/paneles";
import { ArrowLeft, ClipboardList, FileCode2, FilePlus2, Loader2, Map as MapaIcono, Plus, Route, X } from "../../../vendor/lucide-react";
import { PANEL_CANALES_PUBLICOS } from "./panelesCampanas";
import { NOMBRE_DE_PLATAFORMA, RESUMEN_DE_PLATAFORMA } from "../correos/dialectos";
import { LARGO_ACTOR, LARGO_NOMBRE, ORIGEN_EN_BLANCO, problemaDelActor, problemaDelNombre } from "../correos/modeloCampanas";
import { ContadorDeNombre } from "./ContadorDeNombre";
import { origenDePreset } from "../correos/modeloCorreo";
import { AvisoDeNombreRepetido } from "./AvisoDeNombreRepetido";
import { hrefDeCampana } from "./direccionDeCampanas";
import { enfocarPrimerControl, useFocoDeRetorno } from "./focoDeRetorno";
import { NOMBRE_CAMPANA_AULAS, NOMBRE_CAMPANA_TELEFONICA, NOMBRE_CAMPANA_TERRITORIAL, NOMBRE_DE_ACREDITACION, QUE_ES_EL_TIPO, ROTULO_DE_FASE, ROTULO_DEL_TIPO, disponibilidadDe, fechaCorta } from "./modeloRegistro";
import { eleccionDeFase, faseParaCrear } from "../territorial/fasesDelEnvio";
import { useEnviosTerritoriales } from "../territorial/useEnviosTerritoriales";
import { campanaHomonima, nombreDeLaRonda } from "./nombreUnico";
import { ICONO_DEL_TIPO } from "./tiposDeCampana";
import type { FuenteDelRegistro } from "./useRegistroDeCampanas";
import "../correos/correosCampanas.css";
import "./campanas.css";
import { CargaDeBloque } from "../../../components/CargaDeBloque";

export type Resultado = { ok: true } | { ok: false; mensaje: string };

type Props = {
  panel: ControlPanel;
  registro: RegistroDeCampanas | null;
  fuente: FuenteDelRegistro | null;
  presets: readonly MailPreset[];
  miniaturas: Record<string, string | null>;
  ocupado: boolean;
  onCrearAulas: (name: string) => Promise<Resultado>;
  /** `fase` es `null` cuando el backend debe usar la activa (ninguna fase con envío conocida). */
  onCrearTerritorial: (name: string, fase: FaseTerritorial | null) => Promise<Resultado>;
  /** En acreditación, `ronda` es el público y la ronda del Modelo que abre (ADR 0125 §5). */
  onCrearTelefonica: (name: string, ronda?: { publico: string; ronda: number }) => Promise<Resultado>;
  /** ADR 0125 A4: el Planner fija `material.proposito`; en acreditación los nombres lo dicen. */
  proposito?: "acreditacion" | null;
  /**
   * ADR 0155 §1: la supervisión ya no se crea como campaña (es una sección de la telefónica). Se
   * acepta mientras MaterialCampoShell lo pase; no se usa.
   */
  onCrearSupervision?: (name: string, lote: string) => Promise<Resultado>;
  onCrearCorreo: (input: { name: string; actor: string; origen: string; platform: MailPlatform; ronda?: { publico: string; ronda: number } }) => Promise<Resultado>;
  /** «Desde un correo existente…»: cambia este diálogo por el de importar. */
  onImportar: (platform: MailPlatform, ronda?: { publico: string; ronda: number }) => void;
  /** El tipo con que se abre (elegido en el vacío de la lista); sin él, el diálogo empieza por elegir. */
  tipoInicial?: TipoDeCampana | null;
};

// ADR 0155 §1: la supervisión es una sección de la campaña telefónica; las campañas de supervisión que ya
// existen se siguen abriendo, pero no se crean nuevas.
const TIPOS: readonly TipoDeCampana[] = ["aulas", "territorial", "telefonica", "correo"];

function Miniatura({ html, titulo }: { html: string | null | undefined; titulo: string }) {
  return (
    <span className="rec-nueva-mini" aria-hidden>
      {html ? <iframe title={`Miniatura de ${titulo}`} tabIndex={-1} sandbox="allow-same-origin" srcDoc={html} scrolling="no" /> : null}
    </span>
  );
}

/** Los tipos del estudio a la vista; el que no se puede crear dice por qué. */
/** El territorial está entre los tipos del estudio y espera la muestra de Hojas de ruta. */
const faltaEnviarLaMuestra = (registro: RegistroDeCampanas) => disponibilidadDe(registro, "territorial").del_estudio !== false
  && /env[ií]a la muestra/i.test(disponibilidadDe(registro, "territorial").motivo ?? "");

/** El estudio solo ofrece el territorial y falta la muestra: no hay tipo que elegir, el envío crea la campaña. */
export const soloFaltaLaMuestra = (registro: RegistroDeCampanas) => faltaEnviarLaMuestra(registro)
  && TIPOS.every((t) => t === "territorial" || disponibilidadDe(registro, t).del_estudio === false);

const A_ENVIAR_LA_MUESTRA = "/hojas-ruta?seccion=seleccion&panel=salidas";

export function EnviarLaMuestra() {
  const navegar = useNavigate();
  return (
    <PulsoButtonEnlace variant="secondary" size="sm" href={A_ENVIAR_LA_MUESTRA} onClick={(e) => { e.preventDefault(); navegar(A_ENVIAR_LA_MUESTRA); }}>
      <MapaIcono size={14} aria-hidden /> Enviar la muestra desde Hojas de ruta
    </PulsoButtonEnlace>
  );
}

export function TiposDeCampana({ registro, ocupado, onElegir }: {
  registro: RegistroDeCampanas | null;
  ocupado: boolean;
  onElegir: (tipo: TipoDeCampana) => void;
}) {
  const ids = useId();
  return (
    <>
    <ul
      className="rec-nueva-tipos"
      data-qa-geometry-group="material-campo/campanas/nueva-tipos"
      data-qa-geometry-contract="equal"
      aria-label="Tipo de campaña"
    >
      {/* ADR 0122 P2: sólo los tipos que el estudio declara en el Planner. */}
      {TIPOS.filter((t) => !registro || disponibilidadDe(registro, t).del_estudio !== false).map((t) => {
        const disp = registro ? disponibilidadDe(registro, t) : { disponible: false, motivo: null };
        const Icono = ICONO_DEL_TIPO[t];
        return (
          <li key={t} data-qa-geometry-member>
            <button
              type="button"
              className="rec-nueva-tipo"
              disabled={!disp.disponible || ocupado}
              aria-describedby={disp.motivo ? `${ids}-motivo-${t}` : undefined}
              onClick={() => onElegir(t)}
            >
              <Icono size={20} aria-hidden className="rec-nueva-tipo-icono" />
              <b>{ROTULO_DEL_TIPO[t]}</b>
              <small>{QUE_ES_EL_TIPO[t]}</small>
              {disp.motivo ? <span id={`${ids}-motivo-${t}`} className="rec-nueva-motivo">{disp.motivo}</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
    {/* Checklist F18: el territorial sin envío dice por qué y lleva a donde se envía (no cabe dentro del botón deshabilitado). */}
    {/* Solo si el estudio ofrece el territorial: en uno telefónico o de correo, Hojas de ruta no viene al caso. */}
    {registro && faltaEnviarLaMuestra(registro) ? <p className="rec-nueva-ir-hojas"><EnviarLaMuestra /></p> : null}
    </>
  );
}

/** Las rondas de cada público que todavía no tienen su campaña (telefónica o correo), para elegir cuál se abre. */
function RondasLibres({ ids, rondas, elegida, registro, onElegir }: {
  ids: string;
  rondas: readonly RondaLibre[];
  elegida: string | null;
  registro: RegistroDeCampanas | null;
  onElegir: (id: string) => void;
}) {
  if (!rondas.length) return null;
  return (
    <fieldset className="rec-nueva-plataformas">
      <legend>Público y ronda</legend>
      <span className="rec-nueva-plataformas-opciones">
        {rondas.map((r) => (
          <label key={r.id} className={`rec-nueva-plataforma${elegida === r.id ? " is-on" : ""}`}>
            <input type="radio" name={`${ids}-ronda`} value={r.id} checked={elegida === r.id} onChange={() => onElegir(r.id)} />
            <span>
              <b>{r.etiqueta}, ronda {r.ronda}</b>
              <small>{r.viene_de ? `Viene de "${registro?.campaigns.find((c) => c.id === r.viene_de)?.name ?? r.viene_de}"` : r.ronda > 1 ? "La ronda anterior todavía no tiene su campaña" : "Primera ronda"}</small>
            </span>
          </label>
        ))}
      </span>
    </fieldset>
  );
}

const A_FICHA_DEL_ESTUDIO = "/material-campo?panel=estudio";
const A_CANALES_POR_PUBLICO = `/material-campo?panel=${PANEL_CANALES_PUBLICOS.id}`;

export function DialogoNuevaCampana({ panel, registro, fuente, presets, miniaturas, ocupado, onCrearAulas, onCrearTerritorial, onCrearTelefonica, proposito = null, onCrearCorreo, onImportar, tipoInicial = null }: Props) {
  const ids = useId();
  const navegar = useNavigate();
  const { abierto, cerrar } = panel;
  const [tipo, setTipo] = useState<TipoDeCampana | null>(null);
  const [nombre, setNombre] = useState("");
  const [actor, setActor] = useState("");
  const [origen, setOrigen] = useState<string>(ORIGEN_EN_BLANCO);
  const [plataforma, setPlataforma] = useState<MailPlatform>("mailchimp");
  const [error, setError] = useState("");
  const cuerpo = useRef<HTMLFormElement>(null);
  const [fase, setFase] = useState<FaseTerritorial | null>(null);
  const [rondaElegida, setRondaElegida] = useState<string | null>(null);
  // ADR 0125 §5 y ADR 0161: en acreditación la telefónica y el correo abren una ronda de un público.
  const rondasDe = (t: TipoDeCampana | null) => (t === "telefonica" || t === "correo" ? registro?.tipos.find((x) => x.tipo === t)?.rondas_libres ?? [] : []);
  const rondasLibres = rondasDe(tipo);
  const ronda = rondasLibres.find((r) => r.id === rondaElegida) ?? null;
  const territorialDisponible = registro ? disponibilidadDe(registro, "territorial").disponible : false;
  // Un estudio que ofrece un solo tipo no tiene "otro tipo" al que volver.
  const tiposOfrecidos = TIPOS.filter((t) => !registro || disponibilidadDe(registro, t).del_estudio !== false).length;
  const envios = useEnviosTerritoriales(abierto && territorialDisponible);
  const eleccion = eleccionDeFase(envios.envios);

  useEffect(() => {
    if (abierto) return;
    setTipo(null);
    setFase(null);
    setRondaElegida(null);
    setNombre("");
    setActor("");
    setError("");
    // Al reabrir, la plataforma y el origen vuelven a su valor de partida: el diálogo no recuerda la campaña anterior.
    setPlataforma("mailchimp");
    setOrigen(presets.length ? presets[0].preset_id : ORIGEN_EN_BLANCO);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se reinicia solo al cerrar, no cuando llegan los presets
  }, [abierto]);

  // La primera plantilla real es el origen por defecto cuando llegan los presets.
  useEffect(() => {
    if (presets.length) setOrigen((o) => (o === ORIGEN_EN_BLANCO ? presets[0].preset_id : o));
  }, [presets]);

  // Un tipo que el estudio ya no admite (el telefónico con su campaña creada) no se elige: su tarjeta dice la causa
  // y el pie no pide cambiar el nombre de algo que no se puede crear.
  const sePuedeCrear = (t: TipoDeCampana) => !registro || disponibilidadDe(registro, t).disponible;
  const elegir = (t: TipoDeCampana) => {
    if (!TIPOS.includes(t) || !sePuedeCrear(t)) return;
    setTipo(t);
    setError("");
    // El correo sin rondas declaradas no trae nombre: sale del público (escribirPublico).
    const deAcreditacion = proposito === "acreditacion" && (t !== "correo" || rondasDe(t).length > 0) ? NOMBRE_DE_ACREDITACION[t] : undefined;
    setNombre(deAcreditacion ?? (t === "aulas" ? NOMBRE_CAMPANA_AULAS : t === "territorial" ? NOMBRE_CAMPANA_TERRITORIAL : t === "telefonica" ? NOMBRE_CAMPANA_TELEFONICA : ""));
    setRondaElegida(null);
    const libres = rondasDe(t);
    if (libres.length === 1) elegirRonda(libres[0].id, t, deAcreditacion);
  };
  // En acreditación hay una telefónica por público y ronda: el nombre por defecto suma el público,
  // así la segunda no choca con la primera. Un nombre que el analista ya escribió no se toca.
  const elegirRonda = (id: string, t: TipoDeCampana | null = tipo, base = t ? NOMBRE_DE_ACREDITACION[t] : undefined) => {
    setRondaElegida(id);
    const r = rondasDe(t).find((x) => x.id === id);
    if (!r) return;
    // El correo de una ronda va al público de esa ronda: su actor es el público.
    if (t === "correo") setActor(r.publico.slice(0, LARGO_ACTOR));
    if (base) setNombre((actual) => nombreDeLaRonda(base, r, actual));
  };
  // Sin rondas declaradas, el nombre del correo sigue al público mientras el analista no escriba otro.
  const escribirPublico = (valor: string) => {
    const propuesto = (publico: string) => (publico.trim() ? `${ROTULO_DEL_TIPO.correo}, ${publico.trim()}`.slice(0, LARGO_NOMBRE) : "");
    if (!rondasLibres.length && nombre === propuesto(actor)) setNombre(propuesto(valor));
    setActor(valor);
  };
  // El registro se relee tras crear una campaña: si el tipo elegido dejó de estar disponible, se suelta.
  useEffect(() => {
    if (tipo && !sePuedeCrear(tipo)) setTipo(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- depende del registro, no de la función
  }, [registro, tipo]);
  // Abierto desde el vacío de la lista con un tipo ya elegido: se elige al abrir, una vez.
  useEffect(() => {
    if (abierto && tipoInicial && !tipo) elegir(tipoInicial);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir
  }, [abierto, tipoInicial]);

  // Un estudio que ofrece un solo tipo, y ese tipo se puede crear: queda elegido al abrir (pedir que se elija
  // la única opción era un paso sin decisión).
  const unicoTipo = (() => {
    if (!registro) return null;
    const ofrecidos = TIPOS.filter((t) => disponibilidadDe(registro, t).del_estudio !== false);
    return ofrecidos.length === 1 && disponibilidadDe(registro, ofrecidos[0]).disponible ? ofrecidos[0] : null;
  })();
  useEffect(() => {
    if (abierto && unicoTipo && !tipo && !tipoInicial) elegir(unicoTipo);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al abrir o cuando llega el registro
  }, [abierto, unicoTipo]);

  const problema = nombre.trim() ? problemaDelNombre(nombre) ?? (tipo === "correo" ? problemaDelActor(actor) : null) : null;
  // F1: el nombre no se repite; la campaña que ya lo usa se ofrece para abrirla.
  const homonima = tipo && registro ? campanaHomonima(nombre, registro.campaigns) : null;
  // F12: por qué «Crear campaña» todavía no se puede pulsar, dicho junto al botón.
  const faltaFase = tipo === "territorial" && eleccion.tipo === "elegir" && !fase;
  const faltaRonda = (tipo === "telefonica" || tipo === "correo") && rondasLibres.length > 0 && !ronda;
  // Ningún tipo del estudio se puede crear (p. ej. el telefónico ya tiene su campaña): no hay nada que elegir, y cada
  // tarjeta ya dice su causa.
  const ningunoDisponible = Boolean(registro) && TIPOS.every((t) => {
    const d = disponibilidadDe(registro as RegistroDeCampanas, t);
    return d.del_estudio === false || !d.disponible;
  });
  const motivo = !tipo
    ? "Elige un tipo para seguir."
    : faltaFase
      ? "Elige de qué fase se lee la muestra."
      : faltaRonda
      ? "Elige el público y la ronda."
      : !nombre.trim()
      ? tipo === "correo" && !actor.trim() ? "Escribe el público de la campaña." : "Escribe el nombre de la campaña."
      : homonima
        ? "Cambia el nombre: ya lo usa otra campaña."
        : null;
  const alCerrar = useFocoDeRetorno(abierto, ['[data-retorno="nueva-campana"]']);

  // El botón desaparece al volver: el foco pasa a la primera tarjeta en vez de perderse.
  const volverALosTipos = () => {
    setTipo(null);
    requestAnimationFrame(() => cuerpo.current?.querySelector<HTMLButtonElement>(".rec-nueva-tipo:not(:disabled)")?.focus());
  };

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    if (!tipo || problema || homonima || !nombre.trim() || faltaFase || faltaRonda) return;
    setError("");
    const out = tipo === "aulas"
      ? await onCrearAulas(nombre)
      : tipo === "territorial"
        ? await onCrearTerritorial(nombre, faseParaCrear(eleccion, fase))
        : tipo === "telefonica"
        ? await onCrearTelefonica(nombre, ronda ? { publico: ronda.publico, ronda: ronda.ronda } : undefined)
        : await onCrearCorreo({ name: nombre, actor, origen, platform: plataforma, ronda: ronda ? { publico: ronda.publico, ronda: ronda.ronda } : undefined });
    if (!out.ok) setError(out.mensaje);
  };

  return (
    <Dialog.Root open={abierto} onOpenChange={(siguiente) => { if (!siguiente && !ocupado) cerrar(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="rec-camp-velo" />
        <Dialog.Content
          className="rec-nueva"
          {...panel.props}
          // Se monta sólo con el registro leído: está listo.
          data-audit-ready="true"
          aria-busy={ocupado}
          aria-describedby={`${ids}-desc`}
          onOpenAutoFocus={enfocarPrimerControl}
          onCloseAutoFocus={alCerrar}
        >
          <header className="rec-nueva-cabeza">
            <span>
              <Dialog.Title className="rec-nueva-titulo">{tipo ? `Nueva campaña: ${ROTULO_DEL_TIPO[tipo].toLowerCase()}` : "Nueva campaña"}</Dialog.Title>
              <Dialog.Description id={`${ids}-desc`} className="rec-nueva-desc">
                {tipo ? QUE_ES_EL_TIPO[tipo] : ningunoDisponible ? "El estudio ya tiene las campañas de su tipo." : "Elige el tipo de campaña."}
              </Dialog.Description>
            </span>
            <Dialog.Close asChild>
              <PulsoButton variant="icon" size="sm" aria-label="Cerrar" disabled={ocupado}>
                <X size={16} aria-hidden />
              </PulsoButton>
            </Dialog.Close>
          </header>

          <form ref={cuerpo} id={`${ids}-form`} className="rec-nueva-cuerpo" onSubmit={(e) => { void crear(e); }} data-qa-geometry-capacity="owned">
            {/* Elegido el tipo, sus campos ocupan el diálogo: con las cuatro tarjetas encima, el correo quedaba cortado. */}
            {tipo ? null : <TiposDeCampana registro={registro} ocupado={ocupado} onElegir={elegir} />}
            {/* ADR 0161 §3: en un estudio multiactor los tipos que se ofrecen salen de los canales de cada público.
                Sin decirlo, un estudio sin canales declarados ofrecía solo correo sin explicar por qué. */}
            {ningunoDisponible && proposito !== "acreditacion" ? (
              <p className="rec-nueva-canales">
                <span>Las campañas que se pueden crear dependen del tipo del estudio, que está en su Ficha.</span>
                <PulsoButtonEnlace variant="secondary" size="sm" href={A_FICHA_DEL_ESTUDIO} onClick={(e) => { e.preventDefault(); navegar(A_FICHA_DEL_ESTUDIO, { replace: true }); }}>
                  <ClipboardList size={14} aria-hidden /> Ficha del estudio
                </PulsoButtonEnlace>
              </p>
            ) : null}
            {proposito === "acreditacion" && (!tipo || tiposOfrecidos === 1) ? (
              <p className="rec-nueva-canales">
                <span>
                  {tiposOfrecidos === 1 && registro
                    ? `Solo se ofrece ${ROTULO_DEL_TIPO[TIPOS.find((t) => disponibilidadDe(registro, t).del_estudio !== false) ?? "correo"].toLowerCase()}: ningún público tiene otro canal declarado.`
                    : "Se ofrecen los canales que cada público tiene declarados por ronda."}
                </span>
                <PulsoButtonEnlace
                  variant="secondary"
                  size="sm"
                  href={A_CANALES_POR_PUBLICO}
                  onClick={(e) => { e.preventDefault(); navegar(A_CANALES_POR_PUBLICO, { replace: true }); }}
                >
                  <Route size={14} aria-hidden /> Canales por público
                </PulsoButtonEnlace>
              </p>
            ) : null}

            {tipo === "aulas" ? (
              <div className="rec-nueva-paso">
                <label className="rec-camp-campo rec-nueva-campo">
                  <span>Nombre de la campaña</span>
                  <input
                    value={nombre}
                    maxLength={LARGO_NOMBRE}
                    autoFocus
                    aria-invalid={homonima ? true : undefined}
                    aria-describedby={homonima ? `${ids}-repetido` : undefined}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </label>
                {homonima ? <AvisoDeNombreRepetido id={`${ids}-repetido`} campana={homonima} href={homonima.archived ? null : hrefDeCampana(homonima)} /> : null}
                <p className="rec-nueva-pie-nota">
                  Los cursos-horario se cargan desde la selección de Cálculo de muestra o se agregan a mano.
                  {fuente === "derivada" ? ' Esta versión del backend no guarda el nombre: la campaña se llama "Campo en aulas".' : ""}
                </p>
              </div>
            ) : null}

            {/* Revisión con ojo de usuario (1 nov 2026): Telefónica no tenía paso; se creaba sin poder nombrarla
                ni saber qué seguía. */}
            {tipo === "telefonica" ? (
              <div className="rec-nueva-paso">
                <RondasLibres ids={ids} rondas={rondasLibres} elegida={rondaElegida} registro={registro} onElegir={(id) => elegirRonda(id)} />
                <label className="rec-camp-campo rec-nueva-campo">
                  <span>Nombre de la campaña</span>
                  <input
                    value={nombre}
                    maxLength={LARGO_NOMBRE}
                    autoFocus
                    aria-invalid={problema || homonima ? true : undefined}
                    aria-describedby={homonima ? `${ids}-repetido` : undefined}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </label>
                {homonima ? <AvisoDeNombreRepetido id={`${ids}-repetido`} campana={homonima} href={homonima.archived ? null : hrefDeCampana(homonima)} /> : null}
                <p className="rec-nueva-pie-nota">
                  En la campaña declaras cuántos casos entrega el cliente y quién llama; de ahí sale la plantilla del barrido que llena el equipo y lee Monitoreo.
                </p>
              </div>
            ) : null}

            {tipo === "territorial" ? (
              <div className="rec-nueva-paso">
                <label className="rec-camp-campo rec-nueva-campo">
                  <span>Nombre de la campaña</span>
                  <input
                    value={nombre}
                    maxLength={LARGO_NOMBRE}
                    autoFocus
                    aria-invalid={problema || homonima ? true : undefined}
                    aria-describedby={homonima ? `${ids}-repetido` : undefined}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </label>
                {homonima ? <AvisoDeNombreRepetido id={`${ids}-repetido`} campana={homonima} href={homonima.archived ? null : hrefDeCampana(homonima)} /> : null}
                {envios.cargando ? <CargaDeBloque label="Leyendo qué muestra envió Hojas de ruta" /> : null}
                {envios.error ? <p className="rec-nueva-pie-nota" role="alert">{envios.error}</p> : null}
                {eleccion.tipo === "elegir" && envios.envios ? (
                  <fieldset className="rec-nueva-plataformas">
                    <legend>Muestra de</legend>
                    <span className="rec-nueva-plataformas-opciones">
                      {(["field", "pilot"] as const).map((f) => {
                        const meta = envios.envios?.[f];
                        const cuando = meta?.enviado_at ? fechaCorta(meta.enviado_at) : null;
                        return (
                          <label key={f} className={`rec-nueva-plataforma${fase === f ? " is-on" : ""}`}>
                            <input type="radio" name={`${ids}-fase`} value={f} checked={fase === f} onChange={() => setFase(f)} />
                            <span>
                              <b>{ROTULO_DE_FASE[f]}</b>
                              <small>
                                {meta ? `${meta.n_titulares.toLocaleString("es-PE")} titulares y ${meta.n_reemplazos.toLocaleString("es-PE")} reemplazos` : ""}
                                {cuando ? `, enviada el ${cuando}` : ""}
                              </small>
                            </span>
                          </label>
                        );
                      })}
                    </span>
                  </fieldset>
                ) : null}
                <p className="rec-nueva-pie-nota">
                  {eleccion.tipo === "unica"
                    ? `Las UMP salen de la muestra de ${ROTULO_DE_FASE[eleccion.fase].toLowerCase()} que envió Hojas de ruta. `
                    : "Las UMP salen de la muestra que envió Hojas de ruta. "}
                  Si allá cambia, la campaña lo avisa hasta que se reenvíe.
                </p>
              </div>
            ) : null}

            {tipo === "correo" ? (
              <div className="rec-nueva-paso">
                <RondasLibres ids={ids} rondas={rondasLibres} elegida={rondaElegida} registro={registro} onElegir={(id) => elegirRonda(id)} />
                <span className="rec-nueva-campos">
                  <label className="rec-camp-campo rec-nueva-campo">
                    <span>Público</span>
                    <input value={actor} maxLength={LARGO_ACTOR} placeholder="Egresados" autoFocus onChange={(e) => escribirPublico(e.target.value)} />
                  </label>
                  <label className="rec-camp-campo rec-nueva-campo">
                    <span>Nombre de la campaña</span>
                    <input
                      value={nombre}
                      maxLength={LARGO_NOMBRE}
                      placeholder="Correo, Egresados"
                      aria-invalid={problema || homonima ? true : undefined}
                      aria-describedby={[`${ids}-contador`, homonima ? `${ids}-repetido` : ""].filter(Boolean).join(" ")}
                      onChange={(e) => setNombre(e.target.value)}
                    />
                    <ContadorDeNombre id={`${ids}-contador`} nombre={nombre} />
                  </label>
                </span>
                {homonima ? <AvisoDeNombreRepetido id={`${ids}-repetido`} campana={homonima} href={homonima.archived ? null : hrefDeCampana(homonima)} /> : null}
                <fieldset className="rec-nueva-plataformas">
                  <legend>Plataforma de envío</legend>
                  <span className="rec-nueva-plataformas-opciones">
                    {MAIL_PLATFORMS.map((p) => (
                      <label key={p} className={`rec-nueva-plataforma${plataforma === p ? " is-on" : ""}`}>
                        <input type="radio" name={`${ids}-plataforma`} value={p} checked={plataforma === p} onChange={() => setPlataforma(p)} />
                        <span>
                          <b>{NOMBRE_DE_PLATAFORMA[p]}</b>
                          <small>{RESUMEN_DE_PLATAFORMA[p]}</small>
                        </span>
                      </label>
                    ))}
                  </span>
                </fieldset>
                <fieldset className="rec-nueva-origenes-marco">
                  <legend>Contenido inicial</legend>
                  <ul
                    className="rec-nueva-origenes"
                    data-qa-geometry-group="material-campo/campanas/nueva-origenes"
                    data-qa-geometry-contract="equal"
                  >
                    {presets.map((p) => (
                      <li key={p.preset_id} data-qa-geometry-member>
                        <button type="button" className="rec-nueva-origen" aria-pressed={origen === p.preset_id} onClick={() => setOrigen(p.preset_id)}>
                          <Miniatura html={miniaturas[p.preset_id]} titulo={p.title} />
                          <b>{p.title}</b>
                          {origenDePreset(p.preset_id) ? <small>De {origenDePreset(p.preset_id)}</small> : null}
                        </button>
                      </li>
                    ))}
                    <li data-qa-geometry-member>
                      <button type="button" className="rec-nueva-origen" aria-pressed={origen === ORIGEN_EN_BLANCO} onClick={() => setOrigen(ORIGEN_EN_BLANCO)}>
                        <span className="rec-nueva-mini" aria-hidden><FilePlus2 size={24} /></span>
                        <b>En blanco</b>
                        <small>Saludo, un párrafo, firma y pie</small>
                      </button>
                    </li>
                    <li data-qa-geometry-member>
                      <button type="button" className="rec-nueva-origen" disabled={ocupado || faltaRonda} onClick={() => onImportar(plataforma, ronda ? { publico: ronda.publico, ronda: ronda.ronda } : undefined)}>
                        <span className="rec-nueva-mini" aria-hidden><FileCode2 size={24} /></span>
                        <b>Desde un correo existente</b>
                        <small>Un HTML de Mailchimp o SurveyMonkey, con su asunto</small>
                      </button>
                    </li>
                  </ul>
                </fieldset>
              </div>
            ) : null}
          </form>

          <footer className="rec-nueva-pie">
            <PistaDeCierre />
            {problema ? <span className="rec-nueva-problema" role="alert">{problema}</span> : null}
            {error ? <span className="rec-nueva-problema" role="alert">{error}</span> : null}
            {motivo && !ningunoDisponible && !problema && !error ? <span className="rec-nueva-pie-motivo" id={`${ids}-motivo`}>{motivo}</span> : null}
            {tipo && tiposOfrecidos > 1 ? (
              <PulsoButton variant="ghost" size="sm" type="button" disabled={ocupado} onClick={volverALosTipos}>
                <ArrowLeft size={14} aria-hidden /> Otro tipo
              </PulsoButton>
            ) : null}
            {ningunoDisponible && !tipo ? null : <PulsoButton
              variant="primary"
              size="sm"
              type="submit"
              form={`${ids}-form`}
              disabled={!tipo || ocupado || !nombre.trim() || Boolean(problema) || Boolean(homonima) || faltaFase}
              aria-describedby={motivo ? `${ids}-motivo` : undefined}
            >
              {ocupado ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Plus size={14} aria-hidden />}
              Crear campaña
            </PulsoButton>}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

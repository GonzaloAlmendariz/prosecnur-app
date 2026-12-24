// Una campaña en la lista (ADR 0155 §1, vista Campañas del prototipo aprobado).
//
// De arriba abajo: el ícono del tipo con el tipo y el nombre entero; de dónde
// entran los casos con su cifra; la barra de etapas, y al pie el estado con lo
// que sigue. Todo sale del registro (`resumenDeTarjeta` y el estado de cada
// tipo); lo que el registro no publica no se pinta.
//
// Las etapas son las cinco del ADR 0161 según el manifiesto. Si el registro no dice qué etapa está cerrada
// (sin `secciones_cerradas`), ninguna lleva check
// (`cerrada: null`, sin dato). El correo muestra sus envíos: cada envío exportado sí es un cierre real.
//
// La tarjeta entera abre la campaña (`TarjetaAccionable`); el menú queda por
// encima. Una archivada no se abre: se reabre desde su menú.
//
// Revamp 2026-12-08 ("feo, vacío y poco imaginativo"): la tarjeta pinta las cifras
// que el registro ya publica (titulares, muestra, unidades) en grande, con la
// barra de avance cuando hay denominador, y cuando la tarjeta es ancha (una o dos
// campañas en la lista) se ordena en tres columnas: quién es, sus cifras y su
// estado, con las etapas a todo el ancho abajo. El ancho lo mide la propia
// tarjeta (container query), no la cuenta de campañas.

import type { ElementType } from "react";

import { EstadoChip } from "../../../components/EstadoChip";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { PulsoButton } from "../../../components/PulsoButton";
import { AccionPrincipal, TARJETA_SECUNDARIA, TarjetaAccionable } from "../../../components/TarjetaAccionable";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { PROSECNUR_MODULES } from "../../../lib/modules";

import type { CampanaMaterial, TipoDeCampana } from "../../../api/materialCampanas";
import type { LucideIcon } from "../../../vendor/lucide-react";
import { Backpack, Check, Inbox, Mail, MapPinned, PhoneCall, ShieldCheck } from "../../../vendor/lucide-react";
import type { Etapa } from "./etapas";
import { etapasCerradasDe } from "./etapasDeMaterial";
import { cifraDelCampo, corteDelCampo, etapaVigente, etapasPorCerrar } from "./etapaSegunCampo";
import type { AccionDeCampana, IdDeAccion } from "./accionesDeCampana";
import { MenuDeCampana } from "./MenuDeCampana";
import { ROTULO_DEL_TIPO, fechaCorta, resumenDeTarjeta, type ResumenDeTarjeta, type TonoDeCampana } from "./modeloRegistro";
import { subtituloDeCampana } from "./nombreUnico";
import "./listaDeCampanas.css";

export const ICONO_DEL_TIPO: Readonly<Record<CampanaMaterial["tipo"], LucideIcon>> = {
  aulas: Backpack,
  territorial: MapPinned,
  correo: Mail,
  telefonica: PhoneCall,
  supervision: ShieldCheck,
};

const TONO_DEL_ESTADO: Readonly<Record<TonoDeCampana, ChromeStatusTone>> = {
  neutral: "neutral",
  activo: "info",
  listo: "success",
  aviso: "warn",
};

// ---------------------------------------------------------------------------
// Lo que la tarjeta lee del registro
// ---------------------------------------------------------------------------

/** De dónde entran los casos de la campaña y cuántos son; `dato` dice "sin…" cuando todavía no hay. */
export type OrigenDeTarjeta = { rotulo: string; dato: string };

export function origenDeTarjeta(campana: CampanaMaterial): OrigenDeTarjeta {
  const e = campana.estado;
  switch (campana.tipo) {
    case "aulas":
      return {
        rotulo: "Cálculo de muestra",
        dato: e?.tipo === "aulas" && e.unidades > 0 ? formatoConteoDe(e.unidades, "unidad", "unidades") : "sin unidades",
      };
    case "territorial": {
      if (e?.tipo !== "territorial") return { rotulo: "Hojas de ruta", dato: "sin envío" };
      const cuando = e.enviado_at ? fechaCorta(e.enviado_at) : null;
      return {
        rotulo: cuando ? `Hojas de ruta, envío del ${cuando}` : "Hojas de ruta",
        dato: cuando
          ? `${formatoConteoDe(e.titulares, "titular", "titulares")} y ${formatoConteoDe(e.reemplazos, "reemplazo")}`
          : "sin envío",
      };
    }
    case "telefonica":
      return {
        rotulo: "Base del cliente",
        dato: e?.tipo === "telefonica" && e.configurada ? formatoConteoDe(e.casos, "caso") : "sin configurar",
      };
    case "correo":
      // El registro dice si hay lista, no cuántas personas trae: no se pinta una cifra que no publica.
      return { rotulo: "Lista de contactos", dato: e?.tipo === "correo" && e.recipients_loaded ? "cargada" : "sin cargar" };
    case "supervision":
      return {
        rotulo: "Lote de Monitoreo",
        dato: e?.tipo === "supervision" && !e.sin_lote ? formatoConteoDe(e.casos, "caso") : "sin lote",
      };
    default:
      return { rotulo: "Origen", dato: "sin dato" };
  }
}

/**
 * Una etapa de la barra. `cerrada: null` es "sin dato": el registro no dice si
 * esa sección está cerrada, y la etapa no lleva check ni se da por pendiente.
 */
export type EtapaDeTarjeta = { id: string; rotulo: string; cerrada: boolean | null; detalle: string };
export type EtapasDeTarjeta = { de: "secciones" | "envios"; etapas: EtapaDeTarjeta[] };

const MODOS_DE_MATERIAL = PROSECNUR_MODULES.find((m) => m.slug === "material-campo")?.modos ?? [];

/** Las etapas de una campaña de ese tipo (ADR 0161), en el orden del manifiesto. */
export function seccionesDelTipo(tipo: TipoDeCampana): { id: string; label: string }[] {
  const modo = MODOS_DE_MATERIAL.find((m) => m.id === tipo);
  return (modo?.sections ?? []).map((s) => ({ id: s.id, label: s.label }));
}

export function etapasDeTarjeta(campana: CampanaMaterial): EtapasDeTarjeta {
  const secciones = seccionesDelTipo(campana.tipo);
  const e = campana.estado;
  if (e?.tipo === "correo" && e.envios_detalle.length) {
    // La misma lectura que el resumen: en Mailchimp cuenta el borrador creado desde Entrega, no solo el paquete.
    const envios = resumenDeTarjeta(campana).envios;
    return {
      de: "envios",
      etapas: e.envios_detalle.map((envio, i) => {
        const r = envios[i];
        return { id: envio.send_id, rotulo: envio.label, cerrada: Boolean(r?.exportado), detalle: r?.texto ?? "pendiente" };
      }),
    };
  }
  const porEvidencia = evidenciaDeAulas(campana);
  const cerradas = etapasCerradasDe(campana);
  return {
    de: "secciones",
    etapas: secciones.map((s) => ({
      id: s.id,
      rotulo: s.label,
      cerrada: cerradas?.includes(s.id) || porEvidencia?.[s.id] === true
        ? true
        : cerradas ? false : porEvidencia?.[s.id] ?? null,
      detalle: "",
    })),
  };
}

/**
 * Además de las etapas cerradas del registro, una campaña de aulas marca las que su estado prueba (auditoría M11):
 * Preparación con la lista armada y cada titular con enlace, la misma regla que el selector de etapas de la
 * campaña abierta. Las demás quedan sin dato: no hay en el registro con qué afirmarlas.
 */
function evidenciaDeAulas(campana: CampanaMaterial): Record<string, boolean> | null {
  const e = campana.estado;
  if (e?.tipo !== "aulas") return null;
  return {
    preparacion: e.unidades > 0 && e.titulares > 0 && e.con_enlace >= e.titulares,
  };
}

/** Lo que sigue, en líneas cortas: el avance con denominador y los hechos del resumen. */
export function notasDeTarjeta(resumen: ResumenDeTarjeta): string[] {
  const avance = resumen.avance
    ? `${formatoConteo(resumen.avance.actual)} de ${formatoConteo(resumen.avance.total)} ${resumen.avance.rotulo}`
    : null;
  return [...(avance ? [avance] : []), ...resumen.hechos];
}

// ---------------------------------------------------------------------------
// La tarjeta
// ---------------------------------------------------------------------------

type Props = {
  campana: CampanaMaterial;
  href: string;
  acciones: readonly AccionDeCampana[];
  onAccion: (accion: IdDeAccion, campana: CampanaMaterial) => void;
  /** El asunto del correo: distingue a dos campañas del mismo nombre cuando no hay actor (F1). */
  asunto?: string | null;
  /** Ronda y de qué campaña viene (acreditación, supervisión), ya redactado. */
  procedencia?: string | null;
  /** Sólo territorial: titulares con encuestador en la asignación guardada. */
  asignadas?: number | null;
  /** Nivel del nombre: 4 cuando la tarjeta vive bajo el título de un público. */
  nivel?: 3 | 4;
  /** Cierra las etapas anteriores al campo cuando Monitoreo ya leyó entrevistas o llamadas. */
  onCerrarEtapas?: (campana: CampanaMaterial, etapas: readonly Etapa[]) => void;
  ocupado?: boolean;
};

export function TarjetaDeCampana({ campana, href, acciones, onAccion, asunto = null, procedencia = null, asignadas = null, nivel = 3, onCerrarEtapas, ocupado = false }: Props) {
  const resumen = resumenDeTarjeta(campana, campana.tipo === "territorial" ? asignadas : null);
  const subtitulo = subtituloDeCampana(campana, asunto);
  const Icono = ICONO_DEL_TIPO[campana.tipo];
  const Nombre: ElementType = nivel === 4 ? "h4" : "h3";
  const origen = origenDeTarjeta(campana);
  const { de, etapas } = etapasDeTarjeta(campana);
  const campo = campana.en_campo ?? null;
  const porCerrar = onCerrarEtapas ? etapasPorCerrar(campana) : [];
  const vigente = de === "secciones" ? etapaVigente(campana) : null;
  const conAvance = !campo && Boolean(resumen.avance && resumen.avance.total > 0);
  // El avance ya va en su barra y las cifras dicen lo que entró: no se repiten en el pie ni en el origen.
  const corte = campo ? corteDelCampo(campo) : "";
  const notas = [...(corte ? [corte] : []), ...(conAvance || campo ? resumen.hechos : notasDeTarjeta(resumen))];
  // El correo dice si la lista está cargada, que no es una cifra; los demás repetirían sus cifras.
  const datoDelOrigen = resumen.cifras.length && campana.tipo !== "correo" ? null : origen.dato;
  // Un aviso de la muestra o de los accesos sigue mandando sobre el estado del campo.
  const enCampo = campo !== null && resumen.tono !== "aviso";
  const estado = campana.archived ? "Archivada" : campana.fuera_del_estudio ? "Fuera del estudio" : enCampo ? "En campo" : resumen.estado;
  const tono: ChromeStatusTone = campana.archived || campana.fuera_del_estudio ? "neutral" : enCampo ? "info" : TONO_DEL_ESTADO[resumen.tono];

  return (
    <TarjetaAccionable
      className={`rec-tarjeta-campana is-${campana.tipo}`}
      deshabilitada={campana.archived}
      data-campana={campana.id}
      data-qa-geometry-member
    >
      <div className="rec-tarjeta-campana-cabeza">
        <span className="rec-tarjeta-campana-icono" aria-hidden><Icono size={20} /></span>
        <span className="rec-tarjeta-campana-titulos">
          <span className="rec-tarjeta-campana-tipo">{ROTULO_DEL_TIPO[campana.tipo]}</span>
          <Nombre className="rec-tarjeta-campana-nombre">
            {campana.archived ? campana.name : <AccionPrincipal to={href}>{campana.name}</AccionPrincipal>}
          </Nombre>
          {subtitulo ? <span className="rec-tarjeta-campana-sub" title={subtitulo}>{subtitulo}</span> : null}
          {procedencia ? <span className="rec-tarjeta-campana-sub" title={procedencia}>{procedencia}</span> : null}
        </span>
        <MenuDeCampana campana={campana} acciones={acciones} onAccion={onAccion} subtitulo={subtitulo} className={TARJETA_SECUNDARIA} />
      </div>

      {resumen.cifras.length || resumen.avance || campo ? (
        <div className="rec-tarjeta-campana-cifras">
          {resumen.cifras.length ? (
            <dl className="rec-tarjeta-campana-numeros">
              {resumen.cifras.map((c) => (
                <div key={c.rotulo}>
                  <dt>{c.rotulo}</dt>
                  <dd>{formatoConteo(c.valor)}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {campo ? (
            <div className="rec-tarjeta-campana-avance">
              {campo.total > 0 ? (
                <span className="rec-tarjeta-campana-avance-barra" aria-hidden>
                  <span style={{ width: `${Math.min(100, Math.round((100 * campo.actual) / campo.total))}%` }} />
                </span>
              ) : null}
              <span className="rec-tarjeta-campana-avance-texto">{cifraDelCampo(campo)}</span>
            </div>
          ) : null}
          {resumen.avance && conAvance ? (
            <div className="rec-tarjeta-campana-avance">
              <span className="rec-tarjeta-campana-avance-barra" aria-hidden>
                <span style={{ width: `${Math.round((100 * resumen.avance.actual) / resumen.avance.total)}%` }} />
              </span>
              <span className="rec-tarjeta-campana-avance-texto">
                {formatoConteo(resumen.avance.actual)} de {formatoConteo(resumen.avance.total)} {resumen.avance.rotulo}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="rec-tarjeta-campana-origen">
        <Inbox size={14} aria-hidden />
        <span>{origen.rotulo}</span>
        {datoDelOrigen ? <b>{datoDelOrigen}</b> : null}
      </p>

      {etapas.length ? (
        <ol
          className={`rec-etapas is-${de}`}
          aria-label={de === "envios" ? "Envíos" : "Secciones"}
          data-qa-geometry-group={`material-campo/campanas/etapas/${campana.id}`}
          data-qa-geometry-contract="equal"
        >
          {etapas.map((etapa) => (
            <li
              key={etapa.id}
              className={`rec-etapa${etapa.cerrada ? " is-cerrada" : ""}${etapa.id === vigente ? " is-vigente" : ""}`}
              aria-current={etapa.id === vigente ? "step" : undefined}
              data-cierre={etapa.cerrada === null ? "sin-dato" : etapa.cerrada ? "cerrada" : "abierta"}
              data-qa-geometry-member
              title={etapa.detalle ? `${etapa.rotulo}, ${etapa.detalle}` : etapa.rotulo}
            >
              <span className="rec-etapa-rotulo">
                {etapa.cerrada ? <Check size={11} strokeWidth={3} aria-hidden /> : null}
                {etapa.rotulo}
              </span>
              {etapa.detalle ? <span className="pulso-sr-only">, {etapa.detalle}</span> : null}
            </li>
          ))}
        </ol>
      ) : null}

      <div className="rec-tarjeta-campana-pie">
        <EstadoChip label={estado} tone={tono} />
        {notas.length ? (
          <ul className="rec-tarjeta-campana-notas">
            {notas.map((nota) => <li key={nota}>{nota}</li>)}
          </ul>
        ) : null}
        {porCerrar.length ? (
          <PulsoButton
            variant="secondary"
            size="sm"
            className={TARJETA_SECUNDARIA}
            disabled={ocupado}
            ayuda="Solo cambia la marca de la etapa. Se reabre desde el menú de la campaña abierta."
            onClick={() => onCerrarEtapas?.(campana, porCerrar)}
          >
            <Check size={14} aria-hidden /> Cerrar {porCerrar.length} {porCerrar.length === 1 ? "etapa" : "etapas"}
          </PulsoButton>
        ) : null}
      </div>
    </TarjetaAccionable>
  );
}

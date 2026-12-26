// El paso de elegir la fuente de una plataforma (SurveyMonkey o KoboToolbox) en
// "Agregar base" y "Agregar una fuente". El origen ya dijo qué plataforma es:
// el panel no la vuelve a preguntar. El catálogo se lee solo al entrar y se
// filtra aquí mismo; la acción va al pie del diálogo.

import { useEffect, useId, useRef } from "react";
import { RadioDeTarjeta } from "../../../components/RadioDeTarjeta";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { CloudDownload, Link2, RefreshCw, Search } from "../../../vendor/lucide-react";
import type {
  CargaPlatformProvider,
  ConnectionTokenState,
  MonitoreoKoboAssetItem,
  SurveyMonkeyMultibaseListItem,
} from "../../../api/client";
import { Alert } from "../../../components/Alert";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { ErrorBlock } from "../../../components/States";
import { conNivel } from "../../../lib/navegacion/direccion";
import { DetectedKoboSourceCallout } from "./AvisoKoboDetectado";
import { providerLabel, type DetectedKoboSource } from "./cargaPaginaModelo";
import { conteoDelCatalogo, filtrarCatalogo, FUENTE_DE, modificadoEl, respuestasDe } from "./catalogoPlataforma";
import { mensajeSinCodigo } from "./mensajeSinCodigo";
import {
  normalizarAssetKobo,
  normalizarEncuestaSurveyMonkey,
  rotulosDeConexiones,
  type ItemCatalogo,
} from "../plataforma/modeloPlataforma";
import "./panelPlataforma.css";

type Perfil = { id: string; alias: string; base_url?: string; is_default?: boolean };

export type PlatformImportPanelProps = {
  provider: CargaPlatformProvider;
  connectionsLoading: boolean;
  smConnection?: ConnectionTokenState;
  koboConnection?: ConnectionTokenState;
  smProfiles: Perfil[];
  koboProfiles: Perfil[];
  selectedSmProfileId: string;
  selectedKoboProfileId: string;
  onSmProfileChange: (profileId: string) => void;
  onKoboProfileChange: (profileId: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  catalogLoading: boolean;
  /** El catálogo de esta plataforma y conexión ya se pidió (aunque haya fallado). */
  catalogoPedido: boolean;
  onLoadCatalog: (forceRefresh: boolean) => void;
  /** Sin conexión, vuelve a leerlas al entrar: pudo conectarse en Configuración. */
  onRevisarConexiones: () => void;
  smSurveys: SurveyMonkeyMultibaseListItem[];
  koboAssets: MonitoreoKoboAssetItem[];
  selectedSurveyId: string;
  selectedAssetUid: string;
  onSurveySelect: (surveyId: string) => void;
  onAssetSelect: (assetUid: string) => void;
  includePartials: boolean;
  onIncludePartialsChange: (value: boolean) => void;
  busy: boolean;
  /** Hay una importación corriendo: la acción lo dice. */
  importando: boolean;
  error: string;
  message: string;
  detectedKoboSource: DetectedKoboSource | null;
  onImportDetectedKoboSource: () => void;
  onImport: () => void;
  /** El pie del diálogo, donde va la acción. Sin él, va debajo de la lista. */
  destinoAccion?: HTMLElement | null;
  rotuloAccion?: string;
  /** "Respuestas parciales" solo cuenta al importar una base, no al sumar una fuente a otra. */
  conParciales?: boolean;
};

/** Lo que la página entrega; el pie y el rótulo los pone cada diálogo. */
export type PlataformaDeLaPagina = Omit<PlatformImportPanelProps, "destinoAccion" | "rotuloAccion" | "conParciales">;

export function PlatformImportPanel({
  provider,
  connectionsLoading,
  smConnection,
  koboConnection,
  smProfiles,
  koboProfiles,
  selectedSmProfileId,
  selectedKoboProfileId,
  onSmProfileChange,
  onKoboProfileChange,
  query,
  onQueryChange,
  catalogLoading,
  catalogoPedido,
  onLoadCatalog,
  onRevisarConexiones,
  smSurveys,
  koboAssets,
  selectedSurveyId,
  selectedAssetUid,
  onSurveySelect,
  onAssetSelect,
  includePartials,
  onIncludePartialsChange,
  busy,
  importando,
  error,
  message,
  detectedKoboSource,
  onImportDetectedKoboSource,
  onImport,
  destinoAccion = null,
  rotuloAccion = "Importar",
  conParciales = true,
}: PlatformImportPanelProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const grupo = useId();
  const idMotivo = useId();
  const esSm = provider === "surveymonkey";
  const perfiles = esSm ? smProfiles : koboProfiles;
  const perfilElegido = esSm ? selectedSmProfileId : selectedKoboProfileId;
  const cambiarPerfil = esSm ? onSmProfileChange : onKoboProfileChange;
  const rotulos = rotulosDeConexiones(perfiles);
  const perfil = Math.max(0, perfiles.findIndex((p) => p.id === perfilElegido));
  const conectada = (esSm ? smConnection : koboConnection)?.has_token === true;
  const plataforma = providerLabel(provider);
  const fuente = FUENTE_DE[provider];
  const items = (esSm ? smSurveys.map(normalizarEncuestaSurveyMonkey) : koboAssets.map(normalizarAssetKobo))
    .filter((item): item is ItemCatalogo => item !== null);
  const visibles = filtrarCatalogo(items, query);
  const elegidoId = esSm ? selectedSurveyId : selectedAssetUid;
  const elegir = esSm ? onSurveySelect : onAssetSelect;
  const elegido = items.find((item) => item.id === elegidoId) ?? null;
  const leyendo = catalogLoading || (conectada && !catalogoPedido);

  // El catálogo se lee al entrar; un fallo no lo vuelve a pedir solo: queda "Actualizar".
  const leer = useRef(onLoadCatalog);
  leer.current = onLoadCatalog;
  const pedirAlEntrar = conectada && !catalogoPedido && !catalogLoading;
  useEffect(() => {
    if (pedirAlEntrar) leer.current(false);
  }, [pedirAlEntrar]);
  const revisar = useRef(onRevisarConexiones);
  revisar.current = onRevisarConexiones;
  useEffect(() => { revisar.current(); }, []);

  const abrirConexiones = () => navigate({
    pathname: location.pathname,
    search: conNivel(conNivel(location.search, "panel", "configuracion"), "foco", "conexiones"),
  });

  const motivo = importando
    ? "Hay una importación en curso"
    : !conectada
      ? connectionsLoading ? null : "Falta la conexión"
      : leyendo || elegido ? null : `Elige ${fuente.una}`;
  const accion = (
    <span className="pulso-bases-crear">
      {/* La elegida se nombra junto a la acción: la búsqueda puede haberla sacado de la vista. */}
      {motivo
        ? <small id={idMotivo} className="pulso-bases-crear-motivo">{motivo}</small>
        : elegido ? <small className="pulso-bases-crear-motivo pulso-catalogo-elegida" title={elegido.titulo}>{elegido.titulo}</small> : null}
      <PulsoButton
        variant="primary"
        size="md"
        disabled={busy || leyendo || !conectada || !elegido}
        aria-describedby={motivo ? idMotivo : undefined}
        onClick={onImport}
      >
        <CloudDownload size={14} aria-hidden="true" />{rotuloAccion}
      </PulsoButton>
    </span>
  );

  if (!conectada) {
    return (
      <div className="pulso-catalogo">
        {connectionsLoading ? <div className="pulso-catalogo-leyendo"><CargaDeBloque label="Revisando la conexión" /></div> : (
          <>
            {error ? <ErrorBlock label="No se pudo completar" detail={mensajeSinCodigo(error)} /> : null}
            <EstadoVacio
              tamano="normal"
              className="pulso-catalogo-hueco"
              icono={<Link2 size={18} aria-hidden="true" />}
              titulo={`${plataforma} sin conexión`}
              descripcion="Se conecta una vez en Ajustes, Cuentas conectadas."
              accion={<PulsoButton variant="secondary" size="md" onClick={abrirConexiones}>Abrir Cuentas conectadas</PulsoButton>}
            />
          </>
        )}
        {destinoAccion ? createPortal(accion, destinoAccion) : null}
      </div>
    );
  }

  return (
    <section className="pulso-catalogo" aria-label={`Catálogo de ${plataforma}`}>
      <div className="pulso-catalogo-controles">
        <span className="pulso-catalogo-buscar">
          <Search size={14} aria-hidden="true" />
          <PulsoInput
            size="md"
            type="search"
            value={query}
            aria-label={`Buscar ${fuente.singular}`}
            placeholder={`Buscar ${fuente.singular}`}
            disabled={busy}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </span>
        {perfiles.length > 1 ? (
          <span className="pulso-catalogo-conexion">
            <PulsoSelect
              size="md"
              ariaLabel="Conexión"
              value={perfiles[perfil]?.id}
              disabled={busy || catalogLoading}
              onValueChange={cambiarPerfil}
              options={perfiles.map((p, i) => ({ value: p.id, label: rotulos[i]?.rotulo ?? p.alias, textValue: rotulos[i]?.titulo ?? p.alias }))}
            />
          </span>
        ) : null}
        <PulsoButton
          variant="secondary"
          size="md"
          className="pulso-catalogo-actualizar"
          disabled={busy || catalogLoading}
          onClick={() => onLoadCatalog(true)}
        >
          <RefreshCw size={14} aria-hidden="true" />Actualizar
        </PulsoButton>
        <span className="pulso-catalogo-conteo">
          {leyendo ? null : conteoDelCatalogo(provider, visibles.length, items.length)}
          {perfiles.length === 1 ? <span title={rotulos[0]?.titulo}>Conexión {rotulos[0]?.rotulo}</span> : null}
        </span>
        {esSm && conParciales ? (
          <PulsoSwitch
            size="sm"
            className="pulso-catalogo-parciales"
            label="Incluir respuestas parciales"
            checked={includePartials}
            disabled={busy}
            onCheckedChange={onIncludePartialsChange}
          />
        ) : null}
      </div>

      {error ? <ErrorBlock label="No se pudo completar" detail={mensajeSinCodigo(error)} /> : null}
      {message && !error ? <Alert>{message}</Alert> : null}
      {!esSm && detectedKoboSource ? (
        <DetectedKoboSourceCallout
          source={detectedKoboSource}
          busy={busy}
          hasConnection={conectada}
          compact
          onImport={onImportDetectedKoboSource}
          onReview={() => {
            onQueryChange(detectedKoboSource.name || detectedKoboSource.source_title || "");
            onAssetSelect(detectedKoboSource.asset_uid);
          }}
        />
      ) : null}

      {leyendo ? (
        <div className="pulso-catalogo-leyendo"><CargaDeBloque label={`Leyendo ${fuente.plural} de ${plataforma}`} /></div>
      ) : items.length === 0 ? (
        error ? null : (
          <EstadoVacio
            tamano="normal"
            className="pulso-catalogo-hueco"
            icono={<Search size={18} aria-hidden="true" />}
            titulo={`La cuenta no tiene ${fuente.plural}`}
            descripcion={esSm ? "Se listan las modificadas en los últimos 3 años." : "Se listan los proyectos a los que la conexión tiene acceso."}
          />
        )
      ) : visibles.length === 0 ? (
        <EstadoVacio
          tamano="normal"
          className="pulso-catalogo-hueco"
          icono={<Search size={18} aria-hidden="true" />}
          titulo={`Sin ${fuente.plural} con "${query.trim()}"`}
          accion={<PulsoButton variant="secondary" size="sm" onClick={() => onQueryChange("")}>Borrar la búsqueda</PulsoButton>}
        />
      ) : (
        <Panel noPadding className="pulso-catalogo-marco">
          <ul className="pulso-catalogo-lista" role="radiogroup" aria-label={`${fuente.paso} a importar`}>
            {visibles.map((item) => {
              const fecha = modificadoEl(provider, item.modificado);
              return (
                <li key={item.id} role="presentation">
                  <label className="pulso-catalogo-fila" title={`${item.titulo} (${item.id})`}>
                    <RadioDeTarjeta
                      name={grupo}
                      value={item.id}
                      checked={item.id === elegidoId}
                      disabled={busy}
                      onChange={() => elegir(item.id)}
                    />
                    <span className="pulso-catalogo-fila-texto">
                      <strong>{item.titulo}</strong>
                      {item.alias || fecha ? (
                        <small>
                          {item.alias ? <span>{item.alias}</span> : null}
                          {fecha ? <span>{fecha}</span> : null}
                        </small>
                      ) : null}
                    </span>
                    <span className="pulso-catalogo-fila-dato">{respuestasDe(item)}</span>
                    {item.activo === null ? null : (
                      <EstadoChip label={item.activo ? "Activo" : "Borrador"} tone={item.activo ? "success" : "neutral"} />
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {destinoAccion ? createPortal(accion, destinoAccion) : <div className="pulso-bases-acciones">{accion}</div>}
    </section>
  );
}

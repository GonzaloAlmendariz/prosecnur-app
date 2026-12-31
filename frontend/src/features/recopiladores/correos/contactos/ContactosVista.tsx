// La pestaña Contactos de una campaña de correo (ADR 0112 §4): quién está en
// la lista y cómo se reparte por perfil, más el enlace personal a la encuesta
// (§2). Saber quién respondió sirve para elegir a quién recordarle (el filtro de
// la lista); las tasas y cómo rinde cada envío son avance y se siguen en
// Monitoreo (R8 del mapa de responsabilidades, 2 nov 2026).
//
// Contrato de Superficie:
// - C1: `material-campo/correo/contactos` (intrinsic) con dos grupos dentro:
//   el resumen (`…/resumen`, equal) y las distribuciones (`…/distribuciones`,
//   intrinsic).
// - C3/C5: cada vacío vive en la caja de su sección y dice su causa y su
//   arreglo: sin contactos (→ importar aquí), sin variables (→ elegirlas), filtros
//   que dejan la base en cero (→ quitarlos).
// - C4: un solo dueño de scroll vertical, el panel de la pestaña; la barra se
//   queda pegada arriba y las tablas se desplazan en horizontal dentro de sí.

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { PulsoButton } from "../../../../components/PulsoButton";
import { serializarDireccion } from "../../../../lib/navegacion/direccion";
import { usePanelDireccionable, usePanelSobreElemento } from "../../../../lib/navegacion/paneles";
import { RefreshCw } from "../../../../vendor/lucide-react";
import { CruceDeVariables } from "./CruceDeVariables";
import { EnlaceDeEncuesta } from "./EnlaceDeEncuesta";
import { FichaDeContacto } from "./FichaDeContacto";
import { FiltrosActivos } from "./FiltrosActivos";
import { ListaDeContactos } from "./ListaDeContactos";
import { ImportarLaLista, ListaDelCorreo } from "./ListaDelCorreo";
import { cruceVigente, cuantosFiltros, vacioDelPerfil } from "./modeloContactos";
import { PANEL_CONTACTO, PANEL_CONTACTOS_VARIABLES } from "./panelesContactos";
import { ResumenContactos } from "./ResumenContactos";
import { SelectorDeVariables } from "./SelectorDeVariables";
import { useContactosStore } from "./store";
import { TableroDePerfil } from "./TableroDePerfil";
import { useContactos } from "./useContactos";
import { useNoContactar } from "./useNoContactar";
import "../correosBarra.css";
import "./contactos.css";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";

/** Donde se sigue el rendimiento del correo (Monitoreo de acreditación › Control › Correo). */
const A_MONITOREO_CORREO = serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "control", pestana: "correo" });

type Props = {
  /** El `campaign_id` de mail-* (sin el prefijo `correo.` del registro). */
  campaignId: string | null;
  /** Volver a la lista, nombre y menú de la campaña. */
  cabecera?: ReactNode;
  onCargando?: (cargando: boolean) => void;
  /** Abre el selector de archivo de la lista, aquí en Contactos (desde el perfil vacío). */
  onIrAImportar: (abrirSelector?: boolean) => void;
};

export function ContactosVista({ campaignId, cabecera = null, onCargando, onIrAImportar }: Props) {
  const acciones = useContactos(campaignId);
  const panelVariables = usePanelDireccionable(PANEL_CONTACTOS_VARIABLES);
  const ficha = usePanelSobreElemento(PANEL_CONTACTO);
  const filaAbierta = ficha.elemento && /^\d+$/.test(ficha.elemento) ? Number(ficha.elemento) : null;
  const perfil = useContactosStore((s) => s.perfil);
  const perfilCarga = useContactosStore((s) => s.perfilCarga);
  const perfilError = useContactosStore((s) => s.perfilError);
  const lista = useContactosStore((s) => s.lista);
  const listaCarga = useContactosStore((s) => s.listaCarga);
  const listaError = useContactosStore((s) => s.listaError);
  const filtros = useContactosStore((s) => s.filtros);
  const crucePedido = useContactosStore((s) => s.cruce);
  const guardandoControl = useContactosStore((s) => s.guardandoControl);
  const controlError = useContactosStore((s) => s.controlError);
  const refrescar = useContactosStore((s) => s.refrescar);
  const refresco = useContactosStore((s) => s.refresco);
  const noContactar = useNoContactar(campaignId, refrescar);
  const origen = useRef<HTMLDivElement>(null);
  const limpiarFiltros = useContactosStore((s) => s.limpiarFiltros);

  // Una dirección con el panel y sin una fila no deja la ficha abierta sin contenido.
  const { cerrar: cerrarFicha, elemento: elementoDeLaFicha } = ficha;
  useEffect(() => { if (elementoDeLaFicha && filaAbierta === null) cerrarFicha(); }, [cerrarFicha, elementoDeLaFicha, filaAbierta]);
  useEffect(() => { onCargando?.(acciones.cargando); }, [acciones.cargando, onCargando]);

  const resumen = lista?.resumen ?? null;
  const conFiltros = cuantosFiltros(filtros) > 0;
  const control = perfil?.control ?? [];
  const par = cruceVigente(control, crucePedido);
  const vacio = vacioDelPerfil(resumen, perfil, conFiltros, lista ? lista.cargados : null);
  const sinContactos = vacio === "sin-contactos";
  const etiquetas = useMemo(() => {
    const out: Record<string, string> = {};
    for (const c of lista?.columnas ?? []) out[c.key] = c.label;
    for (const c of perfil?.candidatas ?? []) out[c.key] = c.label;
    for (const v of perfil?.variables ?? []) out[v.key] = v.label;
    return out;
  }, [lista?.columnas, perfil?.candidatas, perfil?.variables]);
  const leyendo = perfilCarga === "cargando" || listaCarga === "cargando";

  const selector = (
    <SelectorDeVariables
      panel={panelVariables}
      candidatas={perfil?.candidatas ?? []}
      control={control}
      guardando={guardandoControl}
      error={controlError}
      disabled={!perfil || sinContactos}
      onAplicar={acciones.guardarControl}
    />
  );

  return (
    <div
      className="rec-contactos"
      data-qa-geometry-group="material-campo/correo/contactos"
      data-qa-geometry-contract="intrinsic"
      data-testid="contactos-vista"
    >
      {cabecera ? (
        <header className="rec-contactos-barra rec-mail-barra--fina" aria-label="Barra de contactos">
          <span className="rec-barra-izq">{cabecera}</span>
          <span className="rec-barra-der">
            <PulsoButton variant="ghost" size="sm" onClick={refrescar} disabled={leyendo || !campaignId}>
              <RefreshCw size={14} className={leyendo ? "pulso-spin" : undefined} aria-hidden />
              Actualizar
            </PulsoButton>
          </span>
        </header>
      ) : null}

      {!campaignId ? (
        <div className="rec-contactos-vacio-caja" data-qa-geometry-capacity="owned">
          <p>Esta campaña no tiene correo asociado.</p>
        </div>
      ) : sinContactos ? (
        <div className="rec-contactos-vacio" data-qa-geometry-capacity="owned">
          <ImportarLaLista campaignId={campaignId} onCambio={refrescar} />
        </div>
      ) : (
        <>
          {/* La lista va primero: es lo que se revisa y se corrige. A la derecha, de dónde viene y el enlace de cada
              persona. El perfil, que describe a los mismos contactos y también los filtra, va debajo. */}
          <div className="rec-contactos-cabeza">
            <div className="rec-contactos-izq">
              {resumen ? (
                <ResumenContactos resumen={resumen} />
              ) : listaError ? null : (
                <CargaDeBloque label="Leyendo la lista" />
              )}
              <ListaDeContactos
                lista={lista}
                control={control}
                respuestasLeidas={Boolean(perfil?.respuestas_leidas)}
                cargando={listaCarga === "cargando"}
                error={listaError}
                conFiltros={conFiltros}
                efectivos={conFiltros ? (perfil && perfilCarga !== "cargando" ? perfil.base : null) : resumen?.efectivos ?? null}
                cuenta={resumen?.cuenta ?? null}
                filtros={<FiltrosActivos etiquetas={etiquetas} base={null} />}
                abierta={filaAbierta}
                onAbrir={(fila) => ficha.abrir(String(fila))}
                onMarcar={noContactar.marcar}
                accion={(
                  <PulsoButton className="rec-contactos-ir-al-origen" variant="secondary" size="sm" onClick={() => origen.current?.scrollIntoView({ block: "start" })}>
                    Lista importada y enlaces
                  </PulsoButton>
                )}
              />
            </div>
            <div className="rec-contactos-der" ref={origen}>
              <ListaDelCorreo onCambio={refrescar} />
              <EnlaceDeEncuesta
                efectivos={resumen?.efectivos ?? null}
                conEnlace={resumen?.con_enlace ?? 0}
                onGenerar={() => { void acciones.generarEnlaces(); }}
              />
            </div>
          </div>

          <TableroDePerfil
            perfil={perfil}
            carga={perfilCarga}
            error={perfilError}
            vacio={vacio}
            selector={selector}
            onIrAImportar={onIrAImportar}
            onQuitarFiltros={limpiarFiltros}
            onReintentar={refrescar}
          />

          {control.length > 0 && vacio === null ? (
            <CruceDeVariables
              control={control}
              etiquetas={etiquetas}
              par={par}
              cruce={perfil?.cruce ?? null}
              cargando={perfilCarga === "cargando"}
              onElegirVariables={panelVariables.abrir}
            />
          ) : null}

          <p className="rec-contactos-a-monitoreo">
            Las respuestas y el rendimiento de cada envío se siguen en <Link to={A_MONITOREO_CORREO}>Monitoreo › Control › Correo</Link>.
          </p>
          <FichaDeContacto
            campaignId={campaignId}
            fila={filaAbierta}
            refresco={refresco}
            hrefMonitoreo={A_MONITOREO_CORREO}
            guardando={noContactar.guardando}
            onMarcar={noContactar.marcar}
            onCerrar={ficha.cerrar}
          />
        </>
      )}
    </div>
  );
}

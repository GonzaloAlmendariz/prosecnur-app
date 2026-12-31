import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Dialog } from "../../components/Dialog";
import { MANIFIESTO_NAVEGACION } from "../../lib/navegacion/manifiesto";
import { buscarEnPaleta, migasDe, palabrasDe, plano, puntajeDe } from "../../lib/navegacion/paleta";
import { panelAbiertoEn, searchConPanel, searchSinPanel, type PanelDeclarado } from "../../lib/navegacion/paneles";
import { esDeOtroTipo } from "../../lib/navegacion/sinonimos";
import { MODULE_TONES, type ProsecnurModuleSlug } from "../../lib/modules";
import { conModificador, nombreDeAtajo } from "../../lib/teclado";
import { CornerDownLeft, Search } from "../../vendor/lucide-react";
import { PANEL_ESTUDIO } from "../estudio/panelEstudio";
import { useOptionalProjectShell } from "../project/ProjectShell";
import { PANEL_ATAJOS_APP, PANEL_CONFIGURACION, PANEL_MODULOS, PANEL_PALETA } from "./panelesHome";
import { accionesDeLaVista, recordarVista, vistaDe, vistasRecientes } from "./buscadorAcciones";
import { useDatosDelBuscador, type Hallazgo } from "./buscadorDatos";
import { AtajosDeLaApp } from "./AtajosDeLaApp";
import { destinoDeAtajo, estaEscribiendo } from "./atajosDeModulos";
import { useProjectModules } from "../project/ProjectModulesContext";
import "./paleta-de-comandos.css";

// Paleta de comandos (L30): ⌘K en macOS, Ctrl+K en Windows. Vive en el Layout,
// como el selector de módulos, y se abre sobre la ruta actual. Junta vistas (del
// manifiesto de navegación), acciones de la pantalla y del proyecto, preguntas
// de los cuestionarios y casos del corte.

const LIMITE = 7;
/** Una vista cuenta como reciente si se estuvo en ella, no si solo fue un paso. */
const ESPERA_RECIENTE_MS = 1500;

export function PaletaDeComandosHost() {
  const location = useLocation();
  const navigate = useNavigate();
  const abierta = panelAbiertoEn(location.search, PANEL_PALETA);
  const { addedSlugs } = useProjectModules();

  useEffect(() => {
    const espera = setTimeout(() => recordarVista(location.pathname + location.search), ESPERA_RECIENTE_MS);
    return () => clearTimeout(espera);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function alTeclear(evento: globalThis.KeyboardEvent) {
      // «?» (Mayús + /) fuera de un campo: la ayuda de atajos de la app. Gráficos tiene la suya y la atiende primero.
      if (evento.key === "?" && !evento.metaKey && !evento.ctrlKey && !evento.altKey) {
        if (estaEscribiendo(evento.target) || evento.defaultPrevented) return;
        queueMicrotask(() => {
          if (evento.defaultPrevented || panelAbiertoEn(window.location.search, PANEL_ATAJOS_APP)) return;
          navigate({ pathname: location.pathname, search: searchConPanel(location.search, PANEL_ATAJOS_APP) }, { replace: true });
        });
        return;
      }
      if (!conModificador(evento) || evento.altKey || evento.shiftKey || evento.defaultPrevented) return;
      // ⌘1…8: el módulo N del dock. Escribiendo en un campo no, y una vista que ya usa ⌘N (la Estructura de
      // Gráficos con ⌘1) lo atiende primero.
      const modulo = destinoDeAtajo(evento.key, addedSlugs);
      if (modulo) {
        if (estaEscribiendo(evento.target)) return;
        // Se decide al terminar la ronda de listeners: si una vista también escucha ⌘N en window (Gráficos con
        // ⌘1), gana ella sin importar quién se registró antes.
        queueMicrotask(() => {
          if (!evento.defaultPrevented) navigate(modulo.to);
        });
        return;
      }
      if (evento.key.toLowerCase() !== "k") return;
      // Un editor que ya usa ⌘K (el enlace en el editor de correos) lo atiende primero: no se le pisa.
      if (evento.defaultPrevented) return;
      evento.preventDefault();
      if (panelAbiertoEn(window.location.search, PANEL_PALETA)) return;
      navigate({ pathname: location.pathname, search: searchConPanel(location.search, PANEL_PALETA) }, { replace: true });
    }
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [addedSlugs, location.pathname, location.search, navigate]);

  const atajosAbiertos = panelAbiertoEn(location.search, PANEL_ATAJOS_APP);
  return (
    <>
      {abierta ? <PaletaDeComandos /> : null}
      {atajosAbiertos ? <AtajosDeLaApp /> : null}
    </>
  );
}

type Item = { id: string; label: string; detalle?: string; atajo?: string; acento?: string; ejecutar: () => void };
type Grupo = { titulo: string; items: Item[] };

/** Las del proyecto, con las otras palabras con que se buscan. */
function useAccionesDelProyecto(abrirPanel: (panel: PanelDeclarado) => void): (Item & { otras: string })[] {
  const shell = useOptionalProjectShell();
  const conProyecto = Boolean(shell?.project.status.has_project);
  return [
    ...(shell && conProyecto ? [{ id: "proyecto:guardar", label: "Guardar", atajo: nombreDeAtajo("S"), otras: "salvar proyecto pulso", ejecutar: () => { void shell.project.save(); } }] : []),
    ...(conProyecto ? [{ id: "proyecto:ficha", label: PANEL_ESTUDIO.label, otras: "nombre cliente tipo estudio", ejecutar: () => abrirPanel(PANEL_ESTUDIO) }] : []),
    { id: "proyecto:ajustes", label: PANEL_CONFIGURACION.label, otras: "configuracion preferencias cuentas conexiones notas version tamaño letra", ejecutar: () => abrirPanel(PANEL_CONFIGURACION) },
    ...(conProyecto ? [{ id: "proyecto:modulos", label: "Agregar módulo", otras: "modulos selector", ejecutar: () => abrirPanel(PANEL_MODULOS) }] : []),
    ...(shell ? [{ id: "proyecto:otro", label: "Abrir otro proyecto", otras: "nuevo proyecto selector recientes", ejecutar: () => shell.requestProjectSelector() }] : []),
    { id: "proyecto:atajos", label: PANEL_ATAJOS_APP.label, otras: "teclas ayuda", ejecutar: () => abrirPanel(PANEL_ATAJOS_APP) },
  ];
}

function PaletaDeComandos() {
  const navigate = useNavigate();
  const location = useLocation();
  const { overview } = useProjectModules();
  const familia = overview?.facts?.monitoreo?.family;
  const [consulta, setConsulta] = useState("");
  const [activo, setActivo] = useState(0);
  const [conOtros, setConOtros] = useState(false);
  // La pantalla se lee una vez, al abrir: detrás del diálogo no cambia.
  const [accionesVista] = useState(() => accionesDeLaVista());
  const [recientes] = useState(() => vistasRecientes());
  const actual = vistaDe(location.pathname + location.search);
  const datos = useDatosDelBuscador(consulta, familia);
  const lista = useRef<HTMLDivElement | null>(null);

  const cerrar = () => navigate({ pathname: location.pathname, search: searchSinPanel(location.search, PANEL_PALETA) }, { replace: true });
  const accionesProyecto = useAccionesDelProyecto((panel) => {
    navigate({ pathname: location.pathname, search: searchConPanel(location.search, panel) }, { replace: true });
  });
  // La dirección de destino no lleva `?panel=paleta`: navegar ya la cierra.
  const deVista = (v: { clave: string; label: string; ruta: string; href: string }): Item => ({
    id: v.clave, label: v.label, detalle: v.ruta, acento: MODULE_TONES[v.clave.split("/")[0] as ProsecnurModuleSlug]?.accent, ejecutar: () => navigate(v.href),
  });
  const deHallazgo = (slug: ProsecnurModuleSlug) => (h: Hallazgo): Item => ({
    id: h.id, label: h.label, detalle: h.detalle, acento: MODULE_TONES[slug].accent, ejecutar: () => navigate(h.href),
  });
  const cerrandoAntes = (item: Item): Item => ({ ...item, ejecutar: () => { cerrar(); item.ejecutar(); } });
  const acentoActual = actual ? MODULE_TONES[actual.clave.split("/")[0] as ProsecnurModuleSlug]?.accent : undefined;
  const itemsDeVista: Item[] = accionesVista.map((a) => cerrandoAntes({ id: a.id, label: a.label, acento: acentoActual, ejecutar: a.ejecutar }));
  const itemsDeProyecto = accionesProyecto.map((a) => ({ otras: a.otras, item: a.id === "proyecto:guardar" || a.id === "proyecto:otro" ? cerrandoAntes(a) : a }));

  const buscando = consulta.trim() !== "";
  const vistas = useMemo(() => (buscando ? buscarEnPaleta(MANIFIESTO_NAVEGACION, consulta, 60) : []), [buscando, consulta]);
  const propias = vistas.filter((v) => conOtros || !esDeOtroTipo(v.clave, familia));
  const deOtros = vistas.length - vistas.filter((v) => !esDeOtroTipo(v.clave, familia)).length;

  let grupos: Grupo[];
  if (buscando) {
    const palabras = palabrasDe(consulta);
    const acciones = [
      ...itemsDeProyecto.filter(({ item, otras }) => puntajeDe(palabras, `${item.label} ${otras}`) !== null).map(({ item }) => item),
      ...itemsDeVista.filter((item) => puntajeDe(palabras, item.label) !== null),
    ].slice(0, 4);
    grupos = [
      { titulo: "Vistas", items: propias.slice(0, LIMITE).map(deVista) },
      { titulo: "Acciones", items: acciones },
      { titulo: "Preguntas", items: datos.preguntas.map(deHallazgo("editor-xlsform")) },
      { titulo: "Casos", items: datos.casos.map(deHallazgo("monitoreo")) },
    ];
    // Un código va primero a su caso, y una acción que se llama como lo escrito, a la acción.
    if (datos.casos.length) grupos.unshift(grupos.pop()!);
    else if (acciones.some((a) => plano(a.label).startsWith(plano(consulta)))) grupos.splice(0, 2, grupos[1]!, grupos[0]!);
  } else {
    const migas = new Map(MANIFIESTO_NAVEGACION.map((n) => [n.clave, n]));
    grupos = [
      { titulo: "Recientes", items: recientes.filter((n) => !`${actual?.clave}/`.startsWith(`${n.clave}/`)).slice(0, 4).map((n) => deVista({ clave: n.clave, label: n.label, ruta: migasDe(n, migas).join(" › "), href: n.href })) },
      { titulo: actual ? `Acciones en ${actual.label}` : "Acciones de la vista", items: itemsDeVista.slice(0, 4) },
      { titulo: "Proyecto", items: itemsDeProyecto.map(({ item }) => item) },
    ];
  }
  grupos = grupos.filter((g) => g.items.length);
  const items = grupos.flatMap((g) => g.items);
  const indice = Math.min(activo, Math.max(0, items.length - 1));

  useEffect(() => {
    lista.current?.querySelector("[aria-selected=true]")?.scrollIntoView?.({ block: "nearest" });
  }, [indice]);

  function alTeclearEnBusqueda(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === "ArrowDown") {
      evento.preventDefault();
      setActivo(Math.min(indice + 1, items.length - 1));
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      setActivo(Math.max(indice - 1, 0));
    } else if (evento.key === "Enter" && items[indice]) {
      evento.preventDefault();
      items[indice].ejecutar();
    }
  }

  let posicion = -1;
  return (
    <Dialog
      panel={PANEL_PALETA}
      size="md"
      alto="fijo"
      title="Buscador"
      icon={<Search size={16} aria-hidden="true" />}
      footerHint={<span>↑↓ elige, <CornerDownLeft size={11} aria-hidden="true" /> abre, Esc cierra y {nombreDeAtajo("K")} lo abre desde cualquier pantalla</span>}
      className="pulso-paleta"
    >
      <input
        className="pulso-paleta-busqueda"
        type="search"
        autoFocus
        placeholder="Vistas, acciones, preguntas o casos"
        aria-label="Buscar vistas, acciones, preguntas o casos"
        aria-controls="pulso-paleta-lista"
        aria-activedescendant={items[indice] ? `pulso-paleta-${indice}` : undefined}
        value={consulta}
        onChange={(evento) => {
          setConsulta(evento.target.value);
          setActivo(0);
        }}
        onKeyDown={alTeclearEnBusqueda}
      />
      {items.length === 0 ? (
        <p className="pulso-paleta-vacio">Sin resultados para "{consulta}".</p>
      ) : (
        <div className="pulso-paleta-lista" id="pulso-paleta-lista" role="listbox" aria-label="Resultados" ref={lista}>
          {grupos.map((grupo) => (
            <div key={grupo.titulo} role="group" aria-label={grupo.titulo} className="pulso-paleta-grupo">
              <span className="pulso-paleta-titulo" aria-hidden="true">{grupo.titulo}</span>
              {grupo.items.map((item) => {
                posicion += 1;
                const i = posicion;
                return (
                  <div
                    key={item.id}
                    id={`pulso-paleta-${i}`}
                    role="option"
                    aria-selected={i === indice}
                    className="pulso-paleta-item"
                    style={item.acento ? ({ ["--paleta-acento" as string]: item.acento } as CSSProperties) : undefined}
                    onMouseMove={() => { if (i !== indice) setActivo(i); }}
                    onClick={item.ejecutar}
                  >
                    <span className="pulso-paleta-punto" aria-hidden="true" />
                    <span className="pulso-paleta-item-nombre" title={item.label}>{item.label}</span>
                    {item.atajo ? <kbd>{item.atajo}</kbd> : item.detalle ? <span className="pulso-paleta-item-ruta">{item.detalle}</span> : null}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {buscando && deOtros > 0 ? (
        <button type="button" className="pulso-paleta-otros" onClick={() => { setConOtros(!conOtros); setActivo(0); }}>
          {conOtros ? "Ocultar" : "Mostrar"} {deOtros} {deOtros === 1 ? "vista" : "vistas"} de otros tipos de estudio
        </button>
      ) : null}
    </Dialog>
  );
}

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useDistrito } from "../../../../lib/navegacion/useDistrito";
import { describirMarcoCartografia } from "./marcoCartografia";
import { marcoDeLaVista, type CiudadEnVista } from "./marcoDeLaVista";
import { TerritorioGraficos } from "./TerritorioGraficos";
import { MapPinned, Minus, Plus, X, Search } from "../../../../vendor/lucide-react";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { InspectorCabecera } from "../InspectorCabecera";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { apiHojasRutaCartografia, rotuloDeCartografia, type HojasRutaTerritory, type TerritorialFrameMeta } from "../../../../api/hojasRuta";
import { nombreDistrito } from "../nombres";
import { useLienzoHojasRuta } from "../store";
import { tonoCss } from "../lienzo/tonos";
import { agregarVarios, alternar, cambios } from "./borrador";
import type { ZonaLima } from "./zonasLima";
import { captacionDe, etiquetaProvincia, gruposPorProvincia, marcoDeProvincias, nombreDelMarco } from "./provincias";

import { formatoDecimal, formatoConteo } from "../../../../lib/formatoNumero";
import { EstadoVacio } from "../../../../components/EstadoVacio";
const FILTRO = [["todos", "Todos"], ["elegidos", "Elegidos"]] as const;

/**
 * Territorio en la página del lienzo (ADR 0114 §2, U5). La estructura es el
 * catálogo de los distritos del registro de territorios (Lima, Callao y las ciudades del
 * ADR 0119), agrupado por provincia, con interruptores y buscador (nunca casillas); el
 * inspector dice qué está elegido, qué cambia al confirmar y cuánto capta el marco.
 */

const fmt = (n: number) => new Intl.NumberFormat("es-PE").format(n);
const enMiles = (n: number) => (n >= 1e6 ? `${formatoDecimal(n / 1e6, 2)} M` : `${fmt(Math.round(n / 1000))} mil`);
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("es-PE");

type EstructuraProps = {
  territorios: readonly HojasRutaTerritory[];
  confirmados: readonly string[];
  zonas: readonly ZonaLima[];
  bloqueado: boolean;
};

export function TerritorioEstructura({ territorios, confirmados, zonas, bloqueado }: EstructuraProps) {
  const { borrador: b, busquedaDistrito, soloElegidos, setBorrador, setBusquedaDistrito, setSoloElegidos, zonaFiltro, setZonaFiltro } = useLienzoHojasRuta();
  // El distrito abierto vive en la URL (`distrito=`, Z1): el clic en la lista abre su vista de calles.
  const [distritoEnfocado, setDistritoEnfocado] = useDistrito();
  const borrador = b ?? [...confirmados];
  const q = normalizar(busquedaDistrito.trim());
  // Las zonas FILTRAN la lista; elegir es sólo con los interruptores (pedido de Gonzalo:
  // los atajos que seleccionaban en bloque eran "demasiado inclusivos o destructivos").
  const zona = zonas.find((z) => z.id === zonaFiltro) ?? null;
  const visibles = useMemo(
    () => territorios.filter((t) => (!q || normalizar(t.distrito).includes(q) || t.ubigeo.includes(q)) && (!soloElegidos || borrador.includes(t.ubigeo)) && (!zona || zona.ubigeos.includes(t.ubigeo))),
    [territorios, q, soloElegidos, borrador, zona],
  );
  const filtrado = Boolean(q || zona || soloElegidos);
  const visiblesFuera = visibles.filter((t) => !borrador.includes(t.ubigeo)).length;
  const visiblesDentro = visibles.filter((t) => borrador.includes(t.ubigeo)).length;
  const grupos = useMemo(() => gruposPorProvincia(visibles), [visibles]);
  // La lista puede ser sólo la ciudad abierta: se cuentan los elegidos de esa lista, no del estudio entero.
  const enLista = borrador.filter((u) => territorios.some((t) => t.ubigeo === u)).length;

  return (
    <>
      <div className="hr-mapa-cab hr-mapa-cab--pila">
        <div className="hr-mapa-cab-titulo">
          <h2>Distritos</h2>
          <small>
            {enLista} de {territorios.length}
          </small>
        </div>
        <input className="hr-mapa-buscar" type="search" aria-label="Buscar distrito" placeholder="Buscar distrito o ubigeo" value={busquedaDistrito} onChange={(e) => setBusquedaDistrito(e.target.value)} />
        <GlidingRadioGroup value={soloElegidos ? "elegidos" : "todos"} options={FILTRO} getOptionValue={(o) => o[0]} onValueChange={(v) => setSoloElegidos(v === "elegidos")} className="hr-muestra-opciones" aria-label="Filtro de distritos">
          {(o) => <span>{o[0] === "elegidos" ? `${o[1]} (${enLista})` : `${o[1]} (${territorios.length})`}</span>}
        </GlidingRadioGroup>
        {zonas.length ? (
        <>
        <h3 className="hr-mapa-subtitulo">Zonas de Lima</h3>
        <div className="hr-mapa-zonas" role="group" aria-label="Zonas de Lima">
          {zonas.map((z) => {
            const n = z.ubigeos.filter((u) => borrador.includes(u)).length;
            return (
              <button
                key={z.id}
                type="button"
                className="hr-mapa-zona"
                data-estado={n === z.ubigeos.length ? "todo" : n ? "parte" : undefined}
                aria-pressed={zonaFiltro === z.id}
                title={`Ver los ${z.ubigeos.length} distritos de ${z.etiqueta} (no los elige)`}
                onClick={() => setZonaFiltro(zonaFiltro === z.id ? null : z.id)}
              >
                <span>{z.etiqueta}</span>
                <b>{n ? `${n}/${z.ubigeos.length}` : z.ubigeos.length}</b>
              </button>
            );
          })}
        </div>
        </>
        ) : null}
        <div className="hr-mapa-acciones">
          {/* Sólo sobre lo que se ve, con su número: nada se elige ni se quita a ciegas. */}
          <PulsoButton variant="secondary" size="sm" disabled={bloqueado || !filtrado || !visiblesFuera} title={filtrado ? undefined : "Filtra por zona o busca para agregar varios a la vez"} onClick={() => setBorrador(agregarVarios(borrador, visibles.map((t) => t.ubigeo)))}>
            <Plus size={13} aria-hidden /> {filtrado && visiblesFuera ? `Agregar ${visiblesFuera} visible${visiblesFuera === 1 ? "" : "s"}` : "Agregar visibles"}
          </PulsoButton>
          <PulsoButton variant="secondary" size="sm" disabled={bloqueado || !visiblesDentro} onClick={() => setBorrador(borrador.filter((u) => !visibles.some((t) => t.ubigeo === u)))}>
            <Minus size={13} aria-hidden /> {visiblesDentro ? `Quitar ${visiblesDentro} visible${visiblesDentro === 1 ? "" : "s"}` : "Quitar visibles"}
          </PulsoButton>
        </div>
      </div>
      <div className="hr-mapa-catalogo">
        {grupos
          .filter((g) => g.filas.length)
          .map((g) => (
            <section key={g.id} aria-label={g.etiqueta}>
              <h3 title={g.nivel && g.nivel !== "fuera" ? `Cobertura del marco contra el Censo 2025: nivel ${g.nivel} (ADR 0119)` : undefined}>
                {g.etiqueta}
                {/* Con nombres de provincia largos (Coronel Portillo · Ucayali) el contador se partía. */}
                <span style={{ whiteSpace: "nowrap" }}>
                  {g.filas.filter((t) => borrador.includes(t.ubigeo)).length}/{g.filas.length}
                </span>
              </h3>
              <ul>
                {g.filas.map((t) => {
                  const enBorrador = borrador.includes(t.ubigeo);
                  const cambio = enBorrador !== confirmados.includes(t.ubigeo) ? (enBorrador ? "se agrega" : "se quita") : null;
                  const capta = captacionDe(t);
                  return (
                    <li key={t.ubigeo} data-elegido={enBorrador} data-enfocado={distritoEnfocado === t.ubigeo || undefined}>
                      {/* El punto lleva el color del distrito en el mapa; uno por agregar va en contorno. */}
                      <i className="hr-mapa-catalogo-tono" aria-hidden="true" data-estado={confirmados.includes(t.ubigeo) ? (enBorrador ? "dentro" : "sale") : enBorrador ? "entra" : undefined} style={confirmados.includes(t.ubigeo) ? { background: tonoCss(confirmados.indexOf(t.ubigeo)) } : undefined} />
                      <span className="hr-mapa-catalogo-copia" role="button" tabIndex={0} title="Abrir el distrito" onClick={() => setDistritoEnfocado(distritoEnfocado === t.ubigeo ? null : t.ubigeo)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setDistritoEnfocado(distritoEnfocado === t.ubigeo ? null : t.ubigeo))}>
                        <strong>{nombreDistrito(t.distrito)}</strong>
                        <small>
                          {cambio ? <em>{cambio}, </em> : null}
                          {enMiles(t.poblacion)} habitantes, {fmt(t.manzanas)} <span className="hr-largo">manzanas</span><span className="hr-corto" aria-hidden="true">mz</span>
                          {capta ? <span title="Población 2017 en manzanas del marco frente a la censada en 2025" data-baja={capta.baja || undefined} style={{ whiteSpace: "nowrap" }}>, {capta.texto}</span> : null}
                        </small>
                      </span>
                      <PulsoSwitch
                        size="sm"
                        ariaLabel={`${enBorrador ? "Quitar" : "Agregar"} ${nombreDistrito(t.distrito)}`}
                        checked={enBorrador}
                        disabled={bloqueado}
                        onCheckedChange={() => setBorrador(alternar(borrador, t.ubigeo))}
                      />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        {!visibles.length ? <EstadoVacio icono={<Search size={16} />} titulo={`Ningún distrito coincide con "${busquedaDistrito}"`} /> : null}
      </div>
    </>
  );
}

type InspectorProps = {
  territorios: readonly HojasRutaTerritory[];
  confirmados: readonly string[];
  bloqueado: boolean;
  guardando: boolean;
  onConfirmar: (ubigeos: string[]) => void;
  /** Viviendas por nivel NSE de las manzanas cargadas de lo elegido (gráfica de perfil). */
  viviendasPorNse?: Record<number, number> | null;
  /** `frame_meta` del estado: de dónde salen marco y cartografía (B27). */
  marcoMeta?: TerritorialFrameMeta | null;
  /** Checklist F2: con una ciudad abierta, el inspector habla de ella (el estudio entero va aparte). */
  ciudad?: { nombre: string; ubigeos: readonly string[] } | null;
  /** Las vías principales del distrito abierto (Z4), dentro de su ficha. */
  vias?: ReactNode;
};

export function TerritorioInspector({ territorios, confirmados, bloqueado, guardando, onConfirmar, viviendasPorNse = null, marcoMeta = null, ciudad = null, vias = null }: InspectorProps) {
  const { borrador: b, setBorrador } = useLienzoHojasRuta();
  const borrador = b ?? [...confirmados];
  const { agrega, quita, pendiente } = cambios(confirmados, borrador);
  const porUbigeo = useMemo(() => new Map(territorios.map((t) => [t.ubigeo, t])), [territorios]);
  const delEstudio = borrador.map((u) => porUbigeo.get(u)).filter((t): t is HojasRutaTerritory => Boolean(t));
  // Lo que se mira: los elegidos de la ciudad abierta, o los del estudio entero en el atlas.
  const elegidos = ciudad ? delEstudio.filter((t) => ciudad.ubigeos.includes(t.ubigeo)) : delEstudio;
  const fuera = delEstudio.length - elegidos.length;
  const suma = (k: "poblacion" | "viviendas" | "manzanas") => elegidos.reduce((a, t) => a + t[k], 0);
  const marco = marcoDeProvincias(territorios, elegidos);
  const [distritoEnfocado, setDistritoEnfocado] = useDistrito();
  const enfocado = distritoEnfocado ? porUbigeo.get(distritoEnfocado) : undefined;
  const nombre = (u: string) => nombreDistrito(porUbigeo.get(u)?.distrito ?? u);
  const cambiosPendientes = pendiente ? (
    <section className="hr-mapa-cambios" aria-label="Cambios sin confirmar">
      <h3>Cambios sin confirmar</h3>
      <div className="hr-mapa-chips">
        {agrega.map((u) => <span key={u} className="hr-mapa-chip" data-tipo="agrega">+ {nombre(u)}</span>)}
        {quita.map((u) => <span key={u} className="hr-mapa-chip" data-tipo="quita">− {nombre(u)}</span>)}
      </div>
      {confirmados.length ? <p className="hr-mapa-aviso">Al confirmar se recalculan la población, la muestra y las cuotas, y se descarta la selección actual.</p> : null}
    </section>
  ) : null;

  // Loop de pulido L6: con un distrito abierto en la ciudad, el distrito ocupa el inspector entero (como en el atlas) y
  // su panel por capa usa todo el alto; "Lo elegido" y el marco vuelven al cerrarlo.
  if (enfocado && vias) {
    const marcoEnfocado = marcoDeProvincias(territorios, [enfocado]);
    const captacion = captacionDe(enfocado);
    const dentro = borrador.includes(enfocado.ubigeo);
    return (
      <>
        <InspectorCabecera
          icono={MapPinned}
          sobre={ciudad ? ciudad.nombre : etiquetaProvincia(enfocado)}
          titulo={nombreDistrito(enfocado.distrito)}
          derecha={<button type="button" className="hr-ter-cerrar" aria-label="Cerrar el distrito" title="Volver a la ciudad (Esc)" onClick={() => setDistritoEnfocado(null)}><X size={14} /></button>}
        />
        <div className="hr-mapa-ins-cuerpo">
          <div className="hr-atlas-tarjeta">
            <dl className="hr-atlas-cifras" data-qa-geometry-group="hojas-ruta/cifras-distrito-lima" data-qa-geometry-contract="equal">
              <div><dt>Habitantes</dt><dd>{enMiles(enfocado.poblacion)}</dd></div>
              <div><dt>Viviendas</dt><dd>{enMiles(enfocado.viviendas)}</dd></div>
              <div><dt>Manzanas</dt><dd>{fmt(enfocado.manzanas)}</dd></div>
            </dl>
            <p className="hr-atlas-nota">
              {marcoEnfocado ? `${formatoDecimal((enfocado.poblacion / marcoEnfocado) * 100, 1)} % del marco ${nombreDelMarco([enfocado])}` : null}
              {captacion ? `${marcoEnfocado ? ". " : ""}El marco 2017 ${captacion.texto} de la población censada en 2025` : null}
              {dentro ? ". En el estudio." : "."}
            </p>
            <PulsoButton variant={dentro ? "secondary" : "primary"} size="sm" disabled={bloqueado} onClick={() => setBorrador(alternar(borrador, enfocado.ubigeo))}>
              {dentro ? "Quitar del estudio" : "Agregar al estudio"}
            </PulsoButton>
          </div>
          {cambiosPendientes}
          {vias}
        </div>
      </>
    );
  }

  return (
    <>
      <InspectorCabecera
        icono={MapPinned}
        sobre={ciudad ? ciudad.nombre : "Territorio"}
        titulo={ciudad ? (elegidos.length ? `${elegidos.length} de ${ciudad.ubigeos.length} distritos en el estudio` : `Elige los distritos de ${ciudad.nombre}`) : elegidos.length ? `${elegidos.length} distrito${elegidos.length === 1 ? "" : "s"} elegido${elegidos.length === 1 ? "" : "s"}` : "Elige los distritos del estudio"}
      />
      <div className="hr-mapa-ins-cuerpo">
        {!elegidos.length ? (
          <ol className="hr-mapa-pasos">
            <li>Haz clic en los distritos del mapa o actívalos en la lista</li>
            <li>Confirma la selección</li>
            <li>Sigue con Población</li>
          </ol>
        ) : (
          <>
            <h3 className="hr-mapa-subtitulo">Lo elegido</h3>
            <div className="hr-mapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-territorio" data-qa-geometry-contract="equal">
              <div><small>Población</small><strong>{enMiles(suma("poblacion"))}</strong></div>
              <div><small>Viviendas</small><strong>{enMiles(suma("viviendas"))}</strong></div>
              <div><small>Manzanas</small><strong>{fmt(suma("manzanas"))}</strong></div>
            </div>
            <dl className="hr-mapa-filas">
              <div><dt>Del marco {nombreDelMarco(elegidos)}</dt><dd style={{ whiteSpace: "nowrap" }}>{marco ? `${formatoDecimal((suma("poblacion") / marco) * 100, 1)} %` : "—"}</dd></div>
              <div><dt>Viviendas por manzana</dt><dd>{suma("manzanas") ? formatoDecimal(suma("viviendas") / suma("manzanas"), 1) : "—"}</dd></div>
              {ciudad && fuera ? <div><dt>En otras ciudades del estudio</dt><dd>{fuera} distrito{fuera === 1 ? "" : "s"}</dd></div> : null}
            </dl>
          </>
        )}
        {enfocado ? (
          <section className="hr-ter-ficha" aria-label={`Ficha de ${nombreDistrito(enfocado.distrito)}`}>
            <header className="hr-ter-ficha-cab">
              <div>
                <strong>{nombreDistrito(enfocado.distrito)}</strong>
                <small>{etiquetaProvincia(enfocado)}, {enfocado.ubigeo}, {borrador.includes(enfocado.ubigeo) ? "en el estudio" : "fuera del estudio"}</small>
              </div>
              <button type="button" className="hr-ter-cerrar" aria-label="Cerrar el distrito" onClick={() => setDistritoEnfocado(null)}><X size={14} /></button>
            </header>
            <dl className="hr-ter-ficha-cifras">
              <div><dt>Población</dt><dd>{enMiles(enfocado.poblacion)}</dd></div>
              <div><dt>Viviendas</dt><dd>{enMiles(enfocado.viviendas)}</dd></div>
              <div><dt>Manzanas</dt><dd>{fmt(enfocado.manzanas)}</dd></div>
            </dl>
            <p className="hr-ter-ficha-nota">
              {(() => {
                const marcoEnfocado = marcoDeProvincias(territorios, [enfocado]);
                return marcoEnfocado ? `${formatoDecimal((enfocado.poblacion / marcoEnfocado) * 100, 1)} % del marco ${nombreDelMarco([enfocado])}` : null;
              })()}
              {enfocado.manzanas ? `, ${formatoDecimal(enfocado.viviendas / enfocado.manzanas, 1)} viviendas por manzana` : null}
            </p>
            {captacionDe(enfocado) ? (
              <p className="hr-ter-ficha-nota">
                {`El marco 2017 ${captacionDe(enfocado)?.texto} de la población censada en 2025`}
                {captacionDe(enfocado)?.baja ? ": la ciudad creció fuera de la cartografía y parte de su población no se puede seleccionar." : "."}
              </p>
            ) : null}
            <PulsoButton variant="secondary" size="sm" disabled={bloqueado} onClick={() => setBorrador(alternar(borrador, enfocado.ubigeo))}>
              {borrador.includes(enfocado.ubigeo) ? "Quitar del estudio" : "Agregar al estudio"}
            </PulsoButton>
            {vias}
          </section>
        ) : null}
        {/* El distrito bajo el cursor ya no entra aquí: va junto al cursor, sobre el mapa (rotuloCursor). */}
        <MarcoTerritorial meta={marcoMeta} territorios={territorios} ciudad={ciudad} />
        {pendiente ? (
          <section className="hr-mapa-cambios" aria-label="Cambios sin confirmar">
            <h3>Cambios sin confirmar</h3>
            <div className="hr-mapa-chips">
              {agrega.map((u) => <span key={u} className="hr-mapa-chip" data-tipo="agrega">+ {nombre(u)}</span>)}
              {quita.map((u) => <span key={u} className="hr-mapa-chip" data-tipo="quita">− {nombre(u)}</span>)}
            </div>
            {confirmados.length ? <p className="hr-mapa-aviso">Al confirmar se recalculan la población, la muestra y las cuotas, y se descarta la selección actual.</p> : null}
          </section>
        ) : null}
        <TerritorioGraficos elegidos={elegidos} confirmados={confirmados} viviendasPorNse={viviendasPorNse} />
        {bloqueado ? <p className="hr-mapa-aviso">El piloto es histórico: su territorio no se cambia.</p> : null}
      </div>
      <footer className="hr-mapa-pie">
        <PulsoButton variant="secondary" disabled={!pendiente || guardando} onClick={() => setBorrador(null)}>
          Deshacer
        </PulsoButton>
        <PulsoButton variant="primary" disabled={!pendiente || !borrador.length || bloqueado || guardando} onClick={() => onConfirmar(borrador)}>
          {guardando ? "Confirmando…" : !pendiente && borrador.length ? "Territorio confirmado" : "Confirmar selección"}
        </PulsoButton>
      </footer>
    </>
  );
}

/**
 * Marco territorial (brecha B27): cobertura, año del marco de manzanas y año de la
 * cartografía de cada provincia, tal como los declara el motor en `frame_meta`.
 */
function MarcoTerritorial({ meta, territorios, ciudad = null }: { meta: TerritorialFrameMeta | null; territorios: readonly HojasRutaTerritory[]; ciudad?: CiudadEnVista }) {
  const filas = meta?.ok ? marcoDeLaVista(meta, territorios, ciudad) : null;
  // La cartografía de lo que se mira, por provincia: el frame_meta del estado sólo trae la del paquete de Lima y Callao.
  const [deLaVista, setDeLaVista] = useState<string | null>(null);
  const clave = filas?.ubigeosCartografia.join(",") ?? "";
  useEffect(() => {
    if (!clave) { setDeLaVista(null); return undefined; }
    let vivo = true;
    apiHojasRutaCartografia(clave.split(",")).then((p) => { if (vivo) setDeLaVista(rotuloDeCartografia(p) || null); }).catch(() => { if (vivo) setDeLaVista(null); });
    return () => { vivo = false; };
  }, [clave]);
  if (!meta) return null;
  // P6/P9 de la paridad: sin paquete del marco no hay nada que elegir, y se dice.
  if (!meta.ok || !filas) {
    return (
      <section className="hr-muestra-grupo" aria-label="Marco territorial">
        <h3>Marco territorial</h3>
        <p className="hr-mapa-aviso">Marco territorial no disponible: falta el paquete INEI de manzanas en este equipo.</p>
      </section>
    );
  }
  const cartografiaMarco = filas.conComparacion ? describirMarcoCartografia(meta) : null;
  const miles = (n: number | undefined) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? formatoConteo(n) : "—");
  const fuentes = meta.block_cartography?.sources ?? {};
  const delPaquete = (["lima", "callao"] as const)
    .map((k) => (fuentes[k]?.year ? `${k === "lima" ? "Lima" : "Callao"} ${fuentes[k].year}` : ""))
    .filter(Boolean)
    .join(", ");
  return (
    <section className="hr-muestra-grupo" aria-label="Marco territorial">
      <h3>Marco territorial</h3>
      <dl className="hr-mapa-filas">
        <div><dt>{filas.rotuloCobertura}</dt><dd>{filas.cobertura}</dd></div>
        <div><dt>Manzanas</dt><dd>{meta.year ? `INEI ${meta.year}` : "—"}</dd></div>
        <div><dt>Cartografía</dt><dd>{(clave ? deLaVista : delPaquete ? `Lima y Callao: ${delPaquete}; las demás ciudades, INEI ${meta.year || 2017}` : "") || "—"}</dd></div>
        <div><dt>{filas.rotuloCifras}</dt><dd>{miles(filas.manzanas)} manzanas, {miles(filas.viviendas)} viviendas, {miles(filas.poblacion)} habitantes</dd></div>
        {/* P6: la comparación con la cartografía oficial INEI es del paquete de Lima y Callao; la nota completa va en el title. */}
        {cartografiaMarco && !cartografiaMarco.piloto ? (
          <div title={cartografiaMarco.detalle} data-audit-marco-cartografia><dt>Frente a la oficial</dt><dd>{cartografiaMarco.resumen}</dd></div>
        ) : null}
      </dl>
      {cartografiaMarco?.piloto ? <p className="hr-mapa-aviso" data-audit-marco-cartografia>{cartografiaMarco.detalle}</p> : null}
    </section>
  );
}

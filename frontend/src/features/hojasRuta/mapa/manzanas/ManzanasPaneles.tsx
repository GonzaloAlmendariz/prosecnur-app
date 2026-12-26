import { useState, type ReactNode } from "react";
import { CODIGO_V1, muestraV1, resumenV1 } from "./sorteoV1";
import "./sorteoV1.css";
import { Shuffle, Trash2, Inbox } from "../../../../vendor/lucide-react";
import { InspectorCabecera } from "../InspectorCabecera";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import type { HojasRutaCoberturaMarco, HojasRutaIntegratedConfig, HojasRutaRouteSnapshot, HojasRutaSamplePreview, SamplingMethod } from "../../../../api/hojasRuta";
import { tonoCobertura } from "./marcoElegible";
import { SorteoEnCurso } from "./SorteoEnCurso";
import { ConfirmarResorteo } from "./ConfirmarResorteo";
import { fechaDelSorteo } from "./fechaSorteo";
import { nombreDistrito } from "../nombres";
import { tonoCss } from "../lienzo/tonos";
import { useLienzoHojasRuta } from "../store";
import { TEXTO_CAUSA, type CausaRuteo } from "./causaRuteo";
import { cambiosDeSorteo, mismoTerritorio, type BorradorSorteo } from "./sorteo";

import { formatoDecimal } from "../../../../lib/formatoNumero";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { GrupoMuestra } from "../muestra/GrupoMuestra";
import { AccesoAjustes } from "../ajustes/AccesoAjustes";
import { resumenGrupo } from "../ajustes/gruposAjustes";
import { useAbrirAjustes } from "../ajustes/useAjustesDiseno";
import { etiquetaRuteo, resumenHistorial } from "./resumenHistorial";
import { BarraNseDistrito } from "./BarraNseDistrito";
import { CabeceraCiudad, gruposPorCiudad } from "../territorio/gruposPorCiudad";
import { ORDEN_NSE } from "./nsePorDistrito";
import { NOMBRE_NSE } from "../territorio/capaDistritos";
/**
 * Manzanas en la página del lienzo (U8). El inspector arma el sorteo —método,
 * peso, semilla, recorrido y reemplazos— y lo manda a R; la estructura es el
 * resultado por distrito y el historial de ruteos del proyecto.
 */

const fmt = (n: number) => new Intl.NumberFormat("es-PE").format(Math.round(n));

export const METODOS: ReadonlyArray<{ id: SamplingMethod; titulo: string; cuerpo: string }> = [
  { id: "pps", titulo: "PPS estratificado", cuerpo: "Más viviendas, más probabilidad, dentro de cada distrito." },
  // ADR 0120: para estudios donde preocupan los condominios; no es autoponderado (W_DESIGN_NOT_SELF_WEIGHTING).
  { id: "pps_tope", titulo: "PPS con tope", cuerpo: "Como PPS, pero las manzanas enormes (condominios) no acaparan rutas. Obliga a analizar con pesos." },
  { id: "sistematico", titulo: "Sistemático", cuerpo: "Ordena, calcula un salto y arranca al azar." },
  { id: "conglomerado_fijo", titulo: "Conglomerado fijo", cuerpo: "Menos manzanas con carga estable: menos traslados." },
];
export const ESQUINAS = [["auto", "Auto"], ["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]] as const;
export const SALTOS = [["auto", "Automático"], ["off", "Sin salto"], ["manual", "Manual"]] as const;
export const POLITICAS = [["alternate_zone_same_district", "Otra zona"], ["paired_by_titular_zone", "Misma zona"]] as const;
export const PESOS = [["viviendas", "Viviendas"], ["poblacion", "Población"]] as const;
const metodoDe = (m: SamplingMethod) => METODOS.find((x) => x.id === m)?.titulo ?? m;

export function Diagrama({ metodo }: { metodo: SamplingMethod }) {
  if (metodo === "pps")
    return (
      <svg viewBox="0 0 96 28" aria-hidden="true">
        {[10, 28, 50, 77].map((x, i) => <circle key={x} cx={x} cy={14} r={[4, 6, 9, 12][i]} data-activo={i === 3 || undefined} />)}
      </svg>
    );
  if (metodo === "pps_tope")
    return (
      <svg viewBox="0 0 96 28" aria-hidden="true">
        <line x1="4" x2="92" y1="6" y2="6" strokeDasharray="3 3" />
        {[10, 28, 50, 77].map((x, i) => <circle key={x} cx={x} cy={16} r={[4, 6, 9, 9][i]} data-activo={i === 3 || undefined} />)}
      </svg>
    );
  if (metodo === "sistematico")
    return (
      <svg viewBox="0 0 96 28" aria-hidden="true">
        <line x1="4" x2="92" y1="14" y2="14" />
        {[14, 37, 60, 83].map((x) => <circle key={x} cx={x} cy={14} r="4" data-activo />)}
      </svg>
    );
  return (
    <svg viewBox="0 0 96 28" aria-hidden="true">
      {[6, 30, 54, 78].map((x, i) => <rect key={x} x={x} y={6} width="13" height="16" rx="3" data-activo={i < 3 || undefined} />)}
    </svg>
  );
}

export function Opciones<V extends string>({ etiqueta, valor, opciones, onCambio, deshabilitado }: { etiqueta: string; valor: V; opciones: ReadonlyArray<readonly [V, string]>; onCambio: (v: V) => void; deshabilitado?: boolean }) {
  return (
    <div className="hr-muestra-campo">
      <small>{etiqueta}</small>
      <GlidingRadioGroup value={valor} options={opciones} getOptionValue={(o) => o[0]} onValueChange={onCambio} className="hr-muestra-opciones" aria-label={etiqueta} getOptionProps={() => ({ disabled: deshabilitado })}>
        {(o) => <span>{o[1]}</span>}
      </GlidingRadioGroup>
    </div>
  );
}

type InspectorProps = {
  guardada: HojasRutaIntegratedConfig;
  config: HojasRutaIntegratedConfig;
  muestra: HojasRutaSamplePreview | null;
  viviendas: number;
  manzanas: number;
  listoParaSortear: boolean;
  /** El bloque del marco elegible (ADR 0115): tercer paso, después de Método y Carga, como numera el artefacto aprobado (B56). */
  marcoElegible?: ReactNode;
  /** NSE de la muestra frente a lo esperado por el diseño. Una muestra v1 no lo lleva: su reparto no es el vigente. */
  nse?: ReactNode;
  /** P2: en Campo real con piloto, si el sorteo evita sus titulares. Último paso, tras Reemplazos. */
  reglaPiloto?: ReactNode;
  /** Campo real con corrida piloto: la regla del piloto se edita en "Ajustes del diseño", grupo Fase y piloto. */
  conPiloto?: boolean;
  bloqueado: boolean;
  guardando: boolean;
  /** La muestra vigente ya está en Material: volver a sortear pide confirmación (1 nov 2026). */
  enviada?: { enviadoEl: string | null } | null;
  /** El sorteo en curso: desde cuándo y sobre cuántos distritos (SorteoEnCurso). */
  sorteando?: { desde: number; distritos: number } | null;
  onSortear: () => void;
};

export function ManzanasInspector({ guardada, config, muestra, listoParaSortear, nse, conPiloto = false, bloqueado, guardando, enviada, sorteando = null, onSortear }: InspectorProps) {
  const [confirmando, setConfirmando] = useState(false);
  const pedirSorteo = () => (enviada && muestra ? setConfirmando(true) : onSortear());
  const sorteadaEl = fechaDelSorteo(muestra?.sorteado_en);
  const { sorteoBorrador, setSorteoBorrador } = useLienzoHojasRuta();
  const { abrir: abrirAjustes } = useAbrirAjustes();
  const cambiar = (b: BorradorSorteo) => setSorteoBorrador({ ...sorteoBorrador, ...b });
  const cambios = cambiosDeSorteo(guardada, sorteoBorrador);
  const ruta = Math.max(1, config.entrevistas_por_manzana || 1);
  const ed = bloqueado || guardando;
  const vigente = Boolean(muestra) && !cambios.length;
  // F11: una muestra v1 deja manzanas sin probabilidad de salir; se dice arriba de todo y se puede re-sortear sin cambiar nada.
  const v1 = muestraV1(muestra?.alerts);

  return (
    <>
      <InspectorCabecera icono={Shuffle} sobre="Manzanas" titulo={muestra ? `${muestra.blocks.length} UMP seleccionadas` : "Selección aleatoria de manzanas"} />
      {/* B56: los bloques del sorteo van numerados en el orden del trabajo (CSS counter). */}
      <div className="hr-mapa-ins-cuerpo hr-manz-pasos">
        {sorteando ? <SorteoEnCurso desde={sorteando.desde} distritos={sorteando.distritos} /> : null}
        {v1 ? (
          <section className="hr-sorteo-v1" role="alert" aria-label="Muestra con el reparto anterior">
            <strong>Esta muestra no debe ir a campo</strong>
            <p>{resumenV1(v1)}</p>
            {/* F24: sortear de nuevo no saca las manzanas sin viviendas si el estudio no declaró el marco elegible. */}
            {!config.marco_elegible?.declarado ? (
              <p>
                Antes, revisa el marco elegible: hoy la selección incluye también manzanas sin viviendas registradas.{" "}
                <button type="button" className="hr-sorteo-v1-ir" onClick={() => abrirAjustes("marco")}>Ver el marco elegible</button>
              </p>
            ) : null}
            <PulsoButton variant="primary" size="sm" disabled={ed || !listoParaSortear || confirmando} onClick={pedirSorteo}>
              {guardando ? "Seleccionando…" : "Seleccionar con el método vigente"}
            </PulsoButton>
          </section>
        ) : null}
        {muestra ? (
          <section className="hr-muestra-resultado" aria-label="Selección vigente">
            <div className="hr-mapa-cifras" data-qa-geometry-group="hojas-ruta/cifras-sorteo" data-qa-geometry-contract="equal">
              <div><small>Titulares</small><strong>{fmt(muestra.n_blocks)}</strong></div>
              <div><small>Reemplazos</small><strong>{fmt(muestra.n_replacement_blocks ?? 0)}</strong></div>
              <div><small>Entrevistas</small><strong>{fmt(muestra.total_entrevistas)}</strong></div>
            </div>
            <p className="hr-mapa-nota">{metodoDe(muestra.method)}, semilla {muestra.seed}{sorteadaEl ? `, seleccionada el ${sorteadaEl}` : ""}{vigente ? "" : ", cambiaste parámetros: selecciona de nuevo para verlos"}</p>
          </section>
        ) : (
          <ol className="hr-mapa-pasos">
            <li>Elige el método y revisa el recorrido</li>
            <li>Selecciona las manzanas</li>
            <li>Revísalas en Selección</li>
          </ol>
        )}
        {muestra ? nse : null}
        {!listoParaSortear ? <p className="hr-mapa-aviso">Primero calcula el tamaño en Muestra: la selección reparte ese N en rutas de {ruta} entrevistas.</p> : null}

        {/* Método, medida, semilla y marco elegible se editan en "Ajustes del diseño" (M5); el sorteo, que es la
            decisión, sigue aquí abajo. */}
        <AccesoAjustes grupo="sorteo" titulo="Selección aleatoria de manzanas" valor={resumenGrupo("sorteo", config)} />
        <AccesoAjustes grupo="marco" titulo="Marco elegible" valor={resumenGrupo("marco", config)} />

        <AccesoAjustes grupo="recorrido" titulo="Recorrido y reemplazos" valor={resumenGrupo("recorrido", config)} />
        {conPiloto ? <AccesoAjustes grupo="fase" titulo="Fase y piloto" valor="Regla del piloto en el campo real" /> : null}
        {avisosDelSorteo(muestra).map((a) => (
          <p key={a.code + a.message} className="hr-mapa-aviso" data-codigo={a.code}>{a.message}</p>
        ))}
        {muestra && cambios.length ? <p className="hr-mapa-aviso">Seleccionar de nuevo reemplaza las titulares y reemplazos actuales. La selección anterior queda en el historial.</p> : null}
        {confirmando && enviada ? (
          <ConfirmarResorteo
            enviadoEl={enviada.enviadoEl}
            guardando={guardando}
            onCancelar={() => setConfirmando(false)}
            onConfirmar={() => {
              setConfirmando(false);
              onSortear();
            }}
          />
        ) : null}
      </div>
      <footer className="hr-mapa-pie">
        <PulsoButton variant="secondary" disabled={!cambios.length || guardando} onClick={() => setSorteoBorrador(null)}>
          Deshacer
        </PulsoButton>
        <PulsoButton variant="primary" disabled={ed || !listoParaSortear || (vigente && !v1) || confirmando} onClick={pedirSorteo}>
          {/* Deshabilitado sin decir por qué parecía roto: con el sorteo vigente y sin cambios lo dice (como "Matriz al día"). */}
          {guardando ? "Seleccionando…" : vigente && !v1 ? "Selección al día" : muestra ? "Seleccionar de nuevo" : "Seleccionar manzanas"}
        </PulsoButton>
      </footer>
    </>
  );
}

/**
 * Avisos que el servidor adjunta al sorteo (n sin asignar, marco elegible, decisión de
 * cobertura): se pintan junto al botón que los produjo. Sólo los que piden algo al
 * equipo; los informativos ya tienen su lugar en el inspector.
 */
export function avisosDelSorteo(muestra: HojasRutaSamplePreview | null) {
  // El aviso del reparto v1 tiene su banda arriba del inspector (F11): no se repite aquí abajo.
  return (muestra?.alerts ?? []).filter((a) => a.level !== "info" && a.code !== CODIGO_V1 && /^[WE]_/.test(a.code ?? "")).slice(0, 4);
}

type EstructuraProps = {
  muestra: HojasRutaSamplePreview | null;
  historial: readonly HojasRutaRouteSnapshot[];
  /** Territorio confirmado hoy: un ruteo de otro territorio no se ofrece para repetir. */
  territorios: readonly string[];
  /** N vigente (entrevistas del sorteo actual), o null si no hay. */
  nFinal: number | null;
  /** Cobertura del marco elegible por distrito (vista previa); vacía si no hay. */
  cobertura?: readonly HojasRutaCoberturaMarco[];
  bloqueado: boolean;
  guardando: boolean;
  onUsar: (s: HojasRutaRouteSnapshot) => void;
  /** P9: quita un ruteo del historial (nunca el que está en uso). */
  onQuitar?: (s: HojasRutaRouteSnapshot) => void;
  /** El ruteo al que se acaba de volver y si salió la misma muestra (causaRuteo.ts). */
  usado?: { id: string; causa: CausaRuteo } | null;
  /** UMP titulares de cada distrito por NSE (nsePorDistrito.ts); vacío si la geometría aún no llega. */
  nsePorDistrito?: ReadonlyMap<string, readonly number[]>;
};

// Nombres literales: el contrato de tokens no lee nombres armados.
const NSE_LEYENDA = ["--pulso-nse-0", "--pulso-nse-1", "--pulso-nse-2", "--pulso-nse-3", "--pulso-nse-4", "--pulso-nse-5"] as const;

export function ManzanasEstructura({ muestra, historial, territorios, nFinal, cobertura = [], bloqueado, guardando, onUsar, onQuitar, usado = null, nsePorDistrito }: EstructuraProps) {
  const porDistrito = new Map<string, { distrito: string; titulares: number; entrevistas: number; reemplazos: number }>();
  for (const b of muestra?.blocks ?? []) {
    const f = porDistrito.get(b.ubigeo) ?? { distrito: b.distrito, titulares: 0, entrevistas: 0, reemplazos: 0 };
    f.titulares += 1;
    f.entrevistas += Number(b.entrevistas || 0);
    porDistrito.set(b.ubigeo, f);
  }
  for (const b of muestra?.replacement_blocks ?? []) {
    const f = porDistrito.get(b.ubigeo) ?? { distrito: b.distrito, titulares: 0, entrevistas: 0, reemplazos: 0 };
    f.reemplazos += 1;
    porDistrito.set(b.ubigeo, f);
  }
  const filas = [...porDistrito.entries()].sort((a, b) => a[1].distrito.localeCompare(b[1].distrito, "es"));
  const masUmp = Math.max(1, ...filas.map(([, f]) => f.titulares));
  // La leyenda declara sólo los niveles que aparecen en alguna barra.
  const nivelesVistos = ORDEN_NSE.filter((k) => filas.some(([u]) => (nsePorDistrito?.get(u)?.[k] ?? 0) > 0));
  // Con huella en los dos lados, "en uso" es la misma muestra; si no, la misma semilla, método y tamaño.
  const vigente = (h: HojasRutaRouteSnapshot) => Boolean(muestra) && (h.sample_fingerprint && muestra?.sample_fingerprint ? h.sample_fingerprint === muestra.sample_fingerprint : h.seed === muestra?.seed && h.method === muestra?.method && h.n_blocks === muestra?.n_blocks);

  return (
    <>
      {/* Lo principal primero: las rutas que dejó el sorteo; el historial, plegado debajo (antes iba arriba y a 1024
          se partía cada dos palabras, empujando la lista fuera de la vista). */}
      <div className="hr-mapa-cab hr-mapa-cab--pila">
        <div className="hr-mapa-cab-titulo">
          <h2>Rutas por distrito</h2>
          <small>{muestra ? `${fmt(muestra.n_blocks)} UMP titulares` : "Sin selección"}</small>
        </div>
      </div>
      <div className="hr-mapa-ins-cuerpo">
        {filas.length ? (
          <ul className="hr-sorteo-distritos" data-qa-geometry-group="hojas-ruta/sorteo-distritos" data-qa-geometry-contract="intrinsic">
            {gruposPorCiudad(filas, ([u]) => u, territorios).flatMap((g, _, todos) => [
              todos.length > 1 ? <CabeceraCiudad key={`ciudad-${g.codigo}`} nombre={g.nombre} resumen={`${g.items.length} distrito${g.items.length === 1 ? "" : "s"}, ${fmt(g.items.reduce((a, [, f]) => a + f.titulares, 0))} UMP`} /> : null,
              ...g.items.map(([u, f]) => (
              <li key={u} data-qa-geometry-member="">
                {/* B40: el punto lleva el tono del distrito en el mapa (orden de confirmación, como en B9). */}
                <i style={{ background: tonoCss(territorios.indexOf(u)) }} aria-hidden="true" />
                <span className="hr-sorteo-dist-copia">
                  <strong>{nombreDistrito(f.distrito)}</strong>
                  <small>
                    {fmt(f.entrevistas)} entrevistas{f.reemplazos ? `, ${fmt(f.reemplazos)} reemplazo${f.reemplazos === 1 ? "" : "s"}` : ""}
                  </small>
                </span>
                <span className="hr-sorteo-dist-cifra">
                  <b>{fmt(f.titulares)}</b>
                  <small>UMP</small>
                </span>
                {nsePorDistrito?.get(u) ? <BarraNseDistrito conteos={nsePorDistrito.get(u) ?? []} largo={f.titulares / masUmp} distrito={nombreDistrito(f.distrito)} /> : null}
              </li>
            )),
            ])}
          </ul>
        ) : null}
        {filas.length && nivelesVistos.length ? (
          <p className="hr-sorteo-distritos-leyenda" aria-label="NSE de las UMP titulares">
            {nivelesVistos.map((k) => (
              <span key={k}><i style={{ background: `var(${NSE_LEYENDA[k]})` }} aria-hidden="true" />{NOMBRE_NSE[k]}</span>
            ))}
          </p>
        ) : null}
        {filas.length ? null : (
          <EstadoVacio icono={<Inbox size={16} />} titulo="Todavía no hay manzanas seleccionadas" descripcion="Selecciónalas desde el panel de la derecha." />
        )}
        <GrupoMuestra titulo="Historial de ruteos" resumen={resumenHistorial(historial.length, historial.some(vigente), Boolean(muestra))} abierto={!muestra}>
        <section className="hr-muestra-grupo" aria-label="Historial de ruteos">
          {historial.length ? (
            <ul className="hr-sorteo-historial">
              {historial.map((h) => (
                <li key={h.id} data-vigente={vigente(h) || undefined}>
                  <span>
                    <strong>{etiquetaRuteo(h.label)}</strong>
                    <small>{metodoDe(h.method)}, semilla {h.seed}, {fmt(h.n_replacement_blocks)} reemplazos{nFinal != null && h.n_final !== nFinal ? `, con N ${fmt(h.n_final)}` : ""}</small>
                  </span>
                  {vigente(h) ? (
                    <em>En uso</em>
                  ) : !mismoTerritorio(h.territories, territorios) ? (
                    <em data-otro title="Se seleccionó con otros distritos: repetirla hoy daría otra muestra">Otro territorio</em>
                  ) : (
                    <PulsoButton variant="secondary" size="sm" disabled={bloqueado || guardando} onClick={() => onUsar(h)}>
                      Usar
                    </PulsoButton>
                  )}
                  {onQuitar && !vigente(h) ? (
                    <PulsoButton variant="icon" size="sm" aria-label={`Quitar ${h.label} del historial`} title="Quitar del historial" disabled={bloqueado || guardando} onClick={() => onQuitar(h)}>
                      <Trash2 size={13} aria-hidden />
                    </PulsoButton>
                  ) : null}
                  {usado?.id === h.id ? (
                    <p className="hr-sorteo-causa" data-causa={usado.causa} role="status">
                      {TEXTO_CAUSA[usado.causa]}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="hr-mapa-nota">Cada selección queda aquí para volver a ella con la misma semilla.</p>
          )}
        </section>
        </GrupoMuestra>
        {cobertura.some((c) => c.cobertura_poblacion != null && c.cobertura_poblacion < 1) ? (
          <section className="hr-muestra-grupo" aria-label="Cobertura del marco elegible">
            <h3>Cobertura del marco</h3>
            <ul className="hr-me-cobertura">
              {cobertura.map((c) => (
                <li key={c.ubigeo} data-tono={tonoCobertura(c)}>
                  <strong>{nombreDistrito(c.distrito)}</strong>
                  <span>{c.cobertura_poblacion == null ? "—" : `${formatoDecimal(c.cobertura_poblacion * 100, 1)} %`}</span>
                  <small>{fmt(c.elegible.manzanas)} de {fmt(c.total.manzanas)} manzanas</small>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}

/**
 * Datos > Territorio (plan, etapa E6; contrato E6, sección 12). El estudio declara su
 * pregunta territorial (la que dice dónde está cada caso), el nivel del mapa y, para
 * cada opción de esa pregunta, su área por código del INEI (ubigeo). El emparejamiento
 * es por código: los rótulos no intervienen. La lista dice qué opciones quedan sin
 * área y por qué, con lo que devuelve el motor (`GET .../geo`).
 *
 * Sin pregunta territorial no hay mapa, y la pestaña lo dice.
 */

import { useEffect, useMemo, useState } from "react";
import { Alert } from "../../../../components/Alert";
import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { EmptyState, LoadingBlock } from "../../../../components/States";
import { apiTableroGeo, ErrorDeTerritorio } from "../../../../api/dashboardTablero";
import { Map as IconoMapa, MapPin, X } from "../../../../vendor/lucide-react";
import { useTableroStore } from "../estado/useTableroStore";
import { causaSinArea, DIGITOS_DEL_NIVEL, NOMBRE_DEL_NIVEL, ubigeoValido, type GeoDelTablero } from "../modelo/geo";
import { declararTerritorio, emparejarArea } from "../modelo/operaciones";
import { NIVELES_TERRITORIO, type FuenteDelTablero, type NivelTerritorio, type Tablero, type VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { nombreDe } from "./modeloDatos";

type CargaDelMapa =
  | { estado: "sin" }
  | { estado: "cargando" }
  | { estado: "listo"; geo: GeoDelTablero }
  | { estado: "error"; mensaje: string };

/** Lo que dice la pantalla cuando el motor no puede armar el mapa, por su motivo. */
export function causaDelMapa(e: unknown): string {
  if (e instanceof ErrorDeTerritorio) {
    const lista = (k: string) => (Array.isArray(e.detalles[k]) ? (e.detalles[k] as unknown[]).map(String).join(", ") : "");
    if (e.motivo === "variable") return "La pregunta territorial no está en la base del estudio.";
    if (e.motivo === "codigo") return `Hay áreas para opciones que la pregunta no tiene: ${lista("codigos")}.`;
    if (e.motivo === "ubigeo") return `Estos códigos no están en el catálogo del INEI para el nivel elegido: ${lista("ubigeos")}.`;
    if (e.motivo === "sin_cartografia") return "Ninguna opción tiene contorno en la cartografía disponible para este nivel.";
    if (e.motivo === "nivel") return "El nivel pedido no existe o es más fino que el declarado.";
    return e.message;
  }
  return e instanceof Error && e.message ? e.message : "No se pudo leer el mapa.";
}

/** Avisos del mapa que la lista de áreas no dice ya fila por fila. */
const AVISOS_EN_LAS_FILAS = new Set(["categorias_sin_area", "areas_sin_poligono"]);
function avisosAparte(geo: GeoDelTablero): GeoDelTablero["avisos"] {
  return geo.avisos.filter((a) => !AVISOS_EN_LAS_FILAS.has(a.codigo));
}

/** Opciones de una pregunta de una sola opción que pueden ser territoriales. */
function candidatas(fuente: FuenteDelTablero, tablero: Tablero): VariableDeFuente[] {
  return fuente.variables.filter((v) => v.tipo === "unica" && v.opciones.length >= 2 && !tablero.excluidas.includes(v.variable));
}

function textoDeEstado(
  codigo: string,
  borrador: string | undefined,
  nivel: NivelTerritorio,
  guardado: string | null,
  carga: CargaDelMapa,
): { texto: string; tono: "bien" | "falta" | "neutro" } {
  if (borrador !== undefined && borrador !== "" && !ubigeoValido(borrador, nivel)) {
    return { texto: `El código tiene ${DIGITOS_DEL_NIVEL[nivel]} dígitos en ${NOMBRE_DEL_NIVEL[nivel].toLowerCase()}`, tono: "falta" };
  }
  if (carga.estado !== "listo") return { texto: carga.estado === "cargando" ? "Calculando" : "", tono: "neutro" };
  const t = carga.geo.territorio;
  const par = t?.emparejadas.find((e) => e.codigo === codigo);
  if (par && par.ubigeo === guardado) {
    const area = carga.geo.areas.find((a) => a.ubigeo === par.ubigeo);
    return { texto: area ? `Área: ${area.nombre}` : "Con área", tono: "bien" };
  }
  const sin = t?.sin_area.find((e) => e.codigo === codigo);
  if (sin) return { texto: causaSinArea(sin.motivo), tono: "falta" };
  return { texto: guardado ? "Calculando" : "Sin área: falta su código", tono: guardado ? "neutro" : "falta" };
}

export function PestanaTerritorio({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const guardado = useTableroStore((s) => s.guardado);
  const terr = tablero.territorio;
  const preguntas = useMemo(() => candidatas(fuente, tablero), [fuente, tablero]);
  const pregunta = terr ? fuente.variables.find((v) => v.variable === terr.variable) ?? null : null;
  const [borradores, setBorradores] = useState<Record<string, string>>({});
  const [carga, setCarga] = useState<CargaDelMapa>({ estado: "sin" });

  // El mapa se pide al motor con lo guardado: cuando cambia el territorio guardado, se vuelve a pedir.
  const claveGuardada = guardado?.territorio ? JSON.stringify(guardado.territorio) : null;
  useEffect(() => {
    if (claveGuardada === null) {
      setCarga({ estado: "sin" });
      return;
    }
    let vigente = true;
    setCarga({ estado: "cargando" });
    apiTableroGeo().then(
      (geo) => { if (vigente) setCarga({ estado: "listo", geo }); },
      (e: unknown) => { if (vigente) setCarga({ estado: "error", mensaje: causaDelMapa(e) }); },
    );
    return () => { vigente = false; };
  }, [claveGuardada]);

  const nivel: NivelTerritorio = terr?.nivel ?? "distrito";
  const sugerencias = carga.estado === "listo" ? carga.geo.areas.filter((a) => !a.estudio) : [];
  const conArea = terr ? pregunta?.opciones.filter((o) => terr.ambitos.some((a) => a.codigo === o.codigo)).length ?? 0 : 0;

  const escribir = (codigo: string, valor: string) => {
    const limpio = valor.replace(/\s+/g, "");
    setBorradores((b) => ({ ...b, [codigo]: limpio }));
    if (limpio === "") editarDocumento((d) => emparejarArea(d, codigo, null));
    else if (ubigeoValido(limpio, nivel)) editarDocumento((d) => emparejarArea(d, codigo, limpio));
  };

  return (
    <div className="tablero-datos-territorio" data-qa-geometry-group="tablero/datos/territorio" data-qa-geometry-contract="intrinsic">
      <Panel className="tablero-datos-panel" title={<span className="tablero-datos-titulo"><MapPin size={16} aria-hidden="true" />Pregunta territorial</span>}>
        <div className="tablero-territorio-eleccion">
          <PulsoSelect
            ariaLabel="Pregunta territorial"
            value={terr?.variable}
            placeholder="Elige la pregunta"
            onValueChange={(v) => { setBorradores({}); editarDocumento((d) => declararTerritorio(d, v, d.territorio?.nivel ?? "distrito")); }}
            options={preguntas.map((v) => ({ value: v.variable, label: nombreDe(v, tablero) }))}
          />
          <GlidingRadioGroup
            value={nivel}
            options={NIVELES_TERRITORIO}
            getOptionValue={(n) => n}
            getOptionProps={() => ({ disabled: !terr })}
            onValueChange={(n) => { setBorradores({}); editarDocumento((d) => declararTerritorio(d, d.territorio?.variable ?? null, n)); }}
            className="tablero-insp-segmentado"
            aria-label="Nivel del mapa"
          >
            {(n) => <span>{NOMBRE_DEL_NIVEL[n]}</span>}
          </GlidingRadioGroup>
          {terr ? (
            <PulsoButton variant="secondary" size="sm" onClick={() => { setBorradores({}); editarDocumento((d) => declararTerritorio(d, null, "distrito")); }}>
              <X size={14} aria-hidden="true" />
              Quitar la pregunta territorial
            </PulsoButton>
          ) : null}
        </div>
        {!terr ? (
          <EmptyState
            icon={<IconoMapa size={22} aria-hidden="true" />}
            title="Sin pregunta territorial no hay mapa"
            hint="Elige la pregunta que dice dónde está cada caso y el nivel del mapa."
          />
        ) : null}
      </Panel>

      {terr && pregunta ? (
        <Panel
          className="tablero-datos-panel"
          title={(
            <span className="tablero-datos-titulo">
              <IconoMapa size={16} aria-hidden="true" />
              Áreas
              <span className="tablero-datos-cuenta">{`${conArea} de ${pregunta.opciones.length} con área`}</span>
            </span>
          )}
        >
          {carga.estado === "error" ? <Alert kind="warn"><strong>No se puede armar el mapa.</strong> {carga.mensaje}</Alert> : null}
          {/* Las opciones sin área ya lo dicen en su fila; los demás avisos del motor van aquí. */}
          {carga.estado === "listo" && avisosAparte(carga.geo).length ? (
            <Alert kind="info">{avisosAparte(carga.geo).map((a) => <span key={a.codigo} className="tablero-aviso-plantilla">{a.mensaje}</span>)}</Alert>
          ) : null}
          {carga.estado === "cargando" && !Object.keys(borradores).length ? <LoadingBlock label="Leyendo la cartografía" variant="inline" /> : null}
          <ul className="tablero-territorio-areas" data-qa-geometry-group="tablero/datos/areas" data-qa-geometry-contract="equal">
            {pregunta.opciones.map((o) => {
              const ubigeo = terr.ambitos.find((a) => a.codigo === o.codigo)?.ubigeo ?? null;
              const valor = borradores[o.codigo] ?? ubigeo ?? "";
              const estado = textoDeEstado(o.codigo, borradores[o.codigo], nivel, ubigeo, carga);
              return (
                <li key={o.codigo} className="tablero-territorio-area">
                  <span className="tablero-territorio-opcion">{o.etiqueta || o.codigo}</span>
                  <PulsoInput
                    size="sm"
                    inputMode="numeric"
                    maxLength={DIGITOS_DEL_NIVEL[nivel]}
                    aria-label={`Código del área de ${o.etiqueta || o.codigo}`}
                    placeholder={"0".repeat(DIGITOS_DEL_NIVEL[nivel])}
                    list={sugerencias.length ? "tablero-territorio-sugerencias" : undefined}
                    value={valor}
                    invalid={estado.tono === "falta" && valor !== ""}
                    onChange={(e) => escribir(o.codigo, e.target.value)}
                  />
                  <span className="tablero-territorio-estado" data-tono={estado.tono}>{estado.texto}</span>
                </li>
              );
            })}
          </ul>
          {sugerencias.length ? (
            <datalist id="tablero-territorio-sugerencias">
              {sugerencias.map((a) => <option key={a.ubigeo} value={a.ubigeo}>{a.nombre}</option>)}
            </datalist>
          ) : null}
          {carga.estado === "listo" && carga.geo.procedencia?.fuente ? (
            <p className="tablero-datos-nota">{`Cartografía: ${carga.geo.procedencia.fuente}. ${carga.geo.procedencia.licencia}.`}</p>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}

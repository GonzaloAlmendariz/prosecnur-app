/**
 * Datos > Territorio (plan, etapa E6; contrato E6, sección 12). El estudio declara su
 * pregunta territorial (la que dice dónde está cada caso), el nivel del mapa y, para
 * cada opción de esa pregunta, su área por código del INEI (ubigeo). El emparejamiento
 * es por código: los rótulos no intervienen. La lista dice qué opciones quedan sin
 * área y por qué, con lo que devuelve el motor (`GET .../geo`).
 *
 * Sin pregunta territorial no hay mapa, y la pestaña lo dice.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "../../../../components/Alert";
import { Hoja, SeccionDeHoja } from "../editor/controles/Hoja";
import { opcionesDePreguntas } from "../editor/controles/modeloSelector";
import { Segmentado } from "../editor/controles/Segmentado";
import { SelectorDePregunta } from "../editor/controles/SelectorDePregunta";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { LoadingBlock } from "../../../../components/States";
import { Map as IconoMapa, MapPin, Wand2, X } from "../../../../vendor/lucide-react";
import { causaDelMapa, claveDelTerritorio, faltanTodosLosCodigos, pedirGeo, sugeridasDelError } from "../estado/geoDelTablero";
import { useTableroStore } from "../estado/useTableroStore";
import {
  causaSinArea,
  DIGITOS_DEL_NIVEL,
  DIGITOS_MAXIMOS_DEL_NIVEL,
  EJEMPLO_DEL_NIVEL,
  NOMBRE_DEL_NIVEL,
  nivelDePartida,
  nombreDeLugar,
  nombreDelArea,
  resumenDeOpcionesSinArea,
  sugeridasPorUsar,
  sugeridasQueSonSuCodigo,
  ubigeoValido,
  type CodigoSugerido,
  type GeoDelTablero,
} from "../modelo/geo";
import { declararTerritorio, emparejarArea } from "../modelo/operaciones";
import { NIVELES_TERRITORIO, type FuenteDelTablero, type NivelTerritorio, type Tablero, type VariableDeFuente } from "../modelo/tipos";
import { editarDocumento } from "./editarDocumento";
import { SeccionZonas } from "./SeccionZonas";
import { VistaDelTerritorio } from "./VistaDelTerritorio";
import "../bloques/mapaZonas.css";
import { useCapasVigentes } from "../estado/baseVigente";
import { capasDe } from "../modelo/bases";

type CargaDelMapa =
  | { estado: "sin" }
  | { estado: "cargando" }
  | { estado: "listo"; geo: GeoDelTablero }
  // `sinCodigos`: el motor no arma el mapa solo porque ninguna opción tiene código; lo dice el aviso de las que faltan.
  | { estado: "error"; mensaje: string; sinCodigos: boolean; sugeridas: CodigoSugerido[] };

export { causaDelMapa };

/** Avisos del mapa que la lista de áreas no dice ya fila por fila. */
const AVISOS_EN_LAS_FILAS = new Set(["categorias_sin_area", "areas_sin_poligono"]);
function avisosAparte(geo: GeoDelTablero): GeoDelTablero["avisos"] {
  return geo.avisos.filter((a) => !AVISOS_EN_LAS_FILAS.has(a.codigo));
}

/** Opciones de una pregunta de una sola opción que pueden ser territoriales. */
function candidatas(fuente: FuenteDelTablero, excluidas: readonly string[]): VariableDeFuente[] {
  return fuente.variables.filter((v) => v.tipo === "unica" && v.opciones.length >= 2 && !excluidas.includes(v.variable));
}

/** Opciones que van a la misma área, en llano. */
export function textoDeAreaCompartida(n: number): string {
  return n === 2 ? "Las dos opciones se suman en la misma área." : `Las ${n} opciones se suman en la misma área.`;
}

function textoDeEstado(
  codigo: string,
  etiqueta: string | null,
  borrador: string | undefined,
  nivel: NivelTerritorio,
  guardado: string | null,
  carga: CargaDelMapa,
  sugerido: CodigoSugerido | undefined,
): { texto: string; tono: "bien" | "falta" | "neutro" } {
  if (borrador !== undefined && borrador !== "" && !ubigeoValido(borrador, nivel)) {
    const digitos = nivel === "departamento" ? "2 dígitos en departamento, o 4 si es una provincia" : `${DIGITOS_DEL_NIVEL[nivel]} dígitos en ${NOMBRE_DEL_NIVEL[nivel].toLowerCase()}`;
    return { texto: `El código tiene ${digitos}`, tono: "falta" };
  }
  // Sin código la fila dice el que se propone por su nombre, si hay uno; si no, lo que le falta.
  if (!guardado && (borrador === undefined || borrador === "") && sugerido) return { texto: `Código sugerido: ${sugerido.ubigeo}`, tono: "neutro" };
  // Sin código la fila ya sabe lo que le falta, se haya leído el mapa o no.
  if (carga.estado !== "listo") {
    if (!guardado) return { texto: causaSinArea("sin_ubigeo"), tono: "falta" };
    return { texto: carga.estado === "cargando" ? "Calculando" : "", tono: "neutro" };
  }
  const t = carga.geo.territorio;
  const par = t?.emparejadas.find((e) => e.codigo === codigo);
  if (par && par.ubigeo === guardado) {
    const area = carga.geo.areas.find((a) => a.ubigeo === par.ubigeo);
    // El área solo se nombra cuando no es la misma opción con otro rótulo: "Área: Arequipa" junto a Arequipa repetía
    // el nombre de la fila (auditoría estética D2).
    const deArea = area ? nombreDelArea(area.nombre, etiqueta) : null;
    const nombre = deArea && deArea !== etiqueta ? `Área: ${deArea}` : "Con área";
    // Varias opciones con el mismo código: el motor suma sus casos en esa área.
    const juntas = t?.emparejadas.filter((e) => e.ubigeo === par.ubigeo).length ?? 1;
    return { texto: juntas > 1 ? `${nombre}. ${textoDeAreaCompartida(juntas)}` : nombre, tono: "bien" };
  }
  const sin = t?.sin_area.find((e) => e.codigo === codigo);
  if (sin) return { texto: causaSinArea(sin.motivo), tono: "falta" };
  return { texto: guardado ? "Calculando" : causaSinArea("sin_ubigeo"), tono: guardado ? "neutro" : "falta" };
}

export function PestanaTerritorio({ tablero, fuente }: { tablero: Tablero; fuente: FuenteDelTablero }) {
  const capas = useCapasVigentes(tablero);
  const guardado = useTableroStore((s) => s.guardado);
  const terr = capas.territorio;
  const preguntas = useMemo(() => candidatas(fuente, capas.excluidas), [fuente, capas.excluidas]);
  const pregunta = terr ? fuente.variables.find((v) => v.variable === terr.variable) ?? null : null;
  const [borradores, setBorradores] = useState<Record<string, string>>({});
  const [leida, setLeida] = useState<{ clave: string | null; carga: CargaDelMapa }>({ clave: null, carga: { estado: "sin" } });
  // El área de la fila bajo el puntero o con el foco, marcada en la vista previa.
  const [marcada, setMarcada] = useState<string | null>(null);

  // El mapa se pide al motor con lo guardado: cuando cambia el territorio guardado, se vuelve a pedir.
  const base = capas.base_datos;
  const territorioGuardado = guardado ? capasDe(guardado, base).territorio : null;
  const claveGuardada = territorioGuardado ? `${base}|${claveDelTerritorio(territorioGuardado)}` : null;
  useEffect(() => {
    if (claveGuardada === null || !territorioGuardado) {
      setLeida({ clave: null, carga: { estado: "sin" } });
      return;
    }
    let vigente = true;
    setLeida({ clave: claveGuardada, carga: { estado: "cargando" } });
    pedirGeo(territorioGuardado, base).then(
      (geo) => { if (vigente) setLeida({ clave: claveGuardada, carga: { estado: "listo", geo } }); },
      (e: unknown) => {
        if (vigente) setLeida({ clave: claveGuardada, carga: { estado: "error", mensaje: causaDelMapa(e), sinCodigos: faltanTodosLosCodigos(e), sugeridas: sugeridasDelError(e) } });
      },
    );
    return () => { vigente = false; };
  }, [claveGuardada]);
  // Lo leído vale para el territorio con que se pidió: con códigos escritos que todavía no se guardaron (o no se
  // volvieron a leer), el aviso de antes ya no dice nada de ellos y cada fila espera su cálculo.
  const claveEscrita = terr ? `${base}|${claveDelTerritorio(terr)}` : null;
  const carga: CargaDelMapa = claveEscrita !== null && leida.clave !== claveEscrita ? { estado: "cargando" } : leida.carga;

  const nivel: NivelTerritorio = terr?.nivel ?? "distrito";
  const sugerencias = carga.estado === "listo" ? carga.geo.areas.filter((a) => !a.estudio) : [];
  const conArea = terr ? pregunta?.opciones.filter((o) => terr.ambitos.some((a) => a.codigo === o.codigo)).length ?? 0 : 0;
  // Las opciones sin área: sin código o, leído el mapa, con un código sin contorno.
  const sinPoligono = new Set(carga.estado === "listo" ? carga.geo.territorio?.sin_area.map((x) => x.codigo) ?? [] : []);
  const opcionesSinArea = terr && pregunta
    ? pregunta.opciones.filter((o) => !terr.ambitos.some((a) => a.codigo === o.codigo) || sinPoligono.has(o.codigo)).map((o) => o.etiqueta || o.codigo)
    : [];
  const resumenSinArea = resumenDeOpcionesSinArea(opcionesSinArea);
  // Propuestas por nombre del motor, solo para las opciones que siguen sin código; se usan con un clic.
  const propuestas = carga.estado === "listo" ? carga.geo.territorio?.sugeridas ?? [] : carga.estado === "error" ? carga.sugeridas : [];
  const porUsar = terr ? sugeridasPorUsar(propuestas, terr.ambitos, nivel).filter((p) => !borradores[p.codigo]) : [];
  const sugeridaDe = new Map(porUsar.map((p) => [p.codigo, p]));
  // El código de la opción que ya es el ubigeo que su nombre propone se usa sin pedirlo, una vez por pregunta y
  // nivel: si el analista lo borra después, no vuelve.
  const aplicadas = useRef<string | null>(null);
  const propias = sugeridasQueSonSuCodigo(porUsar);
  const claveDePropias = terr ? `${base}|${terr.variable}|${nivel}` : null;
  useEffect(() => {
    if (!claveDePropias || !propias.length || aplicadas.current === claveDePropias) return;
    aplicadas.current = claveDePropias;
    editarDocumento((d) => propias.reduce((t, p) => emparejarArea(t, base, p.codigo, p.ubigeo), d));
  }, [claveDePropias, propias.length]);
  const usarSugeridas = () => {
    setBorradores({});
    editarDocumento((d) => porUsar.reduce((t, p) => emparejarArea(t, base, p.codigo, p.ubigeo), d));
  };

  const escribir = (codigo: string, valor: string) => {
    const limpio = valor.replace(/\s+/g, "");
    setBorradores((b) => ({ ...b, [codigo]: limpio }));
    if (limpio === "") editarDocumento((d) => emparejarArea(d, base, codigo, null));
    else if (ubigeoValido(limpio, nivel)) editarDocumento((d) => emparejarArea(d, base, codigo, limpio));
  };

  return (
    <Hoja className="tablero-datos-territorio" data-qa-geometry-group="tablero/datos/territorio" data-qa-geometry-contract="intrinsic">
      <SeccionDeHoja titulo="Pregunta territorial" icono={MapPin}>
        <div className="tablero-territorio-eleccion">
          <SelectorDePregunta
            ariaLabel="Pregunta territorial"
            valor={terr?.variable}
            placeholder="Elegir la pregunta"
            opciones={opcionesDePreguntas(preguntas, capas.rotulos)}
            alElegir={(v) => {
              setBorradores({});
              // El nivel se propone por los nombres de las opciones que reconoce el motor y, sin ellos, por su
              // número (D8); el analista lo cambia.
              editarDocumento((d) => declararTerritorio(d, base, v, nivelDePartida(fuente.variables.find((x) => x.variable === v))));
            }}
          />
          {/* El nivel del mapa aparece con la pregunta: apagado no dice nada. */}
          {terr ? (
            <Segmentado
              compacto
              etiqueta="Nivel del mapa"
              valor={nivel}
              opciones={NIVELES_TERRITORIO.map((n) => [n, NOMBRE_DEL_NIVEL[n]] as const)}
              alCambiar={(n) => { setBorradores({}); editarDocumento((d) => declararTerritorio(d, base, capasDe(d, base).territorio?.variable ?? null, n)); }}
            />
          ) : null}
          {terr ? (
            <PulsoButton variant="secondary" size="sm" onClick={() => { setBorradores({}); editarDocumento((d) => declararTerritorio(d, base, null, "distrito")); }}>
              <X size={14} aria-hidden="true" />
              Quitar
            </PulsoButton>
          ) : null}
        </div>
        {!terr ? <p className="tablero-hoja-vacio">Sin pregunta territorial: los mapas necesitan la pregunta que ubica cada caso.</p> : null}
      </SeccionDeHoja>

      {terr && pregunta ? (
        <SeccionDeHoja titulo="Áreas" icono={IconoMapa} cuenta={`${conArea} de ${pregunta.opciones.length} con área`}>
          {carga.estado === "error" && !carga.sinCodigos ? <Alert kind="warn"><strong>No se puede armar el mapa.</strong> {carga.mensaje}</Alert> : null}
          {resumenSinArea ? (
            <Alert kind={conArea ? "info" : "warn"}>
              <span className="tablero-territorio-faltan">
                <strong>{`${resumenSinArea}.`}</strong>
                {porUsar.length ? (
                  <PulsoButton variant="secondary" size="sm" onClick={usarSugeridas}>
                    <Wand2 size={14} aria-hidden="true" />
                    {`Usar los códigos sugeridos (${porUsar.length})`}
                  </PulsoButton>
                ) : null}
              </span>
            </Alert>
          ) : null}
          {/* Las opciones sin área ya lo dicen en su fila; los demás avisos del motor van aquí. */}
          {carga.estado === "listo" && avisosAparte(carga.geo).length ? (
            <Alert kind="info">{avisosAparte(carga.geo).map((a) => <span key={a.codigo} className="tablero-aviso-plantilla">{a.mensaje}</span>)}</Alert>
          ) : null}
          {carga.estado === "cargando" && !Object.keys(borradores).length ? <LoadingBlock label="Leyendo la cartografía" variant="inline" /> : null}
          <div className="tablero-territorio-cuerpo" data-con-vista={carga.estado === "listo" ? "si" : undefined}>
          <ul className="tablero-territorio-areas" data-qa-geometry-group="tablero/datos/areas" data-qa-geometry-contract="equal">
            {pregunta.opciones.map((o) => {
              const ubigeo = terr.ambitos.find((a) => a.codigo === o.codigo)?.ubigeo ?? null;
              const valor = borradores[o.codigo] ?? ubigeo ?? "";
              const estado = textoDeEstado(o.codigo, o.etiqueta || null, borradores[o.codigo], nivel, ubigeo, carga, sugeridaDe.get(o.codigo));
              return (
                <li key={o.codigo} className="tablero-territorio-area" onMouseEnter={() => setMarcada(o.codigo)} onMouseLeave={() => setMarcada(null)} onFocus={() => setMarcada(o.codigo)} onBlur={() => setMarcada(null)}>
                  <span className="tablero-territorio-opcion">{o.etiqueta || o.codigo}</span>
                  <PulsoInput
                    size="sm"
                    inputMode="numeric"
                    maxLength={DIGITOS_MAXIMOS_DEL_NIVEL[nivel]}
                    aria-label={`Código del área de ${o.etiqueta || o.codigo}`}
                    placeholder={EJEMPLO_DEL_NIVEL[nivel]}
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
          {carga.estado === "listo" ? (
            <VistaDelTerritorio geo={carga.geo} rotulos={Object.fromEntries(pregunta.opciones.map((o) => [o.codigo, o.etiqueta || o.codigo]))} marcada={marcada} />
          ) : null}
          </div>
          {sugerencias.length ? (
            <datalist id="tablero-territorio-sugerencias">
              {sugerencias.map((a) => <option key={a.ubigeo} value={a.ubigeo}>{nombreDeLugar(a.nombre)}</option>)}
            </datalist>
          ) : null}
          {carga.estado === "listo" && carga.geo.procedencia?.fuente ? (
            <p className="tablero-datos-nota">{`Cartografía: ${carga.geo.procedencia.fuente}. ${carga.geo.procedencia.licencia}.`}</p>
          ) : null}
        </SeccionDeHoja>
      ) : null}

      {terr ? (
        <SeccionZonas
          base={base}
          territorio={terr}
          fuente={fuente}
          candidatas={preguntas}
          rotulos={capas.rotulos}
          sugeridas={carga.estado === "listo" ? carga.geo.zonas_sugeridas ?? [] : []}
        />
      ) : null}
    </Hoja>
  );
}

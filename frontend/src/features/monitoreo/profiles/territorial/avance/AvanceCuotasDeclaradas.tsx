import { PulsoButton } from "../../../../../components/PulsoButton";
import { useIrA } from "../../../core/useIrA";
import type { CSSProperties, ReactNode } from "react";

import { Alert } from "../../../../../components/Alert";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { EstadoChip } from "../../../../../components/EstadoChip";
import type {
  AvanceDeFichas,
  CuotasDeclaradas,
  FichaDeAvance,
  TopeDeArea,
  UnidadDeAvance,
} from "../../../../../api/monitoreoTerritorialCuotas";
import { fmt, nombreDeDistrito } from "../rotulos";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { tonoDeCalor } from "./tonoDeCalor";
import {
  avanceDeFicha,
  causaSinCelda,
  celdaEn,
  celdasSinVariable,
  cifraOSinVariable,
  columnasDeAvance,
  encabezadoDeMatriz,
  conteo,
  destinoDeFicha,
  perfilMasAtrasado,
  rangoDelFiltro,
  ROTULO_DE_CENTRO,
  ROTULO_DE_FICHA,
  rotuloDeEstrato,
  sinCeldaPorDimension,
  SIN_VARIABLE,
  TONO_DE_FICHA,
  totalDeColumna,
} from "./cuotasDeclaradasVista";
import "./faltante.css";
import "./porZona.css";
import "./cuotasDeclaradas.css";

const pct = (a: number | null, b: number) => (a != null && b > 0 ? Math.round((100 * a) / b) : 0);

/**
 * Avance › Faltante con dimensiones de cuota declaradas (ADR 0147). Toma la geometría de la vista por zona
 * (banda de indicadores, matriz unidad × celda y lo que falta a la derecha) y suma lo que el envío declara: el
 * avance por ficha, el consumo del tope por centro poblado y las encuestas que quedan fuera (por el filtro de
 * edad o por un valor que no es un nivel declarado), cada una con su conteo y su causa.
 *
 * Bases: la meta y las efectivas son encuestas; "celdas" son las celdas exigidas de cada unidad; las fichas se
 * cuentan como fichas. Una dimensión sin variable deja la cifra en "sin variable", nunca en 0.
 */
export function AvanceCuotasDeclaradas({
  modelo: crudo,
  variasPersonas,
  pie,
}: {
  modelo: CuotasDeclaradas;
  /** Bloque al pie de la vista (la muestra rural por centro poblado, ADR 0158 §9). */
  pie?: ReactNode;
  /** ADR 0149 §6: por ficha, la frase de quienes llegaron cuando hubo más de una persona. */
  variasPersonas?: ReadonlyMap<string, string>;
}) {
  // El nombre del distrito como en Resumen y Distritos (con su tilde), no el rótulo en mayúsculas del envío.
  const modelo = { ...crudo, unidades: crudo.unidades.map((u) => (u.tipo === "zona" ? { ...u, nombre: nombreDeDistrito(u.nombre) } : u)) };
  return (
    <section
      className="mon-pz mon-cd"
      aria-label="Faltante por unidad y celda"
      data-audit-ready="monitoreo-territorial-avance-cuotas"
      data-qa-geometry-group="territorial-avance-cuotas-declaradas"
      data-qa-geometry-contract="intrinsic"
    >
      <Banda modelo={modelo} />
      {modelo.avisos.length ? (
        <Alert kind="warn">
          <ul className="mon-cd-avisos">
            {modelo.avisos.map((a, i) => <li key={`${a.codigo}-${i}`}>{a.mensaje}</li>)}
          </ul>
        </Alert>
      ) : null}
      {/* N50: con más de seis celdas la matriz no entra junto al lateral; toma el ancho y el lateral va debajo. */}
      <div className={`mon-pz-cuerpo mon-cd-cuerpo${columnasDeAvance(modelo).length > 6 ? " is-ancha" : ""}`}>
        <Matriz modelo={modelo} />
        <div className="mon-cd-lateral" data-qa-geometry-group="territorial-cuotas-lateral" data-qa-geometry-contract="intrinsic">
          <FaltanPorPerfil modelo={modelo} />
          <FueraDeLaCuota modelo={modelo} />
        </div>
      </div>
      {modelo.fichas ? <Fichas fichas={modelo.fichas} modelo={modelo} variasPersonas={variasPersonas} /> : null}
      {modelo.topes.length ? <Topes topes={modelo.topes} /> : null}
      {pie}
    </section>
  );
}

function Banda({ modelo }: { modelo: CuotasDeclaradas }) {
  const t = modelo.total;
  const atrasado = perfilMasAtrasado(modelo);
  const sinVariable = celdasSinVariable(modelo);
  const pendientes = t.unidades - t.unidadesCompletas - sinVariable;
  const fuera = modelo.fueraDelFiltro.n;
  const sinCelda = modelo.sinCelda + modelo.sinZona;
  const partes = [
    modelo.filtroEdad ? `${fmt(fuera)} fuera del filtro de edad` : "",
    modelo.sinCelda ? `${fmt(modelo.sinCelda)} sin celda` : "",
    modelo.sinZona ? `${fmt(modelo.sinZona)} sin zona` : "",
  ].filter(Boolean);
  const bloques = Array.from({ length: Math.min(t.unidades, 96) }, (_, i) => i < t.unidadesCompletas);
  return (
    <div className="mon-pz-banda" data-qa-geometry-group="territorial-cuotas-banda" data-qa-geometry-contract="intrinsic">
      <div className="mon-pz-tile is-rotulo">
        <RotuloDePestana />
        <span className="mon-pz-nota">{`Meta ${fmt(t.meta)} encuestas, ${conteo(modelo.unidades.length, "unidad", "unidades")} de cuota`}</span>
      </div>
      <div className="mon-pz-tile">
        <small>Celdas completas</small>
        <strong>{fmt(t.unidadesCompletas)}<span> de {fmt(t.unidades)}</span></strong>
        <span className="mon-pz-bloques" aria-hidden="true" data-qa-geometry-group="territorial-cuotas-bloques" data-qa-geometry-contract="equal">
          {bloques.map((ok, i) => <i key={i} className={ok ? "is-ok" : ""} />)}
        </span>
      </div>
      <div className={`mon-pz-tile${t.falta ? " is-aviso" : t.falta === 0 ? " is-ok" : ""}`}>
        <small>Faltan para cerrar cuotas</small>
        {t.falta == null ? (
          <strong className="is-texto">Sin variable</strong>
        ) : (
          <strong>{fmt(t.falta)}<span> {t.falta === 1 ? "encuesta" : "encuestas"} en {conteo(Math.max(0, pendientes), "celda", "celdas")}</span></strong>
        )}
        <span className="mon-pz-nota">
          {sinVariable
            ? `${conteo(sinVariable, "celda queda", "celdas quedan")} sin medir: falta atar su variable`
            : t.falta ? "El excedente de una celda no cubre otra" : "Todas las celdas tienen su cuota"}
        </span>
      </div>
      <div className="mon-pz-tile">
        <small>Perfil más atrasado</small>
        {atrasado ? (
          <>
            <strong className="is-texto">{atrasado.rotulo}, {atrasado.ambito ?? atrasado.unidad}</strong>
            <span className="mon-pz-linea">
              <span className="mon-pz-barra is-aviso" aria-hidden="true"><i style={{ width: `${pct(atrasado.efectivas, atrasado.meta)}%` }} /></span>
              <span>{cifraOSinVariable(atrasado.efectivas)} de {fmt(atrasado.meta)} encuestas, faltan {fmt(atrasado.falta)}</span>
            </span>
          </>
        ) : <strong className="is-texto">{sinVariable ? "Sin variable" : "Ninguno"}</strong>}
      </div>
      <div className="mon-pz-tile">
        <small>Fuera de la cuota</small>
        <strong>{fmt(fuera + sinCelda)}<span> {fuera + sinCelda === 1 ? "encuesta" : "encuestas"}</span></strong>
        <span className="mon-pz-nota">
          {partes.length ? partes.join(", ") : "Todas caen en una celda"}
        </span>
      </div>
    </div>
  );
}

function NombreDeUnidad({ u }: { u: UnidadDeAvance }) {
  const falta = u.falta;
  return (
    <span className="mon-pz-zona">
      <span>
        <b title={u.nombre}>{u.nombre}</b>
        <small className={falta == null ? "" : falta ? "is-falta" : "is-ok"}>
          {falta == null
            ? `${u.tipo === "sede" ? "Sede" : "Zona"}, ${SIN_VARIABLE}`
            : falta
              ? `faltan ${fmt(falta)} en ${conteo(u.exigidas.filter((c) => (c.falta ?? 0) > 0).length, "celda", "celdas")}`
              : "cuotas cerradas"}
        </small>
      </span>
    </span>
  );
}

/** Logrado frente a la cuota: unidad (zona o sede) por celda del catálogo, con su total. */
function Matriz({ modelo }: { modelo: CuotasDeclaradas }) {
  const encabezado = encabezadoDeMatriz(columnasDeAvance(modelo), modelo.dimensiones);
  const columnas = encabezado.columnas;
  const filasDeEncabezado = encabezado.filas.length;
  const grupo = (id: string) => (encabezado.inicios.has(id) && columnas[0]?.id !== id ? "is-grupo" : undefined);
  const totales = columnas.map((c) => ({ ...c, ...totalDeColumna(modelo, c.id) }));
  const conSedes = modelo.unidades.some((u) => u.tipo === "sede");
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-falt-panel mon-pz-matriz"
      aria-labelledby="mon-cd-matriz-titulo"
      data-qa-geometry-member="matriz"
      titulo="Logrado frente a la cuota"
      tituloId="mon-cd-matriz-titulo"
      bajada={`Encuestas efectivas sobre la meta de cada celda, por ${conSedes ? "sede o zona" : "zona"}`}
      acciones={(
        <span className="mon-pz-leyenda" aria-hidden="true">
          <span><i className="is-falta" />bajo la cuota</span>
          <span><i style={{ background: tonoDeCalor(1, 1).fondo }} />100 %</span>
          <span><i className="mon-cd-leyenda-sin" />{SIN_VARIABLE}</span>
        </span>
      )}
    >
      <div className="mon-pz-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Matriz de cuotas, con desplazamiento">
        <table className="mon-pz-tabla mon-cd-tabla" style={{ "--mon-cd-columnas": columnas.length } as CSSProperties}>
          <colgroup>
            <col className="mon-cd-col-zona" />
            {columnas.map((c) => <col key={c.id} />)}
            <col className="mon-cd-col-avance" />
          </colgroup>
          <thead>
            {encabezado.filas.map((fila, i) => (
              <tr key={i} className={i === filasDeEncabezado - 1 ? "mon-cd-encabezado-hoja" : undefined}>
                {i === 0 ? <th scope="col" rowSpan={filasDeEncabezado} className="mon-pz-zona-col">{conSedes ? "Sede o zona" : "Zona"}</th> : null}
                {fila.map((h) => (
                  <th
                    key={h.clave}
                    scope={h.span > 1 ? "colgroup" : "col"}
                    colSpan={h.span > 1 ? h.span : undefined}
                    rowSpan={h.rowSpan > 1 ? h.rowSpan : undefined}
                    title={h.titulo !== h.rotulo ? h.titulo : undefined}
                    className={h.abreGrupo && !/^g0(-|$)/.test(h.clave) ? "mon-cd-encabezado is-grupo" : "mon-cd-encabezado"}
                  >
                    <span>{h.rotulo}</span>
                  </th>
                ))}
                {i === 0 ? <th scope="col" rowSpan={filasDeEncabezado} className="mon-pz-avance-col">Avance</th> : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {modelo.unidades.map((u) => (
              <tr key={`${u.tipo}-${u.id}`}>
                <th scope="row"><NombreDeUnidad u={u} /></th>
                {columnas.map((col) => {
                  const c = celdaEn(u, col.id);
                  if (!c) return <td key={col.id} className={grupo(col.id) ? "mon-pz-vacia is-grupo" : "mon-pz-vacia"}>No rige</td>;
                  if (c.efectivas == null) {
                    return (
                      <td key={col.id} className={grupo(col.id)}>
                        <span className="mon-pz-celda mon-cd-sin-variable" title={`${u.nombre}, ${c.rotulo}: meta ${fmt(c.meta)}, ${SIN_VARIABLE} en la base`}>
                          <b>{SIN_VARIABLE}</b>
                          <small>meta {fmt(c.caracter === "referencial" ? c.referencia : c.meta)}</small>
                        </span>
                      </td>
                    );
                  }
                  if (c.caracter === "referencial") {
                    return (
                      <td key={col.id} className={grupo(col.id)}>
                        <span className="mon-pz-celda is-referencial" title={`${u.nombre}, ${c.rotulo}: ${fmt(c.efectivas)} efectivas; referencia ${fmt(c.referencia ?? 0)}`}>
                          <b>{fmt(c.efectivas)}</b>
                          <small>ref. {fmt(c.referencia ?? 0)}</small>
                        </span>
                      </td>
                    );
                  }
                  const falta = c.falta ?? 0;
                  const tono = tonoDeCalor(c.efectivas, c.meta);
                  const nota = falta > 0 ? `faltan ${fmt(falta)}` : (c.excedente ?? 0) > 0 ? `${fmt(c.excedente)} de más` : "completa";
                  return (
                    <td key={col.id} className={grupo(col.id)}>
                      <span
                        className={`mon-pz-celda is-${tono.tinta}${falta > 0 ? " is-falta" : ""}`}
                        style={falta > 0 ? undefined : { background: tono.fondo }}
                        title={`${u.nombre}, ${c.rotulo}: ${fmt(c.efectivas)} de ${fmt(c.meta)} encuestas, ${nota}${c.enObservacion ? ` (${fmt(c.enObservacion)} en observación)` : ""}`}
                      >
                        <b>{fmt(c.efectivas)}</b>
                        <small>de {fmt(c.meta)}</small>
                      </span>
                    </td>
                  );
                })}
                <td className="mon-pz-avance">
                  <b>{pct(u.efectivas, u.meta)} %</b>
                  <small>{fmt(u.efectivas)} de {fmt(u.meta)}</small>
                  <span className="mon-pz-barra" aria-hidden="true"><i style={{ width: `${Math.min(100, pct(u.efectivas, u.meta))}%` }} /></span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">
                <span className="mon-pz-total-zona">
                  <b>{conSedes ? "Todas las unidades" : "Todas las zonas"}</b>
                  <small>Meta {fmt(modelo.total.meta)} encuestas</small>
                  <small>{fmt(modelo.total.unidadesCompletas)} de {fmt(modelo.total.unidades)} celdas cerradas</small>
                </span>
              </th>
              {totales.map((t) => {
                if (t.efectivas == null) {
                  return <td key={t.id} className={grupo(t.id)}><span className="mon-pz-total" title={`Meta ${fmt(t.meta)}; ${SIN_VARIABLE}`}><b>{SIN_VARIABLE}</b><small>meta {fmt(t.meta)}</small></span></td>;
                }
                const p = pct(t.efectivas, t.meta);
                const bajo = !t.referencial && t.efectivas < t.meta;
                return (
                  <td key={t.id} className={grupo(t.id)}>
                    <span className={`mon-pz-total${bajo ? " is-falta" : ""}${t.referencial ? " is-referencial" : ""}`} title={`${fmt(t.efectivas)} de ${fmt(t.meta)}`}>
                      <b>{t.referencial ? fmt(t.efectivas) : `${p} %`}</b>
                      <small>{t.referencial ? `ref. ${fmt(t.meta)}` : `${fmt(t.efectivas)}/${fmt(t.meta)}`}</small>
                      {t.referencial ? null : <span className={`mon-pz-barra${bajo ? " is-aviso" : ""}`} aria-hidden="true"><i style={{ width: `${Math.min(100, p)}%` }} /></span>}
                    </span>
                  </td>
                );
              })}
              <td className="mon-pz-avance">
                <b>{pct(modelo.total.efectivas, modelo.total.meta ?? 0)} %</b>
                <small>{fmt(modelo.total.efectivas)}</small>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}

/** "Faltan por perfil" y el perfil más atrasado por sede y ámbito (o por zona si la cuota va en la zona). */
function FaltanPorPerfil({ modelo }: { modelo: CuotasDeclaradas }) {
  const grupos = modelo.unidades.flatMap((u) => (u.ambitos.length
    ? u.ambitos.map((a) => ({
      clave: `${u.id}-${a.id}`,
      titulo: `${u.nombre}, ${a.nombre}`,
      estrato: rotuloDeEstrato(a.estrato, modelo),
      falta: a.falta,
      perfiles: a.faltanPorPerfil,
      atrasado: a.perfilMasAtrasado,
    }))
    : [{ clave: u.id, titulo: u.nombre, estrato: "", falta: u.falta, perfiles: u.faltanPorPerfil, atrasado: u.perfilMasAtrasado }]));
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-falt-panel mon-cd-perfiles"
      aria-labelledby="mon-cd-perfiles-titulo"
      data-qa-geometry-member="perfiles"
      titulo="Faltan por perfil"
      tituloId="mon-cd-perfiles-titulo"
      bajada={`encuestas por celda, en cada ${modelo.unidades.some((u) => u.ambitos.length) ? "sede y ámbito" : "zona"}`}
    >
      <ul className="mon-cd-grupos" data-qa-geometry-group="territorial-cuotas-perfiles" data-qa-geometry-contract="intrinsic">
        {grupos.map((g) => (
          <li key={g.clave} className="mon-cd-grupo">
            <span className="mon-pz-linea is-entre">
              <span><b>{g.titulo}</b>{g.estrato ? <small className="mon-cd-estrato"> ({g.estrato})</small> : null}</span>
              <b className={g.falta ? "is-falta" : ""}>{g.falta == null ? SIN_VARIABLE : g.falta ? `faltan ${fmt(g.falta)}` : "cerrado"}</b>
            </span>
            {g.perfiles.length ? (
              <ul className="mon-cd-perfiles-lista">
                {g.perfiles.map((p, i) => (
                  <li key={`${g.clave}-${i}`} className={g.atrasado && p.rotulo === g.atrasado.rotulo ? "is-atrasado" : ""}>
                    <span>{p.rotulo}{g.atrasado && p.rotulo === g.atrasado.rotulo ? <small> (más atrasado)</small> : null}</span>
                    <span className="mon-cd-cifra">{cifraOSinVariable(p.efectivas)} de {fmt(p.meta)}</span>
                    <b>{fmt(p.falta)}</b>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </BloqueDeMonitoreo>
  );
}

/** Lo que no cuenta en ninguna celda: fuera del filtro de edad y sin celda por dimensión, con su causa. */
function FueraDeLaCuota({ modelo }: { modelo: CuotasDeclaradas }) {
  const filas = sinCeldaPorDimension(modelo);
  // C1 del mapa: el aviso dice dónde se revisa la columna que trae esos valores.
  const irA = useIrA();
  const fuera = modelo.fueraDelFiltro;
  const rango = rangoDelFiltro(modelo.filtroEdad);
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-falt-panel mon-cd-fuera"
      aria-labelledby="mon-cd-fuera-titulo"
      data-qa-geometry-member="fuera"
      titulo="Fuera de la cuota"
      tituloId="mon-cd-fuera-titulo"
      bajada="encuestas efectivas que no cuentan en ninguna celda"
    >
      <dl className="mon-cd-fuera-lista">
        {modelo.filtroEdad ? (
          <div>
            <dt>Fuera del filtro de edad <small>({rango})</small></dt>
            <dd><b>{fmt(fuera.n)}</b></dd>
            <dd className="mon-cd-causa">{fuera.n ? "No cuentan en ninguna celda ni en las efectivas de su zona." : "Todas las encuestas están dentro del filtro."}</dd>
          </div>
        ) : null}
        {filas.map((f) => (
          <div key={f.clave}>
            <dt>Sin celda por {f.etiqueta.toLocaleLowerCase("es-PE")}</dt>
            <dd><b>{fmt(f.n)}</b></dd>
            <dd className="mon-cd-causa">
              {causaSinCelda(f)}{" "}
              <PulsoButton variant="link" size="sm" onClick={() => irA("insumos", "mapeo")}>Ver la columna en Insumos › Reglas</PulsoButton>
            </dd>
          </div>
        ))}
        {modelo.sinZona ? (
          <div>
            <dt>Sin zona del envío</dt>
            <dd><b>{fmt(modelo.sinZona)}</b></dd>
            <dd className="mon-cd-causa">El distrito de la encuesta no es una zona ni una sede del envío.</dd>
          </div>
        ) : null}
        {!modelo.filtroEdad && !filas.length && !modelo.sinZona ? (
          <div>
            <dt>Sin celda</dt>
            <dd><b>0</b></dd>
            <dd className="mon-cd-causa">Todas las encuestas caen en una celda.</dd>
          </div>
        ) : null}
      </dl>
    </BloqueDeMonitoreo>
  );
}

function MetasDeFicha({ f }: { f: FichaDeAvance }) {
  return (
    <span className="mon-cd-metas" data-qa-geometry-group={`territorial-ficha-metas-${f.id}`} data-qa-geometry-contract="equal">
      {f.metas.map((m, i) => (
        <span
          key={i}
          className={`mon-cd-meta${m.completa ? " is-ok" : m.efectivas == null ? " is-sin" : " is-falta"}`}
          title={`${m.rotulo}: ${cifraOSinVariable(m.efectivas)} de ${fmt(m.meta)}${(m.excedente ?? 0) > 0 ? `, ${fmt(m.excedente)} de más que no suman` : ""}`}
        >
          <small>{m.rotulo}</small>
          <b>{m.efectivas == null ? SIN_VARIABLE : `${fmt(m.cuenta)}/${fmt(m.meta)}`}{(m.excedente ?? 0) > 0 ? <em> +{fmt(m.excedente)}</em> : null}</b>
        </span>
      ))}
    </span>
  );
}

/** Avance por ficha: una ficha cierra sólo con todas sus metas; el excedente de una meta no suma. */
function Fichas({ fichas, modelo, variasPersonas }: { fichas: AvanceDeFichas; modelo: CuotasDeclaradas; variasPersonas?: ReadonlyMap<string, string> }) {
  const causa = modelo.avisos.find((a) => a.codigo === "W_MONITOREO_CUOTA_FICHA_SIN_VARIABLE")?.mensaje;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-falt-panel mon-cd-fichas"
      aria-labelledby="mon-cd-fichas-titulo"
      data-qa-geometry-member="fichas"
      titulo="Avance por ficha"
      tituloId="mon-cd-fichas-titulo"
      bajada={`${conteo(fichas.total, "ficha", "fichas")}; cada una cierra con todas sus metas completas`}
      acciones={fichas.disponible ? (
        <span className="mon-cd-chips">
          <EstadoChip label={`${fmt(fichas.completas)} completas`} tone="success" />
          <EstadoChip label={`${fmt(fichas.enCurso)} en curso`} tone="warn" />
          <EstadoChip label={`${fmt(fichas.sinIniciar)} sin iniciar`} tone="neutral" />
          {fichas.sinFicha ? <EstadoChip label={`${conteo(fichas.sinFicha, "encuesta", "encuestas")} sin ficha`} tone="warn" /> : null}
        </span>
      ) : <EstadoChip label="Sin variable" tone="neutral" detail={causa} />}
    >
      {!fichas.disponible && causa ? <p className="mon-falt-base">{causa}</p> : null}
      <div className="mon-cd-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Fichas, con desplazamiento">
        <table className="mon-cd-fichas-tabla">
          <thead>
            <tr>
              <th scope="col">Ficha</th>
              <th scope="col">Zona o área</th>
              <th scope="col">Encuestador</th>
              <th scope="col">Metas por celda</th>
              <th scope="col" className="is-num">Avance</th>
              <th scope="col" className="is-num">Excedente</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {fichas.items.map((f) => (
              <tr key={f.id}>
                <th scope="row">
                  <b>{f.id}</b>
                  {f.rango ? <small>encuestas {fmt(f.rango.desde)} a {fmt(f.rango.hasta)}</small> : null}
                </th>
                <td>
                  {destinoDeFicha(f.zonaOArea, modelo)}
                  {f.estratoRotulo ? <small>{f.estratoRotulo}</small> : null}
                </td>
                <td>
                  {f.encuestador || <span className="mon-cd-tenue">sin asignar</span>}
                  {variasPersonas?.get(f.id) ? <small className="mon-cd-alerta">{variasPersonas.get(f.id)}</small> : null}
                </td>
                <td><MetasDeFicha f={f} /></td>
                <td className="is-num">{avanceDeFicha(f)}</td>
                <td className="is-num">{f.excedente == null ? SIN_VARIABLE : f.excedente ? `+${fmt(f.excedente)}` : "0"}</td>
                <td><EstadoChip label={ROTULO_DE_FICHA[f.estado]} tone={TONO_DE_FICHA[f.estado]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </BloqueDeMonitoreo>
  );
}

/** Consumo del tope por centro poblado en cada área de una sede. */
function Topes({ topes }: { topes: TopeDeArea[] }) {
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-falt-panel mon-cd-topes"
      aria-labelledby="mon-cd-topes-titulo"
      data-qa-geometry-member="topes"
      titulo="Tope por centro poblado"
      tituloId="mon-cd-topes-titulo"
      bajada="encuestas efectivas en cada centro frente a su tope"
    >
      <div className="mon-cd-areas" data-qa-geometry-group="territorial-cuotas-topes" data-qa-geometry-contract="intrinsic">
        {topes.map((a) => (
          <article key={`${a.sede}-${a.ambito}`} className="mon-cd-area" aria-label={a.nombre}>
            <header className="mon-pz-linea is-entre">
              <b>{a.nombre}</b>
              <span>
                {a.topePorPunto != null ? `hasta ${conteo(a.topePorPunto, "encuesta", "encuestas")} por centro` : ""}
                {a.excedidos ? `, ${conteo(a.excedidos, "centro excede", "centros exceden")}` : ""}
              </span>
            </header>
            <ul className="mon-cd-centros">
              {a.centros.map((c) => (
                <li key={c.codigo} className={`is-${c.estado}`}>
                  <span title={c.codigo}>{c.nombre}</span>
                  <span className="mon-pz-barra" aria-hidden="true"><i style={{ width: `${c.tope && c.efectivas != null ? Math.min(100, (100 * c.efectivas) / c.tope) : 0}%` }} /></span>
                  <span className="mon-cd-cifra">{cifraOSinVariable(c.efectivas)} de {fmt(c.tope)}</span>
                  <span className="mon-cd-centro-estado">{ROTULO_DE_CENTRO[c.estado]}</span>
                </li>
              ))}
            </ul>
            {a.sinCentro ? <p className="mon-falt-base">{a.sinCentro === 1 ? "1 encuesta del área sin centro poblado: no se descuenta de ningún tope." : `${fmt(a.sinCentro)} encuestas del área sin centro poblado: no se descuentan de ningún tope.`}</p> : null}
            {a.fueraDeLista ? <p className="mon-falt-base">{conteo(a.fueraDeLista, "encuesta", "encuestas")} con un centro que no está en la lista del área.</p> : null}
          </article>
        ))}
      </div>
    </BloqueDeMonitoreo>
  );
}

import type { CSSProperties } from "react";
import type { CuotasDeclaradas, UnidadDeAvance } from "../../../../../api/monitoreoTerritorialCuotas";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { fmt, nombreDeDistrito } from "../rotulos";
import { celdaEn, columnasDeAvance, conteo, encabezadoDeMatriz } from "../avance/cuotasDeclaradasVista";
import "../avance/porZona.css";
import "../avance/cuotasDeclaradas.css";
import "./modelo.css";

/**
 * Modelo con dimensiones de cuota declaradas (ADR 0147; N29 de la auditoría estética). Un envío por cuotas no
 * tiene muestra de manzanas ni plantilla por UMP: lo que se debe lograr son las celdas de cada sede o zona. Se lee
 * del mismo corte que Avance › Faltante y aquí solo se muestran las metas, sin lo logrado.
 */

const NOMBRE_DE_ESTADO: Record<string, string> = {
  mapeada: "",
  sin_variable: "sin variable en la base",
  columna_ausente: "la columna no está en la base",
};

function tipoDeUnidad(u: UnidadDeAvance): string {
  if (u.tipo === "sede") return u.zonas.length ? `Sede, ${conteo(u.zonas.length, "zona", "zonas")}` : "Sede";
  return "Zona";
}

function textoDelFiltro(m: CuotasDeclaradas): string | null {
  const f = m.filtroEdad;
  if (!f || (f.min == null && f.max == null)) return null;
  if (f.min != null && f.max != null) return `De ${fmt(f.min)} a ${fmt(f.max)} años`;
  return f.min != null ? `Desde ${fmt(f.min)} años` : `Hasta ${fmt(f.max ?? 0)} años`;
}

/** Modelo › Metas y muestra en un envío por cuotas: la meta de cada sede o zona. */
/** Las zonas llegan con el nombre del distrito en mayúsculas; se escriben como en Avance. */
const conNombres = (m: CuotasDeclaradas): CuotasDeclaradas => ({
  ...m,
  unidades: m.unidades.map((u) => (u.tipo === "zona" ? { ...u, nombre: nombreDeDistrito(u.nombre) } : u)),
});

export function MetasDeCuotasDeclaradas({ modelo: crudo }: { modelo: CuotasDeclaradas }) {
  const modelo = conNombres(crudo);
  const conSedes = modelo.unidades.some((u) => u.tipo === "sede");
  const filtro = textoDelFiltro(modelo);
  const celdas = modelo.unidades.reduce((s, u) => s + u.exigidas.length, 0);
  return (
    <section
      className="mon-mod mon-mod-cuotas mon-mod-declaradas"
      aria-label="Metas y muestra"
      data-audit-ready="monitoreo-territorial-modelo-metas-cuotas"
      data-qa-geometry-group="territorial-modelo-metas-cuotas"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-mod-izquierda" data-qa-geometry-member="definicion">
        <BloqueDeMonitoreo marco="kit" className="mon-mod-panel" aria-labelledby="mon-mod-meta-estudio" antetitulo={<RotuloDePestana />} titulo="Meta del estudio" tituloId="mon-mod-meta-estudio">
          <dl className="mon-mod-reglas">
            <div><dt>Encuestas efectivas</dt><dd>{modelo.total.meta == null ? "Sin meta" : fmt(modelo.total.meta)}</dd></div>
            <div><dt>{conSedes ? "Sedes o zonas" : "Zonas"}</dt><dd>{fmt(modelo.unidades.length)}</dd></div>
            <div><dt>Celdas de cuota</dt><dd>{fmt(celdas)}</dd></div>
            {filtro ? <div><dt>Edad que cuenta</dt><dd>{filtro}</dd></div> : null}
          </dl>
          <p className="mon-mod-base">Envío por cuotas: sin muestra de manzanas. Las metas se declaran en Hojas de ruta.</p>
        </BloqueDeMonitoreo>
      </div>
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-mod-panel"
        aria-labelledby="mon-mod-meta-unidad"
        data-qa-geometry-member="unidades"
        titulo={conSedes ? "Meta por sede o zona" : "Meta por zona"}
        tituloId="mon-mod-meta-unidad"
      >
        <div className="mon-mod-tabla-marco" data-qa-geometry-capacity="owned">
          <table className="mon-mod-tabla">
            <thead>
              <tr>
                <th scope="col">{conSedes ? "Sede o zona" : "Zona"}</th>
                <th scope="col">Tipo</th>
                <th scope="col" className="is-num">Celdas</th>
                <th scope="col" className="is-num">Meta</th>
              </tr>
            </thead>
            <tbody>
              {modelo.unidades.map((u) => (
                <tr key={`${u.tipo}-${u.id}`}>
                  <th scope="row">{u.nombre}</th>
                  <td>{tipoDeUnidad(u)}</td>
                  <td className="is-num">{fmt(u.exigidas.length)}</td>
                  <td className="is-num">{fmt(u.meta)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td />
                <td className="is-num">{fmt(celdas)}</td>
                <td className="is-num">{modelo.total.meta == null ? "" : fmt(modelo.total.meta)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </BloqueDeMonitoreo>
    </section>
  );
}

/** Modelo › Cuotas en un envío por cuotas: las dimensiones declaradas y la meta de cada celda por sede o zona. */
export function CuotasDeModeloDeclaradas({ modelo: crudo }: { modelo: CuotasDeclaradas }) {
  const modelo = conNombres(crudo);
  const encabezado = encabezadoDeMatriz(columnasDeAvance(modelo), modelo.dimensiones);
  const columnas = encabezado.columnas;
  const filas = encabezado.filas.length;
  const conSedes = modelo.unidades.some((u) => u.tipo === "sede");
  const grupo = (id: string) => (encabezado.inicios.has(id) && columnas[0]?.id !== id ? "is-grupo" : undefined);
  const totalDe = (id: string) => modelo.unidades.reduce((s, u) => {
    const c = celdaEn(u, id);
    return s + (c ? (c.caracter === "referencial" ? c.referencia ?? 0 : c.meta) : 0);
  }, 0);
  return (
    <section
      className="mon-mod mon-mod-cuotas mon-mod-declaradas"
      aria-label="Cuotas"
      data-audit-ready="monitoreo-territorial-modelo-cuotas"
      data-qa-geometry-group="territorial-modelo-cuotas"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="mon-mod-izquierda" data-qa-geometry-member="definicion">
        <BloqueDeMonitoreo marco="kit" className="mon-mod-panel" aria-labelledby="mon-mod-dimensiones" antetitulo={<RotuloDePestana />} titulo="Dimensiones de cuota" tituloId="mon-mod-dimensiones">
          <dl className="mon-mod-variables">
            {modelo.dimensiones.map((d) => (
              <div key={d.clave}>
                <dt>
                  {d.etiqueta}
                  {NOMBRE_DE_ESTADO[d.estado] ? <> <span className="mon-mod-columna">{NOMBRE_DE_ESTADO[d.estado]}</span></> : null}
                </dt>
                <dd>{d.niveles.map((n) => <span key={n.codigo} className="mon-ter-chip">{n.etiqueta || n.codigo}</span>)}</dd>
              </div>
            ))}
          </dl>
        </BloqueDeMonitoreo>
      </div>
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-mod-panel"
        aria-labelledby="mon-mod-celdas"
        data-qa-geometry-member="celdas"
        titulo="Meta por celda"
        tituloId="mon-mod-celdas"
        bajada={`Encuestas efectivas que pide cada celda, por ${conSedes ? "sede o zona" : "zona"}`}
      >
        <div className="mon-pz-tabla-marco" data-qa-geometry-capacity="owned" tabIndex={0} aria-label="Meta por celda, con desplazamiento">
          <table className="mon-pz-tabla mon-cd-tabla mon-mod-celdas" style={{ "--mon-cd-columnas": columnas.length } as CSSProperties}>
            <colgroup>
              <col className="mon-cd-col-zona" />
              {columnas.map((c) => <col key={c.id} />)}
              <col className="mon-cd-col-avance" />
            </colgroup>
            <thead>
              {encabezado.filas.map((fila, i) => (
                <tr key={i} className={i === filas - 1 ? "mon-cd-encabezado-hoja" : undefined}>
                  {i === 0 ? <th scope="col" rowSpan={filas} className="mon-pz-zona-col">{conSedes ? "Sede o zona" : "Zona"}</th> : null}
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
                  {i === 0 ? <th scope="col" rowSpan={filas} className="mon-pz-avance-col">Meta</th> : null}
                </tr>
              ))}
            </thead>
            <tbody>
              {modelo.unidades.map((u) => (
                <tr key={`${u.tipo}-${u.id}`}>
                  <th scope="row"><span className="mon-pz-zona"><span><b title={u.nombre}>{u.nombre}</b><small>{tipoDeUnidad(u)}</small></span></span></th>
                  {columnas.map((col) => {
                    const c = celdaEn(u, col.id);
                    const clase = grupo(col.id);
                    if (!c) return <td key={col.id} className={clase ? `mon-pz-vacia ${clase}` : "mon-pz-vacia"}>No rige</td>;
                    const referencial = c.caracter === "referencial";
                    return (
                      <td key={col.id} className={clase}>
                        <span className={`mon-mod-meta-celda${referencial ? " is-referencial" : ""}`} title={`${u.nombre}, ${c.rotulo}: ${referencial ? "referencia" : "meta"} ${fmt(referencial ? c.referencia ?? 0 : c.meta)}`}>
                          {fmt(referencial ? c.referencia ?? 0 : c.meta)}
                          {referencial ? <small>ref.</small> : null}
                        </span>
                      </td>
                    );
                  })}
                  <td className="mon-pz-avance"><b>{fmt(u.meta)}</b></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row"><b>Total</b></th>
                {columnas.map((col) => <td key={col.id} className={grupo(col.id)}><span className="mon-mod-meta-celda is-total">{fmt(totalDe(col.id))}</span></td>)}
                <td className="mon-pz-avance"><b>{modelo.total.meta == null ? "" : fmt(modelo.total.meta)}</b></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </BloqueDeMonitoreo>
    </section>
  );
}

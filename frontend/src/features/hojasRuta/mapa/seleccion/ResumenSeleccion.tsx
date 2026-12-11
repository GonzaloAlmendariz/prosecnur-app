import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EstadoChip } from "../../../../components/EstadoChip";
import { formatoConteo } from "../../../../lib/formatoNumero";
import type { DistritoRevision, RevisionMarco } from "../../seleccion/revisionMarco";
import { nombreDistrito } from "../nombres";
import { rotuloZona } from "../territorio/resumenDistrito";
import type { EstadoRuta, GrupoRutas } from "./rutas";
import "../territorio/panelCapa.css";
import "./resumenSeleccion.css";

/**
 * Resumen de la selección antes de salir a campo (checklist-panel-distrito-por-capa-2026-11-15, ítem 13). Gonzalo:
 * "se supone que esta selección es antes del campo"; el panel hablaba como un control de campo ("Revisión", "Por
 * revisar", "Sin obs.") con una tira logarítmica que nadie leía. Ahora dice en una línea si las rutas están listas,
 * muestra cada ruta con sus viviendas frente a las entrevistas que necesita y resume por distrito.
 */

const ESTADO: Record<EstadoRuta, { texto: string; tono: "success" | "warn" | "danger" | "info" }> = {
  ok: { texto: "Lista", tono: "success" },
  info: { texto: "Lista, con nota", tono: "info" },
  aviso: { texto: "Revisar", tono: "warn" },
  error: { texto: "Corregir", tono: "danger" },
};

const veces = (n: number, uno: string, varios: string) => `${formatoConteo(n)} ${n === 1 ? uno : varios}`;

const COLUMNAS: readonly PulsoTableColumna<DistritoRevision>[] = [
  { id: "distrito", encabezado: "Distrito", ancho: 92, celda: (d) => nombreDistrito(d.distrito), valor: (d) => d.distrito },
  { id: "titulares", encabezado: "Rutas", ancho: 46, tipo: "cifra", celda: (d) => formatoConteo(d.titulares), valor: (d) => d.titulares },
  { id: "reemplazos", encabezado: "Reemplazos", ancho: 78, tipo: "cifra", celda: (d) => formatoConteo(d.reemplazos), valor: (d) => d.reemplazos },
  {
    id: "estado",
    encabezado: "Estado",
    ancho: 96,
    celda: (d) => (
      <EstadoChip
        label={d.errores ? `${formatoConteo(d.errores)} por corregir` : d.observaciones ? `${formatoConteo(d.observaciones)} por revisar` : d.notas ? ESTADO.info.texto : "Lista"}
        tone={d.errores ? "danger" : d.observaciones ? "warn" : d.notas ? "info" : "success"}
      />
    ),
    valor: (d) => d.errores * 1000 + d.observaciones,
  },
];

/** El veredicto de una línea: todo listo, o cuántas rutas hay que mirar antes de ir a campo. */
export function veredictoSeleccion(rutas: number, porRevisar: number, entrevistasPorRuta: number): { texto: string; listo: boolean } {
  if (!rutas) return { texto: "Todavía no hay rutas seleccionadas.", listo: false };
  if (!porRevisar) {
    const ent = entrevistasPorRuta > 0 ? ` para sus ${veces(entrevistasPorRuta, "entrevista", "entrevistas")}` : "";
    return { texto: rutas === 1 ? `La ruta tiene viviendas suficientes${ent}.` : `Las ${formatoConteo(rutas)} rutas tienen viviendas suficientes${ent}.`, listo: true };
  }
  return { texto: `${veces(porRevisar, "ruta necesita", "rutas necesitan")} una revisión antes de ir a campo, de ${formatoConteo(rutas)}.`, listo: false };
}

export function ResumenSeleccion({ grupos, revision, porRevisar, onRuta }: {
  grupos: readonly GrupoRutas[];
  revision: RevisionMarco;
  porRevisar: number;
  onRuta: (idTitular: string) => void;
}) {
  const filas = grupos.flatMap((g) => g.filas.map((f) => ({ ...f, distrito: g.distrito })));
  if (!filas.length) return null;
  const veredicto = veredictoSeleccion(filas.length, porRevisar, revision.entrevistasPorRuta);
  // La barra compara viviendas con entrevistas en la misma escala: el tope es 10 veces las entrevistas de la ruta más exigente.
  const tope = Math.max(1, ...filas.map((f) => f.entrevistas)) * 10;
  return (
    <>
      <p className="hr-rsel-veredicto" data-listo={veredicto.listo || undefined} role="status">{veredicto.texto}</p>

      <section className="hr-pcapa-bloque">
        <h3>Cada ruta<span>viviendas frente a entrevistas</span></h3>
        <ul className="hr-pcapa-filas">
          {filas.map((f) => {
            const e = ESTADO[f.estado];
            const ancho = Math.min(100, (f.viviendas / tope) * 100);
            const marca = Math.min(100, (f.entrevistas / tope) * 100);
            return (
              <li key={f.id}>
                <button type="button" className="hr-rsel-ruta" data-estado={f.estado} onClick={() => onRuta(f.id)} title={`Abrir la ficha de ${f.codigo}`}>
                  <span className="hr-rsel-num">{f.numero}</span>
                  <span className="hr-rsel-texto">
                    <b>{nombreDistrito(f.distrito)}, zona {rotuloZona(f.zona)}</b>
                    <small>{veces(f.viviendas, "vivienda", "viviendas")} para {veces(f.entrevistas, "entrevista", "entrevistas")}, {veces(f.reemplazos, "reemplazo", "reemplazos")}</small>
                    <span className="hr-rsel-barra" aria-hidden="true">
                      <i style={{ width: `${Math.max(2, ancho)}%` }} />
                      <em style={{ left: `${marca}%` }} />
                    </span>
                  </span>
                  <EstadoChip label={e.texto} tone={e.tono} />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="hr-pcapa-nota">La línea marca las entrevistas que necesita cada ruta; la barra, sus viviendas en el marco (hasta 10 veces las entrevistas).</p>
      </section>

      {revision.distritos.length > 1 ? (
        <section className="hr-pcapa-bloque">
          <h3>Por distrito</h3>
          <PulsoTable ariaLabel="Rutas por distrito" densidad="compacta" columnas={COLUMNAS} filas={revision.distritos} idDeFila={(d) => d.distrito} />
        </section>
      ) : null}
    </>
  );
}

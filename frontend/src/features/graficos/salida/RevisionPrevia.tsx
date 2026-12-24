// Salida › Revisión previa (G14, A8): cada problema del informe por lámina, en el orden del índice, con "Ir a la lámina".
// Arriba, las dos acciones que arreglan muchos de una vez (completar los colores, fijar la base); al pie, lo que es del
// informe y no de una lámina. Nada de lo que lista detiene la exportación: lo dice el pie de cada tipo.

import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "../../../vendor/lucide-react";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConNivel } from "../../../lib/navegacion/useDireccion";
import { formatoConteo } from "../../../lib/formatoNumero";
import { laBase } from "../relacionBases";
import { ListaDeNombresDelWord } from "./ListaDeNombresDelWord";
import { ROTULO_TIPO, type TipoPunto } from "./modeloRevision";
import type { ControlRevision } from "./useRevisionPrevia";

const conteos = (casos: readonly number[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(casos.map((n) => formatoConteo(n)));
const laminas = (n: number) => `${formatoConteo(n)} ${n === 1 ? "lámina" : "láminas"}`;

/** Lo que pasa con cada tipo al exportar, en una línea al pie de la lista. */
const AL_EXPORTAR: Readonly<Record<TipoPunto, string>> = {
  omite: "No se dibuja: se omite del archivo y Salida lo dice al terminar.",
  colores: "Sale con los colores de la paleta mientras no se fijen.",
  revisar: "Sale como está.",
  motor: "Lo ajustó el motor al dibujarla.",
};

export function RevisionPreviaSalida({ revision }: { revision: ControlRevision }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const ir = (slideId: string) => navigate({ pathname, search: conNivel(searchConNivel(search, "pestana", "laminas"), "foco", slideId) });
  const sinColor = revision.laminas.filter((l) => l.puntos.some((p) => p.tipo === "colores")).length;
  const orden = new Map(revision.titulos.map((l) => [l.id, l]));
  const { bases } = revision;
  const tipos = new Set(revision.laminas.flatMap((l) => l.puntos.map((p) => p.tipo)));
  const coberturaMotor = revision.laminasTotales > 0 && revision.vistas < revision.laminasTotales
    ? `Los avisos del motor llegan con la vista previa de cada lámina: ${formatoConteo(revision.vistas)} de ${laminas(revision.laminasTotales)} ${revision.laminasTotales === 1 ? "previsualizada" : "previsualizadas"}.`
    : null;

  if (revision.laminasTotales === 0) {
    return <EstadoVacio icono={<CheckCircle2 size={18} />} titulo="El informe todavía no tiene láminas" descripcion="La revisión previa se arma con las láminas del informe." />;
  }

  return (
    <div className="pulso-salida-revision" data-qa-geometry-group="graficos/salida-revision" data-qa-geometry-contract="intrinsic">
      {(revision.completarColores || revision.fijarBase) && (
        <Panel title="Arreglos para todo el informe" className="pulso-salida-bloque" aria-label="Arreglos para todo el informe" data-qa-geometry-member>
          <div className="pulso-salida-arreglos">
            {revision.completarColores && (
              <div className="pulso-salida-arreglo">
                <span>
                  <strong>{laminas(sinColor)} con respuestas sin color fijo.</strong> Se completan con los colores que ya usa el informe o, si no hay, con los de la paleta.
                </span>
                <PulsoButton variant="secondary" size="sm" onClick={revision.completarColores}>Completar los colores</PulsoButton>
              </div>
            )}
            {revision.fijarBase && (
              <div className="pulso-salida-arreglo">
                <span>
                  En {laminas(revision.fijarBase.laminas)}, {revision.fijarBase.preguntas === 1 ? "1 pregunta se lee" : `${formatoConteo(revision.fijarBase.preguntas)} preguntas se leen`} de {laBase(revision.fijarBase.base)} sin que el informe lo diga.
                </span>
                <PulsoButton variant="secondary" size="sm" onClick={revision.fijarBase.fijar}>Fijar {laBase(revision.fijarBase.base)}</PulsoButton>
              </div>
            )}
          </div>
        </Panel>
      )}

      {bases.laminas.length > 0 && (
        <Panel title={<>Base distinta de los datos <span className="pulso-salida-cuenta">{formatoConteo(bases.laminas.length)}</span></>}
          className="pulso-salida-bloque" aria-label="Base distinta de los datos" data-qa-geometry-member
          actions={bases.corregibles > 1
            ? <PulsoButton variant="secondary" size="sm" onClick={() => bases.corregir(bases.laminas)}>Corregir {laminas(bases.corregibles)}</PulsoButton>
            : undefined}>
          <ol className="pulso-salida-laminas">
            {bases.laminas.map((b) => {
              const l = orden.get(b.slideId);
              if (!l) return null;
              return (
                <li key={b.slideId} className="pulso-salida-lamina">
                  <div className="pulso-salida-lamina-cabeza">
                    <span className="pulso-salida-lamina-numero">{l.posicion}</span>
                    <strong className="pulso-salida-lamina-titulo" title={l.titulo}>{l.titulo}</strong>
                    <PulsoButton variant="icon" aria-label={`Ir a la lámina ${l.posicion}`} title="Ir a la lámina" onClick={() => ir(l.id)}>
                      <ArrowRight aria-hidden="true" />
                    </PulsoButton>
                  </div>
                  <div className="pulso-salida-base">
                    <dl>
                      <div><dt>En la lámina</dt><dd>{b.escrita}</dd></div>
                      <div><dt>{b.casos.length > 1 ? "Casos de los gráficos" : "Casos del gráfico"}</dt><dd>{conteos(b.casos)}</dd></div>
                    </dl>
                    <div className="pulso-salida-base-acciones">
                      <PulsoButton variant="ghost" size="sm" onClick={() => bases.conservar(b)}>Conservar</PulsoButton>
                      {b.propuesta !== null && <PulsoButton variant="secondary" size="sm" onClick={() => bases.corregir([b])}>Corregir</PulsoButton>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="pulso-salida-nota">La base corregida se actualiza con los datos. Un texto propio solo cambia de cifra.</p>
        </Panel>
      )}

      <Panel title={<>Por lámina <span className="pulso-salida-cuenta">{formatoConteo(revision.laminas.length)}</span></>}
        className="pulso-salida-bloque" aria-label="Por lámina" data-qa-geometry-member>
        {revision.laminas.length ? (
          <ol className="pulso-salida-laminas">
            {revision.laminas.map((l) => (
              <li key={l.id} className="pulso-salida-lamina">
                <div className="pulso-salida-lamina-cabeza">
                  <span className="pulso-salida-lamina-numero">{l.posicion}</span>
                  <strong className="pulso-salida-lamina-titulo" title={l.titulo}>{l.titulo}</strong>
                  <PulsoButton variant="icon" aria-label={`Ir a la lámina ${l.posicion}`} title="Ir a la lámina" onClick={() => ir(l.id)}>
                    <ArrowRight aria-hidden="true" />
                  </PulsoButton>
                </div>
                <ul className="pulso-salida-puntos">
                  {l.puntos.map((p, k) => (
                    <li key={`${p.tipo}-${k}`} className={`pulso-salida-punto is-${p.tipo}`}>
                      {/* La etiqueta va una vez por tipo: repetida en cada renglón tapaba lo que cambia, que es la pregunta. */}
                      {l.puntos[k - 1]?.tipo === p.tipo
                        ? <span className="pulso-sr-only">{ROTULO_TIPO[p.tipo]}</span>
                        : <span className="pulso-salida-punto-tipo">{ROTULO_TIPO[p.tipo]}</span>}
                      <span className="pulso-salida-punto-texto">{p.texto}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <EstadoVacio tamano="compacto" icono={<CheckCircle2 size={18} />} titulo="Ninguna lámina tiene pendientes"
            descripcion={revision.laminasTotales === 1 ? "La lámina se dibuja." : `Las ${laminas(revision.laminasTotales)} se dibujan.`} />
        )}
        {tipos.size > 0 && (
          <dl className="pulso-salida-leyenda">
            {(["omite", "colores", "revisar", "motor"] as const).filter((t) => tipos.has(t)).map((t) => (
              <div key={t} className={`is-${t}`}>
                <dt><span className="pulso-salida-punto-tipo">{ROTULO_TIPO[t]}</span></dt>
                <dd>{AL_EXPORTAR[t]}</dd>
              </div>
            ))}
          </dl>
        )}
        {coberturaMotor && <p className="pulso-salida-nota">{coberturaMotor}</p>}
      </Panel>

      <ListaDeNombresDelWord ir={ir} />

      {revision.repartidas.length > 0 && (
        <Panel title={<>Láminas repartidas <span className="pulso-salida-cuenta">{formatoConteo(revision.repartidas.length)}</span></>}
          className="pulso-salida-bloque" aria-label="Láminas repartidas" data-qa-geometry-member>
          <ol className="pulso-salida-laminas">
            {revision.repartidas.map((l) => (
              <li key={l.id} className="pulso-salida-lamina">
                <div className="pulso-salida-lamina-cabeza is-repartida">
                  <span className="pulso-salida-lamina-numero">{l.posicion}</span>
                  <strong className="pulso-salida-lamina-titulo" title={l.titulo}>{l.titulo}</strong>
                  <span className="pulso-salida-lamina-reparto">Sale en {laminas(l.salen)}</span>
                  <PulsoButton variant="icon" aria-label={`Ir a la lámina ${l.posicion}`} title="Ir a la lámina" onClick={() => ir(l.id)}>
                    <ArrowRight aria-hidden="true" />
                  </PulsoButton>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {revision.informe.length > 0 && (
        <Panel title={<>Del informe <span className="pulso-salida-cuenta">{formatoConteo(revision.informe.length)}</span></>}
          className="pulso-salida-bloque" aria-label="Del informe" data-qa-geometry-member>
          <ul className="pulso-salida-informe">
            {revision.informe.map((a) => <li key={a}>{a}</li>)}
          </ul>
        </Panel>
      )}
    </div>
  );
}

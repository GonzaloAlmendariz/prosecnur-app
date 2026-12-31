// El mapa de una pregunta de la base a la escala del segmento (ADR 0107): los
// avisos de lectura, el resumen, la barra de asignación en masa y la tabla de
// códigos o, si la pregunta es numérica, los rangos. Lo usan el origen de la
// base y cada pregunta adicional (R21); con `adicional`, las acciones van a
// esa pregunta. La lógica vive en `segmentosModel`.

import { formatoConteo } from "../../../lib/formatoNumero";
import type { CategoriaSegmento } from "../../../api/segmentos";
import { ArmonizacionAsignarEnMasa } from "../ArmonizacionAsignarEnMasa";
import { DESTINO_SIN_MAPA, textoMarcados } from "../armonizacionMasaModel";
import { avisoNoListable } from "../codigosObservadosModel";
import { observadosListos, type LecturaCodigosObservados } from "../useCodigosObservados";
import { MapaPorRangos } from "../MapaPorRangos";
import {
  ayudasDisponibles,
  casosSinMapa,
  resumenMapa,
  textoFaltanCasos,
  textoResumenMapa,
  textoSinDatoObservado,
  type AccionSegmento,
  type CodigoDeOrigen,
  type DestinoCodigo,
  type FilaCodigo,
  type PreguntaBorrador,
} from "./segmentosModel";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { Inbox } from "../../../vendor/lucide-react";

/** Valor del selector que significa "sin dato" explícito (destino `""`). */
const VALOR_SIN_DATO = "__sin_dato__";

function valorDeDestino(d: DestinoCodigo): string {
  return d === null ? "" : d === "" ? VALOR_SIN_DATO : d;
}

function destinoDeValor(v: string): DestinoCodigo {
  return v === "" || v === DESTINO_SIN_MAPA ? null : v === VALOR_SIN_DATO ? "" : v;
}

export type MapaDeCodigosSegmentoProps = {
  base: string;
  /** Nombre de la base ante el usuario; vacío en un estudio de una base. */
  rotuloBase?: string;
  /** La pregunta y su mapa: el origen de la base o una adicional. */
  pregunta: PreguntaBorrador;
  /** Clave de la adicional; ausente, el mapa es el del origen. */
  adicional?: string;
  codigos: readonly CodigoDeOrigen[];
  filas: readonly FilaCodigo[];
  /** La pregunta guardada ya no está en la data de la base. */
  ausente: boolean;
  lectura: LecturaCodigosObservados;
  escala: readonly CategoriaSegmento[];
  /**
   * Con varias preguntas en la base, los nombres accesibles de la tabla llevan
   * la pregunta para no repetirse ("Categoría estándar de 1 en P2").
   */
  conPregunta: boolean;
  despachar: (a: AccionSegmento) => void;
};

export function MapaDeCodigosSegmento({
  base,
  rotuloBase = base,
  pregunta,
  adicional,
  codigos,
  filas,
  ausente,
  lectura,
  escala,
  conPregunta,
  despachar,
}: MapaDeCodigosSegmentoProps) {
  const origen = pregunta.origen;
  const obs = observadosListos(lectura);
  // Texto, identificador o tipo desconocido: una línea en lugar de ayudas y tabla.
  const noListable = obs ? avisoNoListable(obs.tipo) : null;
  const resumen = resumenMapa(filas);
  const marcadas = filas.filter((f) => f.codigos.every((c) => pregunta.marcados.includes(c)));
  const codigosMarcados = marcadas.flatMap((f) => f.codigos);
  const sinMapa = filas.filter((f) => f.sinMapa).flatMap((f) => f.codigos);
  const ayudas = ayudasDisponibles(codigos);
  const casosFaltan = casosSinMapa(filas);
  const conCasos = obs !== null;
  // Un origen numérico (una edad, un año, una fórmula) se asigna por rangos; el
  // valor por valor queda plegado como detalle.
  const numerica = ayudas.includes("rangos") && escala.length > 0;
  const mapaParaRangos = Object.fromEntries(
    Object.entries(pregunta.mapa).map(([c, d]) => [c, d === "" ? VALOR_SIN_DATO : d]),
  );
  const conEtiquetas = filas.some((f) => f.etiqueta);
  const en = conPregunta ? ` en ${origen}` : "";
  // La barra de asignación en masa arma su id con este nombre: uno por pregunta.
  const enBase = rotuloBase || "la base";
  const nombreMasa = adicional ? `${enBase}, ${origen}` : enBase;

  const tablaValores = (<>
      <ArmonizacionAsignarEnMasa
        base={nombreMasa}
        escala={escala}
        nMarcados={marcadas.length}
        nSinMapa={sinMapa.length}
        opcionesExtra={[{ valor: VALOR_SIN_DATO, rotulo: "Sin dato" }]}
        onAsignar={(eleccion) => despachar({ tipo: "destino", base, adicional, codigos: codigosMarcados, destino: destinoDeValor(eleccion) })}
        onMarcarSinMapa={() => despachar({ tipo: "marcar", base, adicional, codigos: sinMapa, marcado: true })}
        onLimpiar={() => despachar({ tipo: "limpiar-marcas", base, adicional })}
      />
      {obs?.truncado && (
        <p className="pulso-armon-nota">Se muestran los primeros {formatoConteo(obs.codigos.length)} valores de {origen}.</p>
      )}
      <div className="pulso-armon-tabla-wrap">
        <table className="pulso-armon-tabla pulso-vb-recod">
          <caption className="pulso-sr-only">
            Códigos de {origen} en {enBase} y su categoría estándar. {textoMarcados(marcadas.length)}.
          </caption>
          <thead>
            <tr>
              <th scope="col"><span className="pulso-sr-only">Marcar</span></th>
              <th scope="col">Código</th>
              {conEtiquetas && <th scope="col">{rotuloBase ? `Respuesta en ${rotuloBase}` : "Respuesta"}</th>}
              {conCasos && <th scope="col" className="is-num">Casos</th>}
              <th scope="col">Categoría estándar</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const marcado = f.codigos.every((c) => pregunta.marcados.includes(c));
              return (
                <tr
                  key={f.codigos[0]}
                  className={[marcado ? "is-marcado" : "", f.sinMapa ? "is-sin-mapa" : "", f.sinCasos ? "is-sin-casos" : ""].filter(Boolean).join(" ") || undefined}
                >
                  <td className="pulso-armon-marca">
                    <PulsoSwitch
                      size="sm"
                      checked={marcado}
                      ariaLabel={`Marcar ${f.codigos.length > 1 ? "los códigos" : "el código"} ${f.rotulo}${en}`}
                      onCheckedChange={(valor) => despachar({ tipo: "marcar", base, adicional, codigos: f.codigos, marcado: valor })}
                    />
                  </td>
                  <td className="pulso-armon-codigo">{f.rotulo}</td>
                  {conEtiquetas && <td>{f.etiqueta || <span className="pulso-armon-tenue">{f.codigos.length > 1 ? `${f.codigos.length} valores` : "Sin etiqueta"}</span>}</td>}
                  {conCasos && (
                    <td className="is-num">
                      {f.n === null
                        ? <span className="pulso-armon-tenue">sin conteo</span>
                        : f.sinCasos ? <span className="pulso-armon-tenue">sin casos</span> : formatoConteo(f.n)}
                    </td>
                  )}
                  <td>
                    <select
                      value={valorDeDestino(f.destino)}
                      aria-label={`Categoría estándar de ${f.rotulo}${en}`}
                      onChange={(e) => despachar({ tipo: "destino", base, adicional, codigos: f.codigos, destino: destinoDeValor(e.target.value) })}
                    >
                      <option value="">Sin mapa</option>
                      {escala.map((c) => (
                        <option key={c.codigo} value={c.codigo}>{c.etiqueta || c.codigo}</option>
                      ))}
                      <option value={VALOR_SIN_DATO}>Sin dato</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>);

  return (
    <>
      {ausente && (
        <p className="pulso-armon-aviso" role="status">
          {adicional
            ? `${origen} ya no está en ${enBase}. Elige otra pregunta o quítala.`
            : `${origen} ya no está en ${enBase}. Elige otra variable o deja la base sin origen.`}
        </p>
      )}
      {lectura.tipo === "cargando" && (
        <p className="pulso-armon-nota" role="status">Leyendo los valores de {origen} en {enBase}</p>
      )}
      {lectura.tipo === "error" && !ausente && (
        // C5 categoría 3: la lectura falló; queda lo que se conoce del instrumento y de lo guardado.
        <p className="pulso-armon-aviso" role="alert">No se pudieron leer los valores de {origen}: {lectura.mensaje}</p>
      )}
      {noListable && (
        <p className="pulso-armon-aviso" role="status">{noListable}</p>
      )}

      {!noListable && (<>
      <div className="pulso-armon-base-acciones">
        {resumen.total > 0 && (
          <span className={`pulso-armon-base-resumen${resumen.sinMapa ? " is-aviso" : ""}`} aria-live="polite">
            {[textoResumenMapa(resumen), casosFaltan ? textoFaltanCasos(casosFaltan) : ""].filter(Boolean).join(", ")}
          </span>
        )}
        {obs && obs.n_sin_dato > 0 && (
          <span className="pulso-armon-base-resumen">{textoSinDatoObservado(obs.n_sin_dato)}</span>
        )}
      </div>

      {escala.length === 0 ? (
        <EstadoVacio icono={<Inbox size={16} />} titulo={<>Define la escala estándar para asignar los códigos de {origen}</>} />
      ) : filas.length === 0 ? (
        lectura.tipo === "cargando" ? null : (
          // C5 categoría 1: la variable no trae valores en esta base.
          <EstadoVacio icono={<Inbox size={16} />} titulo={obs ? `${origen} no trae valores en ${enBase}` : `${origen} no trae lista de respuestas`} />
        )
      ) : numerica ? (
        <MapaPorRangos
          key={`${base}:${adicional ?? ""}:${origen}`}
          base={base}
          origen={origen}
          valores={codigos}
          escala={escala}
          mapa={mapaParaRangos}
          opcionesExtra={[{ valor: VALOR_SIN_DATO, rotulo: "Sin dato" }]}
          onAsignar={(cambios) => {
            const porDestino = new Map<string, string[]>();
            for (const [codigo, valor] of Object.entries(cambios)) {
              const clave = valor ?? "";
              porDestino.set(clave, [...(porDestino.get(clave) ?? []), codigo]);
            }
            for (const [valor, cods] of porDestino) {
              despachar({ tipo: "destino", base, adicional, codigos: cods, destino: valor === "" ? null : destinoDeValor(valor) });
            }
          }}
          detalle={tablaValores}
          nValores={codigos.length}
        />
      ) : (
        tablaValores
      )}
      </>)}
    </>
  );
}

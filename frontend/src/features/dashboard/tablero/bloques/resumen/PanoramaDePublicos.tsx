/**
 * Panorama de públicos (diseño de gráficos de resumen; prototipo `tmp/revamp-resumen/js/dibujos-otros.js`,
 * `R.D.panorama`): una fila por público con un punto por pregunta, la raya de la mediana del público y la línea
 * punteada de la referencia; a la derecha, la mediana y cuántas preguntas quedan bajo la referencia ("3 de 12"). Un
 * público es la base del bloque; con bases comparadas, una fila por base en el orden del motor.
 *
 * En una celda angosta, el nombre y el resumen van sobre la franja de puntos. Las cifras son las del motor
 * (`indicadores.ts`): aquí no se calcula ninguna. El dibujo es inerte para el lector de pantalla, que oye la tabla
 * equivalente con el valor de cada pregunta, la mediana y el conteo. Al señalar un punto aparece el nombre de su pregunta
 * con su cifra (`.tb-panorama-punto-rot`), en cualquier modo, donde el ancho y el alto reales de la franja dejan verlo sin
 * pasar su borde ni tapar otro punto (`useRotulosDelPanorama.ts`).
 */

import { useMemo, useRef, type CSSProperties } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoEntero } from "../../modelo/formato";
import { BloqueMarco, segunCarga, unirNotas } from "../BloqueMarco";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { EstadoVacio } from "../estados";
import { baseDePartes } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { armarPanorama, rotuloDelPunto, textoDeBajo, textoDeIndicador, textoDeReferencia, type FilaDelPanorama, type PanoramaParaDibujar } from "./indicadores";
import { useRotulosDelPanorama, type PuntoConRotulo } from "./useRotulosDelPanorama";
import "./resumen.css";

/** Ancho desde el que el nombre del público va a la izquierda de su franja. */
const ANCHO_ANGOSTO = 520;
const MARCAS = [0, 50, 100];

export function PanoramaDePublicos({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const d = r ? armarPanorama(r, contexto.minimo, contexto.base?.rotulo ?? null) : null;
  const pie = d ? unirNotas([baseDePartes(d.bases, formatoCasos, formatoEntero), d.indicador ? `Cada punto es una pregunta: porcentaje de "${d.indicador}"` : null]) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
          if (!d) return <EstadoVacio titulo="Sin panorama" detalle="Estas cifras no traen el panorama: vuelve a publicar el tablero." />;
          if (!d.preguntas) return <EstadoVacio titulo="Sin cifras" detalle="Ninguna pregunta tiene su porcentaje publicado." />;
          return <DibujoDelPanorama d={d} />;
        },
        // Con varios públicos las preguntas van en cada base, no en `variables`: el bloque no está sin pregunta.
        (bloque.consulta?.comparar_bases?.length ?? 0) > 0 ? undefined : bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;

function FilaDibujada({ f, angosto, conPublico, referencia }: { f: FilaDelPanorama; angosto: boolean; conPublico: boolean; referencia: number }) {
  const ref = textoDeReferencia(referencia);
  const mediana = textoDeIndicador(f.mediana);
  const bajo = textoDeBajo(f.bajo, f.preguntas);
  const casos = f.bases.length ? baseDePartes(f.bases, formatoCasos, formatoEntero).replace(/^Base: /, "") : null;
  const franja = useRef<HTMLSpanElement | null>(null);
  const conValor = useMemo(() => f.puntos.flatMap((p): PuntoConRotulo[] => (p.valor === null ? [] : [{ clave: p.clave, etiqueta: p.etiqueta, valor: p.valor, dy: p.dy }])), [f.puntos]);
  const ubicaciones = useRotulosDelPanorama(franja, conValor, f.mediana);
  return (
    <div className="tb-panorama-fila" data-qa-geometry-member="">
      {conPublico || angosto ? (
        <span className="tb-panorama-rot">
          {f.publico ? <b>{f.publico}</b> : null}
          {angosto ? (
            <small>{[mediana ? `Mediana ${mediana}` : null, bajo ? `Bajo ${ref}: ${bajo}` : null].filter(Boolean).join(". ")}</small>
          ) : casos ? (
            <small>{casos}</small>
          ) : null}
        </span>
      ) : null}
      <span ref={franja} className="tb-panorama-franja" data-qa-geometry-group="resumen-panorama/puntos" data-qa-geometry-contract="equal">
        {MARCAS.map((m) => (
          <i key={m} className="tb-panorama-guia" style={{ left: pct(m) }} />
        ))}
        <i className="tb-panorama-ref" style={{ left: pct(referencia) }} />
        {f.mediana !== null ? <i className="tb-panorama-mediana" style={{ left: pct(f.mediana) }} title={`Mediana: ${mediana ?? ""}`} /> : null}
        {f.puntos.map((p) => {
          if (p.valor === null) return null;
          const rot = rotuloDelPunto(p.etiqueta, p.valor, f.mediana);
          // Con la franja medida, el rótulo va donde cabe sin pasar el borde ni tapar otro punto (`ubicarRotulo`); sin
          // medida, hacia el lado libre de la mediana.
          const u = ubicaciones?.get(p.clave);
          const estilo = u ? ({ "--tb-rot-x": u.x, "--tb-rot-y": u.y, "--tb-rot-ancho": u.ancho } as CSSProperties) : ({ "--tb-rot-espacio": rot.espacio } as CSSProperties);
          return (
            <span
              key={p.clave}
              className={`tb-panorama-punto${p.chica ? " is-chica" : ""}`}
              data-qa-geometry-member=""
              style={{ left: pct(p.valor), "--tb-dy": p.dy } as CSSProperties}
            >
              {/* Al señalar el punto aparece su pregunta y su cifra, en el lector, en el foco y en la lámina del guion: un
                  `title` no se ve en una escena. La cifra va entera; si no cabe la pregunta, se acorta. */}
              <span className="tb-panorama-punto-rot" data-lado={u?.lado ?? rot.lado} data-ubicado={u ? "" : undefined} style={estilo}>
                <span className="tb-panorama-punto-preg">{rot.pregunta}</span>
                <b className="tb-panorama-punto-cifra">{`: ${rot.cifra}`}</b>
              </span>
            </span>
          );
        })}
      </span>
      {angosto ? null : (
        <>
          <span className="tb-panorama-cifra is-mediana">{mediana ?? "Sin cifra"}</span>
          <span className="tb-panorama-cifra">{bajo ?? "Sin cifra"}</span>
        </>
      )}
    </div>
  );
}

function DibujoDelPanorama({ d }: { d: PanoramaParaDibujar }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const angosto = ancho > 0 && ancho < ANCHO_ANGOSTO;
  const ref = textoDeReferencia(d.referencia);
  const conPublico = d.filas.some((f) => f.publico !== null);
  const varios = d.filas.length > 1;
  const cifra = d.indicador ? `Porcentaje de "${d.indicador}"` : "Porcentaje";
  const cifraDe = (v: number | null) => textoDeIndicador(v) ?? "Sin cifra";
  const eq = varios
    ? {
        columnas: ["Público", "Pregunta", cifra],
        filas: d.filas.flatMap((f) => [
          ...f.puntos.map((p) => [f.publico ?? "", p.etiqueta, cifraDe(p.valor)]),
          [f.publico ?? "", "Mediana", cifraDe(f.mediana)],
          [f.publico ?? "", `Bajo ${ref}`, textoDeBajo(f.bajo, f.preguntas) ?? "Sin cifra"],
        ]),
      }
    : {
        columnas: ["Pregunta", cifra],
        filas: [
          ...d.puntos.map((p) => [p.etiqueta, cifraDe(p.valor)]),
          ["Mediana", cifraDe(d.mediana)],
          [`Bajo ${ref}`, textoDeBajo(d.bajo, d.preguntas) ?? "Sin cifra"],
        ],
      };
  return (
    <>
      <div
        ref={caja}
        className={`tb-panorama${angosto ? " is-angosto" : ""}${conPublico ? "" : " sin-publico"}`}
        data-qa-geometry-group="resumen-panorama"
        data-qa-geometry-contract={varios ? "equal" : "intrinsic"}
        aria-hidden="true"
      >
        <div className="tb-panorama-leyenda">
          <span className="tb-panorama-ley">
            <i className="tb-panorama-ley-punto" />
            Una pregunta
          </span>
          <span className="tb-panorama-ley">
            <i className="tb-panorama-ley-mediana" />
            Mediana
          </span>
          <span className="tb-panorama-ley">
            <i className="tb-panorama-ley-ref" />
            {`Referencia, ${ref}`}
          </span>
        </div>
        {angosto ? null : (
          <div className="tb-panorama-cab">
            {conPublico ? <span /> : null}
            <span />
            <span>Mediana</span>
            <span>{`Bajo ${ref}`}</span>
          </div>
        )}
        {d.filas.map((f) => (
          <FilaDibujada key={f.clave} f={f} angosto={angosto} conPublico={conPublico} referencia={d.referencia} />
        ))}
        <div className="tb-panorama-eje">
          {conPublico && !angosto ? <span /> : null}
          <span className="tb-panorama-marcas">
            {MARCAS.map((m, i) => (
              <small key={m} className={i === 0 ? "is-inicio" : i === MARCAS.length - 1 ? "is-fin" : undefined} style={{ left: pct(m) }}>
                {textoDeReferencia(m)}
              </small>
            ))}
          </span>
        </div>
      </div>
      <TablaEquivalente titulo="Cifras del panorama" columnas={eq.columnas} filas={eq.filas} />
    </>
  );
}

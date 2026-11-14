/**
 * Visuales didácticos de los parámetros de la fórmula (sección Cálculo).
 *
 * Extraídos de la antigua pestaña «Supuestos» para que «Diseño» sea el único
 * hogar de los parámetros: la campana de confianza (±z), la curva de varianza
 * p·(1−p) y la fila de supuesto con su ayuda contextual. Presentación pura; el
 * ámbito «Universidad / Facultades» acompaña cada visual.
 */
import type { ReactNode } from "react";
import { CircleHelp } from "lucide-react";
import { Popover } from "../../../../components/Popover";
import { zFromConfidence } from "../../didactica/motorPreview";
import { formatoDecimal } from "../../../../lib/formatoNumero";

/** Confianza bilateral desde z, invirtiendo la MISMA réplica qnorm del motor. */
export function confianzaDesdeZExacta(z: number) {
  let lo = 0.5;
  let hi = 0.9999;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (zFromConfidence(mid) < z) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Decimales en la convención del proyecto (es-PE): punto decimal, coma de miles.
 *
 * Antes forzaba coma decimal «en español», que es la convención de España. En la
 * misma pantalla convivían «21,362» —millares— y «1,96» —decimales—: **la misma
 * coma con dos significados**, y «1,96» se puede leer como 196. El error es
 * silencioso porque ambos números se ven bien por separado.
 *
 * `es-PE` da 1.96 y 21,362, que es también lo que usa el resto de la app.
 */
export function fmtDecimal(value: number | null | undefined, digits = 3) {
  if (value == null || !Number.isFinite(value)) return "—";
  // `ltxNum`/`fmtNum` existen para expresiones KaTeX, donde el separador de
  // miles NO debe aparecer: reusarlos en prosa dejaba «21362.55» sin agrupar
  // mientras `fmtInt` sí escribía «21,362» dos líneas más arriba.
  return formatoDecimal(value, digits);
}

export function AmbitosSupuesto({
  universidad,
  facultades,
}: {
  universidad: string;
  facultades: string;
}) {
  return (
    <div className="cmv2-calc-ambitos" aria-label={`Universidad: ${universidad}. Facultades: ${facultades}.`}>
      <span><i data-ambito="universidad" /> Universidad <strong>{universidad}</strong></span>
      <span><i data-ambito="facultades" /> Facultades <strong>{facultades}</strong></span>
    </div>
  );
}

/** Un decimal corto para rotular: 0.5, 0.25, 1.96 (sin ceros de relleno). */
function rotuloCorto(valor: number): string {
  return String(Math.round(valor * 1000) / 1000);
}

// Con rótulos, el lienzo crece por abajo para las marcas del eje; el SVG
// conserva su alto acotado (`.cmv2-calc-svg`), así el texto escala con ese alto
// y no con el ancho de la ventana.
const VIEWBOX_CON_ROTULOS = "0 0 160 72";
const PROPORCION_CON_ROTULOS = { aspectRatio: "160 / 72" } as const;

/**
 * Micro-curva p·(1−p) con marcador en el p actual. Con `pFacultades` dibuja
 * los dos ámbitos de aulas (universidad y facultades); sin él, una sola
 * proporción con su varianza y las marcas 0 y 1 (Muestra general).
 */
export function CurvaP({ p, pFacultades }: { p: number; pFacultades?: number }) {
  const puntos: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    puntos.push(`${(8 + t * 144).toFixed(1)},${(56 - 4 * t * (1 - t) * 42).toFixed(1)}`);
  }
  const pc = Math.min(Math.max(p, 0), 1);
  const px = 8 + pc * 144;
  const py = 56 - 4 * pc * (1 - pc) * 42;
  const dosAmbitos = pFacultades != null;
  const pFac = Math.min(Math.max(pFacultades ?? p, 0), 1);
  const pxFac = 8 + pFac * 144;
  const pyFac = 56 - 4 * pFac * (1 - pFac) * 42;
  const leyenda = `p = ${rotuloCorto(pc)}, varianza ${rotuloCorto(pc * (1 - pc))}`;
  return (
    <>
      {dosAmbitos && <AmbitosSupuesto universidad={`p = ${fmtDecimal(p, 2)}`} facultades={`p = ${fmtDecimal(pFacultades, 2)}`} />}
      <svg
        className="cmv2-calc-svg"
        viewBox={dosAmbitos ? "0 0 160 64" : VIEWBOX_CON_ROTULOS}
        style={dosAmbitos ? undefined : PROPORCION_CON_ROTULOS}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={dosAmbitos
          ? `Curva de varianza. Universidad p igual a ${fmtDecimal(p, 2)}; facultades p igual a ${fmtDecimal(pFacultades, 2)}.`
          : `Curva de varianza. ${leyenda}.`}
      >
        <line x1="8" y1="56" x2="152" y2="56" className="cmv2-calc-svg-eje" />
        <line x1="80" y1="56" x2="80" y2="12" className="cmv2-calc-svg-guia" />
        <polyline points={puntos.join(" ")} pathLength={1} className="cmv2-calc-svg-curva cmv2-calc-svg-draw" />
        <circle
          cx={0}
          cy={0}
          r="3.5"
          className="cmv2-calc-svg-punto cmv2-calc-svg-punto-movil"
          style={{ transform: `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)` }}
        />
        {dosAmbitos ? (
          <circle
            cx={0}
            cy={0}
            r="3.5"
            className="cmv2-calc-svg-punto cmv2-calc-svg-punto-movil is-facultades"
            style={{ transform: `translate(${pxFac.toFixed(1)}px, ${pyFac.toFixed(1)}px)` }}
          />
        ) : (
          <g className="cmv2-calc-svg-rotulos" aria-hidden="true" fontSize={4.8}>
            <text x={Math.min(Math.max(px, 40), 120).toFixed(1)} y="7" textAnchor="middle">{leyenda}</text>
            <text x="8" y="68" textAnchor="start">0</text>
            <text x="152" y="68" textAnchor="end">1</text>
          </g>
        )}
      </svg>
    </>
  );
}

/**
 * Mini-campana normal con el área central cubierta por ±z sombreada. Con
 * `zFacultades`, los dos ámbitos de aulas; sin él, una sola confianza con su
 * nivel (`nivel`, p. ej. "95 %") dentro del área y ±z bajo el eje.
 */
export function CampanaZ({ z, zFacultades, nivel }: { z: number; zFacultades?: number; nivel?: string }) {
  const X = (t: number) => 8 + ((t + 3.4) / 6.8) * 144;
  const Y = (t: number) => 58 - Math.exp((-t * t) / 2) * 46;
  const curva: string[] = [];
  for (let i = 0; i <= 68; i++) {
    const t = -3.4 + (i / 68) * 6.8;
    curva.push(`${X(t).toFixed(1)},${Y(t).toFixed(1)}`);
  }
  const dosAmbitos = zFacultades != null;
  const zc = Math.min(Math.max(Math.abs(z), 0.4), 3.3);
  const zcFac = Math.min(Math.max(Math.abs(zFacultades ?? z), 0.4), 3.3);
  const area: string[] = [`${X(-zc).toFixed(1)},58.0`];
  for (let i = 0; i <= 40; i++) {
    const t = -zc + (i / 40) * 2 * zc;
    area.push(`${X(t).toFixed(1)},${Y(t).toFixed(1)}`);
  }
  area.push(`${X(zc).toFixed(1)},58.0`);
  const zTexto = rotuloCorto(Math.abs(z));
  return (
    <>
      {dosAmbitos && <AmbitosSupuesto universidad={`z = ${fmtDecimal(z, 2)}`} facultades={`z = ${fmtDecimal(zFacultades, 2)}`} />}
      <svg
        className="cmv2-calc-svg"
        viewBox={dosAmbitos ? "0 0 160 64" : VIEWBOX_CON_ROTULOS}
        style={dosAmbitos ? undefined : PROPORCION_CON_ROTULOS}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={dosAmbitos
          ? `Curva normal. Universidad z igual a ${fmtDecimal(z, 2)}; facultades z igual a ${fmtDecimal(zFacultades, 2)}.`
          : `Curva normal. ${nivel ? `${nivel} de confianza, ` : ""}entre menos ${zTexto} y ${zTexto}.`}
      >
        <polygon points={area.join(" ")} className="cmv2-calc-svg-area cmv2-calc-svg-revela" />
        <polyline points={curva.join(" ")} pathLength={1} className="cmv2-calc-svg-curva cmv2-calc-svg-draw" />
        {dosAmbitos && (
          <>
            <line x1={X(-zcFac)} y1="58" x2={X(-zcFac)} y2={Y(-zcFac)} className="cmv2-calc-svg-marca cmv2-calc-svg-revela is-facultades" />
            <line x1={X(zcFac)} y1="58" x2={X(zcFac)} y2={Y(zcFac)} className="cmv2-calc-svg-marca cmv2-calc-svg-revela is-facultades" />
          </>
        )}
        <line x1={X(-zc)} y1="58" x2={X(-zc)} y2={Y(-zc)} className="cmv2-calc-svg-marca cmv2-calc-svg-revela" />
        <line x1={X(zc)} y1="58" x2={X(zc)} y2={Y(zc)} className="cmv2-calc-svg-marca cmv2-calc-svg-revela" />
        <line x1="8" y1="58" x2="152" y2="58" className="cmv2-calc-svg-eje" />
        {!dosAmbitos && (
          <g className="cmv2-calc-svg-rotulos" aria-hidden="true" fontSize={4.8}>
            {nivel && <text x="80" y="44" textAnchor="middle">{nivel}</text>}
            <text x={X(-zc).toFixed(1)} y="68" textAnchor="middle">{`\u2212${zTexto}`}</text>
            <text x={X(zc).toFixed(1)} y="68" textAnchor="middle">{zTexto}</text>
          </g>
        )}
      </svg>
    </>
  );
}

export function SupuestoFila({
  id,
  titulo,
  resumen,
  popover,
  controles,
  visual,
}: {
  id: string;
  titulo: string;
  resumen: string;
  popover: ReactNode;
  controles: ReactNode;
  visual: ReactNode;
}) {
  return (
    <article className="cmv2-calc-supuesto" data-supuesto={id}>
      <div className="cmv2-calc-supuesto-info">
        <div className="cmv2-calc-supuesto-titulo">
          <strong>{titulo}</strong>
          <Popover
            openOn="hover"
            ariaLabel={`Por qué importa ${titulo}`}
            trigger={
              <button
                type="button"
                className="cmv2-calc-porque"
                aria-label={`Información sobre ${titulo}`}
                title={`Información sobre ${titulo}`}
              >
                <CircleHelp size={15} aria-hidden="true" />
              </button>
            }
          >
            <div className="cmv2-calc-porque-pop">{popover}</div>
          </Popover>
        </div>
        <p className="cmv2-calc-supuesto-resumen">{resumen}</p>
        <div className="cmv2-calc-supuesto-controles">{controles}</div>
      </div>
      <div className="cmv2-calc-supuesto-visual">{visual}</div>
    </article>
  );
}

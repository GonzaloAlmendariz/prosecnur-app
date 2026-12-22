// La lámina del formato (revamp "formato del informe", fase 1): UNA maqueta para todos los formatos, la `lamina()` del
// prototipo aprobado. Portada, lámina de gráfico y sección salen de los datos del formato (modeloFormato.ts); no hay
// rama de dibujo por nombre de formato. `pieza` resalta una parte y atenúa el resto. Escala con su ancho (container
// queries en laminaDeFormato.css), así que sirve igual de miniatura de 56 px que de lámina grande.

import type { CSSProperties, ReactNode } from "react";
import { GraficoDeFormato } from "./GraficoDeFormato";
import type { EjemploLamina } from "./ejemploDelEstudio";
import { formatoConteo } from "../../../lib/formatoNumero";
import { esOscuro, textoBase, type AparienciaFormato, type GraficoMaqueta, type LogoFormato } from "./modeloFormato";
import "../plantillas/marcasPlantilla.css";
import "./laminaDeFormato.css";

export type PiezaFormato = "portada" | "titulo" | "logos" | "base" | "seccion" | "grafico" | "pie";
export type TipoLaminaFormato = "portada" | "grafico" | "seccion";

const LOGO: Readonly<Record<LogoFormato, string>> = {
  pulso: "/logos-estandar/pulso.png",
  pucp: "/logos-estandar/pucp.png",
  unhcr: "/logos-estandar/unhcr.png",
};
// La estrella de PULSO y de la PUCP va siempre clara: sobre oscuro no sirve pasar a blanco el emblema relleno.
const LOGO_BLANCO: Readonly<Record<LogoFormato, string>> = {
  pulso: "/logos-estandar/pulso-blanco.png",
  pucp: "/logos-estandar/pucp-blanco.png",
  unhcr: "/logos-estandar/unhcr-blanco.png",
};

/**
 * Los textos y datos del estudio (ejemploDelEstudio.ts). Lo que falta no se inventa: el título, la base o la portada sin
 * dato se dibujan como una línea tenue del color que tendrían, y el gráfico como su forma sin cifras ni rótulos.
 */
export type TextosLamina = EjemploLamina;

type Props = {
  f: AparienciaFormato;
  tipo?: TipoLaminaFormato;
  grafico?: GraficoMaqueta;
  /** Fuerza la dona (el tipo "Dona" del registro) aunque el formato dibuje torta. */
  dona?: boolean;
  /** Un título explícito (el nombre del tipo en el selector); sin él, el de la pregunta del estudio. */
  titulo?: string;
  textos?: TextosLamina;
  pieza?: PiezaFormato | null;
  pagina?: number;
  className?: string;
  /**
   * La línea bajo el título de la portada. Sin la prop, la muestra del formato ("Resultados"); en el lienzo de una lámina
   * real, la de esa lámina, y nada si no tiene (H5: la maqueta no afirma un texto que el PPT no lleva).
   */
  subtitulo?: string | null;
};

/** El logo sobre un fondo oscuro: su versión blanca. */
function Logo({ logo, sobreOscuro, className, pieza }: { logo: LogoFormato; sobreOscuro?: boolean; className: string; pieza?: Record<string, string | undefined> }) {
  return (
    <img
      className={className}
      src={(sobreOscuro ? LOGO_BLANCO : LOGO)[logo]}
      alt=""
      draggable={false}
      {...pieza}
    />
  );
}

export function LaminaDeFormato({
  f, tipo = "grafico", grafico = "categoricas", dona, titulo, textos, pieza = null, pagina = 6, className, subtitulo,
}: Props) {
  // Las escalas no tienen una batería real que leer; "Sí y No" lee una pregunta de dos opciones; el resto, la categórica.
  const pregunta = grafico === "escala" ? undefined : grafico === "sino" ? textos?.dicotomica : textos?.pregunta;
  const tituloLamina = titulo ?? pregunta?.titulo ?? (grafico === "escala" || grafico === "sino" ? null : textos?.tituloPregunta ?? null);
  const vacio = (color: string, ancho: string) => <i className="pulso-lm-vacio" style={{ background: color, width: ancho }} />;
  const L = f.lamina;
  const t = L.titulo;
  // Atributos de una pieza: la resaltada lleva su anillo y las demás se atenúan.
  const p = (id: PiezaFormato) => ({
    "data-pieza": id,
    "data-estado": pieza ? (pieza === id ? "resaltada" : "atenua") : undefined,
  });
  const cliente = L.logoCliente.logo && L.logoCliente.lugar !== "ninguno" ? L.logoCliente : null;
  const raiz = (fondo: string, hijos: ReactNode, extra?: string) => (
    <div
      className={["pulso-lm", extra, className].filter(Boolean).join(" ")}
      style={{ background: fondo, fontFamily: `${f.letra}, Helvetica, Arial, sans-serif` } as CSSProperties}
      data-formato={f.id}
      data-tipo-lamina={tipo}
      aria-hidden="true"
    >
      {hijos}
    </div>
  );

  if (tipo === "portada") {
    const P = f.portada;
    const sub = subtitulo === undefined ? "Resultados" : (subtitulo ?? "").trim();
    const oscuro = esOscuro(P.fondo);
    return raiz(P.fondo, (
      <>
        {P.logos === "arriba" && (
          <>
            <Logo logo="pulso" className="pulso-lm-pt-logo is-izq" />
            <Logo logo={cliente?.logo ?? "pucp"} className="pulso-lm-pt-logo is-der" />
          </>
        )}
        <div className="pulso-lm-pt" {...p("portada")}>
          {P.logos === "arriba" && sub && <div className="pulso-lm-pt-ante is-versal" style={{ color: P.acento }}>{sub}</div>}
          <div className={`pulso-lm-pt-titulo${P.mayus ? " is-mayus" : ""}`} style={{ color: P.titulo }}>{textos?.portada ?? vacio(P.titulo, "60%")}</div>
          {P.logos === "arriba"
            ? <div className="pulso-lm-pt-linea" style={{ background: P.acento }} />
            : sub && <div className="pulso-lm-pt-sub" style={{ color: P.acento }}>{sub}</div>}
        </div>
        {P.logos === "pie" && (
          <div className={`pulso-lm-pie${oscuro ? " is-oscuro" : ""}`} {...p("pie")}>
            <Logo logo="pulso" sobreOscuro={oscuro} className="pulso-lm-pie-logo is-izq" />
            {cliente?.logo && <Logo logo={cliente.logo} sobreOscuro={oscuro} className="pulso-lm-pie-logo is-der" />}
          </div>
        )}
      </>
    ));
  }

  const logosArriba = (
    <>
      {L.logoCasa === "arriba-der" && <Logo logo="pulso" className="pulso-lm-logo-arriba" pieza={p("logos")} />}
      {cliente?.logo && cliente.lugar === "arriba-der" && (
        <Logo logo={cliente.logo} className={`pulso-lm-logo-arriba${L.logoCasa === "arriba-der" ? " is-segundo" : ""}`} pieza={p("logos")} />
      )}
    </>
  );
  const pieComun = () => {
    const izq = L.logoCasa === "pie-izq";
    const der = !!cliente?.logo && cliente.lugar === "pie-der";
    if (!izq && !der && !L.pieLinea && !L.pagina) return null;
    return (
      <div className={`pulso-lm-pie${L.pieLinea ? "" : " is-sin-linea"}`} {...(izq || der || L.pieLinea ? p("logos") : {})}>
        {izq && <Logo logo="pulso" className="pulso-lm-pie-logo is-izq" />}
        {der && cliente?.logo && <Logo logo={cliente.logo} className="pulso-lm-pie-logo is-der" />}
        {L.pagina && <span className="pulso-lm-num">{pagina}</span>}
      </div>
    );
  };

  if (tipo === "seccion") {
    const S = f.seccion;
    const bandaOscura = esOscuro(S.color);
    return raiz(L.fondo, (
      <>
        {logosArriba}
        {S.estilo === "ilustracion" && (
          <>
            {/* La ilustración del layout es una curva en la esquina inferior derecha (dos tonos del color de sección),
                como sale en el PowerPoint; antes eran nueve cajas huecas en fila que se leían como letras sin fuente. */}
            <div className="pulso-lm-sec-ilus" aria-hidden="true" style={{ color: S.color }}><i /><i /></div>
            <div className="pulso-lm-sec-pts" style={{ borderColor: S.acento }} />
          </>
        )}
        <div className={`pulso-lm-sec is-${S.estilo}`} {...p("seccion")}>
          {S.estilo === "ilustracion" && <div className="pulso-lm-sec-ante is-versal" style={{ color: S.acento }}>Capítulo 1</div>}
          <div className="pulso-lm-sec-titulo" style={{ color: S.color, borderLeftColor: S.color }}>{textos?.seccion ?? vacio(S.color, "70%")}</div>
        </div>
        {S.bandaPie ? (
          <div className="pulso-lm-pie is-banda" style={{ background: S.color }} {...p("pie")}>
            <Logo logo="pulso" sobreOscuro={bandaOscura} className="pulso-lm-pie-logo is-izq" />
            {cliente?.logo && <Logo logo={cliente.logo} sobreOscuro={bandaOscura} className="pulso-lm-pie-logo is-der" />}
          </div>
        ) : pieComun()}
      </>
    ));
  }

  const conLogoArriba = L.logoCasa === "arriba-der" || cliente?.lugar === "arriba-der";
  return raiz(L.fondo, (
    <>
      {logosArriba}
      <div
        className={`pulso-lm-titulo${t.barra ? " is-con-barra" : ""}${t.mayus ? " is-mayus" : ""}${conLogoArriba ? " is-con-logo" : ""}`}
        style={{ color: t.color, fontWeight: t.negrita ? 700 : 400, borderLeftColor: t.barra ?? undefined }}
        {...p("titulo")}
      >
        {tituloLamina ?? vacio(t.color, "60%")}
      </div>
      <div className="pulso-lm-graf" {...p("grafico")}>
        <GraficoDeFormato f={f} grafico={grafico} dona={dona} datos={pregunta?.barras} />
      </div>
      <div className={`pulso-lm-base is-${L.base.lugar}${L.base.modelo === "corto" ? " is-corta" : ""}`}
        style={L.base.modelo === "corto" ? { color: f.graf.cifras } : undefined} {...p("base")}>
        {pregunta ? textoBase(f, formatoConteo(pregunta.n)) : vacio(L.base.modelo === "corto" ? f.graf.cifras : "var(--plantilla-marca-lamina-texto)", "12cqw")}
      </div>
      {pieComun()}
    </>
  ));
}

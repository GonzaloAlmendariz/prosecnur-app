/**
 * Formas de la portada, el separador y el cierre (`modelo/formasDeRecorrido.ts`): cinco composiciones además de la
 * clásica, que dibujan `Portada.tsx`, `Separador.tsx` y `Cierre.tsx`. Cada forma reordena las mismas piezas (marca,
 * ceja, titular, bajada, datos del estudio, número de la sección, ficha técnica); el estilo y la paleta las pintan.
 * Hoja: `vista/aperturas.css`.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { creditosDeLaPortada } from "../../modelo/creditosDeRecorrido";
import { seccionesDelRecorrido, type FormaRecorrido } from "../../modelo/formasDeRecorrido";
import { dosCifras, numeroDeSeparador, titularesDeLaSeccion } from "../../modelo/maquetas";
import { Apoyo, Marca, Pie, RanuraDeFicha, titularDibujado, type MaquetaProps } from "./comun";
import { LogoDelEstudio } from "../../lector/publicado/logos/LogoDelEstudio";

type Dato = [string, string];


const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

/** La fecha de la portada como la escriben los informes de Pulso: "Diciembre, 2026". */
export function fechaDePortada(d: Date = new Date()): string {
  return `${MESES[d.getMonth()]}, ${d.getFullYear()}`;
}

/**
 * Lo que dice toda portada (pedido de Gonzalo del 2026-12-18): el titular, quién la elaboró, por encargo de quién, la
 * fecha y los logos. Los casos, el ámbito y el campo van en la ficha técnica y al pie de los gráficos, no aquí.
 */
export function piezasDePortada(p: MaquetaProps) {
  const titular = titularDibujado(p.paso, p.tablero, p.recorrido);
  const nombre = p.recorrido.nombre.trim();
  const ceja = nombre && nombre !== titular.trim() ? nombre : "";
  const { elaborado_por: por, por_encargo_de: para } = creditosDeLaPortada(p.recorrido, p.tablero);
  const creditos: Dato[] = [];
  if (por) creditos.push(["Elaborado por", por]);
  if (para) creditos.push(["Por encargo de", para]);
  return { titular, ceja, creditos, por, para, fecha: fechaDePortada() };
}

function Datos({ datos, clase = "" }: { datos: readonly Dato[]; clase?: string }) {
  if (!datos.length) return null;
  return (
    <dl className={`tb-lam-datos ${clase}`} data-parte="1">
      {datos.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Los logos del estudio en la portada y el cierre de una forma: todos los de la identidad, en su lugar reservado. Sin
 * imagen, el escenario del editor muestra el lugar; al presentar no queda hueco. Con el patrón "ninguno", nada.
 */
/** Si la portada o el cierre dibujan algo en el lugar de los logos: imágenes o, en el editor, el lugar vacío. */
export function hayLogosDeApertura(p: MaquetaProps): boolean {
  if (p.recorrido.patron.logo === "ninguno") return false;
  return p.modo === "escenario" || p.tablero.identidad.logos.some((l) => p.imagenes?.[l.id]);
}

export function LogosDeApertura({ p, clase = "" }: { p: MaquetaProps; clase?: string }) {
  if (p.recorrido.patron.logo === "ninguno") return null;
  const logos = p.tablero.identidad.logos.map((l) => ({ ...l, src: p.imagenes?.[l.id] })).filter((l) => l.src);
  if (!logos.length) {
    return p.modo === "escenario" ? (
      <span className={`tb-lam-logos is-lugar ${clase}`} aria-label="Lugar de los logos">
        <span aria-hidden="true" className="tb-lam-logo-forma" />
        <b>Logos</b>
      </span>
    ) : null;
  }
  return (
    <span className={`tb-lam-logos ${clase}`} data-parte="1">
      {logos.map((l) => <LogoDelEstudio key={l.id} src={l.src} alt={l.alt || "Logo del estudio"} />)}
    </span>
  );
}

function Indice({ p, actual, clase }: { p: MaquetaProps; actual?: string; clase: string }) {
  const secciones = seccionesDelRecorrido(p.recorrido.pasos);
  if (!secciones.length) return null;
  return (
    <ol className={`tb-lam-indice ${clase}`} data-parte="2">
      {secciones.map((s, i) => (
        <li key={s.id} aria-current={s.id === actual ? "step" : undefined}>
          <b>{dosCifras(i + 1)}</b>
          <span>{s.titular || `Sección ${i + 1}`}</span>
        </li>
      ))}
    </ol>
  );
}

// --- Portada ------------------------------------------------------------------------------

export function PortadaConForma({ p, forma }: { p: MaquetaProps; forma: Exclude<FormaRecorrido, "clasica"> }) {
  const { titular, ceja, creditos, por, para, fecha } = piezasDePortada(p);
  const logos = <LogosDeApertura p={p} />;
  const cabeza = (
    <>
      {ceja ? <span className="tb-lam-ceja" data-parte="1">{ceja}</span> : null}
      {titular ? <h2 className="tb-lam-titular is-portada" data-parte="1">{titular}</h2> : null}
      <Apoyo texto={p.paso.apoyo} clase="is-portada" parte={1} />
    </>
  );
  const fechaDibujada = <span className="tb-lam-ap-fecha" data-parte="1">{fecha}</span>;

  if (forma === "institucional") {
    // La portada de los informes finales de Pulso PUCP: logos grandes en las esquinas de arriba, titular en
    // mayúsculas al centro, un filete debajo, la bajada en negrita, "Por encargo de" y la fecha a la derecha.
    return (
      <div className="tb-lam-ap is-portada" data-forma-de="institucional">
        <div className="tb-lam-ap-franja">{logos}</div>
        <div className="tb-lam-ap-txt">
          {titular ? <h2 className="tb-lam-titular is-portada" data-parte="1">{titular}</h2> : null}
          <span className="tb-lam-ap-filete" aria-hidden="true" />
          <Apoyo texto={p.paso.apoyo} clase="is-portada" parte={1} />
          <span className="tb-lam-ap-encargo" data-parte="1">
            {para ? <span>Por encargo de {para}</span> : null}
            {por ? <span>Elaborado por {por}</span> : null}
          </span>
        </div>
        {fechaDibujada}
      </div>
    );
  }
  if (forma === "centrada") {
    return (
      <div className="tb-lam-ap is-portada" data-forma-de="centrada">
        {logos}
        <Marca />
        {cabeza}
        <Datos datos={creditos} clase="is-fila" />
        {fechaDibujada}
      </div>
    );
  }
  if (forma === "bloque") {
    // El panel de color lleva los logos en blanco; el texto, el titular y los créditos.
    return (
      <div className="tb-lam-ap is-portada" data-forma-de="bloque">
        <div className="tb-lam-ap-panel" data-parte="1">
          <Marca />
          <LogosDeApertura p={p} clase="is-panel" />
        </div>
        <div className="tb-lam-ap-txt">
          {cabeza}
          <Datos datos={creditos} />
          {fechaDibujada}
        </div>
      </div>
    );
  }
  if (forma === "indice") {
    const hay = seccionesDelRecorrido(p.recorrido.pasos).length > 0;
    return (
      <div className="tb-lam-ap is-portada" data-forma-de="indice">
        <div className="tb-lam-ap-txt">
          {logos}
          <Marca />
          {cabeza}
          <Datos datos={creditos} />
          {fechaDibujada}
        </div>
        {hay ? (
          <div className="tb-lam-ap-lado">
            <span className="tb-lam-ceja" data-parte="2">Contenido</span>
            <Indice p={p} clase="is-portada" />
          </div>
        ) : null}
      </div>
    );
  }
  if (forma === "cifras") {
    // Casillas: quién la elaboró, para quién y cuándo, cada uno con su filete.
    const casillas: Dato[] = [...creditos, ["Fecha", fecha]];
    return (
      <div className="tb-lam-ap is-portada" data-forma-de="cifras">
        <div className="tb-lam-ap-txt">
          {logos}
          <Marca />
          {cabeza}
        </div>
        <dl className="tb-lam-casillas" data-parte="2">
          {casillas.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }
  // revista
  return (
    <div className="tb-lam-ap is-portada" data-forma-de="revista">
      <div className="tb-lam-ap-franja" data-parte="1">
        {ceja ? <span className="tb-lam-ceja">{ceja}</span> : <Marca />}
        {logos}
      </div>
      <div className="tb-lam-ap-txt">
        {titular ? <h2 className="tb-lam-titular is-portada" data-parte="1">{titular}</h2> : null}
        <Apoyo texto={p.paso.apoyo} clase="is-portada" parte={1} />
        <Datos datos={[...creditos, ["Fecha", fecha]]} clase="is-fila" />
      </div>
    </div>
  );
}

// --- Separador ----------------------------------------------------------------------------

export function SeparadorConForma({ p, forma }: { p: MaquetaProps; forma: Exclude<FormaRecorrido, "clasica"> }) {
  const { n, de } = numeroDeSeparador(p.recorrido.pasos, p.paso.id);
  const siguen = titularesDeLaSeccion(p.recorrido.pasos, p.paso.id);
  const titular = titularDibujado(p.paso, p.tablero);
  const ceja = <span className="tb-lam-ceja" data-parte="1">{n ? `Sección ${n} de ${de}` : "Sección"}</span>;
  const tit = titular ? <h2 className="tb-lam-titular is-sep" data-parte="1">{titular}</h2> : null;
  const apoyo = <Apoyo texto={p.paso.apoyo} clase="is-sep" parte={1} />;
  const lista = siguen.length ? (
    <ol className="tb-lam-sep-lista" data-parte="2">
      {siguen.map((t, i) => <li key={`${i}-${t}`}>{t}</li>)}
    </ol>
  ) : null;
  const numero = n ? <span className="tb-lam-ap-num" aria-hidden="true">{dosCifras(n)}</span> : null;

  let cuerpo;
  if (forma === "institucional") {
    // El separador de los informes finales: el número grande en el secundario, una raya vertical y el titular en
    // mayúsculas, entre dos líneas de puntos.
    cuerpo = (
      <div className="tb-lam-ap-txt">
        <span className="tb-lam-ceja tb-lam-solo-lector" data-parte="1">{n ? `Sección ${n} de ${de}` : "Sección"}</span>
        <div className="tb-lam-ap-sep-fila" data-parte="1">
          {n ? <span className="tb-lam-ap-num" aria-hidden="true">{n}</span> : null}
          {tit}
        </div>
        {apoyo}
      </div>
    );
  } else if (forma === "bloque") {
    cuerpo = (
      <>
        <div className="tb-lam-ap-panel" data-parte="1">
          {numero}
          {ceja}
        </div>
        <div className="tb-lam-ap-txt">
          {tit}
          {apoyo}
          {lista}
        </div>
      </>
    );
  } else if (forma === "indice") {
    cuerpo = (
      <>
        <div className="tb-lam-ap-txt">
          {ceja}
          {tit}
          {apoyo}
        </div>
        <div className="tb-lam-ap-lado">
          <Indice p={p} actual={p.paso.id} clase="is-sep" />
        </div>
      </>
    );
  } else if (forma === "cifras") {
    cuerpo = (
      <>
        {de ? (
          <ol className="tb-lam-avance" data-parte="1" aria-label={`Sección ${n} de ${de}`}>
            {Array.from({ length: de }, (_, i) => (
              <li key={i} data-estado={i + 1 < n ? "hecha" : i + 1 === n ? "actual" : undefined}>
                <b>{dosCifras(i + 1)}</b>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="tb-lam-ap-txt">
          {numero}
          {tit}
          {apoyo}
          {lista}
        </div>
      </>
    );
  } else {
    // centrada y revista: el número en el flujo (centrada) o de fondo (revista), la misma secuencia.
    cuerpo = (
      <>
        {numero}
        <div className="tb-lam-ap-txt">
          {ceja}
          {tit}
          {apoyo}
          {lista}
        </div>
      </>
    );
  }
  return (
    <>
      <div className="tb-lam-ap is-sep" data-forma-de={forma}>
        {cuerpo}
      </div>
      <Pie p={p} />
    </>
  );
}

// --- Cierre -------------------------------------------------------------------------------

export function CierreConForma({ p, forma }: { p: MaquetaProps; forma: Exclude<FormaRecorrido, "clasica"> }) {
  // En la institucional los logos cierran al pie, como la contraportada del PPT; en la de bloque, fuera del panel de color.
  const logosAlPie = forma === "institucional" || forma === "bloque";
  return (
    <>
      <div className="tb-lam-cierre" data-forma-de={forma}>
        <div className="tb-lam-cierre-txt" data-parte="1">
          <Marca />
          <h2 className="tb-lam-titular is-cierre">{titularDibujado(p.paso, p.tablero)}</h2>
          <Apoyo texto={p.paso.apoyo} parte={1} />
          {forma === "indice" ? <Indice p={p} clase="is-cierre" /> : null}
          {logosAlPie ? null : <LogosDeApertura p={p} clase="is-cierre" />}
        </div>
        <RanuraDeFicha p={p} clase="is-ficha" />
        {logosAlPie ? <LogosDeApertura p={p} clase="is-contraportada" /> : null}
      </div>
      <Pie p={p} />
    </>
  );
}

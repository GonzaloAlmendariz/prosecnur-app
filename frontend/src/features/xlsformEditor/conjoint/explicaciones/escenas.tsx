// Escenas de "Cómo funciona" (patrón aprobado por Gonzalo el 2026-12-02 sobre Lista). Dos carriles fijos, uno por
// grupo o perfil; cada paso agrega algo en su sitio y nada salta de lugar. En los dos últimos pasos las tarjetas se
// retiran y la zona de abajo muestra el resultado: dos barras con su diferencia o una tarjeta ancha.

import type { ReactNode } from "react";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import type { TipoExperimento } from "./guiones";

type Tono = "neutro" | "acento";

/** ¿Se ve en este paso? */
const en = (paso: number, desde: number, hasta = 99) => paso >= desde && paso <= hasta;

function Carril({ titulo, tono, children }: { titulo: string; tono: Tono; children: ReactNode }) {
  return (
    <div className={`xfx-cf-carril is-${tono}`}>
      <h5>{titulo}</h5>
      {children}
    </div>
  );
}

function Puntos({ n = 8 }: { n?: number }) {
  return (
    <div className="xfx-cf-puntos" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <i key={i} style={{ transitionDelay: `${(i % 8) * 40}ms` }} />)}
    </div>
  );
}

function Tarjeta({ lineas, resaltar = [], visible, numerada = true }: { lineas: string[]; resaltar?: number[]; visible: boolean; numerada?: boolean }) {
  const Lista = numerada ? "ol" : "ul";
  return (
    <div className={`xfx-cf-tarjeta${visible ? " is-on" : ""}`}>
      <Lista>
        {lineas.map((l, i) => <li key={i} className={resaltar.includes(i) ? "is-resaltada" : undefined}>{l}</li>)}
      </Lista>
    </div>
  );
}

function Chip({ texto, valor, visible }: { texto: string; valor?: string; visible: boolean }) {
  return <span className={`xfx-cf-chip${visible ? " is-on" : ""}`}>{texto}{valor ? <b>{valor}</b> : null}</span>;
}

/** Alto de la barra más alta, en px. */
const ALTO = 170;

/**
 * Dos barras alineadas con los carriles. Con `diferencia`, la segunda marca el tramo que la separa de la primera
 * (lleno si es mayor, punteado si es menor) y una línea a la altura de la primera.
 */
function Barras({ valores, max, cifras, etiquetas, diferencia, visible, conDiferencia }: {
  valores: [number, number];
  max: number;
  cifras: [string, string];
  etiquetas: [string, string];
  diferencia: string;
  visible: boolean;
  conDiferencia: boolean;
}) {
  const [h1, h2] = valores.map((v) => Math.round((v / max) * ALTO)) as [number, number];
  const base = Math.min(h1, h2);
  return (
    <div className={`xfx-cf-zona${visible ? " is-on" : ""}${conDiferencia ? " con-diferencia" : ""}`} aria-hidden={!visible}>
      {[0, 1].map((k) => {
        const h = k === 0 ? h1 : h2;
        return (
          <div key={k} className={`xfx-cf-barra is-${k === 0 ? "neutro" : "acento"}`}>
            <span className="xfx-cf-barra__cifra" style={{ bottom: (conDiferencia ? Math.max(h, h1) : h) + 6 }}>{cifras[k]}</span>
            {k === 1 && h2 !== h1 ? (
              <span className={`xfx-cf-barra__tramo ${h2 > h1 ? "es-mas" : "es-menos"}`} style={{ bottom: base, height: Math.abs(h2 - h1) }} />
            ) : null}
            <span className="xfx-cf-barra__cuerpo" style={{ height: k === 1 ? base : h }} />
            <em>{etiquetas[k]}</em>
          </div>
        );
      })}
      <span className="xfx-cf-linea" style={{ bottom: h1 }} />
      <span className="xfx-cf-diferencia" style={{ bottom: base + Math.abs(h2 - h1) / 2 - 12 }}>{diferencia}</span>
    </div>
  );
}

function Ancha({ visible, children }: { visible: boolean; children: ReactNode }) {
  return <div className={`xfx-cf-zona xfx-cf-ancha${visible ? " is-on" : ""}`} aria-hidden={!visible}>{children}</div>;
}

/** Las tarjetas y respuestas de los pasos 1 a 3; el resultado de los pasos 4 y 5. */
function DosGrupos(p: {
  paso: number;
  titulos: [string, string];
  /** Tarjetas desde el paso `desdeTarjeta` (por defecto el 2). */
  tarjetas: [{ lineas: string[]; resaltar?: number[] }, { lineas: string[]; resaltar?: number[] }];
  desdeTarjeta?: number;
  numerada?: boolean;
  respuestas: [string, string];
  rotuloRespuesta?: string;
  valores: [number, number];
  max: number;
  cifras: [string, string];
  etiquetas: [string, string];
  diferencia: string;
  titulosFinales?: [string, string];
}) {
  const desde = p.desdeTarjeta ?? 1;
  const titulos = p.titulosFinales && p.paso >= 3 ? p.titulosFinales : p.titulos;
  return (
    <>
      <div className="xfx-cf-carriles">
        {[0, 1].map((k) => (
          <Carril key={k} titulo={titulos[k]!} tono={k === 0 ? "neutro" : "acento"}>
            <Puntos />
            <Tarjeta lineas={p.tarjetas[k]!.lineas} resaltar={p.tarjetas[k]!.resaltar} numerada={p.numerada} visible={en(p.paso, desde, 2)} />
            <Chip texto={p.rotuloRespuesta ?? "Responde"} valor={p.respuestas[k]} visible={en(p.paso, 2, 2)} />
          </Carril>
        ))}
      </div>
      <Barras valores={p.valores} max={p.max} cifras={p.cifras} etiquetas={p.etiquetas} diferencia={p.diferencia} visible={en(p.paso, 3)} conDiferencia={en(p.paso, 4)} />
    </>
  );
}

type FilaConteo = { item: string; mas: number; menos: number; salio: number; puntaje: string };
const CONTEO: FilaConteo[] = [
  { item: "Precio", mas: 6, menos: 0, salio: 10, puntaje: "+0.6" },
  { item: "Calidad", mas: 4, menos: 1, salio: 10, puntaje: "+0.3" },
  { item: "Garantía", mas: 1, menos: 3, salio: 10, puntaje: "−0.2" },
  { item: "Marca", mas: 0, menos: 5, salio: 10, puntaje: "−0.5" },
];
const COLUMNAS_CONTEO: PulsoTableColumna<FilaConteo>[] = [
  { id: "item", encabezado: "Ítem", ancho: 120, celda: (f) => f.item },
  { id: "mas", encabezado: "Más", ancho: 64, tipo: "cifra", celda: (f) => f.mas },
  { id: "menos", encabezado: "Menos", ancho: 64, tipo: "cifra", celda: (f) => f.menos },
  { id: "salio", encabezado: "Salió", ancho: 64, tipo: "cifra", celda: (f) => f.salio },
];
const COLUMNA_PUNTAJE: PulsoTableColumna<FilaConteo> = { id: "puntaje", encabezado: "Puntaje", ancho: 80, tipo: "cifra", celda: (f) => <b>{f.puntaje}</b> };

const LISTA_COMUN = ["Leí un libro el último mes", "Uso transporte público", "Hice deporte esta semana", "Voté en la última elección"];

export const ESCENAS: Record<TipoExperimento, (paso: number) => ReactNode> = {
  lista: (paso) => (
    <DosGrupos
      paso={paso}
      titulos={["Control", "Tratamiento"]}
      tarjetas={[{ lineas: LISTA_COMUN }, { lineas: [...LISTA_COMUN, "Ofrecí dinero a un funcionario"], resaltar: [4] }]}
      respuestas={["2", "3"]}
      valores={[2.1, 2.4]}
      max={2.6}
      cifras={["2.1", "2.4"]}
      etiquetas={["Promedio", "Promedio"]}
      diferencia="0.3 = 30 %"
    />
  ),
  tratamiento: (paso) => (
    <DosGrupos
      paso={paso}
      titulos={["Control", "Tratamiento"]}
      tarjetas={[{ lineas: ["Sin nota"] }, { lineas: ["Nota: el programa cuesta S/ 2 000 millones al año."], resaltar: [0] }]}
      numerada={false}
      rotuloRespuesta="¿Apoya el programa?"
      respuestas={["Sí", "No"]}
      valores={[58, 44]}
      max={70}
      cifras={["58 %", "44 %"]}
      etiquetas={["Apoya", "Apoya"]}
      diferencia="−14 puntos"
    />
  ),
  respaldo: (paso) => (
    <DosGrupos
      paso={paso}
      titulos={["Control", "Tratamiento"]}
      tarjetas={[{ lineas: ["Programa de vivienda para jóvenes."] }, { lineas: ["Programa de vivienda para jóvenes, que respalda un gremio empresarial."], resaltar: [0] }]}
      numerada={false}
      rotuloRespuesta="Apoyo, de 1 a 5:"
      respuestas={["3", "4"]}
      valores={[3.1, 3.6]}
      max={4.2}
      cifras={["3.1", "3.6"]}
      etiquetas={["Promedio", "Promedio"]}
      diferencia="+0.5"
    />
  ),
  versiones: (paso) => (
    <DosGrupos
      paso={paso}
      titulos={["Versión A", "Versión B"]}
      tarjetas={[{ lineas: ["¿Está de acuerdo con subir el impuesto?"] }, { lineas: ["Para financiar hospitales, ¿está de acuerdo con subir el impuesto?"], resaltar: [0] }]}
      numerada={false}
      rotuloRespuesta="Responde"
      respuestas={["De acuerdo", "De acuerdo"]}
      valores={[48, 57]}
      max={66}
      cifras={["48 %", "57 %"]}
      etiquetas={["De acuerdo", "De acuerdo"]}
      diferencia="+9 puntos"
    />
  ),
  vinetas: (paso) => (
    <DosGrupos
      paso={paso}
      desdeTarjeta={0}
      titulos={["Un encuestado", "Otro encuestado"]}
      tarjetas={[
        { lineas: ["María, 34 años, pide S/ 5 000 para su negocio."], resaltar: paso >= 1 ? [0] : [] },
        { lineas: ["Jorge, 34 años, pide S/ 5 000 para su negocio."], resaltar: paso >= 1 ? [0] : [] },
      ]}
      numerada={false}
      rotuloRespuesta="Califica"
      respuestas={["7", "6"]}
      valores={[6.8, 6.1]}
      max={8}
      cifras={["6.8", "6.1"]}
      etiquetas={["Pide una mujer", "Pide un hombre"]}
      diferencia="0.7"
      titulosFinales={["Mujer", "Hombre"]}
    />
  ),
  pares: (paso) => (
    <DosGrupos
      paso={paso}
      desdeTarjeta={0}
      titulos={["Perfil A", "Perfil B"]}
      tarjetas={[
        { lineas: ["Precio: S/ 20", "Tamaño: grande", "Marca: Norte"], resaltar: paso === 1 ? [0, 1, 2] : [] },
        { lineas: ["Precio: S/ 30", "Tamaño: chico", "Marca: Sur"], resaltar: paso === 1 ? [0, 1, 2] : [] },
      ]}
      numerada={false}
      rotuloRespuesta=""
      respuestas={["Elegido", "No elegido"]}
      valores={[64, 36]}
      max={74}
      cifras={["64 %", "36 %"]}
      etiquetas={["Gana con S/ 20", "Gana con S/ 30"]}
      diferencia="28 puntos"
      titulosFinales={["S/ 20", "S/ 30"]}
    />
  ),
  orden: (paso) => (
    <DosGrupos
      paso={paso}
      desdeTarjeta={0}
      titulos={["Un encuestado", "Otro encuestado"]}
      tarjetas={[
        { lineas: ["Seguridad", "Empleo", "Salud"], resaltar: [0] },
        { lineas: paso === 0 ? ["Seguridad", "Empleo", "Salud"] : ["Salud", "Empleo", "Seguridad"], resaltar: [paso === 0 ? 0 : 2] },
      ]}
      rotuloRespuesta="Responde las tres"
      respuestas={["", ""]}
      valores={[62, 54]}
      max={72}
      cifras={["62 %", "54 %"]}
      etiquetas={["Seguridad primera", "Seguridad después"]}
      diferencia="−8 puntos"
    />
  ),
  maxdiff: (paso) => (
    <>
      <div className="xfx-cf-carriles">
        {[0, 1].map((k) => (
          <Carril key={k} titulo={`Pantalla ${k + 1}`} tono={k === 0 ? "neutro" : "acento"}>
            <Puntos n={paso === 0 ? 8 : 4} />
            <Tarjeta
              numerada={false}
              lineas={k === 0 ? ["Precio", "Calidad", "Rapidez", "Marca"] : ["Atención", "Precio", "Garantía", "Cercanía"]}
              resaltar={paso >= 2 ? (k === 0 ? [0, 3] : [1, 2]) : []}
              visible={en(paso, 1, 2)}
            />
            <Chip texto={k === 0 ? "Más: Precio. Menos: Marca" : "Más: Precio. Menos: Garantía"} visible={en(paso, 2, 2)} />
          </Carril>
        ))}
      </div>
      <Ancha visible={en(paso, 3)}>
        <PulsoTable
          ariaLabel="Conteo por ítem"
          densidad="compacta"
          columnas={paso >= 4 ? [...COLUMNAS_CONTEO, COLUMNA_PUNTAJE] : COLUMNAS_CONTEO}
          filas={CONTEO}
          idDeFila={(f) => f.item}
        />
      </Ancha>
    </>
  ),
  aleatorizada: (paso) => (
    <>
      <div className="xfx-cf-carriles">
        {[0, 1].map((k) => (
          <Carril key={k} titulo={paso === 0 ? (k === 0 ? "Encuestado" : "Pregunta") : k === 0 ? "Cara" : "Sello"} tono={k === 0 ? "neutro" : "acento"}>
            <Puntos n={paso === 0 ? 0 : 8} />
            <Tarjeta
              numerada={false}
              lineas={paso === 0 ? [k === 0 ? "Responde a solas, con una moneda." : "¿Alguna vez ofreció dinero a un funcionario?"] : [k === 0 ? "Responde la verdad: Sí o No." : "Responde \"Sí\"."]}
              resaltar={paso >= 2 ? [0] : []}
              visible={paso === 0 || en(paso, 2, 3)}
            />
            <Chip texto="En la base:" valor={k === 0 ? "Sí o No" : "Sí"} visible={en(paso, 3, 3)} />
          </Carril>
        ))}
      </div>
      <Ancha visible={en(paso, 4)}>
        <div className="xfx-cf-suma">
          <span className="xfx-cf-suma__barra">
            <i className="is-acento" style={{ width: "50%" }}>50 % por sello</i>
            <i className="is-neutro" style={{ width: "10%" }}>10 %</i>
          </span>
          <p>60 % dijo Sí. Sin los 50 del sello quedan 10, que vienen de la mitad que respondió la verdad: 10 ÷ 50 = <b>20 %</b>.</p>
        </div>
      </Ancha>
    </>
  ),
};

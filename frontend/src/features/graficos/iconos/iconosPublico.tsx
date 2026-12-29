// Íconos de los gráficos por público y por opción, en el lienzo de 24 de iconosGrafico.tsx.

import { Acento, Bloque, Trazo } from "./rasgosLamina";

const celda = (x: number, y: number, tono: "lleno" | "apoyo" | "pleno", lado = 4.5) => <Bloque key={`${x}-${y}`} x={x} y={y} w={lado} h={lado} tono={tono} />;

export const ICONOS_PUBLICO: Readonly<Record<string, () => JSX.Element>> = {
  // Dos columnas de barras, una por público.
  p_opciones_publico: () => (
    <>
      <Trazo d="M3 3.75V20.25M13.5 3.75V20.25" />
      <Acento><Bloque x={4.5} y={4.5} w={7.5} h={3.75} tono="pleno" /><Bloque x={15} y={4.5} w={6} h={3.75} tono="pleno" /></Acento>
      <Bloque x={4.5} y={10.125} w={4.5} h={3.75} /><Bloque x={15} y={10.125} w={4.5} h={3.75} />
      <Bloque x={4.5} y={15.75} w={2.25} h={3.75} /><Bloque x={15} y={15.75} w={3} h={3.75} />
    </>
  ),
  // Dos grupos de barras, cada uno con su llave.
  p_opciones_tipo: () => (
    <>
      <Trazo d="M3.75 3.75V11.25M3.75 14.25V20.25" />
      <Acento><Bloque x={6.75} y={3.75} w={14.25} h={3} tono="pleno" /></Acento>
      <Bloque x={6.75} y={8.25} w={9.75} h={3} />
      <Bloque x={6.75} y={14.25} w={11.25} h={2.625} /><Bloque x={6.75} y={17.625} w={6} h={2.625} />
    </>
  ),
  // Barras completas de tres tramos y un corchete que reúne.
  p_tipos_respuesta: () => (
    <>
      <Acento>{[4.5, 10.5, 16.5].map((y, i) => <Bloque key={y} x={3} y={y} w={[8, 5, 9.5][i]} h={3.75} tono="pleno" />)}</Acento>
      {[4.5, 10.5, 16.5].map((y, i) => (
        <g key={y}>
          <Bloque x={[11.5, 8.5, 13][i]} y={y} w={[5, 7.5, 4][i]} h={3.75} />
          <Bloque x={[17, 16.5, 17.5][i]} y={y} w={[4, 4.5, 3.5][i]} h={3.75} tono="apoyo" />
        </g>
      ))}
    </>
  ),
  // Barras de largo distinto, partidas por frecuencia.
  p_opcion_frecuencia: () => (
    <>
      <Trazo d="M3.75 3.75V20.25" />
      <Acento>{[[4.5, 8.25], [10.125, 5.25], [15.75, 3]].map(([y, w]) => <Bloque key={y} x={5.25} y={y} w={w} h={3.75} tono="pleno" />)}</Acento>
      <Bloque x={14} y={4.5} w={6} h={3.75} /><Bloque x={11} y={10.125} w={4.5} h={3.75} /><Bloque x={8.75} y={15.75} w={2.25} h={3.75} />
    </>
  ),
  // Primer puesto en el acento, por columna.
  p_puestos: () => (
    <>
      <Trazo d="M3 6.75H6M3 12.75H6M3 18.75H6" />
      <Acento>{celda(8.25, 4.5, "pleno")}{celda(14.25, 10.5, "pleno")}</Acento>
      {celda(14.25, 4.5, "lleno")}{celda(8.25, 10.5, "lleno")}{celda(8.25, 16.5, "apoyo")}{celda(14.25, 16.5, "apoyo")}
      <Trazo d="M20.25 4.5V9M20.25 10.5V15M20.25 16.5V21" />
    </>
  ),
  // Barras a los dos lados de la línea del total.
  p_diferencias_total: () => (
    <>
      <Trazo d="M12 3V21" />
      <Acento><Bloque x={13.5} y={4.5} w={7.5} h={3.75} tono="pleno" /><Bloque x={13.5} y={15.75} w={4.5} h={3.75} tono="pleno" /></Acento>
      <Bloque x={5.25} y={10.125} w={5.25} h={3.75} />
    </>
  ),
  // Cuadrícula con la diagonal vacía.
  p_opciones_juntas: () => (
    <>
      <Acento>{celda(9.75, 3.75, "pleno")}{celda(3.75, 9.75, "pleno")}</Acento>
      {celda(15.75, 3.75, "apoyo")}{celda(15.75, 9.75, "lleno")}{celda(3.75, 15.75, "apoyo")}{celda(9.75, 15.75, "lleno")}
      <Trazo d="M4.5 4.5L7.5 7.5M10.5 10.5L13.5 13.5M16.5 16.5L19.5 19.5" />
    </>
  ),
  // Públicos en dos estamentos, separados por una línea.
  p_casos_publico: () => (
    <>
      <Acento><Bloque x={3.75} y={3.75} w={16.5} h={3.75} tono="pleno" /></Acento>
      <Bloque x={3.75} y={8.625} w={9} h={3} />
      <Trazo d="M3 14.25H21" />
      <Bloque x={3.75} y={16.875} w={12} h={3} />
    </>
  ),
};

// Cada prueba empieza con la fila de lecturas del motor vacía: un pedido simulado que nunca responde ocuparía un lugar
// en las pruebas siguientes del mismo archivo.
import { beforeEach } from "vitest";
import { vaciarCola } from "./api/colaDeLecturas";

beforeEach(vaciarCola);

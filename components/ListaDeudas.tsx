"use client";

import { useState } from "react";
import { actualizarItem, crearItem, eliminarItem, fetchItems, reordenarColumna, type Item } from "@/lib/api-client";
import { usePoll } from "@/lib/use-poll";
import NombreEditable from "./NombreEditable";
import FechaEditable from "./FechaEditable";
import ListaOrdenable, { AsaArrastre, FilaOrdenable } from "./ListaOrdenable";
import ColumnaDesplegable from "./ColumnaDesplegable";

function euros(n: number) {
  return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

function hoy() {
  return new Date().toISOString().slice(0, 10);
}

// Lista personal de deudas (solo la ve quien la crea). "Me deben" y "Debo"
// son dos columnas separadas por la dirección de la deuda; dentro de cada
// una, tocar el item marca la deuda como pagada (se tacha) sin necesidad de
// borrarla, y el total de arriba solo suma lo pendiente.
export default function ListaDeudas() {
  const { items, setItems, reload } = usePoll<Item>(() => fetchItems("DEUDA"));
  const [texto, setTexto] = useState("");
  const [importe, setImporte] = useState("");
  const [meDeben, setMeDeben] = useState(true);
  const [fecha, setFecha] = useState(hoy());
  const [enviando, setEnviando] = useState(false);

  const meDebenItems = items.filter((i) => i.meDeben === true).sort((a, b) => a.orden - b.orden);
  const deboItems = items.filter((i) => i.meDeben === false).sort((a, b) => a.orden - b.orden);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const valorTexto = texto.trim();
    const valorImporte = Number(importe.replace(",", "."));
    if (!valorTexto || !Number.isFinite(valorImporte) || valorImporte <= 0 || enviando) return;
    setEnviando(true);
    setTexto("");
    setImporte("");
    try {
      const nuevo = await crearItem("DEUDA", valorTexto, { importe: valorImporte, meDeben, fecha });
      setItems((prev) => [...prev, nuevo]);
      setFecha(hoy());
    } finally {
      setEnviando(false);
    }
  }

  async function cambiarFecha(item: Item, nuevaFecha: string | null) {
    if (!nuevaFecha) return;
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, fecha: nuevaFecha } : i)));
    await actualizarItem(item.id, { fecha: nuevaFecha });
    reload();
  }

  async function cambiarImporte(item: Item, nuevoImporte: number) {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, importe: nuevoImporte } : i)));
    await actualizarItem(item.id, { importe: nuevoImporte });
    reload();
  }

  async function togglePagada(item: Item) {
    const nuevoEstado = item.estado === "PENDIENTE" ? "HECHO" : "PENDIENTE";
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, estado: nuevoEstado } : i)));
    await actualizarItem(item.id, { estado: nuevoEstado });
    reload();
  }

  async function renombrar(item: Item, nuevoTexto: string) {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, texto: nuevoTexto } : i)));
    await actualizarItem(item.id, { texto: nuevoTexto });
    reload();
  }

  async function eliminar(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await eliminarItem(id);
  }

  async function reordenar(itemsReordenados: Item[]) {
    await reordenarColumna(itemsReordenados, (id, orden) => {
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, orden } : i)));
    });
    reload();
  }

  return (
    <div>
      <form onSubmit={onSubmit} className="flex flex-wrap gap-2 mb-6">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="¿Quién / por qué?"
          className="flex-1 min-w-[10rem] campo px-3 py-2"
        />
        <input
          type="number"
          min={0.01}
          step={0.01}
          value={importe}
          onChange={(e) => setImporte(e.target.value)}
          placeholder="€"
          aria-label="Importe"
          className="w-24 campo px-2 py-2"
        />
        <select
          value={meDeben ? "si" : "no"}
          onChange={(e) => setMeDeben(e.target.value === "si")}
          className="campo px-3 py-2"
        >
          <option value="si">Me deben</option>
          <option value="no">Debo</option>
        </select>
        <input
          type="date"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
          aria-label="Fecha"
          className="campo px-3 py-2"
        />
        <button
          type="submit"
          disabled={!texto.trim() || !importe || enviando}
          className="btn-acento"
        >
          Añadir
        </button>
      </form>

      <div className="grid sm:grid-cols-2 gap-6">
        <Columna
          titulo="Me deben"
          items={meDebenItems}
          vacio="Nadie te debe nada por aquí"
          onTogglePagada={togglePagada}
          onRenombrar={renombrar}
          onCambiarImporte={cambiarImporte}
          onCambiarFecha={cambiarFecha}
          onEliminar={eliminar}
          onReordenar={reordenar}
        />
        <Columna
          titulo="Debo"
          items={deboItems}
          vacio="No debes nada por aquí"
          onTogglePagada={togglePagada}
          onRenombrar={renombrar}
          onCambiarImporte={cambiarImporte}
          onCambiarFecha={cambiarFecha}
          onEliminar={eliminar}
          onReordenar={reordenar}
        />
      </div>
    </div>
  );
}

function Columna({
  titulo,
  items,
  vacio,
  onTogglePagada,
  onRenombrar,
  onCambiarImporte,
  onCambiarFecha,
  onEliminar,
  onReordenar,
}: {
  titulo: string;
  items: Item[];
  vacio: string;
  onTogglePagada: (item: Item) => void;
  onRenombrar: (item: Item, texto: string) => void;
  onCambiarImporte: (item: Item, importe: number) => void;
  onCambiarFecha: (item: Item, fecha: string | null) => void;
  onEliminar: (id: string) => void;
  onReordenar: (itemsReordenados: Item[]) => void;
}) {
  const totalPendiente = items
    .filter((i) => i.estado === "PENDIENTE")
    .reduce((suma, i) => suma + (i.importe ?? 0), 0);

  return (
    <ColumnaDesplegable
      titulo={titulo}
      count={items.length}
      extra={
        items.length > 0 && (
          <p className="text-sm text-tinta/60 mb-2">
            Total pendiente: <span className="font-semibold text-tinta">{euros(totalPendiente)}</span>
          </p>
        )
      }
    >
      {items.length === 0 ? (
        <p className="text-tinta/40 text-sm italic">{vacio}</p>
      ) : (
        <ListaOrdenable items={items} onReordenar={onReordenar} className="card divide-y divide-borde">
          {(item) => {
            const pagada = item.estado === "HECHO";
            return (
              <FilaOrdenable key={item.id} id={item.id} className="flex items-center gap-2 px-3 py-2">
                {({ asaProps }) => (
                  <>
                    <AsaArrastre asaProps={asaProps} />
                    <NombreEditable texto={item.texto} onGuardar={(t) => onRenombrar(item, t)}>
                      {(texto) => (
                        <button
                          onClick={() => onTogglePagada(item)}
                          className={`flex-1 text-left ${pagada ? "line-through text-exito/70" : "text-tinta"}`}
                        >
                          {texto}
                        </button>
                      )}
                    </NombreEditable>
                    <ImporteEditable
                      importe={item.importe ?? 0}
                      pagada={pagada}
                      onChange={(n) => onCambiarImporte(item, n)}
                    />
                    <FechaEditable
                      fecha={item.fecha ?? item.createdAt}
                      onChange={(f) => onCambiarFecha(item, f)}
                      permitirBorrar={false}
                    />
                    <button
                      onClick={() => onEliminar(item.id)}
                      aria-label="Eliminar"
                      className="text-tinta/30 hover:text-coral transition px-1"
                    >
                      ✕
                    </button>
                  </>
                )}
              </FilaOrdenable>
            );
          }}
        </ListaOrdenable>
      )}
    </ColumnaDesplegable>
  );
}

// Toca el importe para cambiarlo. Si se deja vacío o no es mayor que cero, se
// descarta el cambio y se queda el que había.
function ImporteEditable({
  importe,
  pagada,
  onChange,
}: {
  importe: number;
  pagada: boolean;
  onChange: (importe: number) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState("");

  function abrir() {
    setValor(importe.toString());
    setEditando(true);
  }

  function guardar(e: React.FormEvent) {
    e.preventDefault();
    setEditando(false);
    const nuevo = Math.round(Number(valor.replace(",", ".")) * 100) / 100;
    if (!Number.isFinite(nuevo) || nuevo <= 0) return;
    if (nuevo !== importe) onChange(nuevo);
  }

  if (editando) {
    return (
      <form onSubmit={guardar} className="shrink-0">
        <input
          type="number"
          min={0.01}
          step={0.01}
          inputMode="decimal"
          autoFocus
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onBlur={guardar}
          onKeyDown={(e) => e.key === "Escape" && setEditando(false)}
          aria-label="Importe en euros"
          className="w-24 text-sm campo rounded px-1.5 py-0.5"
        />
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={abrir}
      title="Editar importe"
      aria-label={`Editar importe: ${euros(importe)}`}
      className={`shrink-0 text-sm tabular-nums px-1 py-0.5 ${
        pagada ? "line-through text-exito/70" : "font-semibold text-coral"
      }`}
    >
      {euros(importe)}
    </button>
  );
}

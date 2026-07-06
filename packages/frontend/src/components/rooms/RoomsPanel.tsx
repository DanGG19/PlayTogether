'use client';

import {
  FormEvent,
  useState,
} from 'react';

import { useRoom } from '@/hooks/useRoom';

export function RoomsPanel() {
  const [roomName, setRoomName] = useState('');

  const {
    currentRoom,
    rooms,
    isConnected,
    error,
    createRoom,
    joinRoom,
    leaveRoom,
    clearError,
  } = useRoom();

  function handleCreateRoom(
    event: FormEvent<HTMLFormElement>,
  ): void {
    event.preventDefault();

    createRoom(roomName);
    setRoomName('');
  }

  return (
    <section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">
            Salas de música
          </h2>

          <p className="mt-1 text-sm text-zinc-400">
            Crea una sala o únete a una existente.
          </p>
        </div>

        <span
          className={
            isConnected
              ? 'text-sm text-green-400'
              : 'text-sm text-red-400'
          }
        >
          {isConnected
            ? 'Conectado'
            : 'Desconectado'}
        </span>
      </div>

      {error && (
        <div
          className="mt-4 flex items-start justify-between rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
          role="alert"
        >
          <span>{error}</span>

          <button
            type="button"
            onClick={clearError}
            aria-label="Cerrar mensaje"
          >
            ×
          </button>
        </div>
      )}

      {!currentRoom ? (
        <>
          <form
            onSubmit={handleCreateRoom}
            className="mt-6 flex flex-col gap-3 sm:flex-row"
          >
            <input
              value={roomName}
              onChange={(event) =>
                setRoomName(event.target.value)
              }
              maxLength={80}
              placeholder="Nombre de la sala"
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 outline-none focus:border-green-500"
            />

            <button
              type="submit"
              disabled={!isConnected}
              className="rounded-xl bg-green-500 px-5 py-3 font-semibold text-zinc-950 disabled:opacity-50"
            >
              Crear sala
            </button>
          </form>

          <div className="mt-6 space-y-3">
            {rooms.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Todavía no existen salas activas.
              </p>
            ) : (
              rooms.map((room) => (
                <article
                  key={room.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-4"
                >
                  <div>
                    <h3 className="font-medium">
                      {room.name}
                    </h3>

                    <p className="text-sm text-zinc-500">
                      {room.participants.length}{' '}
                      participante(s)
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      joinRoom(room.id)
                    }
                    disabled={!isConnected}
                    className="rounded-full border border-green-500 px-4 py-2 text-sm text-green-400 disabled:opacity-50"
                  >
                    Unirse
                  </button>
                </article>
              ))
            )}
          </div>
        </>
      ) : (
        <article className="mt-6 rounded-xl border border-green-500/20 bg-green-500/5 p-5">
          <p className="text-sm text-green-400">
            Sala actual
          </p>

          <h3 className="mt-1 text-xl font-semibold">
            {currentRoom.name}
          </h3>

          <p className="mt-2 text-sm text-zinc-400">
            {currentRoom.participants.length}{' '}
            participante(s)
          </p>

          <p className="mt-1 text-sm text-zinc-400">
            {currentRoom.queue.length} canción(es) en
            cola
          </p>

          <button
            type="button"
            onClick={leaveRoom}
            className="mt-5 rounded-full border border-red-500 px-5 py-2 text-sm text-red-300"
          >
            Salir de la sala
          </button>
        </article>
      )}
    </section>
  );
}
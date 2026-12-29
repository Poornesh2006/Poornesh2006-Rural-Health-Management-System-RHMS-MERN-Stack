import { io } from "socket.io-client";
import { API_BASE_URL } from "./api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || new URL(API_BASE_URL, window.location.origin).origin;

let socket;

export function getSocket() {
  if (!socket) {
    socket = io(SOCKET_URL, {
      // Read again on every reconnect, because sign-in tokens are renewed.
      auth: (send) => send({ token: window.localStorage.getItem("rhms-access-token") || "" }),
      autoConnect: true,
    });
  }

  return socket;
}

export function createPublicDisplaySocket() {
  return io(SOCKET_URL, {
    auth: { publicDisplay: true },
    autoConnect: true,
  });
}

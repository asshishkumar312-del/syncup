"use client";

export type Toast = {
  id: number;
  message: string;
  tone: "default" | "success" | "danger";
};

type Listener = (toasts: Toast[]) => void;

let toasts: Toast[] = [];
let counter = 0;
const listeners = new Set<Listener>();

function emit() {
  const snapshot = [...toasts];
  listeners.forEach((listener) => listener(snapshot));
}

export function subscribe(listener: Listener) {
  listeners.add(listener);
  listener([...toasts]);
  return () => {
    listeners.delete(listener);
  };
}

export function pushToast(message: string, tone: Toast["tone"] = "default") {
  counter += 1;
  const toast: Toast = { id: counter, message, tone };
  toasts = [...toasts, toast].slice(-3);
  emit();
  setTimeout(() => {
    toasts = toasts.filter((item) => item.id !== toast.id);
    emit();
  }, 3400);
}

export const toast = {
  show: (message: string) => pushToast(message, "default"),
  success: (message: string) => pushToast(message, "success"),
  danger: (message: string) => pushToast(message, "danger"),
};

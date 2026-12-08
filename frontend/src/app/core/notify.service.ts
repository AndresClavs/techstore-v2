import { Injectable, signal } from '@angular/core';

export type NotifyType = 'exito' | 'error' | 'aviso' | 'info';
export interface Toast {
  id: number;
  type: NotifyType;
  title: string;
  message?: string;
  link?: { text: string; url: string };
}

/** Avisos flotantes: verde (éxito), rojo (error), ámbar (aviso). */
@Injectable({ providedIn: 'root' })
export class NotifyService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;

  show(type: NotifyType, title: string, message?: string, link?: Toast['link'], ms?: number) {
    const t: Toast = { id: ++this.seq, type, title, message, link };
    this.toasts.update((list) => [...list.slice(-2), t]);
    setTimeout(() => this.dismiss(t.id), ms ?? (type === 'error' ? 6000 : 3800));
  }
  success(title: string, message?: string, link?: Toast['link']) {
    this.show('exito', title, message, link);
  }
  error(message: string, title = 'No se pudo completar') {
    this.show('error', title, message);
  }
  warn(message: string, title = 'Revisa este punto') {
    this.show('aviso', title, message);
  }
  info(title: string, message?: string) {
    this.show('info', title, message);
  }
  dismiss(id: number) {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}

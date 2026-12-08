import { Injectable, signal } from '@angular/core';

export interface DialogRequest {
  title: string;
  message?: string;
  accept?: string;
  cancel?: string | null;
  tone?: 'exito' | 'peligro' | 'aviso';
  details?: [string, string, boolean?][];
  resolve: (ok: boolean) => void;
}

/** Ventanas de confirmación y avisos modales. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  readonly current = signal<DialogRequest | null>(null);

  /** Confirmación con dos botones. tone "peligro" pinta el botón en rojo. */
  confirm(opts: Omit<DialogRequest, 'resolve'>): Promise<boolean> {
    return new Promise((resolve) => this.current.set({ cancel: 'Cancelar', tone: 'exito', ...opts, resolve }));
  }
  /** Aviso con un solo botón (por ejemplo, políticas de la empresa). */
  alert(title: string, message: string, tone: DialogRequest['tone'] = 'aviso'): Promise<boolean> {
    return new Promise((resolve) =>
      this.current.set({ title, message, accept: 'Entendido', cancel: null, tone, resolve }),
    );
  }
  close(ok: boolean) {
    const c = this.current();
    this.current.set(null);
    c?.resolve(ok);
  }
}

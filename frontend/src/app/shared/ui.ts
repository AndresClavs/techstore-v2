import { Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NotifyService } from '../core/notify.service';
import { DialogService } from '../core/dialog.service';
import { ApiError } from '../core/api.service';

/** Ejecuta una acción mostrando "cargando" y avisando si falla. */
export function useAction() {
  const notify = inject(NotifyService);
  const busy = signal<string | null>(null);
  async function run<T>(key: string, fn: () => Promise<T>, onError?: (e: unknown) => boolean): Promise<T | undefined> {
    if (busy()) return undefined;
    busy.set(key);
    try {
      return await fn();
    } catch (e) {
      if (!onError?.(e)) notify.error(e instanceof ApiError || e instanceof Error ? e.message : 'Error inesperado');
      return undefined;
    } finally {
      busy.set(null);
    }
  }
  return { busy, run };
}

export const ESTADOS: Record<string, string> = {
  pendiente: 'Pendiente',
  pagado: 'Pagado',
  preparando: 'Preparando',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
  devuelto: 'Devuelto',
  borrador: 'Borrador',
  enviada: 'Enviada',
  recibida_parcial: 'Recibida parcial',
  recibida_total: 'Recibida total',
  cancelada: 'Cancelada',
  completada: 'Completada',
  anulada: 'Anulada',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  solicitada: 'Solicitada',
  activo: 'Activo',
  inactivo: 'Inactivo',
  bloqueado: 'Bloqueado',
  despachado: 'Despachado',
  en_transito: 'En tránsito',
  fallido: 'Fallido',
};

@Component({
  selector: 'app-estado',
  template: `<span class="estado" [class]="'estado ' + value()">{{ label() }}</span>`,
})
export class EstadoComponent {
  readonly value = input.required<string>();
  label() {
    return ESTADOS[this.value()] ?? this.value();
  }
}

@Component({
  selector: 'app-empty',
  imports: [RouterLink],
  template: `
    <div class="vacio-seccion">
      <p class="vacio-icono" aria-hidden="true">{{ icon() }}</p>
      <p>{{ text() }}</p>
      @if (link()) {
        <a class="btn btn-primario" [routerLink]="link()">{{ linkText() }}</a>
      }
    </div>
  `,
})
export class EmptyComponent {
  readonly icon = input('📭');
  readonly text = input.required<string>();
  readonly link = input<string>('');
  readonly linkText = input('Ir');
}

@Component({
  selector: 'app-loading',
  template: `<div class="cargando-bloque" role="status"><span class="spinner"></span> {{ text() }}</div>`,
})
export class LoadingComponent {
  readonly text = input('Cargando…');
}

/** Pila de avisos flotantes. */
@Component({
  selector: 'app-toasts',
  imports: [RouterLink],
  template: `
    <div class="notificaciones" aria-live="polite">
      @for (t of notify.toasts(); track t.id) {
        <div class="notificacion" [class]="'notificacion ' + t.type" [attr.role]="t.type === 'error' ? 'alert' : 'status'">
          <span class="notificacion-icono" aria-hidden="true">{{ icon(t.type) }}</span>
          <div class="notificacion-texto">
            <strong>{{ t.title }}</strong>
            @if (t.message) {
              <span>{{ t.message }}</span>
            }
          </div>
          @if (t.link) {
            <a class="notificacion-enlace" [routerLink]="path(t.link.url)" [queryParams]="query(t.link.url)" (click)="notify.dismiss(t.id)">{{ t.link.text }}</a>
          }
          <button type="button" class="notificacion-cerrar" aria-label="Cerrar aviso" (click)="notify.dismiss(t.id)">×</button>
        </div>
      }
    </div>
  `,
})
export class ToastsComponent {
  readonly notify = inject(NotifyService);
  icon(t: string) {
    return { exito: '✓', error: '✕', aviso: '!', info: 'i' }[t] ?? 'i';
  }
  path(url: string) {
    return url.split('?')[0];
  }
  query(url: string) {
    return Object.fromEntries(new URLSearchParams(url.split('?')[1] || ''));
  }
}

/** Ventana modal de confirmación / aviso. */
@Component({
  selector: 'app-dialog-host',
  template: `
    <dialog #dlg class="dialogo" (close)="onClose()" (cancel)="$event.preventDefault(); dialog.close(false)">
      @if (dialog.current(); as d) {
        <div class="dialogo-icono" [class]="'dialogo-icono ' + (d.tone || 'exito')" aria-hidden="true">
          {{ d.tone === 'exito' ? '✓' : '!' }}
        </div>
        <h2>{{ d.title }}</h2>
        @if (d.message) {
          <p>{{ d.message }}</p>
        }
        @if (d.details?.length) {
          <dl class="resumen-pedido">
            @for (row of d.details; track row[0]) {
              <dt>{{ row[0] }}</dt>
              <dd [class.destacado]="row[2]">{{ row[1] }}</dd>
            }
          </dl>
        }
        <div class="dialogo-acciones">
          @if (d.cancel) {
            <button type="button" class="btn btn-secundario" (click)="dialog.close(false)">{{ d.cancel }}</button>
          }
          <button type="button" class="btn" [class.btn-peligro]="d.tone === 'peligro'" [class.btn-exito]="d.tone !== 'peligro'" (click)="dialog.close(true)">
            {{ d.accept || 'Aceptar' }}
          </button>
        </div>
      }
    </dialog>
  `,
})
export class DialogHostComponent {
  readonly dialog = inject(DialogService);
  private dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  constructor() {
    effect(() => {
      const el = this.dlg().nativeElement;
      if (this.dialog.current() && !el.open) el.showModal();
      if (!this.dialog.current() && el.open) el.close();
    });
  }
  onClose() {
    if (this.dialog.current()) this.dialog.close(false);
  }
}

/** Indicador de pasos de un proceso (checkout, órdenes…). */
@Component({
  selector: 'app-steps',
  template: `
    <ol class="pasos-barra" aria-label="Progreso">
      @for (s of steps(); track s; let i = $index) {
        <li [class.hecho]="i < current()" [class.actual]="i === current()" [attr.aria-current]="i === current() ? 'step' : null">
          <span class="pasos-num">{{ i < current() ? '✓' : i + 1 }}</span>
          <span class="pasos-texto">{{ s }}</span>
        </li>
      }
    </ol>
  `,
})
export class StepsComponent {
  readonly steps = input.required<string[]>();
  readonly current = input(0);
}

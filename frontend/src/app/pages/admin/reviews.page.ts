import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { NotifyService } from '../../core/notify.service';
import { EmptyComponent, EstadoComponent, LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-reviews',
  imports: [DatePipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera"><h1>Reseñas</h1><p class="nota">Aprueba las reseñas para que se publiquen en la tienda, o recházalas.</p></div>
    <div class="filtros">
      @for (e of ['pendiente', 'aprobada', 'rechazada']; track e) {
        <button type="button" class="chip" [attr.aria-pressed]="estado() === e" (click)="estado.set(e); load()">{{ e === 'pendiente' ? 'Por moderar' : e === 'aprobada' ? 'Aprobadas' : 'Rechazadas' }}</button>
      }
    </div>
    @if (!rows()) {
      <app-loading />
    } @else if (!rows()!.length) {
      <app-empty icon="⭐" text="No hay reseñas en esta lista." />
    } @else {
      <div class="lista-tarjetas">
        @for (r of rows(); track r.id_resena) {
          <article class="panel resena-admin">
            <div class="fila-titulo">
              <div><span class="estrellas">{{ '★'.repeat(r.calificacion) }}{{ '☆'.repeat(5 - r.calificacion) }}</span> <strong>{{ r.producto?.nombre || 'Producto #' + r.id_producto }}</strong></div>
              <app-estado [value]="r.estado_moderacion" />
            </div>
            <p>{{ r.comentario || 'Sin comentario.' }}</p>
            <p class="nota">{{ r.usuario?.nombres }} · {{ r.fecha_resena | date: 'medium' }}</p>
            @if (r.estado_moderacion === 'pendiente') {
              <div class="form-acciones izquierda">
                <button type="button" class="btn btn-exito btn-sm" (click)="moderate(r, 'aprobada')">✓ Aprobar</button>
                <button type="button" class="btn btn-peligro-suave btn-sm" (click)="moderate(r, 'rechazada')">✕ Rechazar</button>
              </div>
            }
          </article>
        }
      </div>
    }
  `,
})
export class ReviewsPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  readonly action = useAction();
  readonly estado = signal('pendiente');
  readonly rows = signal<any[] | null>(null);
  constructor() {
    this.load();
  }
  async load() {
    this.rows.set(null);
    this.rows.set((await this.api.page('/admin/resenas', { estado: this.estado(), limite: 100 })).data);
  }
  moderate(r: any, estado_moderacion: string) {
    this.action.run('mod', async () => {
      await this.api.put('/admin/resenas/' + r.id_resena + '/moderar', { estado_moderacion });
      if (estado_moderacion === 'aprobada') this.notify.success('Reseña aprobada', 'Ya se muestra en la tienda.');
      else this.notify.info('Reseña rechazada');
      await this.load();
    });
  }
}

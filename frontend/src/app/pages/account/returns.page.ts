import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { EmptyComponent, EstadoComponent, LoadingComponent } from '../../shared/ui';

@Component({
  selector: 'app-returns',
  imports: [DatePipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <section class="panel seccion-cuenta">
      <h2>Mis devoluciones</h2>
      <p class="nota">Puedes pedir una devolución desde el detalle de un pedido entregado.</p>
      @if (!rows()) {
        <app-loading />
      } @else if (!rows()!.length) {
        <app-empty icon="↩" text="No tienes devoluciones." />
      } @else {
        <ul class="lista-simple">
          @for (d of rows(); track d.id_devolucion) {
            <li><span><strong>{{ d.motivo }}</strong><small class="nota"> · {{ d.cantidad }} u. · {{ d.fecha_solicitud | date: 'mediumDate' }}</small></span><app-estado [value]="d.estado" /></li>
          }
        </ul>
      }
    </section>
  `,
})
export class ReturnsPage {
  private api = inject(ApiService);
  readonly rows = signal<any[] | null>(null);
  constructor() {
    this.api.page('/devoluciones', { limite: 100 }).then((r) => this.rows.set(r.data));
  }
}

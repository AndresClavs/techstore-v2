import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { EmptyComponent, EstadoComponent, LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-receipts',
  imports: [RouterLink, DatePipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera">
      <h1>Recepciones</h1>
      <p class="nota">Mercadería recibida de los proveedores. Para registrar una nueva recepción, abre la orden de compra correspondiente.</p>
    </div>
    @if (!rows()) {
      <app-loading />
    } @else if (!rows()!.length) {
      <app-empty icon="📥" text="Aún no hay recepciones." link="/gestion/compras" linkText="Ir a órdenes de compra" />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th>Número</th><th>Fecha</th><th>Guía</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            @for (r of rows(); track r.id_recepcion) {
              <tr>
                <td><strong>{{ r.numero_recepcion }}</strong></td><td>{{ r.fecha_recepcion | date: 'short' }}</td>
                <td>{{ r.guia_remision_proveedor || '—' }}</td><td><app-estado [value]="r.estado" /></td>
                <td class="acciones-fila">
                  <a class="btn btn-secundario btn-sm" [routerLink]="['/gestion/compras', r.id_orden_compra]">Ver orden</a>
                  @if (r.estado === 'completada') { <button type="button" class="btn btn-peligro-suave btn-sm" (click)="annul(r)">Anular</button> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ReceiptsPage {
  private api = inject(ApiService);
  private dialog = inject(DialogService);
  private notify = inject(NotifyService);
  readonly action = useAction();
  readonly rows = signal<any[] | null>(null);
  constructor() {
    this.load();
  }
  async load() {
    this.rows.set((await this.api.page('/admin/recepciones', { limite: 100 })).data);
  }
  async annul(r: any) {
    if (!(await this.dialog.confirm({ title: '¿Anular ' + r.numero_recepcion + '?', message: 'Se descontarán esas unidades del inventario con movimientos inversos en el kardex.', accept: 'Sí, anular', tone: 'peligro' }))) return;
    this.action.run('annul', async () => {
      await this.api.post('/admin/recepciones/' + r.id_recepcion + '/anular', {});
      this.notify.info('Recepción anulada', 'El kardex se actualizó.');
      await this.load();
    });
  }
}

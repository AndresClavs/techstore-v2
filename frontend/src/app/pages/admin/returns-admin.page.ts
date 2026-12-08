import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../../core/api.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { EmptyComponent, EstadoComponent, LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-returns-admin',
  imports: [DatePipe, EstadoComponent, EmptyComponent, LoadingComponent],
  template: `
    <div class="modulo-cabecera"><h1>Devoluciones</h1><p class="nota">Solicitudes de los clientes: solicitada → aprobada → completada. Al completar con reingreso, el producto vuelve al inventario y al kardex.</p></div>
    @if (!rows()) {
      <app-loading />
    } @else if (!rows()!.length) {
      <app-empty icon="↩" text="No hay devoluciones." />
    } @else {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead><tr><th>Fecha</th><th>Motivo</th><th class="num">Cant.</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            @for (d of rows(); track d.id_devolucion) {
              <tr>
                <td>{{ d.fecha_solicitud | date: 'short' }}</td><td>{{ d.motivo }}</td><td class="num">{{ d.cantidad }}</td>
                <td><app-estado [value]="d.estado" /></td>
                <td class="acciones-fila">
                  @if (d.estado === 'solicitada') {
                    <button type="button" class="btn btn-exito btn-sm" (click)="resolve(d, 'aprobada')">✓ Aprobar</button>
                    <button type="button" class="btn btn-peligro-suave btn-sm" (click)="resolve(d, 'rechazada')">✕ Rechazar</button>
                  } @else if (d.estado === 'aprobada') {
                    <button type="button" class="btn btn-exito btn-sm" (click)="resolve(d, 'completada', true)">Completar y reingresar al stock</button>
                    <button type="button" class="btn btn-secundario btn-sm" (click)="resolve(d, 'completada', false)">Completar sin reingreso</button>
                  } @else { <span class="nota">—</span> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ReturnsAdminPage {
  private api = inject(ApiService);
  private notify = inject(NotifyService);
  private dialog = inject(DialogService);
  readonly action = useAction();
  readonly rows = signal<any[] | null>(null);
  constructor() {
    this.load();
  }
  async load() {
    this.rows.set((await this.api.page('/admin/devoluciones', { limite: 100 })).data);
  }
  async resolve(d: any, estado: string, reingresa?: boolean) {
    const titles: Record<string, string> = { aprobada: '¿Aprobar la devolución?', rechazada: '¿Rechazar la devolución?', completada: reingresa ? '¿Completar y reingresar al stock?' : '¿Completar sin reingresar al stock?' };
    if (!(await this.dialog.confirm({ title: titles[estado], message: d.motivo, accept: 'Sí, continuar', tone: estado === 'rechazada' ? 'peligro' : 'exito' }))) return;
    this.action.run('res', async () => {
      await this.api.put('/admin/devoluciones/' + d.id_devolucion, { estado, ...(reingresa !== undefined ? { reingresa_stock: reingresa } : {}) });
      this.notify.success('Devolución ' + estado, reingresa ? 'El producto volvió al inventario y al kardex.' : undefined);
      await this.load();
    });
  }
}

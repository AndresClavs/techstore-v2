import { Component, inject, signal } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { DialogService } from '../../core/dialog.service';
import { NotifyService } from '../../core/notify.service';
import { AddressFormComponent } from '../../shared/address-form';
import { EmptyComponent, LoadingComponent, useAction } from '../../shared/ui';

@Component({
  selector: 'app-addresses',
  imports: [AddressFormComponent, EmptyComponent, LoadingComponent],
  template: `
    <section class="panel seccion-cuenta">
      <div class="seccion-cabecera">
        <div><h2>Mis direcciones</h2><p class="nota">Se usan para el envío y la factura de tus compras.</p></div>
        @if (editing() === null) { <button type="button" class="btn btn-exito" (click)="editing.set('new')">+ Nueva dirección</button> }
      </div>
      @if (editing() === 'new') {
        <div class="panel panel-borde"><h3>Nueva dirección</h3><app-address-form (saved)="saved()" (cancel)="editing.set(null)" /></div>
      }
      @if (!dirs()) {
        <app-loading />
      } @else if (!dirs()!.length && editing() === null) {
        <app-empty icon="📍" text="Todavía no registras direcciones." />
      } @else {
        <div class="direcciones">
          @for (d of dirs(); track d.id_direccion) {
            @if (editing() === d.id_direccion) {
              <div class="panel panel-borde ancho"><h3>Editar dirección</h3><app-address-form [value]="d" (saved)="saved()" (cancel)="editing.set(null)" /></div>
            } @else {
              <article class="direccion-card">
                <div>
                  <strong>{{ d.destinatario }}</strong>
                  <p>{{ d.calle_principal }}{{ d.calle_secundaria ? ' y ' + d.calle_secundaria : '' }}</p>
                  <p class="nota">{{ d.ciudad }}, {{ d.provincia }}{{ d.telefono_contacto ? ' · ' + d.telefono_contacto : '' }}</p>
                  @if (d.es_predeterminada) { <span class="estado aprobado">Principal</span> }
                </div>
                <div class="mini-acciones">
                  <button type="button" class="btn btn-secundario btn-sm" (click)="editing.set(d.id_direccion)">Editar</button>
                  <button type="button" class="btn btn-peligro-suave btn-sm" (click)="remove(d)">Eliminar</button>
                </div>
              </article>
            }
          }
        </div>
      }
    </section>
  `,
})
export class AddressesPage {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private dialog = inject(DialogService);
  private notify = inject(NotifyService);
  readonly action = useAction();
  readonly dirs = signal<any[] | null>(null);
  readonly editing = signal<number | 'new' | null>(null);
  private base = '/usuarios/' + this.auth.user()!.id_usuario + '/direcciones';
  constructor() {
    this.load();
  }
  async load() {
    this.dirs.set(await this.api.get<any[]>(this.base));
  }
  saved() {
    this.editing.set(null);
    this.load();
  }
  async remove(d: any) {
    const ok = await this.dialog.confirm({ title: '¿Eliminar esta dirección?', message: d.calle_principal + ', ' + d.ciudad, accept: 'Sí, eliminar', tone: 'peligro' });
    if (!ok) return;
    this.action.run('del', async () => {
      await this.api.delete(this.base + '/' + d.id_direccion);
      this.notify.info('Dirección eliminada', d.calle_principal);
      await this.load();
    });
  }
}

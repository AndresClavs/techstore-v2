import { Component, inject, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { NotifyService } from '../core/notify.service';
import { FieldComponent } from './field.component';
import { V, applyServerErrors, checkForm } from './validators';
import { useAction } from './ui';

/** Formulario de dirección reutilizable (checkout y Mi cuenta). */
@Component({
  selector: 'app-address-form',
  imports: [ReactiveFormsModule, FieldComponent],
  template: `
    <form [formGroup]="form" class="form-grid" (ngSubmit)="save()" novalidate>
      <app-field label="Nombre de quien recibe" [control]="c.destinatario" [required]="true" [wide]="true" hint="Solo letras, como aparece en la cédula">
        <input formControlName="destinatario" autocomplete="name" maxlength="150" />
      </app-field>
      <app-field label="Calle principal y número" [control]="c.calle_principal" [required]="true" [wide]="true" hint="Ej. Av. Amazonas N24-03">
        <input formControlName="calle_principal" autocomplete="address-line1" maxlength="150" />
      </app-field>
      <app-field label="Calle secundaria" [control]="c.calle_secundaria" hint="Opcional">
        <input formControlName="calle_secundaria" autocomplete="address-line2" maxlength="150" />
      </app-field>
      <app-field label="Referencia" [control]="c.referencia" hint="Opcional · ej. Junto al parque">
        <input formControlName="referencia" maxlength="255" />
      </app-field>
      <app-field label="Ciudad" [control]="c.ciudad" [required]="true">
        <input formControlName="ciudad" autocomplete="address-level2" maxlength="100" />
      </app-field>
      <app-field label="Provincia" [control]="c.provincia" [required]="true">
        <input formControlName="provincia" autocomplete="address-level1" maxlength="100" />
      </app-field>
      <app-field label="Teléfono de contacto" [control]="c.telefono_contacto" hint="Opcional · solo números">
        <input formControlName="telefono_contacto" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" />
      </app-field>
      <app-field label="Código postal" [control]="c.codigo_postal" hint="Opcional · 4 a 10 dígitos">
        <input formControlName="codigo_postal" inputmode="numeric" maxlength="10" />
      </app-field>
      <div class="form-acciones ancho">
        @if (cancelable()) {
          <button type="button" class="btn btn-secundario" (click)="cancel.emit()">Cancelar</button>
        }
        <button type="submit" class="btn btn-exito" [class.cargando]="action.busy()">{{ value() ? 'Guardar cambios' : 'Guardar dirección' }}</button>
      </div>
    </form>
  `,
})
export class AddressFormComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotifyService);
  readonly action = useAction();
  readonly value = input<any>(null);
  readonly cancelable = input(true);
  readonly saved = output<any>();
  readonly cancel = output<void>();
  readonly form = new FormGroup({
    destinatario: new FormControl('', [V.required, V.letters(2, 150)]),
    calle_principal: new FormControl('', [V.required, V.text(3, 150)]),
    calle_secundaria: new FormControl('', V.text(2, 150)),
    referencia: new FormControl('', V.text(2, 255)),
    ciudad: new FormControl('', [V.required, V.letters(2, 100)]),
    provincia: new FormControl('', [V.required, V.letters(2, 100)]),
    telefono_contacto: new FormControl('', V.phone),
    codigo_postal: new FormControl('', V.digits(4, 10)),
  });
  readonly c = this.form.controls;

  ngOnInit() {
    const v = this.value();
    if (v) this.form.patchValue(Object.fromEntries(Object.keys(this.c).map((k) => [k, v[k] ?? ''])));
  }
  save() {
    if (!checkForm(this.form)) return;
    const body: any = {};
    for (const [k, v] of Object.entries(this.form.value)) if (typeof v === 'string' && v.trim()) body[k] = v.trim();
    const base = '/usuarios/' + this.auth.user()!.id_usuario + '/direcciones';
    this.action.run(
      'save',
      async () => {
        const existing = this.value();
        const r = existing
          ? await this.api.put(base + '/' + existing.id_direccion, body)
          : await this.api.post(base, { ...body, es_predeterminada: true });
        this.notify.success(existing ? 'Dirección actualizada' : 'Dirección guardada', body.calle_principal + ', ' + body.ciudad);
        this.saved.emit(r);
      },
      (e) => applyServerErrors(this.form, e),
    );
  }
}

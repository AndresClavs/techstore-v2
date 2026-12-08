import { Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { errorText } from './validators';

/**
 * Envoltorio de un campo de formulario: etiqueta, ayuda y el mensaje de error
 * en rojo debajo del campo cuando el dato no es válido.
 */
@Component({
  selector: 'app-field',
  template: `
    <div class="campo" [class.invalido]="showError()" [class.valido]="showOk()" [class.ancho]="wide()">
      <label>
        <span class="campo-etiqueta">{{ label() }}@if (required()) {<span class="req" aria-hidden="true"> *</span>}</span>
        <ng-content />
      </label>
      @if (showError()) {
        <small class="campo-error" role="alert">✕ {{ error() }}</small>
      } @else if (hint()) {
        <small class="campo-ayuda">{{ hint() }}</small>
      }
    </div>
  `,
})
export class FieldComponent implements OnInit {
  readonly label = input.required<string>();
  readonly control = input<AbstractControl | null>(null);
  readonly hint = input<string>('');
  readonly required = input(false);
  readonly wide = input(false);
  private version = signal(0);
  private destroy = inject(DestroyRef);

  ngOnInit() {
    // Reacciona a cada cambio del control (también los errores que llegan de la API).
    const sub = this.control()?.events.subscribe(() => this.version.update((v) => v + 1));
    this.destroy.onDestroy(() => sub?.unsubscribe());
  }
  showError() {
    this.version();
    const c = this.control();
    return !!c && c.invalid && (c.touched || c.dirty);
  }
  showOk() {
    this.version();
    const c = this.control();
    return !!c && c.valid && c.dirty && c.value !== '' && c.value !== null;
  }
  error() {
    this.version();
    return errorText(this.control());
  }
}

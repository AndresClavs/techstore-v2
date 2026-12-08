import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { DialogHostComponent, ToastsComponent } from './shared/ui';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastsComponent, DialogHostComponent],
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido principal</a>
    <router-outlet />
    <app-toasts />
    <app-dialog-host />
  `,
})
export class App {}

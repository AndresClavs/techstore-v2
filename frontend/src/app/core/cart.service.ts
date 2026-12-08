import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { NotifyService } from './notify.service';

/** Estado del carrito y de los favoritos del usuario. */
@Injectable({ providedIn: 'root' })
export class CartService {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private notify = inject(NotifyService);
  private router = inject(Router);
  readonly count = signal(0);
  readonly bump = signal(0);
  readonly favorites = signal<Map<number, any>>(new Map());

  /** Verifica que haya una cuenta que pueda comprar; si no, guía al usuario. */
  ensureBuyer(): boolean {
    if (!this.auth.loggedIn()) {
      this.notify.show('aviso', 'Necesitas una cuenta', 'Inicia sesión o regístrate para comprar y guardar favoritos.', {
        text: 'Ingresar',
        url: '/ingresar?volver=' + encodeURIComponent(this.router.url),
      });
      return false;
    }
    if (!this.auth.canBuy()) {
      this.notify.warn('Tu cuenta no tiene el rol Cliente para comprar.');
      return false;
    }
    return true;
  }

  async refresh() {
    if (!this.auth.canBuy()) return this.count.set(0);
    const c = await this.api.get<any>('/carrito');
    this.setCount(c.resumen.total_items);
    return c;
  }
  setCount(n: number) {
    if (n !== this.count()) this.bump.update((v) => v + 1);
    this.count.set(n);
  }
  async add(product: { id_producto: number; nombre: string }, cantidad = 1) {
    if (!this.ensureBuyer()) return false;
    await this.api.post('/carrito/items', { id_producto: product.id_producto, cantidad });
    await this.refresh();
    this.notify.success('Producto añadido al carrito', product.nombre, { text: 'Ver carrito', url: '/carrito' });
    return true;
  }

  async loadFavorites() {
    if (!this.auth.canBuy()) return this.favorites.set(new Map());
    const list = await this.api.get<any[]>('/favoritos');
    this.favorites.set(new Map(list.map((p) => [p.id_producto, p])));
  }
  isFavorite(id: number) {
    return this.favorites().has(id);
  }
  async toggleFavorite(p: any) {
    if (!this.ensureBuyer()) return;
    const map = new Map(this.favorites());
    if (map.has(p.id_producto)) {
      await this.api.delete('/favoritos/' + p.id_producto);
      map.delete(p.id_producto);
      this.notify.info('Quitado de tus favoritos', p.nombre);
    } else {
      await this.api.post('/favoritos', { id_producto: p.id_producto });
      map.set(p.id_producto, p);
      this.notify.success('Guardado en favoritos ♥', p.nombre, { text: 'Ver favoritos', url: '/cuenta/favoritos' });
    }
    this.favorites.set(map);
  }
}

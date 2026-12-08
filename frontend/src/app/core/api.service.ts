import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

/** Error de la API con el mensaje en español y los campos inválidos. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: { campo: string; mensaje: string }[] = [],
  ) {
    super(message);
  }
}

export interface Page<T> {
  data: T[];
  meta: { pagina: number; limite: number; total: number; totalPaginas: number };
}

/** Única puerta de entrada al backend (patrón Facade). */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = '/api';

  private async run<T>(req: Promise<any>): Promise<T> {
    try {
      return await req;
    } catch (e) {
      if (e instanceof HttpErrorResponse) {
        const err = e.error?.error;
        if (e.status === 0)
          throw new ApiError('No hay conexión con el servidor. Intenta de nuevo en unos segundos.', 0);
        throw new ApiError(err?.mensaje || 'Ocurrió un error inesperado', e.status, err?.detalles || []);
      }
      throw e;
    }
  }

  private params(query?: Record<string, any>) {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(query || {}))
      if (v !== undefined && v !== null && v !== '') p = p.set(k, String(v));
    return p;
  }

  /** Devuelve solo `data` de la respuesta. */
  async get<T = any>(path: string, query?: Record<string, any>): Promise<T> {
    const r: any = await this.run(firstValueFrom(this.http.get(this.base + path, { params: this.params(query) })));
    return r.data as T;
  }
  /** Devuelve `{ data, meta }` para listas paginadas. */
  page<T = any>(path: string, query?: Record<string, any>): Promise<Page<T>> {
    return this.run(firstValueFrom(this.http.get<Page<T>>(this.base + path, { params: this.params(query) })));
  }
  async post<T = any>(path: string, body: any = {}): Promise<T> {
    const r: any = await this.run(firstValueFrom(this.http.post(this.base + path, body)));
    return r?.data as T;
  }
  async put<T = any>(path: string, body: any = {}): Promise<T> {
    const r: any = await this.run(firstValueFrom(this.http.put(this.base + path, body)));
    return r?.data as T;
  }
  async delete(path: string): Promise<void> {
    await this.run(firstValueFrom(this.http.delete(this.base + path)));
  }
}

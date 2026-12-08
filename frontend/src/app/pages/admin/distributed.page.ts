import { Component } from '@angular/core';

@Component({
  selector: 'app-distributed',
  template: `
    <div class="modulo-cabecera">
      <h1>Bases de datos distribuidas</h1>
      <p class="nota">Topología propuesta: Quito es la base primaria y recibe las escrituras. Guayaquil y Cuenca reciben réplicas para consultas y reportes.</p>
    </div>
    <p class="politica" role="status">Estado: diseño informativo. Las réplicas todavía no están configuradas ni conectadas a la aplicación.</p>
    <div class="replication-grid">
      @for (n of nodos; track n[0]) {
        <section class="panel replication-node"><h3>{{ n[0] }}</h3><strong>{{ n[1] }}</strong><p>{{ n[2] }}</p></section>
      }
    </div>
    <section class="panel">
      <h2>Flujo de datos</h2>
      <p>Tienda/API → Quito (lecturas y escrituras) → replicación MariaDB → Guayaquil y Cuenca (solo lectura).</p>
      <h2>Pasos para habilitarlo</h2>
      <ol class="replication-steps">
        @for (p of pasos; track $index) { <li>{{ p }}</li> }
      </ol>
    </section>
  `,
})
export class DistributedPage {
  readonly nodos = [
    ['Quito', 'Base central · primaria', 'Único nodo autorizado para escrituras de la aplicación.'],
    ['Guayaquil', 'Réplica de lectura', 'Copia de los datos de Quito para consultas locales y reportes.'],
    ['Cuenca', 'Réplica de lectura', 'Copia de los datos de Quito para consultas locales y reportes.'],
  ];
  readonly pasos = [
    'Preparar tres servidores MariaDB compatibles, con red privada/VPN entre sedes y el puerto 3306 limitado a los nodos autorizados.',
    'Asignar un server_id único a cada servidor y habilitar binlog en Quito con binlog_format=ROW.',
    'Crear una cuenta de replicación con privilegios mínimos y tomar una copia inicial consistente de Quito.',
    'Importar esa copia en Guayaquil y Cuenca; configurarlas para seguir a Quito con GTID y dejarlas de solo lectura.',
    'Iniciar la replicación y verificar el estado IO/SQL, el retraso y que los datos coincidan.',
    'Configurar copias de seguridad y alertas; probar recuperación y promoción manual.',
    'Adaptar el backend: escrituras y transacciones en Quito; lecturas permitidas en las réplicas.',
  ];
}

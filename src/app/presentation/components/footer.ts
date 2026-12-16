import { Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  template: `
    <footer class="Footer-footer">
      <div class="Footer-inner"><p>© {{ year }} Aerolínea. Proyecto de demostración: los pagos son simulados.</p></div>
    </footer>
  `,
  host: { style: 'display: contents' },
})
export class Footer {
  protected readonly year = new Date().getFullYear();
}

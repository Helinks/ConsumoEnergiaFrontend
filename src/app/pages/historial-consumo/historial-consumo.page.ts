import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';

@Component({
  imports: [RouterLink, SharedModule],
  styleUrl: '../dashboard/dashboard.page.scss',
  template: `
    <app-header [showBack]="true" backRoute="/dashboard"></app-header>
    <main class="dashboard-page">
      <section class="hero">
        <h1 class="title">Historial de consumo</h1>
      </section>
      <section class="grid">
        <a routerLink="/historial-consumo-energia" class="card-link consumo-energia">
          <div class="card">
            <div class="icon" aria-hidden="true">⚡</div>
            <h2>Consumo de energía</h2>
          </div>
        </a>
        <a routerLink="/historial-consumo-gas" class="card-link consumo-gas">
          <div class="card">
            <div class="icon" aria-hidden="true">🔥</div>
            <h2>Consumo de gas</h2>
          </div>
        </a>
      </section>
    </main>
  `
})
export class HistorialConsumoPage {}

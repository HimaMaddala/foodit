import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterOutlet } from '@angular/router';

interface HealthResponse {
  status: string;
  service?: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private readonly http = inject(HttpClient);

  protected readonly coreStatus = signal<string>('Checking...');
  protected readonly orderStatus = signal<string>('Checking...');

  ngOnInit(): void {
    this.http.get<HealthResponse>('/api/health').subscribe({
      next: (res) => this.coreStatus.set(`${res.status} (${res.service ?? 'core-service'})`),
      error: () => this.coreStatus.set('UNREACHABLE')
    });

    this.http.get<HealthResponse>('/api/order-health').subscribe({
      next: (res) => this.orderStatus.set(`${res.status} (${res.service ?? 'order-service'})`),
      error: () => this.orderStatus.set('UNREACHABLE')
    });
  }
}

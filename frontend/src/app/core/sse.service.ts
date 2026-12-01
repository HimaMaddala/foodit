import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

export interface SseMessage<T = unknown> {
  event: string;
  data: T;
  isReconnect: boolean;
}

@Injectable({ providedIn: 'root' })
export class SseService {
  private readonly auth = inject(AuthService);

  connect<T = unknown>(url: string): Observable<SseMessage<T>> {
    return new Observable<SseMessage<T>>((subscriber) => {
      const controller = new AbortController();
      let attempt = 0;
      let hasConnectedOnce = false;

      const run = async () => {
        while (!controller.signal.aborted) {
          try {
            const token = this.auth.token();
            const headers: Record<string, string> = {
              Accept: 'text/event-stream'
            };
            if (token) {
              headers['Authorization'] = `Bearer ${token}`;
            }

            const response = await fetch(url, {
              headers,
              signal: controller.signal
            });

            if (!response.ok || !response.body) {
              throw new Error(`SSE HTTP ${response.status}`);
            }

            const isReconnect = hasConnectedOnce;
            hasConnectedOnce = true;
            attempt = 0;

            if (isReconnect) {
              subscriber.next({ event: 'reconnected', data: null as T, isReconnect: true });
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (!controller.signal.aborted) {
              const { value, done } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const frames = buffer.split(/\r?\n\r?\n/);
              buffer = frames.pop() ?? '';

              for (const frame of frames) {
                const parsed = this.parseFrame<T>(frame);
                if (parsed) {
                  subscriber.next({ ...parsed, isReconnect: false });
                }
              }
            }
          } catch (err) {
            if (controller.signal.aborted) {
              break;
            }
          }

          if (!controller.signal.aborted) {
            const delayMs = Math.min(1000 * Math.pow(2, attempt), 15000);
            attempt++;
            await new Promise((resolve) => setTimeout(resolve, delayMs));
          }
        }
      };

      run();

      return () => {
        controller.abort();
      };
    });
  }

  private parseFrame<T>(frame: string): { event: string; data: T } | null {
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of frame.split(/\r?\n/)) {
      if (line.startsWith(':')) continue;
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return null;
    const raw = dataLines.join('\n');
    try {
      return { event: eventName, data: JSON.parse(raw) as T };
    } catch {
      return { event: eventName, data: raw as T };
    }
  }
}

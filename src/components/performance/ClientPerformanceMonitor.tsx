'use client';

import * as React from 'react';
import { toast } from 'sonner';

const ALERT_STORAGE_KEY = 'petlacalli.performance-alerts.v1';
const BUDGETS = {
  fcp: 1800,
  ttiSoft: 3500,
} as const;

type MetricName = keyof typeof BUDGETS;

function readAlertedMetrics() {
  if (typeof window === 'undefined') {
    return new Set<string>();
  }

  try {
    const raw = window.localStorage.getItem(ALERT_STORAGE_KEY);
    if (!raw) {
      return new Set<string>();
    }
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set<string>();
  }
}

function persistAlertedMetrics(alerted: Set<string>) {
  if (typeof window === 'undefined') {
    return;
  }
  window.localStorage.setItem(ALERT_STORAGE_KEY, JSON.stringify(Array.from(alerted.values())));
}

function sendMetric(name: MetricName, valueMs: number, budgetMs: number) {
  const degraded = valueMs > budgetMs;
  void fetch('/api/telemetry/performance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    keepalive: true,
    body: JSON.stringify({
      metric: name,
      valueMs,
      budgetMs,
      degraded,
      path: window.location.pathname,
      ts: new Date().toISOString(),
    }),
  }).catch(() => null);
}

export function ClientPerformanceMonitor() {
  React.useEffect(() => {
    if (typeof window === 'undefined' || typeof performance === 'undefined') {
      return;
    }

    const alertedMetrics = readAlertedMetrics();

    const reportMetric = (name: MetricName, valueMs: number) => {
      const budgetMs = BUDGETS[name];
      sendMetric(name, valueMs, budgetMs);

      if (valueMs <= budgetMs) {
        return;
      }

      if (!alertedMetrics.has(name)) {
        alertedMetrics.add(name);
        persistAlertedMetrics(alertedMetrics);
        toast.warning(
          `Rendimiento degradado: ${name} ${Math.round(valueMs)}ms (presupuesto ${budgetMs}ms).`
        );
      }
    };

    const paintObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') {
          reportMetric('fcp', entry.startTime);
        }
      }
    });

    try {
      paintObserver.observe({ type: 'paint', buffered: true });
    } catch {
      const fcpEntry = performance.getEntriesByName('first-contentful-paint')[0];
      if (fcpEntry) {
        reportMetric('fcp', fcpEntry.startTime);
      }
    }

    const runSoftTtiMeasurement = () => {
      const now = performance.now();
      reportMetric('ttiSoft', now);
    };

    const requestIdle = window.requestIdleCallback;

    const scheduleTti = () => {
      if (typeof requestIdle === 'function') {
        const requestIdleCallback = requestIdle as (
          callback: IdleRequestCallback,
          options?: IdleRequestOptions
        ) => number;
        requestIdleCallback(() => runSoftTtiMeasurement(), { timeout: 5000 });
        return;
      }

      globalThis.setTimeout(runSoftTtiMeasurement, 2500);
    };

    if (document.readyState === 'complete') {
      scheduleTti();
    } else {
      window.addEventListener('load', scheduleTti, { once: true });
    }

    return () => {
      paintObserver.disconnect();
      window.removeEventListener('load', scheduleTti);
    };
  }, []);

  return null;
}

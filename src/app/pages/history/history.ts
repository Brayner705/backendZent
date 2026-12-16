import { Component, DOCUMENT, inject, OnInit } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryService } from '../../services/history';
import { ToastService } from '../../services/toast';
import { CacheService } from '../../services/cache';
import { CurrencyService } from '../../services/currency';
import { StatusLoad } from '../../components/status-load/status-load';
import type { HistoryEntry } from '../../interfaces/history';
import type { HistoryPageResponse } from '../../interfaces/api';
import type { CurrencyCode } from '../../interfaces/currency';

interface HistoryFilterForm {
  type: string;
  currency: CurrencyCode | '';
  from: string;
  to: string;
  search: string;
}

@Component({
  selector: 'app-history',
  imports: [DatePipe, DecimalPipe, FormsModule, StatusLoad],
  templateUrl: './history.html',
  styleUrl: './history.css',
})
export class HistoryPage implements OnInit {
  readonly currency = inject(CurrencyService);
  private readonly historyService = inject(HistoryService);
  private readonly toast = inject(ToastService);
  private readonly cache = inject(CacheService);
  private readonly document = inject(DOCUMENT);

  readonly filters: HistoryFilterForm = { type: '', currency: '', from: '', to: '', search: '' };

  items: HistoryEntry[] = [];
  page = 1;
  limit = 20;
  total = 0;
  totalPages = 0;
  isLoading = false;
  isExporting = false;

  ngOnInit(): void {
    this.load();
  }

  private cacheKey(): string {
    return `history:${this.page}:${this.limit}:${this.filters.type}:${this.filters.currency}:${this.filters.from}:${this.filters.to}:${this.filters.search}`;
  }

  load() {
    const key = this.cacheKey();
    const cached = this.cache.get<HistoryPageResponse>(key);

    if (cached) {
      this.applyPage(cached.data);
      this.isLoading = false;
      if (cached.fresh) return;
    } else {
      this.isLoading = true;
    }

    this.historyService
      .getPage({
        page: this.page,
        limit: this.limit,
        type: this.filters.type,
        currency: this.filters.currency,
        from: this.filters.from,
        to: this.filters.to,
        search: this.filters.search,
      })
      .subscribe({
        next: (data) => {
          this.cache.set(key, data);
          this.applyPage(data);
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error cargando el historial:', error);
          if (!cached) this.toast.error('No se pudo cargar el historial.');
          this.isLoading = false;
        },
      });
  }

  private applyPage(data: HistoryPageResponse) {
    this.items = data.items;
    this.page = data.page;
    this.total = data.total;
    this.totalPages = data.totalPages;
  }

  applyFilters() {
    this.page = 1;
    this.load();
  }

  clearFilters() {
    this.filters.type = '';
    this.filters.currency = '';
    this.filters.from = '';
    this.filters.to = '';
    this.filters.search = '';
    this.limit = 20;
    this.page = 1;
    this.load();
  }

  changeLimit() {
    this.page = 1;
    this.load();
  }

  goToPage(delta: number) {
    const next = this.page + delta;
    if (next < 1 || next > this.totalPages) return;

    this.page = next;
    this.load();
  }

  exportCsv() {
    if (this.total === 0 || this.isExporting) return;

    this.isExporting = true;

    this.historyService
      .exportCsv({
        type: this.filters.type,
        currency: this.filters.currency,
        from: this.filters.from,
        to: this.filters.to,
        search: this.filters.search,
      })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = this.document.createElement('a');

          link.href = url;
          link.download = `zent-movimientos-${new Date().toISOString().slice(0, 10)}.csv`;
          this.document.body.appendChild(link);
          link.click();
          link.remove();

          setTimeout(() => URL.revokeObjectURL(url), 1000);
          this.isExporting = false;
          this.toast.success('Historial exportado en CSV.');
        },
        error: (error) => {
          console.error('Error exportando el historial:', error);
          this.toast.error('No se pudo exportar el historial.');
          this.isExporting = false;
        },
      });
  }

  isIncome(item: HistoryEntry): boolean {
    return item.typeOperation === 'Income';
  }

  typeLabel(item: HistoryEntry): string {
    return this.isIncome(item) ? 'Ingreso' : 'Gasto';
  }
}

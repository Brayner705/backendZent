import { Component, DOCUMENT, inject, OnInit } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HistoryService } from '../../services/history';
import { ToastService } from '../../services/toast';
import { StatusLoad } from '../../components/status-load/status-load';
import type { HistoryEntry } from '../../interfaces/history';

interface HistoryFilterForm {
  type: string;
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
  private readonly historyService = inject(HistoryService);
  private readonly toast = inject(ToastService);
  private readonly document = inject(DOCUMENT);

  readonly coinSelected = localStorage.getItem('coinSelected') || 'Bs';
  readonly filters: HistoryFilterForm = { type: '', from: '', to: '', search: '' };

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

  load() {
    this.isLoading = true;

    this.historyService
      .getPage({
        page: this.page,
        limit: this.limit,
        type: this.filters.type,
        from: this.filters.from,
        to: this.filters.to,
        search: this.filters.search,
      })
      .subscribe({
        next: (data) => {
          this.items = data.items;
          this.page = data.page;
          this.total = data.total;
          this.totalPages = data.totalPages;
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error cargando el historial:', error);
          this.toast.error('No se pudo cargar el historial.');
          this.isLoading = false;
        },
      });
  }

  applyFilters() {
    this.page = 1;
    this.load();
  }

  clearFilters() {
    this.filters.type = '';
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

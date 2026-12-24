import { TestBed } from '@angular/core/testing';
import { CurrencyService } from './currency';

describe('CurrencyService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('mapea códigos a símbolos y nombres', () => {
    const service = TestBed.inject(CurrencyService);

    expect(service.symbol('VES')).toBe('Bs');
    expect(service.symbol('USD')).toBe('$');
    expect(service.symbol('PEN')).toBe('S/');
    expect(service.name('PEN')).toBe('Soles');
  });

  it('lee el símbolo guardado por versiones anteriores y guarda el código', () => {
    localStorage.setItem('coinSelected', '$');
    const service = TestBed.inject(CurrencyService);

    expect(service.selected()).toBe('USD');

    service.setSelected('VES');

    expect(service.selected()).toBe('VES');
    expect(localStorage.getItem('coinSelected')).toBe('VES');
  });

  it('solo permite VES o USD como moneda principal', () => {
    const service = TestBed.inject(CurrencyService);

    service.applyPrimaryCurrency('USD');
    expect(service.selected()).toBe('USD');

    service.applyPrimaryCurrency('PEN');
    expect(service.selected()).toBe('VES');
  });
});

import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Directive({
  selector: 'input[appNumeroConMiles]',
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => NumeroConMilesDirective),
    multi: true
  }],
  host: {
    '(input)': 'actualizar()',
    '(blur)': 'onTouched()'
  }
})
export class NumeroConMilesDirective implements ControlValueAccessor {
  private input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private valor = '';
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};

  writeValue(value: string | number | null): void {
    this.valor = String(value ?? '');
    this.input.value = this.formatear(this.valor);
  }

  registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  actualizar(): void {
    const original = this.input.value;
    const cursor = this.input.selectionStart ?? original.length;
    const value = original.replace(/,/g, '');
    if (!/^-?\d*(\.\d*)?$/.test(value)) {
      this.input.value = this.formatear(this.valor);
      const posicion = Math.min(Math.max(0, cursor - 1), this.input.value.length);
      this.input.setSelectionRange(posicion, posicion);
      return;
    }

    this.valor = value;
    const formatted = this.formatear(value);

    if (original !== formatted) {
      const caracteresAntes = original.slice(0, cursor).replace(/,/g, '').length;
      let posicion = 0;
      let caracteres = 0;
      while (posicion < formatted.length && caracteres < caracteresAntes) {
        if (formatted[posicion] !== ',') caracteres++;
        posicion++;
      }

      this.input.value = formatted;
      this.input.setSelectionRange(posicion, posicion);
    }

    this.onChange(value);
  }

  private formatear(value: string): string {
    const [entera, decimal] = value.split('.');
    const agrupada = entera.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return decimal === undefined ? agrupada : agrupada + '.' + decimal;
  }
}

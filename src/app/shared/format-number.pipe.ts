import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'formatNumber',
  standalone: false
})
export class FormatNumberPipe implements PipeTransform {
  transform(value: any): string {
    const n = Number(value);
    if (isNaN(n)) return '0';
    return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
}

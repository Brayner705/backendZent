import { Component } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { priceBCV, priceParalelo } from '../../services/exchange-rate';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DecimalPipe],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  bcvPrice = priceBCV;
  paraleloPrice = priceParalelo;
}

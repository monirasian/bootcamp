import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

import { CatalogRoutingModule } from './catalog-routing.module';
import { CatalogPageComponent } from './catalog.component';

@NgModule({
  declarations: [CatalogPageComponent],
  imports: [CommonModule, FormsModule, RouterModule, CatalogRoutingModule]
})
export class CatalogModule {}

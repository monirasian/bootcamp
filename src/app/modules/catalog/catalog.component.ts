import { Component, inject } from '@angular/core';
import { AppStateService } from '../../core/app-bootcamp.service';
import { SortOption } from '../../core/bootcamp.models';

@Component({
  selector: 'app-catalog-page',
  standalone: false,
  templateUrl: './catalog.component.html',
  styleUrl: './catalog.component.scss'
})
export class CatalogPageComponent {
  readonly state = inject(AppStateService);

  private readonly sortLabels: Record<SortOption, string> = {
    newest: 'Newest First',
    'price-low': 'Price: Low to High',
    'price-high': 'Price: High to Low',
    popular: 'Most Popular',
    'title-az': 'Title: A-Z'
  };

  private readonly categoryIconAssets: Record<string, string> = {
    development: '/assets/icons/icon-development.svg',
    design: '/assets/icons/icon-desktop.svg',
    business: '/assets/icons/icon-users.svg',
    marketing: '/assets/icons/icon-cloudsun.svg',
    'data-science': '/assets/icons/icon-intersect.svg'
  };

  toggle(type: 'categories' | 'topics' | 'instructors', value: string): void {
    this.state.toggleFilter(type, value);
  }

  openLogin(): void {
    this.state.openLogin();
  }

  openSignup(): void {
    this.state.openSignup();
  }

  openEnrollments(): void {
    if (!this.state.isAuthorized()) {
      this.state.openLogin();
      return;
    }

    this.state.showEnrollSidebar.set(true);
  }

  setSort(value: SortOption): void {
    this.state.setSort(value);
  }

  sortLabel(sort: SortOption): string {
    return this.sortLabels[sort];
  }

  categoryIcon(iconSlugOrName: string): string {
    const slug = iconSlugOrName?.toLowerCase().replace(/\s+/g, '-');
    return this.categoryIconAssets[slug] ?? '/assets/icons/icon-development.svg';
  }

  showingLabel(): string {
    return `Showing ${this.state.paginatedCourses().length} out of ${this.state.filteredCourses().length}`;
  }

  activeFiltersLabel(): string {
    const count = this.state.activeFiltersCount;
    return `${count} Filter${count === 1 ? '' : 's'} Active`;
  }

  ratingFromPopularity(popularity: number): string {
    const value = Math.max(1, Math.min(5, popularity / 20));
    return value.toFixed(1);
  }

  pages(): number[] {
    return Array.from({ length: this.state.totalPages() }, (_, i) => i + 1);
  }

  pageItems(): Array<number | '...'> {
    const total = this.state.totalPages();
    const current = this.state.page();

    if (total <= 5) {
      return this.pages();
    }

    if (current <= 3) {
      return [1, 2, 3, '...', total];
    }

    if (current >= total - 2) {
      return [1, '...', total - 2, total - 1, total];
    }

    return [1, '...', current, '...', total];
  }
}

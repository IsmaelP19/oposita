import { httpResource } from '@angular/common/http';
import { computed, Injectable, signal } from '@angular/core';
import type { AdminOppositionDetail } from '../../core/models';

/** Opposition being administered, shared by the tabs under its route. */
@Injectable()
export class OppositionStore {
  readonly id = signal<string | undefined>(undefined);
  readonly resource = httpResource<AdminOppositionDetail>(() => {
    const id = this.id();
    return id && `/api/admin/oppositions/${id}`;
  });
  readonly opposition = computed(() =>
    this.resource.hasValue() ? this.resource.value() : undefined,
  );
}

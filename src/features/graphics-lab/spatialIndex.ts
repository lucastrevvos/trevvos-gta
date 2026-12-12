import type { Bounds } from './geography'

export class StaticSpatialIndex<T> {
  constructor(private readonly items: readonly T[], private readonly extent: (item: T) => Bounds, readonly cellSize = 16) {}
  query(_bounds: Bounds): T[] {
    return [...this.items]
  }
}

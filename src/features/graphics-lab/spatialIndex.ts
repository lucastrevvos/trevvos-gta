import type { Bounds } from './geography'

export class StaticSpatialIndex<T> {
  private readonly cells = new Map<string, number[]>()
  private readonly boxes: Bounds[]
  private readonly oversized: number[] = []
  readonly stats = { queries: 0, candidates: 0 }
  constructor(
    private readonly items: readonly T[],
    extent: (item: T) => Bounds,
    readonly cellSize = 16
  ) {
    if (!Number.isFinite(cellSize) || cellSize <= 0)
      throw new Error('Célula inválida')
    this.items = items.slice()
    this.boxes = items.map((item) => ({ ...extent(item) }))
    this.boxes.forEach((box, index) => {
      validate(box)
      const range = this.range(box)
      if (
        !range ||
        (range.maxX - range.minX + 1) * (range.maxZ - range.minZ + 1) > 4096
      ) {
        this.oversized.push(index)
        return
      }
      for (let x = range.minX; x <= range.maxX; x++)
        for (let z = range.minZ; z <= range.maxZ; z++) {
          const key = `${x},${z}`,
            entries = this.cells.get(key) ?? []
          entries.push(index)
          this.cells.set(key, entries)
        }
    })
  }
  private range(box: Bounds): Bounds | null {
    const range = {
      minX: Math.floor(box.minX / this.cellSize),
      maxX: Math.floor(box.maxX / this.cellSize),
      minZ: Math.floor(box.minZ / this.cellSize),
      maxZ: Math.floor(box.maxZ / this.cellSize)
    }
    return Object.values(range).every(Number.isSafeInteger) ? range : null
  }
  query(bounds: Bounds): T[] {
    validate(bounds)
    this.stats.queries++
    const range = this.range(bounds)
    let indexes: number[]
    // Bound both construction and queries, including adversarially large extents.
    if (
      !range ||
      (range.maxX - range.minX + 1) * (range.maxZ - range.minZ + 1) >
        Math.max(4096, this.cells.size * 2)
    )
      indexes = this.items.map((_, index) => index)
    else {
      const found = new Set(this.oversized)
      for (let x = range.minX; x <= range.maxX; x++)
        for (let z = range.minZ; z <= range.maxZ; z++)
          for (const index of this.cells.get(`${x},${z}`) ?? [])
            found.add(index)
      indexes = [...found].sort((a, b) => a - b)
    }
    const result = indexes
      .filter((index) => overlaps(this.boxes[index], bounds))
      .map((index) => this.items[index])
    this.stats.candidates += result.length
    return result
  }
}
function validate(box: Bounds) {
  if (
    !Object.values(box).every(Number.isFinite) ||
    box.minX > box.maxX ||
    box.minZ > box.maxZ
  )
    throw new Error('Bounds inválidos')
}
function overlaps(a: Bounds, b: Bounds) {
  return (
    a.minX <= b.maxX && a.maxX >= b.minX && a.minZ <= b.maxZ && a.maxZ >= b.minZ
  )
}

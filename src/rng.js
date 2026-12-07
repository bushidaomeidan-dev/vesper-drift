export class RNG {
  constructor(seed) {
    this.seed = this._hash(String(seed ?? 'vesper-drift-1'));
  }

  _hash(str) {
    let h = 0xdeadbeef;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 2654435761);
    }
    return (h ^ (h >>> 16)) >>> 0;
  }

  next() {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 0x100000000;
  }

  range(min, max) {
    return min + this.next() * (max - min);
  }

  int(min, max) {
    return Math.floor(this.range(min, max));
  }

  pick(arr) {
    return arr[this.int(0, arr.length)];
  }
}

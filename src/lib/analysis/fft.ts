// Minimal iterative radix-2 FFT (in-place, Cooley-Tukey). `size` must be a
// power of two. Returns nothing — `real`/`imag` are overwritten in place.
export function fft(real: Float64Array, imag: Float64Array): void {
  const n = real.length

  // Bit-reversal permutation.
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) {
      j ^= bit
    }
    j ^= bit
    if (i < j) {
      ;[real[i], real[j]] = [real[j], real[i]]
      ;[imag[i], imag[j]] = [imag[j], imag[i]]
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1
    const angleStep = (-2 * Math.PI) / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const angle = angleStep * k
        const wr = Math.cos(angle)
        const wi = Math.sin(angle)
        const aIdx = i + k
        const bIdx = i + k + half
        const br = real[bIdx] * wr - imag[bIdx] * wi
        const bi = real[bIdx] * wi + imag[bIdx] * wr
        real[bIdx] = real[aIdx] - br
        imag[bIdx] = imag[aIdx] - bi
        real[aIdx] += br
        imag[aIdx] += bi
      }
    }
  }
}

export function nextPowerOfTwo(n: number): number {
  let p = 1
  while (p < n) p <<= 1
  return p
}

export function hannWindow(size: number): Float64Array {
  const w = new Float64Array(size)
  for (let i = 0; i < size; i++) {
    w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1))
  }
  return w
}

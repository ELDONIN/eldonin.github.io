// Wasm-ассеты: import url from '@jsquash/webp/codec/enc/webp_enc.wasm'
// Правило webpack для сборки — в next.config.ts; URL передаётся в locateFile().
declare module '*.wasm' {
  const url: string
  export default url
}

/** Every file the journey needs from the public folder, with its size in bytes. Made in vite.config.ts. */
declare module 'virtual:files' {
  const files: Array<[url: string, bytes: number]>
  export default files
}

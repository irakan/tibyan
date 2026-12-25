// Modules made by the build (vite.content.ts).
declare module 'virtual:tibyan/surahs' {
  /** rows: "name|type index|verses|first page|last page|basmala" per surah, joined with ";" */
  const packed: { types: string[]; rows: string };
  export default packed;
}
